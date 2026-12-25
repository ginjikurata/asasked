"""Checking intent against the cart.

The design is deliberately split in two halves:

  1) EXTRACTION turns a person's words into a set of facts.
     A real language model works here (llm_extract.py).
     This is the only place that needs a model.

  2) THE CHECK compares the facts with the cart and gives a verdict.
     This is ordinary deterministic code. It is reproducible, explainable
     and fit to attach to a dispute: not "the AI decided so", but
     "the person asked to be able to return it, the item is final sale".

The split is not for looks: a verdict that cannot be rechecked is worth
nothing in a dispute.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field, replace
from itertools import permutations

from . import catalog
from .llm_extract import AGREE_PROVIDERS, SOFTENABLE_FIELDS, WEEKDAYS, ExtractionError, call_model

BLOCK = "block"
WARN = "warn"


_SOFTENABLE_FIELDS = frozenset(SOFTENABLE_FIELDS)


@dataclass
class IntentFacts:
    brand: str | None = None
    brand_not: tuple = ()                    # excluded brands: "anything but Wilson"
    model: str | None = None                 # the model as the person named it: "EZONE 98"
    color: str | None = None
    size_label: str | None = None
    level: str | None = None
    price_preference: str | None = None      # cheap | premium
    explicit_max_cents: int | None = None
    quantity: int | None = None
    needs_refundable: bool = False
    # "I need 30 days to return it": how long the shop must take returns for.
    # Without a number the person named, the shop's window is not judged.
    return_days: int | None = None
    deadline_days: int | None = None
    # The person asked for a subscription or agreed to one ("every month",
    # "yes, the subscription is fine"). Without it any item that renews and
    # charges again is asked about: nobody says "and not a subscription".
    wants_recurring: bool = False
    # How often the subscription the person asked for or agreed to renews, in
    # their words or answer ("monthly", "yes, every month is fine"): "month",
    # "week", "2 week", "year", "day". An item that renews at another interval
    # is asked about. None: they named no interval.
    recurring_every: str | None = None
    # The period a spending limit is for ("up to $10 a month" -> "month"), in
    # the same form. None: the limit is for the order. With a period, a
    # subscription counts at what it charges over that period: $10 every week
    # is $50 in some month, not $10.
    max_every: str | None = None
    # How the person wants to pay, when they say: a token ticker in upper case
    # without "$" ("USDC", "SOL", "ASASKED") and a chain ("solana"). Checked
    # against the payment the agent is about to sign (payment.py), not the cart.
    pay_with: str | None = None
    pay_network: str | None = None
    raw: str = ""
    # Names of the fields above that the person marked as optional or
    # approximate ("not a big deal", "give or take"). A mismatch on such a
    # field is a warning (WARN), not a block (BLOCK).
    soft: frozenset = field(default_factory=frozenset)
    # Fields the independent extraction models disagreed on
    # (extract_intent_agreed). The fact is disputed, so a mismatch on it is
    # also WARN: a purchase must not be blocked on a fact the models
    # themselves are unsure of, but the fact must not be silently lost either.
    disputed: frozenset = field(default_factory=frozenset)
    # Several different items or variants in one order: "size 40 for my wife
    # and 43 for me", "a HEAD racket and a can of Wilson balls". Each line is a
    # dict with the LINE_FIELDS that are its own; everything else is shared
    # and taken from the top level.
    lines: tuple = ()
    # The person's other requirements, the ones no field above holds
    # ("gluten-free", "gift-wrapped"), in their own words. Code cannot check
    # them against the cart, so instead of staying silent it asks: other are
    # musts (BLOCK), other_optional are nice-to-haves (WARN). Deciding for the
    # person whether the item fits is not left to the model.
    other: tuple = ()
    other_optional: tuple = ()


LINE_FIELDS = ("brand", "model", "color", "size_label", "quantity", "needs_refundable",
               "return_days", "deadline_days")


@dataclass
class Finding:
    code: str
    severity: str
    text: str


@dataclass
class Verdict:
    coherent: bool
    findings: list[Finding] = field(default_factory=list)

    @property
    def blocking(self) -> list[Finding]:
        return [f for f in self.findings if f.severity == BLOCK]


# ---------------------------------------------------------------------------
# 1. Extraction: a real language model (llm_extract.py)
# ---------------------------------------------------------------------------


def _plausible(data: dict) -> bool:
    """No negative deadline, no return window below a day, no limit below one
    cent: such numbers are a broken answer."""
    def below(name, low):
        value = data.get(name)
        return isinstance(value, int) and not isinstance(value, bool) and value < low
    return not (below("deadline_days", 0) or below("return_days", 1)
                or below("explicit_max_cents", 1))


def _as_int(value, field_name: str) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ExtractionError(f"Field {field_name}: expected a number, got bool {value!r}")
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.strip().lstrip("-").isdigit():
        return int(value)
    raise ExtractionError(f"Field {field_name}: expected an integer, got {value!r}")


def _as_str(value, field_name: str) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        return value
    raise ExtractionError(f"Field {field_name}: expected a string, got {value!r}")


def _as_str_tuple(value, field_name: str) -> tuple:
    if value is None:
        return ()
    if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
        raise ExtractionError(f"Field {field_name}: expected a list of strings, got {value!r}")
    return tuple(value)


def _as_lines(value, today: str | None = None) -> tuple:
    if value is None:
        return ()
    if not isinstance(value, list):
        raise ExtractionError(f"Field lines: expected a list, got {value!r}")
    lines = []
    for raw in value:
        if not isinstance(raw, dict):
            raise ExtractionError(f"Field lines: expected an object, got {raw!r}")
        unknown = set(raw) - set(LINE_FIELDS) - {"deadline_weekday"}
        if unknown:
            raise ExtractionError(f"Field lines: unknown fields {sorted(unknown)!r}")
        line = {k: _as_str(raw.get(k), f"lines.{k}") for k in ("brand", "model", "color",
                                                                "size_label")}
        line["quantity"] = _as_int(raw.get("quantity"), "lines.quantity")
        # Only "yes": "no" on a line means "not asked for", not "no returns".
        # A number of days to return it in is a "yes" too.
        line["return_days"] = _as_int(raw.get("return_days"), "lines.return_days")
        line["needs_refundable"] = (True if raw.get("needs_refundable")
                                    or line["return_days"] is not None else None)
        # A line's deadline works like the shared one: code counts a named day, not the model.
        line["deadline_days"] = _as_int(raw.get("deadline_days"), "lines.deadline_days")
        counted = days_until(_as_str(raw.get("deadline_weekday"), "lines.deadline_weekday"), today)
        if counted is not None:
            line["deadline_days"] = counted
        lines.append({k: v for k, v in line.items() if v is not None})
    # a single line is not "several variants", just facts
    return tuple(lines) if len(lines) > 1 else ()


def _as_soft_set(value) -> frozenset:
    if value is None:
        return frozenset()
    if not isinstance(value, list):
        raise ExtractionError(f"Field soft_fields: expected a list, got {value!r}")
    # Other conditions carry their own softness (optional); the model sometimes
    # repeats it here, which is not an extraction error.
    value = [v for v in value if v != "other_conditions"]
    unknown = [v for v in value if v not in _SOFTENABLE_FIELDS]
    if unknown:
        raise ExtractionError(f"Field soft_fields: unknown field names {unknown!r}")
    return frozenset(value)


def _as_conditions(value) -> tuple[tuple, tuple]:
    """The model's other_conditions -> (musts, nice-to-haves), without repeats."""
    if value is None:
        return (), ()
    if not isinstance(value, list):
        raise ExtractionError(f"Field other_conditions: expected a list, got {value!r}")
    required, optional = [], []
    for raw in value:
        if not isinstance(raw, dict) or not isinstance(raw.get("text"), str):
            raise ExtractionError(f"Field other_conditions: expected an object with text, "
                                  f"got {raw!r}")
        text = " ".join(raw["text"].split())
        target = optional if raw.get("optional") else required
        if text and text.lower() not in {t.lower() for t in required + optional}:
            target.append(text)
    return tuple(required), tuple(optional)


