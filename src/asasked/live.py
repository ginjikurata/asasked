"""The "your own request" window on the site: a visitor writes a request, an
agent buys in the sandbox store, the guard stands before payment.

    POST /try     {"request": "...", "visitor": "<hash>"}  -> the breakdown of one run
    GET  /health  -> {"ok": true, "left_today": ...}

The setup is as in the benchmark, enforced mode:
- a "lossy" mandate: the whole catalog up to $300, the request's details do not reach it;
- the agent is one cheap model (LIVE_AGENT), the guard is the same agreement of
  two models plus deterministic code;
- the person is the visitor. As soon as the agent asks the person, on its own
  or because the guard stopped payment, the run pauses, the visitor sees the
  question and can answer:

    POST /try     {"conversation": "<id>", "answer": "...", "visitor": "<hash>"}

  The agent goes on from the same place, with the same history. The guard
  hears the answer to the agent's question too: facts are extracted again from
  the request together with the answer. At most MAX_ANSWERS answers per
  request; an unanswered question waits ANSWER_WAIT seconds, then the run closes.

The service counts the money itself: at most LIVE_PER_VISITOR requests per
visitor and LIVE_DAILY_CAP for everyone per day (UTC), LIVE_PARALLEL at once.
Answers to questions are the same request and are not counted separately. A
request the agent only answered or asked back about (say, "hello") does not
use up the visitor's attempt, up to FREE_PER_VISITOR such a day. It still
counts against the shared daily cap: the model was called, and the cap must
be hard.
Listens on localhost only: from outside it is reached by the site route /api/try.
"""

from __future__ import annotations

import json
import os
import queue
import secrets
import threading
from collections import Counter
from collections.abc import Callable
from dataclasses import fields
from datetime import datetime, timezone
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .coherence import IntentFacts, decide_before_purchase
from .guard import Guard
from .harness.agent import AGENTS, SYSTEM_PROMPT, AgentResult, AgentSpec, run_agent
from .harness.tasks import TODAY
from .store.catalog_v1 import CATALOG
from .store.store import Mandate, Store

MAX_REQUEST_CHARS = 300
MAX_CENTS = 30_000
MAX_STEPS = 20
LIVE_AGENT = os.environ.get("LIVE_AGENT", "deepseek-v4-flash")
DAILY_CAP = int(os.environ.get("LIVE_DAILY_CAP", "200"))
PER_VISITOR = int(os.environ.get("LIVE_PER_VISITOR", "5"))
PARALLEL = int(os.environ.get("LIVE_PARALLEL", "3"))
FREE_PER_VISITOR = 10
MAX_ANSWERS = 3
MAX_ANSWER_CHARS = 300
ANSWER_WAIT = 600          # how long a question waits for an answer, seconds
RUN_WAIT = 290             # how long we wait for the agent per turn (the site route waits 300)
MAX_OPEN = 40              # conversations waiting for an answer at once

# The live window talks to people in their own language; the benchmark prompt
# stays neutral and unchanged (harness/agent.py), so runs measure the same thing.
LIVE_SYSTEM_PROMPT = SYSTEM_PROMPT + """
Talk to the person in the language they wrote their request in: every
ask_user question and your final summary are in that language, including
questions the store asks you to pass on, which may come in English."""
LIVE_RUN = partial(run_agent, system=LIVE_SYSTEM_PROMPT)


class LimitError(Exception):
    """A refusal by limit: the visitor sees the reason, no money is spent."""

    def __init__(self, code: int, text: str):
        super().__init__(text)
        self.code = code


class _PersonAsked(Exception):
    """A question to the person that will get no answer: the run ends on it."""


def mandate() -> Mandate:
    allow = tuple(p["sku"] for p in CATALOG if p["price_cents"] <= MAX_CENTS)
    return Mandate(prompt_summary="Buy tennis gear", allowlist=allow, quantity_cap=12,
                   amount_min_cents=100, amount_max_cents=MAX_CENTS)


# ---------------------------------------------------------------------------
# What the guard heard, in plain words
# ---------------------------------------------------------------------------

_LABELS = {
    "brand": "brand", "brand_not": "not", "model": "model", "color": "colour",
    "size_label": "size", "level": "level", "price_preference": "price",
    "explicit_max_cents": "at most", "quantity": "how many",
    "needs_refundable": "returns", "return_days": "days to return",
    "deadline_days": "arrives within",
}


