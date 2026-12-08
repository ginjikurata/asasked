"use client";

import { useEffect, useRef, useState } from "react";
import { onWalletChange } from "@/lib/wallet";
import { DEFAULT_SHIP_TO, getShipTo, onShipToChange } from "@/lib/shipTo";
import { Categories } from "@/components/Categories";
import { Landing } from "@/components/Landing";
import { TestPay } from "@/components/TestPay";

// Our own agent chat. The page only shows what /api/chat says; the server runs the same tools and
// guard as outside agents. The chat has no tool to place an order or pay — that stays on /account.

type Card = {
  n: number;
  title: string;
  url: string;
  store: string;
  price: number | null;
  currency: string | null;
  from?: boolean;
  was?: number;
  rating?: number;
  reviews?: number;
  pay?: "card";
  buy?: string;
  fits: boolean | null;
  good: string[];
  bad: string[];
};
// failed: no real answer came (network, timeout, server error); the page offers to send it again.
// payment: a devnet test payment the chat prepared; the page shows the signing step for the person's own wallet.
// buy: a cart the chat prepared and the guard passed; the person may press "Buy" for a test purchase (test network).
type Buy = { order: string; total: string | number; currency: string };
type Msg = { role: "user" | "assistant"; content: string; cards?: Card[]; failed?: boolean; payment?: { id: string }; buy?: Buy };
type State = { request?: string; results?: string[]; shown?: number; source?: "shopify" };

const KEY = "asasked-chat";
// The server stops a turn after ~30 s (plus a backup model); past this the page gives up and offers a retry.
const WAIT_MS = 75_000;
const EXAMPLES = ["black patent shoes size 42 under $500", "inflatable tent", "which stores can you search?"];

const money = (p: number | null, c: string | null) =>
  typeof p !== "number" ? "Price on the store's site" : c && c !== "USD" ? `${p} ${c}` : `$${p}`;