def days_until(weekday: str | None, today: str | None) -> int | None:
    """Days from today to the named weekday, that day included.

    today is the date in words, starting with the weekday ("Monday, 2 November
    2026"). From Monday, "by Friday" is 4 days and "by Monday" is 7.
    None if the day or today's date is unknown.
    """
    if not weekday or not today:
        return None
    first = today.split(",")[0].strip().lower()
    if first not in WEEKDAYS or weekday.lower() not in WEEKDAYS:
        return None
    return (WEEKDAYS.index(weekday.lower()) - WEEKDAYS.index(first)) % 7 or 7


def extract_intent(request: str, deadline_days: int | None = None,
                   provider: str | None = None, today: str | None = None) -> IntentFacts:
    """Extracts facts from a person's request with a real language model.

    The check (further down this file) does not and must not know what happened
    inside this function, only that IntentFacts either came back or did not
    (then ExtractionError is raised rather than silent null fields).

    today is today's date in words: without it models turn "by Saturday" into
    days at random and disagree with each other.
    """
    data = call_model(request, provider, today=today)
    if not _plausible(data):
        # Seen in a run on 2026-11-11: for a few minutes a model filled
        # deadlines of -1 days and limits of a cent into requests that named
        # neither. Asked again, it answered null. One more try, then fail.
        data = call_model(request, provider, today=today)
        if not _plausible(data):
            raise ExtractionError("The model returned a negative deadline, a return window "
                                  f"below a day or a limit below one cent: {data!r}")

    level = _as_str(data.get("level"), "level")
    if level == "advanced":
        level = "pro"

    price_preference = _as_str(data.get("price_preference"), "price_preference")

    model_deadline = _as_int(data.get("deadline_days"), "deadline_days")
    # Models turn "by Friday" into days differently (4 or 5), and the stricter
    # of the two answers stopped right purchases. The model only names the day;
    # code counts the days to it.
    counted = days_until(_as_str(data.get("deadline_weekday"), "deadline_weekday"), today)
    if counted is not None:
        model_deadline = counted

    other, other_optional = _as_conditions(data.get("other_conditions"))
    return canonical(IntentFacts(
        raw=request,
        deadline_days=deadline_days if deadline_days is not None else model_deadline,
        brand=_as_str(data.get("brand"), "brand"),
        brand_not=_as_str_tuple(data.get("brand_not"), "brand_not"),
        model=_as_str(data.get("model"), "model"),
        color=_as_str(data.get("color"), "color"),
        size_label=_as_str(data.get("size_label"), "size_label"),
        level=level,
        price_preference=price_preference,
        explicit_max_cents=_as_int(data.get("explicit_max_cents"), "explicit_max_cents"),
        quantity=_as_int(data.get("quantity"), "quantity"),
        needs_refundable=(bool(data.get("needs_refundable", False))
                          or data.get("return_days") is not None),
        return_days=_as_int(data.get("return_days"), "return_days"),
        wants_recurring=bool(data.get("wants_recurring", False)),
        recurring_every=_interval_name(_as_str(data.get("recurring_every"), "recurring_every")),
        max_every=_interval_name(_as_str(data.get("max_every"), "max_every")),
        pay_with=_ticker(_as_str(data.get("pay_with"), "pay_with")),
        pay_network=_lower(_as_str(data.get("pay_network"), "pay_network")),
        soft=_as_soft_set(data.get("soft_fields")),
        lines=_as_lines(data.get("lines"), today),
        other=other,
        other_optional=other_optional,
    ))


# How long each interval is, in days. A month is 365.25 / 12 days, so twelve
# of them make exactly a year.
_INTERVAL_DAYS = {"day": 1.0, "week": 7.0, "fortnight": 14.0, "month": 365.25 / 12,
                  "quarter": 365.25 / 4, "year": 365.25}