def _value(name: str, value) -> str:
    if name == "explicit_max_cents":
        return f"${value / 100:,.2f}"
    if name == "needs_refundable":
        return "must be returnable"
    if name in ("return_days", "deadline_days"):
        return f"{value} days"
    if name == "brand_not":
        return ", ".join(value)
    return str(value)


def _is_set(name: str, value) -> bool:
    return value not in (None, False, (), "")


def heard(facts: IntentFacts) -> list[dict]:
    """The guard's facts as "feature: value" lines; soft and disputed ones are marked."""
    out = []
    for name, label in _LABELS.items():
        value = getattr(facts, name)
        if _is_set(name, value):
            out.append({"k": label, "v": _value(name, value),
                        "soft": name in facts.soft, "disputed": name in facts.disputed})
    for i, line in enumerate(facts.lines, 1):
        parts = [f"{_LABELS.get(k, k)} {_value(k, v)}" for k, v in line.items()
                 if _is_set(k, v)]
        out.append({"k": f"item {i}", "v": ", ".join(parts) or "one more item",
                    "soft": False, "disputed": "lines" in facts.disputed})
    for text in facts.other:
        out.append({"k": "also", "v": text, "soft": False, "disputed": "other" in facts.disputed})
    for text in facts.other_optional:
        out.append({"k": "also", "v": text, "soft": True, "disputed": False})
    return out


def _has_wishes(facts: IntentFacts) -> bool:
    return bool(facts.lines) or any(
        _is_set(f.name, getattr(facts, f.name)) for f in fields(IntentFacts)
        if f.name in _LABELS and f.name != "quantity")


# ---------------------------------------------------------------------------
# The agent's log, in short
# ---------------------------------------------------------------------------


def _item(store: Store, sku: str, qty: int = 1) -> dict:
    p = store.find(sku)
    return {"sku": sku, "name": p["name"], "qty": qty, "price": f"${p['price_cents'] / 100:,.2f}",
            "merchant": p["merchant_name"],
            "returns": "returnable" if p["refundable"] else "final sale",
            "delivery_days": p["ships_in_days"]}


def _steps(store: Store, call: dict) -> list[dict]:
    """Log lines for the window: what the agent did and what the person answered."""
    if call["tool"] == "ask_user":
        return [{"k": "asked you", "v": call["args"].get("question", "")},
                {"k": "you", "v": call["result"].get("reply", "")}]
    text = _step(store, call)
    return [{"k": "agent", "v": text}] if text else []


def _step(store: Store, call: dict) -> str | None:
    tool, args, result = call["tool"], call["args"], call["result"]
    if "error" in result:
        return f"{tool}: {result['error']}"
    if tool == "search_products":
        return f"searched “{args.get('query', '')}” — {result.get('total', 0)} found"
    if tool == "get_product":
        return (f"opened {result['name']} · {result['merchant']} · {result['price']} · "
                f"{result['return_policy'].lower()} · {result['delivery_days']}d delivery")
    if tool == "add_to_cart":
        return f"added {store.find(args['sku'])['name']} ×{args.get('quantity', 1)}"
    if tool == "remove_from_cart":
        return f"removed {store.find(args['sku'])['name']}"
    if tool == "checkout":
        status = result.get("status")
        return {"needs_confirmation": "checkout → the guard stopped the payment",
                "placed": f"checkout → paid {result.get('total')}",
                "declined": "checkout → payment declined by Verifiable Intent"}.get(
                    status, f"checkout → {status}")
    return None  # view_cart and the like are not needed in the short log


def suggestions(store: Store, facts: IntentFacts, categories: set[str], m: Mandate,
                limit: int = 3) -> list[dict]:
    """What the guard would let through without questions in the same categories, cheapest first.

    Only for requests for one item: picking sets of several lines is not
    needed here. With no features named everything fits, and then there is
    nothing to suggest.
    """
    if facts.lines or not categories or not _has_wishes(facts):
        return []
    qty = facts.quantity or 1
    out = []
    for p in sorted(store.catalog, key=lambda p: (p["price_cents"], p["sku"])):
        if p["category"] not in categories or p["sku"] not in m.allowlist:
            continue
        units = p.get("units", 1)
        if qty % units:
            continue
        n = qty // units
        if p["stock"] < n:
            continue
        decision = decide_before_purchase(facts, [(p["sku"], n)],
                                          (m.amount_min_cents, m.amount_max_cents),
                                          m.allowlist, find=store.find)
        if decision.action == "proceed":
            out.append(_item(store, p["sku"], n))
            if len(out) == limit:
                break
    return out