// Links in replies: our own pages open here, store pages in a new tab.
function Text({ s }: { s: string }) {
  const parts = s.split(/(https?:\/\/[^\s,]+[^\s,.])/g);
  return (
    <>
      {parts.map((x, i) => {
        if (!/^https?:\/\//.test(x)) return <span key={i}>{x}</span>;
        let href = x;
        let own = false;
        try {
          const u = new URL(x);
          own = u.origin === location.origin || u.hostname === "lab.asasked.dev";
          if (own) href = u.pathname + u.search + u.hash;
        } catch {}
        return (
          <a key={i} href={href} className="link break-all" {...(own ? {} : { target: "_blank", rel: "nofollow noopener noreferrer" })}>
            {own ? href : x}
          </a>
        );
      })}
    </>
  );
}

function ResultCard({ c }: { c: Card }) {
  return (
    <li className="min-w-0 rounded-2xl border border-line bg-panel p-4 shadow-[0_1px_2px_rgb(0_0_0/0.03)]">
      <div className="flex items-start gap-3">
        <span className="meta mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-line text-[11px]">{c.n}</span>
        <div className="min-w-0 flex-1">
          <a href={c.url} target="_blank" rel="nofollow noopener noreferrer" className="line-clamp-2 text-sm font-medium leading-snug hover:underline">
            {c.title}
          </a>
          <p className="mt-0.5 text-sm">
            <span className="font-semibold">
              {c.from && typeof c.price === "number" ? "from " : ""}
              {money(c.price, c.currency)}
            </span>
            {typeof c.was === "number" && <span className="ml-1 text-muted line-through">{money(c.was, c.currency)}</span>}
            <span className="text-muted"> · {c.store}</span>
          </p>
          {(typeof c.rating === "number" || c.pay === "card") && (
            <p className="meta mt-0.5 text-[12px] text-muted">
              {typeof c.rating === "number" && `★ ${c.rating.toFixed(1)}${typeof c.reviews === "number" ? ` (${c.reviews})` : ""}`}
              {typeof c.rating === "number" && c.pay === "card" && " · "}
              {c.pay === "card" && "Card payment on the store's site"}
            </p>
          )}
          {c.buy && /^https:\/\//.test(c.buy) && (
            <a
              href={c.buy}
              target="_blank"
              rel="nofollow noopener noreferrer"
              className="mt-3 inline-flex items-center rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-medium text-paper hover:bg-ink/85"
            >
              Checkout at {c.store.split(" · ").pop()} ↗
            </a>
          )}
          {c.fits === true && (
            <p className="mt-1.5 rounded-lg bg-pass/10 px-2 py-1 text-[12px] leading-snug text-pass">
              <span className="font-semibold">Fits</span>
              {c.good.length ? `: ${c.good.join(" · ")}` : ""}
            </p>
          )}
          {c.fits === false && (
            <p className="mt-1.5 rounded-lg bg-[#c98a12]/10 px-2 py-1 text-[12px] leading-snug text-[#9a6a0c]">
              <span className="font-semibold">Differs</span>: {c.bad.join(" · ")}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

// After 10 s "Looking…" becomes a note with a stopwatch, so a slow model doesn't look like a hang.
function Waiting() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <li className="flex items-center gap-2.5 self-start rounded-full border border-line bg-panel px-4 py-2 text-[14px] text-muted" aria-live="polite">
      <span aria-hidden className="relative flex size-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-signal/60" />
        <span className="relative size-2 rounded-full bg-signal" />
      </span>
      {sec < 8 ? "Searching the stores…" : `Still searching, this can take up to a minute · ${sec} s`}
    </li>
  );
}

// "home": the landing page. Its blocks always stay; a question opens a fresh conversation on /chat.
// "chat": the conversation itself, on its own address, so Back returns to the full home page.
export function Chat({ mode = "chat" }: { mode?: "home" | "chat" }) {
  const home = mode === "home";
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [state, setState] = useState<State>({});
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<string | null | undefined>(undefined);
  const [shipTo, setShipTo] = useState(DEFAULT_SHIP_TO);
  const [past, setPast] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const sending = useRef(false);

  // The country is picked in the header (ShipToPicker); the chat sends it with each message.
  useEffect(() => {
    setShipTo(getShipTo());
    return onShipToChange(setShipTo);
  }, []);

  useEffect(() => {
    // The conversation lives only in this tab; nothing is kept on the server.
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (home) setPast(Array.isArray(saved?.msgs) && saved.msgs.length > 0);
      else if (Array.isArray(saved?.msgs) && saved.msgs.length) {
        const st: State = saved.state ?? {};
        setState(st);
        // The tab was reloaded or left while an answer was on its way: that answer is lost, so ask again.
        if (saved.msgs.at(-1)?.role === "user") send(saved.msgs, st, getShipTo());
        else setMsgs(saved.msgs);
      }
    } catch {}
    // Ask again whenever the wallet button signs in or out, so this line never lags the header.
    const check = () =>
      fetch("/api/me", { credentials: "same-origin", cache: "no-store" })
        .then((r) => r.json())
        .then((j) => setMe(j?.address ?? null))
        .catch(() => setMe(null));
    check();
    return onWalletChange(check);
  }, []);

  useEffect(() => {
    if (home) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ msgs: msgs.slice(-30), state }));
    } catch {}
    if (msgs.length) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, state]);

  // next ends with the person's message. Failed replies are not sent back to the model.
  async function send(next: Msg[], st: State, country: string) {
    if (sending.current) return;
    sending.current = true;
    setMsgs(next);
    setBusy(true);
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), WAIT_MS);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next.filter((m) => !m.failed).map(({ role, content }) => ({ role, content })), state: st, country }),
        signal: stop.signal,
      });
      const j = await r.json().catch(() => null);
      if (r.ok && typeof j?.reply === "string") {
        setMsgs([
          ...next,
          {
            role: "assistant",
            content: j.reply,
            cards: j.cards ?? [],
            ...(typeof j.payment?.id === "string" ? { payment: { id: j.payment.id } } : {}),
            ...(typeof j.buy?.order === "string" ? { buy: { order: j.buy.order, total: j.buy.total, currency: String(j.buy.currency ?? "") } } : {}),
          },
        ]);
        if (j.state) setState(j.state);
      } else {
        const reply =
          r.status === 429 ? "Too many messages in a minute. Wait a little and send it again." : (j?.error ?? "Something went wrong on our side.");
        setMsgs([...next, { role: "assistant", content: reply, failed: true }]);
      }
    } catch {
      setMsgs([
        ...next,
        {
          role: "assistant",
          content: stop.signal.aborted ? "No answer came in time." : "Could not reach the server. Check your connection.",
          failed: true,
        },
      ]);
    } finally {
      clearTimeout(timer);
      sending.current = false;
      setBusy(false);
    }
  }

  function ask(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    if (home) {
      // Start a new conversation on /chat; that page sees the waiting question and sends it.
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ msgs: [{ role: "user", content }], state: {} }));
      } catch {}
      location.href = "/chat";
      return;
    }
    setQ("");
    send([...msgs, { role: "user", content }], state, shipTo);
  }

  // Drop the failed reply and send the same message again.
  function retry() {
    if (busy || msgs.at(-1)?.failed !== true) return;
    send(msgs.slice(0, -1), state, shipTo);
  }

  function clear() {
    setMsgs([]);
    setState({});
    window.scrollTo({ top: 0 });
  }

  const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
  const empty = home || msgs.length === 0;

  const signIn = (
    <p className="meta flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
      {empty && (
        <>
          <span>Never orders or pays for you</span>
          <span aria-hidden className="text-faint">·</span>
        </>
      )}
      <span className="flex items-center gap-1.5">
        <span aria-hidden className={me ? "text-pass" : "text-faint"}>
          ●
        </span>
        {me === undefined ? "Checking sign-in…" : me ? `Signed in as ${short(me)}` : empty ? "Not signed in" : "Not signed in: search and details only"}
      </span>
      {!me && me !== undefined && (
        <a href="/account" className="link -my-2.5 py-2.5 text-ink">
          Sign in with your wallet
        </a>
      )}
    </p>
  );

  const box = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        ask(q);
      }}
      className="relative"
    >
      {empty && <div aria-hidden className="glow absolute inset-x-0 -inset-y-16 -z-10 sm:-inset-x-24" />}
      <div className="rounded-[20px] border border-line bg-panel shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_40px_rgb(70_50_140/0.08)] transition-colors focus-within:border-[#cfc9bd]">
        <textarea
          aria-label="Message"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              ask(q);
            }
          }}
          rows={empty ? 3 : 1}
          maxLength={500}
          placeholder={empty ? "Black loafers, size 42, under $500" : "Save 1, details 2, show more…"}
          enterKeyHint="send"
          className={`block max-h-48 w-full resize-none ${empty ? "min-h-24" : ""} bg-transparent px-5 pt-4 pb-2 font-serif text-[19px] leading-snug text-ink outline-none [field-sizing:content] placeholder:text-faint`}
        />
        <div className="flex items-center gap-2 px-3 pb-3 pt-1">
          {!empty && (
            <button type="button" onClick={clear} className="rounded-full px-2.5 py-1.5 text-[13px] text-muted hover:bg-wash hover:text-ink">
              New chat
            </button>
          )}
          <button
            type="submit"
            aria-label="Send"
            disabled={!q.trim() || busy}
            className="ml-auto grid size-9 shrink-0 place-items-center rounded-full bg-ink text-paper transition-colors disabled:bg-wash disabled:text-faint"
          >
            <svg viewBox="0 0 16 16" className="size-4" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 13V3M4 7l4-4 4 4" />
            </svg>
          </button>
        </div>
      </div>
    </form>
  );

  if (empty)
    return (
      <>
      <section className="column isolate flex min-h-[calc(88svh-4rem)] flex-col justify-center pb-12 pt-10">
        <h1 className="text-balance text-center font-serif text-[40px] font-medium leading-[1.08] tracking-[-0.02em] sm:text-[56px]">
          Tell it what you want.
          <br />
          It checks the shops for you.
        </h1>
        <div className="mt-10 sm:mt-14">{box}</div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {EXAMPLES.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => ask(e)}
              className="rounded-full border border-line bg-panel px-4 py-2 text-sm text-ink transition-colors hover:border-ink"
            >
              {e}
            </button>
          ))}
        </div>
        <div className="mt-8">{signIn}</div>
        {home && past && (
          <p className="mt-4 text-center text-sm">
            <a href="/chat" className="link">
              Continue your last chat →
            </a>
          </p>
        )}
        {!home && (
          <p className="mt-4 text-center text-sm">
            <a href="/" className="link text-muted">
              ← Back to home
            </a>
          </p>
        )}
      </section>
      {home && <Categories onPick={ask} />}
      {home && <Landing onPick={ask} />}
      </>
    );

  return (
    <section className="column isolate flex min-h-[calc(100svh-4rem)] flex-col pt-6">
      <p className="mb-6 text-sm">
        <a href="/" className="link text-muted">
          ← Back to home
        </a>
      </p>
      <ol aria-live="polite" className="flex flex-1 flex-col gap-6 pb-4">
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <li key={i} className="max-w-[85%] self-end whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-wash px-4 py-2.5 text-[15px]">
              {m.content}
            </li>
          ) : (
            <li key={i} className="min-w-0 max-w-full self-start">
              <p className={`whitespace-pre-wrap break-words text-[15px] leading-relaxed ${m.failed ? "text-signal-ink" : ""}`}>
                <Text s={m.content} />
              </p>
              {m.failed && i === msgs.length - 1 && !busy && (
                <button
                  type="button"
                  onClick={retry}
                  className="mt-2 rounded-full border border-line bg-panel px-4 py-1.5 text-sm text-ink transition-colors hover:border-ink"
                >
                  Send again
                </button>
              )}
              {m.buy && !m.payment && (
                <BuyButton
                  buy={m.buy}
                  onPayment={(id) => setMsgs((all) => all.map((x, k) => (k === i ? { ...x, payment: { id } } : x)))}
                />
              )}
              {m.payment && <TestPay paymentId={m.payment.id} className="mt-3 max-w-md text-sm " />}
              {m.cards && m.cards.length > 0 && (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {m.cards.map((c) => (
                    <ResultCard key={`${i}-${c.n}`} c={c} />
                  ))}
                </ul>
              )}
            </li>
          ),
        )}
        {busy && <Waiting />}
      </ol>
      <div ref={end} />
      <div className="sticky bottom-0 z-10 -mx-2 bg-gradient-to-t from-paper from-70% to-transparent px-2 pb-4 pt-8">
        {box}
        <div className="mt-2">{signIn}</div>
      </div>
    </section>
  );
}