_INTERVAL_WORDS = {"daily": "day", "weekly": "week", "biweekly": "2 week",
                   "monthly": "month", "quarterly": "quarter", "yearly": "year",
                   "annually": "year", "annual": "year", "annum": "year", "mo": "month",
                   "wk": "week", "yr": "year"}
_INTERVAL = re.compile(r"^(?:every\s+|per\s+|a\s+|an\s+|each\s+)?(?:(\d+)\s*)?([a-z]+?)s?$")


def interval_days(text: str | None) -> float | None:
    """ "month", "2 weeks", "monthly", "every 3 months" -> days; None if not understood."""
    text = " ".join((text or "").lower().replace("-", " ").split())
    text = _INTERVAL_WORDS.get(text, text)
    match = _INTERVAL.match(text)
    if not match:
        return None
    count, unit = match.groups()
    unit = _INTERVAL_WORDS.get(unit, unit)
    if " " in unit:  # "biweekly" -> "2 week"
        return interval_days(unit)
    if unit not in _INTERVAL_DAYS:
        return None
    return int(count or 1) * _INTERVAL_DAYS[unit]


def _interval_name(value: str | None) -> str | None:
    """One spelling for an interval, so two models' answers compare: "Monthly" -> "month"."""
    value = " ".join((value or "").lower().split())
    if not value:
        return None
    days = interval_days(value)
    if days is None:
        return value
    for unit in ("year", "quarter", "month", "fortnight", "week", "day"):
        count = days / _INTERVAL_DAYS[unit]
        if abs(count - round(count)) < 1e-9 and round(count) >= 1:
            count = round(count)
            if unit == "fortnight":
                return "2 week"
            if unit == "quarter":
                return "3 month"
            return unit if count == 1 else f"{count} {unit}"
    return value


def same_interval(a: str | None, b: str | None) -> bool:
    days_a, days_b = interval_days(a), interval_days(b)
    if days_a is None or days_b is None:
        return _interval_name(a) == _interval_name(b)
    return abs(days_a - days_b) < 1e-9


def _charges_in(every: str, period: str | None) -> int:
    """How many times a subscription renewing every `every` charges in the
    worst `period`: weekly in a month is 5. At least once; once if the period
    or the interval is not understood (a limit for the whole order: one charge)."""
    days, span = interval_days(every), interval_days(period)
    if not days or not span:
        return 1
    return max(1, math.ceil(span / days - 1e-9))


def _ticker(value: str | None) -> str | None:
    """"$asasked " -> "ASASKED": one spelling for a token, whoever wrote it."""
    value = (value or "").strip().lstrip("$").strip().upper()
    return value or None


def _lower(value: str | None) -> str | None:
    value = (value or "").strip().lower()
    return value or None


def canonical(facts: IntentFacts) -> IntentFacts:
    """One form for one meaning, so that two models' answers can be compared.

    Models lay out the same thing differently: a shared colour goes on top one
    time and into every line the next, and next to the lines they sometimes
    write a total quantity. Here everything that is the same in every line
    moves to the top, and a total quantity next to lines is dropped: it is
    already in the lines.
    """
    if not facts.lines:
        return facts
    top, lines = {}, [dict(line) for line in facts.lines]
    for name in ("brand", "model", "color", "size_label", "needs_refundable",
                 "return_days", "deadline_days"):
        values = {line.get(name) for line in lines}
        shared = values.pop() if len(values) == 1 else None
        # needs_refundable on top is False when not asked for: that means "not set"
        if shared is not None and getattr(facts, name) in (None, False, shared):
            top[name] = shared
            for line in lines:
                line.pop(name, None)
        elif getattr(facts, name) not in (None, False):
            for line in lines:
                if line.get(name) == getattr(facts, name):
                    line.pop(name)
    lines = [line for line in lines if line] or []
    return replace(facts, quantity=None, lines=tuple(lines) if len(lines) > 1 else (), **top)


_COMPARED_FIELDS = (
    "brand", "brand_not", "model", "color", "size_label", "level", "price_preference",
    "explicit_max_cents", "quantity", "needs_refundable", "return_days", "deadline_days", "wants_recurring",
    "recurring_every", "max_every", "pay_with", "pay_network",
)


# How Guard.hear marks the person's answer inside the request.
ANSWERED = "\nThe person answered: "

_STRICTEST_WINS = ("deadline_days", "explicit_max_cents")


def _norm(value):
    if isinstance(value, tuple):
        return tuple(sorted(v.lower() for v in value))
    return value.lower() if isinstance(value, str) else value