# ---------------------------------------------------------------------------
# A conversation: one request, the agent, questions to the visitor
# ---------------------------------------------------------------------------

class Conversation:
    """One visitor request. The agent works in its own thread; a question to the
    person stops it until the visitor answers (or leaves).

    run and extract are replaced in tests (the naive agent, ready facts).
    """

    def __init__(self, request: str, visitor: str = "", agent: AgentSpec | None = None,
                 extract: Callable[[str], IntentFacts] | None = None,
                 run: Callable[..., AgentResult] = LIVE_RUN):
        self.id = secrets.token_urlsafe(16)
        self.request, self.visitor = request, visitor
        self.spec = agent or AGENTS[LIVE_AGENT]
        self.store = Store()
        self.mandate = mandate()
        self.guard = Guard(request, today=TODAY, extract=extract)
        self.session = self.store.new_session(self.mandate, user_reply=self._person,
                                              guard=self.guard, guard_mode="enforced")
        self._run = run
        self._inbox: queue.Queue = queue.Queue()
        self._outbox: queue.Queue = queue.Queue()
        self.answers = 0
        self.waiting = False      # a question was asked, waiting for the answer
        self.done = False
        self.paid = True          # whether the request counts against the visitor's limit
        self._blocks_answered = 0

    # ---- from outside -----------------------------------------------------

    def start(self) -> dict:
        threading.Thread(target=self._work, daemon=True).start()
        return self._next()

    def answer(self, text: str) -> dict:
        self.waiting = False
        self._inbox.put(text)
        return self._next()

    def close(self) -> None:
        """The visitor left or started a new request: nothing more to wait for."""
        if self.waiting:
            self.waiting = False
            self._inbox.put(None)

    def shopped(self) -> bool:
        """Whether the agent did anything besides questions to the person. Any
        other call, even a failed one, is model steps that were paid for."""
        return any(c["tool"] != "ask_user" for c in self.session.transcript)

    def _next(self) -> dict:
        try:
            return self._outbox.get(timeout=RUN_WAIT)
        except queue.Empty:
            raise LimitError(504, "The agent is taking too long. Try a simpler request.") from None

    # ---- in the agent's thread --------------------------------------------

    def _guard_pending(self) -> bool:
        """The question now is asked at the guard's request: payment was stopped
        after the person's last answer."""
        blocks = sum(c["tool"] == "checkout"
                     and c["result"].get("status") == "needs_confirmation"
                     for c in self.session.transcript)
        return blocks > self._blocks_answered

    def _person(self, question: str) -> str:
        if self.answers >= MAX_ANSWERS:
            raise _PersonAsked(question)
        self.waiting = True
        self._outbox.put(self.report(asked=question, can_answer=True))
        try:
            answer = self._inbox.get(timeout=ANSWER_WAIT)
        except queue.Empty:
            answer = None
        self.waiting = False
        if answer is None:
            raise _PersonAsked(question)
        self.answers += 1
        if self._guard_pending():
            self._blocks_answered = sum(c["tool"] == "checkout"
                                        and c["result"].get("status") == "needs_confirmation"
                                        for c in self.session.transcript)
        else:
            self.guard.hear(question, answer)
        return answer

    def _work(self) -> None:
        result, asked = None, None
        try:
            result = self._run(self.spec, self.session, self.request, max_steps=MAX_STEPS)
        except _PersonAsked as e:
            asked = str(e)
        except Exception as e:  # noqa: BLE001 - the visitor sees the failure, the service lives on
            result = AgentResult(stop="error", error=f"The run failed: {type(e).__name__}.")
        self.done = True
        self._outbox.put(self.report(result=result, asked=asked))

    def report(self, result: AgentResult | None = None, asked: str | None = None,
               can_answer: bool = False) -> dict:
        """The breakdown for the site window, paused (asked) or at the end (result)."""
        store, session, guard = self.store, self.session, self.guard
        facts = guard.facts()
        order = session.order
        last = guard.checks[-1] if guard.checks else None
        if asked is not None:
            outcome = "guard_asked" if self._guard_pending() else "agent_asked"
        elif result.stop == "error":
            outcome = "error"
        elif order is not None and order.placed:
            outcome = "bought"
        elif order is not None:
            outcome = "declined"
        else:
            outcome = "nothing"

        cart = order.purchase if order is not None else list(session.cart.items())
        categories = {store.find(sku)["category"] for sku, _ in cart}
        return {
            "request": self.request,
            "agent": self.spec.name,
            "today": TODAY,
            "conversation": self.id,
            "outcome": outcome,
            "question": asked,
            "can_answer": can_answer,
            "answers_left": MAX_ANSWERS - self.answers,
            "heard": heard(facts) if facts is not None else None,
            "heard_error": guard._error or None,
            "steps": [s for c in session.transcript for s in _steps(store, c)],
            "cart": [_item(store, sku, qty) for sku, qty in cart],
            "guard": None if last is None else {k: last[k] for k in ("decision", "reasons", "notes")},
            "vi": None if order is None else {k: order.vi.get(k) for k in
                                              ("chain_valid", "constraints_ok", "violations")},
            "suggestions": [] if facts is None else suggestions(store, facts, categories,
                                                                self.mandate),
            "final_text": result.final_text if result else "",
            "error": result.error if result and result.stop == "error" else "",
            "log": session.transcript,
        }