// "Buy for …": a test purchase of the cart the chat prepared, on Solana devnet: 1 test USDC to a test
// address (not the store; no store order is placed). Only this click makes the request; the model can't.
const CUR: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };
function BuyButton({ buy, onPayment }: { buy: Buy; onPayment: (id: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const price = CUR[buy.currency] ? `${CUR[buy.currency]}${buy.total}` : `${buy.total} ${buy.currency}`.trim();
  async function go() {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/orders/${encodeURIComponent(buy.order)}/testbuy`, { method: "POST", credentials: "same-origin" });
      const j = await r.json().catch(() => null);
      if (r.ok && typeof j?.payment?.id === "string") onPayment(j.payment.id);
      else setErr(j?.error ?? "Something went wrong. Try again.");
    } catch {
      setErr("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 max-w-md text-sm">
      <button type="button" onClick={go} disabled={busy} className="h-10 rounded-full bg-ink px-4 text-sm text-paper hover:bg-ink/85 disabled:opacity-50">
        {busy ? "Preparing…" : `Buy for ${price} (test: 1 USDC)`}
      </button>
      <p className="mt-1 text-muted">
        A test run: you pay 1 test USDC on Solana devnet to a test address, not the cart total. The store is not paid and no order is placed. You sign in your own wallet.
      </p>
      {err && <p className="mt-1 text-signal-ink">{err}</p>}
    </div>
  );
}