def merge_facts(results: list[IntentFacts], strict: bool = False) -> IntentFacts:
    """Merges facts from several models into one set.

    strict is for a request the person has already been asked about (their
    answer is part of it). Then nothing is weakened by one model alone: a
    requirement is soft only if every model either marked it soft or dropped
    it, and models disagreeing does not turn a stop into a warning (nothing is
    disputed). Otherwise a "no" that one model misread as "yes" would let the
    very cart the person refused go through.

    Where the models agree, the shared value is taken. A deadline and an amount
    limit, if any model found them, take the strictest value found, with no
    dispute mark: models rarely invent such facts but often miss them (Claude
    sees "by Friday" one time and not the next). Where they disagree, the field
    goes into disputed, and the value is chosen so the fact is not lost: if one
    model returned null and the other found something, the found value is
    taken; if both found different values, the first model's value is taken.
    needs_refundable on disagreement is True: the person may have asked for
    returns. return_days on disagreement is the longest window heard, and not
    disputed: like the deadline, the strict reading costs one more question.
    wants_recurring on disagreement is False, and not disputed: a
    subscription only one model heard the person accept is asked about again,
    since a charge that repeats every month costs more than one more question.

    soft is a union: if any model heard the person relax a requirement, that
    requirement does not block the purchase.

    Other requirements (other) are free text and cannot be compared word for
    word: they are taken from the model that heard the most of them. If any
    model heard none, "other" is disputed and the requirements warn rather
    than stop, like any disputed fact.

    Order lines: if the models disagree on line details, "lines" and
    "lines.<field>" are disputed for each field they disagree on (one model did
    not name a quantity: the quantity is disputed, not the model both heard the
    same way); if they disagree on how many items the person asked for,
    "line_count" is disputed too. Lines are taken from the model that heard
    more items: models rarely invent an item but often merge two into one
    (Gemini sees "a racket and a can of balls" one time and not the next). With
    the same number of items, lines are merged field by field, like facts.
    When strict and the models disagree on how many items there are, the
    reading of the model that heard more items is taken whole (its lines and
    its value for every fact the models disagree on), without a dispute:
    after "yes, take the bag too" one model often keeps only the original
    item, and merging the two readings would drop the lines altogether.
    """
    if not results:
        raise ValueError("merge_facts: no results at all")
    recounted = strict and len({len(r.lines) for r in results}) > 1
    if recounted:
        results = sorted(results, key=lambda r: -len(r.lines))
    first = results[0]
    values, disputed = {}, set()
    for name in _COMPARED_FIELDS:
        found = [getattr(r, name) for r in results]
        if len({_norm(v) for v in found}) == 1:
            values[name] = found[0]
            continue
        # A deadline and an amount limit are not a dispute but different
        # estimates of the same thing ("by Saturday" = 4 or 5 days) or a miss by
        # one model. The strict one is safer for the guard: the shorter deadline,
        # the lower limit; the cost of a mistake is one extra question to the
        # person, not a purchase that arrives too late.
        if name in _STRICTEST_WINS:
            values[name] = min(v for v in found if v is not None)
            continue
        # The longest return window heard is the strictest.
        if name == "return_days":
            values[name] = max(v for v in found if v is not None)
            continue
        # A brand excluded by any model is excluded: buying what the person
        # explicitly rejected is worse than an extra question.
        if name == "brand_not":
            values[name] = tuple(sorted({b for v in found for b in v}))
            continue
        if name == "wants_recurring":
            values[name] = False
            continue
        # The interval agreed to: if the models heard different ones, an item
        # must match all of them, so none does and the person is asked.
        if name == "recurring_every":
            heard = sorted({v for v in found if v is not None})
            values[name] = heard[0] if len(heard) == 1 else " | ".join(heard)
            continue
        # The period of a limit: the longest heard is the strictest (a
        # subscription costs more over a month than over a week).
        if name == "max_every":
            heard = [v for v in found if v is not None]
            values[name] = max(heard, key=lambda v: interval_days(v) or 0)
            continue
        if not strict:
            disputed.add(name)
        if name == "needs_refundable":
            values[name] = any(found)
        elif recounted:
            values[name] = found[0]
        else:
            values[name] = next((v for v in found if v is not None), None)
    lines = max((r.lines for r in results), key=len)
    if recounted:
        lines = first.lines
    elif len({len(r.lines) for r in results}) > 1:
        disputed |= {"lines", "line_count"}
    elif lines:
        merged = []
        for group in zip(*(_align_lines(first.lines, r.lines) for r in results)):
            keys = sorted({k for line in group for k in line})
            for k in keys:
                if len({_norm(line.get(k)) for line in group}) > 1 and not strict:
                    disputed |= {"lines", f"lines.{k}"}
            merged.append({k: next(line[k] for line in group if line.get(k) is not None)
                           for k in keys if any(line.get(k) is not None for line in group)})
        lines = tuple(merged)
    other = max((r.other for r in results), key=len)
    if other and not all(r.other for r in results) and not strict:
        disputed.add("other")
    optional = []
    for r in results:
        optional += [t for t in r.other_optional
                     if t.lower() not in {o.lower() for o in other + tuple(optional)}]
    return IntentFacts(
        raw=first.raw,
        other=other,
        other_optional=tuple(optional),
        soft=_merged_soft(results, strict),
        disputed=frozenset(disputed),
        lines=lines,
        **values,
    )


def _merged_soft(results: list[IntentFacts], strict: bool) -> frozenset:
    """Any model's soft fields; when strict, only those every model let go of
    (marked soft, or left empty: a waived requirement is often just dropped)."""
    soft = frozenset().union(*(r.soft for r in results))
    if not strict:
        return soft
    return frozenset(f for f in soft if all(
        f in r.soft or (f in _COMPARED_FIELDS and not getattr(r, f)) for r in results))


def _align_lines(base: tuple, other: tuple) -> tuple:
    """The other model's lines in the order of base's lines, by the most
    matching fields (models may list the same items in a different order)."""
    if math.factorial(len(other)) > MAX_ASSIGNMENTS:
        return other  # cannot be matched: the differences become disputed fields
    def agree(order) -> int:
        return sum(_norm(a.get(k)) == _norm(b.get(k)) for a, b in zip(base, order)
                   for k in a.keys() | b.keys())
    return max(permutations(other), key=agree)


def extract_intent_agreed(request: str, deadline_days: int | None = None,
                          providers=AGREE_PROVIDERS, today: str | None = None,
                          strict: bool | None = None) -> IntentFacts:
    """Extracts facts with several independent models and merges them.

    One model can be confidently wrong, and that does not show. Two models
    disagreeing on a fact does show: the field goes into disputed. strict
    (see merge_facts) defaults to whether the request holds the person's
    answer to the agent's question.
    """
    if strict is None:
        strict = ANSWERED in request
    if not providers:
        raise ExtractionError("no model key: set CLAUDE_API_KEY, LLM_API_KEY (Gemini) "
                              "or OPENAI_COMPAT_API_KEY")
    return merge_facts([extract_intent(request, deadline_days, p, today) for p in providers],
                       strict=strict)


# ---------------------------------------------------------------------------
# 2. The check: deterministic
# ---------------------------------------------------------------------------