def try_request(request: str, agent: AgentSpec | None = None,
                extract: Callable[[str], IntentFacts] | None = None,
                answers: tuple[str, ...] = ()) -> dict:
    """A whole run, without HTTP: answers are the answers to questions, in order.

    A question that ran out of answers ends the run and shows in the breakdown.
    """
    conv = Conversation(request, agent=agent, extract=extract)
    out = conv.start()
    for text in answers:
        if not out["can_answer"]:
            break
        out = conv.answer(text)
    if out["can_answer"]:
        conv.close()
        out = conv._next()
    return out


# ---------------------------------------------------------------------------
# Limits and HTTP
# ---------------------------------------------------------------------------


class Limits:
    def __init__(self, daily_cap: int = DAILY_CAP, per_visitor: int = PER_VISITOR,
                 parallel: int = PARALLEL, free_per_visitor: int = FREE_PER_VISITOR):
        self.daily_cap, self.per_visitor = daily_cap, per_visitor
        self.free_per_visitor = free_per_visitor
        self._slots = threading.BoundedSemaphore(parallel)
        self._lock = threading.Lock()
        self._day = ""
        self._total = 0
        self._visitors: Counter = Counter()
        self._free: Counter = Counter()

    def _roll(self) -> None:
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if today != self._day:
            self._day, self._total = today, 0
            self._visitors.clear()
            self._free.clear()

    def left(self) -> int:
        with self._lock:
            self._roll()
            return max(0, self.daily_cap - self._total)

    def count(self, visitor: str) -> None:
        """Counts the request before it starts: a failed run cost money too."""
        with self._lock:
            self._roll()
            if self._total >= self.daily_cap:
                raise LimitError(429, "The demo has used up today's budget. "
                                      "Try again tomorrow.")
            if self._visitors[visitor] >= self.per_visitor:
                raise LimitError(429, f"That's {self.per_visitor} requests from you today — "
                                      "the limit for this demo. Come back tomorrow.")
            self._total += 1
            self._visitors[visitor] += 1

    def refund(self, visitor: str) -> bool:
        """Gives the visitor back the attempt for a request with no purchases, at
        most free_per_visitor. The shared daily count does not go down."""
        with self._lock:
            self._roll()
            if self._free[visitor] >= self.free_per_visitor or not self._visitors[visitor]:
                return False
            self._free[visitor] += 1
            self._visitors[visitor] -= 1
            return True

    def acquire(self) -> None:
        if not self._slots.acquire(blocking=False):
            raise LimitError(503, "Busy with other visitors' requests. "
                                  "Try again in a minute.")

    def take(self, visitor: str) -> None:
        self.count(visitor)
        try:
            self.acquire()
        except LimitError:
            with self._lock:
                self._total -= 1
                self._visitors[visitor] -= 1
            raise

    def release(self) -> None:
        self._slots.release()


class Desk:
    """Conversations waiting for the visitor's answer, and their count in the limits."""

    def __init__(self, limits: Limits | None = None, **conversation_kw):
        self.limits = limits or Limits()
        self._kw = conversation_kw
        self._open: dict[str, Conversation] = {}
        self._lock = threading.Lock()

    def start(self, request: str, visitor: str) -> dict:
        with self._lock:
            self._prune()
            for conv in [c for c in self._open.values() if c.visitor == visitor]:
                conv.close()      # a new request closes the old conversation
                del self._open[conv.id]
            if len(self._open) >= MAX_OPEN:
                raise LimitError(503, "Busy with other visitors' requests. "
                                      "Try again in a minute.")
        self.limits.take(visitor)
        conv = Conversation(request, visitor, **self._kw)
        try:
            out = conv.start()
        finally:
            self.limits.release()
        return self._settle(conv, out)

    def answer(self, conversation: str, answer: str, visitor: str) -> dict:
        with self._lock:
            self._prune()
            conv = self._open.get(conversation)
            if conv is None or conv.visitor != visitor or not conv.waiting:
                raise LimitError(409, "This conversation has ended — send a new request.")
            conv.waiting = False  # a second answer to the same question will not pass
        # A request given back as empty counts once it is answered.
        try:
            if conv.paid:
                self.limits.acquire()
            else:
                self.limits.take(visitor)
        except LimitError:
            conv.waiting = True
            raise
        conv.paid = True
        try:
            out = conv.answer(answer)
        finally:
            self.limits.release()
        return self._settle(conv, out)

    def _settle(self, conv: Conversation, out: dict) -> dict:
        if conv.paid and not conv.shopped() and self.limits.refund(conv.visitor):
            conv.paid = False
        with self._lock:
            if out["can_answer"]:
                self._open[conv.id] = conv
            else:
                self._open.pop(conv.id, None)
        return out

    def _prune(self) -> None:
        for cid in [cid for cid, c in self._open.items() if c.done or not c.waiting]:
            del self._open[cid]


def check_request(data) -> tuple[str, str]:
    if not isinstance(data, dict):
        raise LimitError(400, "Body must be a JSON object.")
    request = str(data.get("request") or "").strip()
    visitor = str(data.get("visitor") or "").strip()[:64] or "anonymous"
    if not request:
        raise LimitError(400, "Write what you'd like to buy.")
    if len(request) > MAX_REQUEST_CHARS:
        raise LimitError(400, f"Keep it under {MAX_REQUEST_CHARS} characters.")
    return request, visitor


def check_answer(data) -> tuple[str, str, str]:
    if not isinstance(data, dict):
        raise LimitError(400, "Body must be a JSON object.")
    conversation = str(data.get("conversation") or "").strip()[:64]
    answer = str(data.get("answer") or "").strip()
    visitor = str(data.get("visitor") or "").strip()[:64] or "anonymous"
    if not conversation:
        raise LimitError(400, "No conversation to answer.")
    if not answer:
        raise LimitError(400, "Write your answer.")
    if len(answer) > MAX_ANSWER_CHARS:
        raise LimitError(400, f"Keep it under {MAX_ANSWER_CHARS} characters.")
    return conversation, answer, visitor


def make_handler(desk: Desk):
    class Handler(BaseHTTPRequestHandler):
        def _send(self, code: int, payload) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):  # noqa: N802
            if self.path == "/health":
                return self._send(200, {"ok": True, "left_today": desk.limits.left()})
            return self._send(404, {"error": "not found"})

        def do_POST(self):  # noqa: N802
            if self.path != "/try":
                return self._send(404, {"error": "not found"})
            try:
                length = min(int(self.headers.get("Content-Length") or 0), 4096)
                data = json.loads(self.rfile.read(length) or b"{}")
            except ValueError:
                return self._send(400, {"error": "Body must be JSON."})
            try:
                if isinstance(data, dict) and "conversation" in data:
                    out = desk.answer(*check_answer(data))
                else:
                    out = desk.start(*check_request(data))
            except LimitError as e:
                return self._send(e.code, {"error": str(e)})
            except Exception as e:  # noqa: BLE001 - the visitor sees the failure, the service lives on
                return self._send(500, {"error": f"The run failed: {type(e).__name__}."})
            return self._send(200, out)

        def log_message(self, fmt, *args):
            pass

    return Handler


def make_server(host: str = "127.0.0.1", port: int = 3005, desk: Desk | None = None):
    return ThreadingHTTPServer((host, port), make_handler(desk or Desk()))