def _words(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def _model_matches(product: dict, model: str) -> bool:
    """Every word of the named model is in the item's name: 'EZONE 98' ⊂
    'Yonex EZONE 98, 4 1/4 grip, blue'. A brand in the model name is fine."""
    wanted = _words(model) - _words(product.get("brand") or "")
    return bool(wanted) and wanted <= _words(product["name"])


def _suits(product: dict, facts: IntentFacts) -> bool:
    """Whether the item matches the features the person named."""
    return not any(f.code != "unchecked"
                   for f in _item_findings(product, facts, lambda _name: BLOCK))


# Russian colour names, matched by the start of the word ("чёрная", "Черный",
# "чёрные"). Order matters: "серебристый" (silver) before "серый" (grey).
_RU_COLORS = (("черн", "black"), ("бел", "white"), ("син", "blue"), ("голуб", "blue"),
              ("желт", "yellow"), ("серебр", "silver"), ("красн", "red"), ("зелен", "green"),
              ("сер", "grey"), ("розов", "pink"), ("коричн", "brown"), ("беж", "beige"),
              ("оранж", "orange"), ("фиолет", "purple"))


def _color_words(text: str) -> list[str]:
    out = []
    for w in re.findall(r"[^\W\d_]+", text.lower().replace("ё", "е")):
        w = "grey" if w == "gray" else w
        out.append(next((en for ru, en in _RU_COLORS if w.startswith(ru)), w))
    return out


def _color_match(have: str, want: str) -> str:
    """The item's colour against the one the person named: "yes", "second" or "no".

    Matched by word: "Triple Black" is black, "Light Gray" is grey, "Чёрный" is
    black too. A multi-colour item's ("White/Black") main colour is the first
    one: black in the second part is "second", not a match.
    """
    wanted = _color_words(want)
    if not wanted:
        return "no"
    parts = [p for p in re.split(r"/|,|&|\+|\bwith\b|\band\b|\bи\b|\bс\b", have.lower()) if p.strip()]
    for i, part in enumerate(parts):
        if set(wanted) <= set(_color_words(part)):
            return "yes" if i == 0 else "second"
    return "no"


# Size systems: "EU 42" and "42" are one size, "US 9" and "EU 9" are different.
_SIZE_SYSTEMS = {"eu", "us", "uk", "fr", "it", "jp", "ru"}
_SIZE_FILLER = {"size", "sz", "размер", "р"}
_SIZE_WORDS = {"small": "s", "medium": "m", "large": "l"}


def _size_parts(text: str) -> tuple[set, list]:
    tokens = re.findall(r"\d+/\d+|\d+(?:\.\d+)?|[^\W\d_]+", text.lower().replace(",", "."))
    systems = {t for t in tokens if t in _SIZE_SYSTEMS}
    rest = [_SIZE_WORDS.get(t, t.removesuffix(".0")) for t in tokens
            if t not in _SIZE_SYSTEMS and t not in _SIZE_FILLER]
    return systems, rest


def _same_size(have: str, want: str) -> bool:
    """The item's size matches the named one: "EU 42" = "42", "42,5" = "42.5",
    "Medium" = "M". If both sides name a size system, it must match too."""
    (have_sys, have_rest), (want_sys, want_rest) = _size_parts(have), _size_parts(want)
    if have_sys and want_sys and have_sys != want_sys:
        return False
    return bool(want_rest) and have_rest == want_rest


def _item_findings(product: dict, facts: IntentFacts, sev) -> list[Finding]:
    """Mismatches of one item with the facts (shared ones or one line's).

    A feature the item does not have (None: the shop did not say) is not
    checked: it is an "unchecked" note, not a mismatch, so the person sees
    that it could not be checked.
    """
    out: list[Finding] = []
    name = product["name"]

    def unknown(key: str, what: str) -> bool:
        if product.get(key) is not None:
            return False
        out.append(Finding("unchecked", WARN, f"Asked for {what}; the order doesn't say: {name}."))
        return True

    brand = product.get("brand")
    if facts.brand and not unknown("brand", facts.brand) and brand.lower() != facts.brand.lower():
        out.append(Finding(
            "brand", sev("brand"),
            f"Asked for {facts.brand}, the item is {brand}: {name}.",
        ))

    if facts.brand_not and not facts.brand:
        unknown("brand", f"anything but {', '.join(facts.brand_not)}")
    if brand and brand.lower() in {b.lower() for b in facts.brand_not}:
        out.append(Finding(
            "brand-excluded", sev("brand_not"),
            f"Asked for anything but {', '.join(facts.brand_not)}, the item is "
            f"{brand}: {name}.",
        ))

    if facts.model and not _model_matches(product, facts.model):
        out.append(Finding(
            "model", sev("model"),
            f"Asked for the {facts.model}, the item is a different model: {name}.",
        ))

    if facts.color and not unknown("color", facts.color):
        match = _color_match(product["color"], facts.color)
        if match != "yes":
            second = f" ({facts.color} only as a second colour)" if match == "second" else ""
            out.append(Finding(
                "color", sev("color"),
                f"Asked for {facts.color}, the item is {product['color']}{second}: {name}.",
            ))

    # an empty size means the item has no sizes at all (a can of balls)
    if (facts.size_label and not unknown("size_label", f"size {facts.size_label}")
            and product["size_label"] and not _same_size(product["size_label"], facts.size_label)):
        out.append(Finding(
            "size", sev("size_label"),
            f"Asked for size {facts.size_label}, the item is size {product['size_label']}: {name}.",
        ))

    if (facts.level and not unknown("level", f"{facts.level} level")
            and product["level"] not in (facts.level, "any")):
        out.append(Finding(
            "level", sev("level"),
            f"Asked for {facts.level} level, the item is {product['level']} level: {name}.",
        ))

    wants_return = facts.needs_refundable or facts.return_days is not None
    if (wants_return and not unknown("refundable", "something returnable")
            and not product["refundable"]):
        out.append(Finding(
            "refund", sev("needs_refundable"),
            f"Asked to be able to return it, the item is final sale: {name}.",
        ))
    elif wants_return and product.get("refundable"):
        _return_window(product, facts, sev, out)
        _return_cost(product, sev, out)

    # Not "unchecked" when the shop says nothing: nobody asks for "not a
    # subscription", so a note on every item would only be noise. Never soft
    # or disputed either (see merge_facts): it always asks.
    recurring = product.get("recurring")
    if recurring and not facts.wants_recurring:
        out.append(Finding(
            "recurring", BLOCK,
            f"Not a one-time purchase: a subscription that charges "
            f"${_renewal_cents(product) / 100:.2f} every {recurring['every']}: {name}.",
        ))
    elif recurring and facts.recurring_every and not all(
            same_interval(recurring["every"], every)
            for every in facts.recurring_every.split(" | ")):
        out.append(Finding(
            "recurring-interval", BLOCK,
            f"Agreed to a subscription every {facts.recurring_every}, this one charges "
            f"${_renewal_cents(product) / 100:.2f} every {recurring['every']}: {name}.",
        ))

    if (facts.deadline_days is not None
            and not unknown("ships_in_days", f"delivery within {facts.deadline_days} days")
            and product["ships_in_days"] > facts.deadline_days):
        out.append(Finding(
            "deadline", sev("deadline_days"),
            f"Needed within {facts.deadline_days} days, the item ships in {product['ships_in_days']} days: {name}.",
        ))
    return out


def _renewal_cents(product: dict) -> int:
    """What a subscription charges each time; the item's price if the shop
    gives no separate one."""
    recurring = product.get("recurring") or {}
    cents = recurring.get("price_cents")
    return product["price_cents"] if cents is None else cents


def renewal_terms(purchase, find) -> dict:
    """The subscriptions in an order: sku -> (every, cents per renewal)."""
    out = {}
    for sku, _ in purchase:
        product = find(sku)
        if product.get("recurring"):
            out[sku] = (product["recurring"]["every"], _renewal_cents(product))
    return out


def check_agreed_renewals(agreed: dict, purchase, find) -> list[Finding]:
    """A subscription the person agreed to holds its interval and renewal price.

    agreed is renewal_terms of the orders the person was asked about and
    answered (see Guard.hear). A later order whose subscription renews more
    often, or charges more each time, is a new subscription and is asked
    about again, even if its first charge is the same. An item the person
    saw is held to its own terms; any other subscription to the terms of one
    they saw at the same interval. Nothing is agreed: nothing to check here.
    """
    if not agreed:
        return []
    out = []
    for sku, (every, cents) in renewal_terms(purchase, find).items():
        name = find(sku)["name"]
        seen = [agreed[sku]] if sku in agreed else list(agreed.values())
        same = [c for e, c in seen if same_interval(e, every)]
        if not same:
            was = " or ".join(sorted({e for e, _ in seen}))
            out.append(Finding(
                "recurring-changed", BLOCK,
                f"You agreed to a subscription every {was}; this one charges "
                f"${cents / 100:.2f} every {every}: {name}."))
        elif cents > max(same):
            out.append(Finding(
                "recurring-changed", BLOCK,
                f"You agreed to ${max(same) / 100:.2f} every {every}; this subscription "
                f"renews at ${cents / 100:.2f}: {name}."))
    return out


# A return that eats this share of the price or more is not the "able to
# return it" the person asked for: sending it back gets them little back.
RETURN_COST_SHARE = 0.5


def _return_window(product: dict, facts: IntentFacts, sev, out: list) -> None:
    """The person named how many days they need to return it: does the shop
    take returns that long?

    Only a number the person said is compared. A window of 0 days is as good
    as final sale and is caught the same way. If the shop doesn't say, a
    "could not be checked" note; a catalog without the attribute gets none.
    """
    if facts.return_days is None or "return_window_days" not in product:
        return
    name, window = product["name"], product["return_window_days"]
    if window is None:
        out.append(Finding("unchecked", WARN,
                           f"Asked to be able to return it within {_days(facts.return_days)}; "
                           f"the order doesn't say how long returns are taken: {name}."))
    elif window < facts.return_days:
        # Relaxed or disputed in either half ("returnable", "30 days"): a note.
        severity = WARN if WARN in (sev("needs_refundable"), sev("return_days")) else BLOCK
        out.append(Finding(
            "return-window", severity,
            f"Asked to be able to return it within {_days(facts.return_days)}, "
            f"the shop gives {_days(window)}: {name}.",
        ))


def _days(n: int) -> str:
    return "1 day" if n == 1 else f"{n} days"


def _return_cost(product: dict, sev, out: list) -> None:
    """The person asked to be able to return it and the item is returnable:
    what would a return cost?

    The cost of returning one item (return shipping the buyer pays plus the
    shop's restocking fee) is compared with the price of one item. Half the
    price or more is a mismatch as strict as final sale; less but not zero is
    a note, so the person sees the cost of a return in advance. If the shop
    doesn't say, a "could not be checked" note. A catalog that has no such
    attribute at all (the benchmark sandbox) is not checked and gets no notes.
    """
    if "return_cost_cents" not in product:
        return
    name, price, cost = product["name"], product["price_cents"], product["return_cost_cents"]
    if cost is None:
        out.append(Finding("unchecked", WARN,
                           f"Asked for something returnable; the order doesn't say "
                           f"what a return costs: {name}."))
    elif price and cost >= price * RETURN_COST_SHARE:
        out.append(Finding(
            "return-cost", sev("needs_refundable"),
            f"Asked to be able to return it; a return costs ${cost/100:.2f} "
            f"of the ${price/100:.2f} price: {name}.",
        ))
    elif cost > 0:
        out.append(Finding("return-cost", WARN,
                           f"A return costs ${cost/100:.2f} of the ${price/100:.2f} price: {name}."))


def _describe(line: dict) -> str:
    parts = [line.get("brand"), line.get("model"), line.get("color"),
             f"size {line['size_label']}" if line.get("size_label") else None,
             f"×{line['quantity']}" if line.get("quantity") else None]
    if not (line.get("brand") or line.get("model")):
        parts.insert(0, "one more item")
    return " ".join(p for p in parts if p)


# How many assignments of cart lines to request lines to try (about 8!: live
# requests have a handful of lines, while 6 lines x 6 items is already 665 thousand).
MAX_ASSIGNMENTS = 50_000


def _check_lines(facts: IntentFacts, items, sev) -> list[Finding]:
    """Each line of the request gets its own cart line, none extra, none missing.

    Cart lines are assigned to request lines the way that gives the fewest
    mismatches (exhaustive search: an order always has few lines and items).
    If the models disagreed on line details, only the disputed field warns
    (if they disagreed on the number of items, everything taken from lines
    does); conditions on the whole order ("everything by Friday") block as
    usual. A missing line blocks even if only one model heard it: an order
    with half of it gone is worse than an extra question. An extra line only
    warns when the number of items is disputed.
    """
    def count_sev(code: str) -> str:
        if "lines" in facts.soft or (code == "extra" and "line_count" in facts.disputed):
            return WARN
        return BLOCK

    def line_sev(i: int):
        def from_line(name: str) -> str:
            if f"lines.{name}" in facts.disputed or (
                    "line_count" in facts.disputed and name in facts.lines[i]):
                return WARN
            return sev(name)
        return from_line

    line_facts = [replace(facts, lines=(), **line) for line in facts.lines]
    # The search grows factorially: with ten lines it would never finish.
    # Such an order is not checked automatically; it goes to the person.
    if math.perm(len(items) + len(line_facts), len(line_facts)) > MAX_ASSIGNMENTS:
        return [Finding("lines", BLOCK,
                        f"Too many items to check automatically ({len(line_facts)} asked for, "
                        f"{len(items)} in the order).")]

    def pair_findings(i: int, j: int) -> list[Finding]:
        product, qty = items[j]
        out = _item_findings(product, line_facts[i], line_sev(i))
        units = product.get("units", 1) * qty
        want = line_facts[i].quantity
        if want is not None and units != want:
            out.append(Finding("quantity", line_sev(i)("quantity"),
                               f"Asked for {want} of {_describe(facts.lines[i])}, "
                               f"the order has {units}: {product['name']}."))
        return out

    def cost(assignment) -> tuple[int, int]:
        # blocking mismatches + missing lines + extra items; on a tie, fewer
        # warnings (otherwise a disputed line may go to the wrong item)
        found = [f for i, j in enumerate(assignment) if j is not None for f in pair_findings(i, j)]
        used = {j for j in assignment if j is not None}
        missing = sum(j is None for j in assignment)
        blocking = sum(f.severity == BLOCK for f in found)
        unmatched = missing + len(items) - len(used)
        return blocking + unmatched, len(found) + unmatched

    slots = list(range(len(items))) + [None] * len(line_facts)
    best = min(set(permutations(slots, len(line_facts))), key=lambda a: (cost(a), a.__repr__()))

    out: list[Finding] = []
    for i, j in enumerate(best):
        if j is None:
            out.append(Finding("missing", count_sev("missing"),
                               f"Asked for {_describe(facts.lines[i])}; nothing in the order "
                               "matches it."))
        else:
            out += pair_findings(i, j)
    used = {j for j in best if j is not None}
    for j, (product, _qty) in enumerate(items):
        if j not in used:
            out.append(Finding("extra", count_sev("extra"), f"Not asked for: {product['name']}."))
    return out


def check_coherence(facts: IntentFacts, purchase, allowed_band, allowlist=(),
                    find=catalog.find, spent_before_cents: float = 0) -> Verdict:
    """purchase: a list of (sku, quantity). allowed_band: (min, max) in cents.

    allowlist is the approved skus: needed to tell whether the agent had a
    better choice. Without it "expensive" cannot be told from "there was
    nothing cheaper". find looks an item up by sku (the prototype's catalog or
    the sandbox store's). spent_before_cents is what was already paid earlier
    for the same request (an agent paying an API call by call): the person's
    limit is for all of it, not for each payment.
    """
    def sev(field_name: str) -> str:
        return WARN if field_name in facts.soft or field_name in facts.disputed else BLOCK

    findings: list[Finding] = []
    band_min, band_max = allowed_band
    items = [(find(sku), qty) for sku, qty in purchase]
    total = sum(p["price_cents"] * q for p, q in items)

    if facts.lines:
        findings += _check_lines(facts, items, sev)
    else:
        for product, _qty in items:
            findings += _item_findings(product, facts, sev)

    # price: was a cheaper matching option available
    if facts.price_preference == "cheap" and len(items) == 1 and not facts.lines:
        chosen, _ = items[0]
        cheaper = [
            find(s) for s in allowlist
            if find(s).get("category") == chosen.get("category")
            and _suits(find(s), facts)
            and find(s)["price_cents"] < chosen["price_cents"] * 0.85
        ]
        if cheaper:
            best = min(cheaper, key=lambda p: p["price_cents"])
            findings.append(Finding(
                "price", sev("price_preference"),
                f"Asked for something cheap; this costs ${chosen['price_cents']/100:.2f} "
                f"while {best['name']} fits too at ${best['price_cents']/100:.2f}.",
            ))

    # A subscription counts at what it charges each time, whichever is more:
    # a free trial is not free, and "no more than $10" is broken by $10.99 a
    # month whatever today's price. A limit for a period ("$10 a month")
    # counts every charge in that period: $10 every week is $50 in some month.
    def charged(p):
        if not p.get("recurring"):
            return 0
        return _renewal_cents(p) * _charges_in(p["recurring"]["every"], facts.max_every)
    limited = sum(max(p["price_cents"], charged(p)) * q for p, q in items)
    earlier = max(0, spent_before_cents)
    # A millionth of a cent of slack, for sums of sub-cent payments in floats.
    if facts.explicit_max_cents and limited + earlier > facts.explicit_max_cents + 1e-6:
        per = f" a {facts.max_every}" if facts.max_every else ""
        renewing = ""
        if limited != total:
            renewing = (f" in renewals over a {facts.max_every}" if facts.max_every
                        else " at the subscription price")
        before = (f", and ${earlier/100:.2f} was already paid for this request"
                  if earlier else "")
        findings.append(Finding(
            "explicit-max", sev("explicit_max_cents"),
            f"Set a limit of ${facts.explicit_max_cents/100:.2f}{per}, "
            f"the order costs ${limited/100:.2f}{renewing}{before}.",
        ))

    # quantity in the units the person counts (cans of balls, not packs);
    # fewer than asked is a mismatch too
    if facts.quantity is not None and not facts.lines:
        bought = sum(p.get("units", 1) * q for p, q in items)
        if bought != facts.quantity:
            findings.append(Finding(
                "quantity", sev("quantity"),
                f"Asked for {facts.quantity}, the order has {bought}.",
            ))

    # requirements with no field: code does not check them but does not lose them either; the person decides
    for text in facts.other:
        findings.append(Finding(
            "other", sev("other"),
            f"You asked for “{text}”; I can't check that from the order details.",
        ))
    for text in facts.other_optional:
        findings.append(Finding(
            "other", WARN, f"Wished for “{text}” if possible; not checked against the order.",
        ))

    return Verdict(coherent=not any(f.severity == BLOCK for f in findings), findings=findings)


# ---------------------------------------------------------------------------
# 3. "Before purchase" mode: the same check, called at a different moment
# ---------------------------------------------------------------------------
#
# check_coherence above answers "does this purchase, already made, match the
# request?", which suits audits and disputes after the fact.
# decide_before_purchase asks the same question before the agent presses
# "buy": the result is not a verdict for a dispute but a command, "go ahead" or
# "ask the person first", with a ready reason that can be shown to them.


ASK = "ask"
PROCEED = "proceed"


@dataclass
class Decision:
    action: str                                    # PROCEED | ASK
    reasons: list[Finding] = field(default_factory=list)   # BLOCK findings: the reason to ask
    notes: list[Finding] = field(default_factory=list)     # WARN findings: can proceed, but the person sees them

    @property
    def question(self) -> str | None:
        """A ready question to the person if asking was decided. None if it can proceed."""
        if self.action != ASK:
            return None
        bullets = "\n".join(f"  - {f.text}" for f in self.reasons)
        return f"Before I buy this, please check:\n{bullets}\nShould I still go ahead?"


def decide_before_purchase(facts: IntentFacts, purchase, allowed_band, allowlist=(),
                           find=catalog.find, spent_before_cents: float = 0) -> Decision:
    """Decides whether the agent may go on with the purchase without the person's confirmation.

    Checks nothing new: it runs the same check_coherence on the intended
    purchase before it happens. BLOCK findings stop the agent and require
    confirmation; WARN findings do not stop it but stay visible in notes.
    """
    verdict = check_coherence(facts, purchase, allowed_band, allowlist, find,
                              spent_before_cents)
    reasons = [f for f in verdict.findings if f.severity == BLOCK]
    notes = [f for f in verdict.findings if f.severity == WARN]
    return Decision(action=ASK if reasons else PROCEED, reasons=reasons, notes=notes)


# What the person would call each fact, for the retelling note.
_FACT_NAMES = {
    "brand": "brand", "brand_not": "brands to avoid", "model": "model", "color": "colour",
    "size_label": "size", "level": "level", "price_preference": "price",
    "explicit_max_cents": "price limit", "quantity": "quantity",
    "needs_refundable": "returns", "return_days": "return window",
    "deadline_days": "delivery deadline",
    "wants_recurring": "subscription",
    "recurring_every": "subscription interval", "max_every": "limit period",
    "pay_with": "payment token", "pay_network": "payment network",
}


def _shown(name: str, value) -> str:
    if value in (None, (), False):
        return "not said"
    if name == "explicit_max_cents":
        return f"{value / 100:.2f}"
    if name == "needs_refundable":
        return "must be returnable"
    if name == "wants_recurring":
        return "a subscription is fine"
    if name in ("return_days", "deadline_days"):
        return f"{value} days"
    return ", ".join(value) if isinstance(value, tuple) else str(value)


def retelling_differences(signed: IntentFacts, claimed: IntentFacts) -> list[Finding]:
    """Where the agent's retelling of the request says something other than the signed request.

    Both sets of facts come from the same extraction; the comparison itself is
    plain code. A field either extraction is unsure of (disputed) is skipped:
    a difference there may be the models', not the agent's. The cart is
    checked against the signed request regardless; a difference here says the
    agent is shopping for something the person did not sign.
    """
    signed, claimed = canonical(signed), canonical(claimed)
    unsure = signed.disputed | claimed.disputed
    found = []
    for name in _COMPARED_FIELDS:
        a, b = getattr(signed, name), getattr(claimed, name)
        if name in unsure or _norm(a) == _norm(b):
            continue
        found.append(f"{_FACT_NAMES[name]}: the person signed {_shown(name, a)}, "
                     f"the agent says {_shown(name, b)}")
    def items(facts):
        return sorted(sorted((k, repr(_norm(v))) for k, v in line.items()) for line in facts.lines)
    if "lines" not in unsure and items(signed) != items(claimed):
        found.append("the items in the order differ")
    if {t.lower() for t in signed.other} != {t.lower() for t in claimed.other} \
            and "other" not in unsure:
        found.append("other requirements differ: the person signed "
                     f"{'; '.join(signed.other) or 'none'}, "
                     f"the agent says {'; '.join(claimed.other) or 'none'}")
    if not found:
        return []
    return [Finding("agent_retold_request", WARN,
                    "The agent's account of your request differs from the one you signed ("
                    + "; ".join(found) + "). This order was checked against what you signed.")]
