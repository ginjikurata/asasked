"use client";

// The blocks under the chat box on the empty home page: phone, refine examples, how it works,
// account features, ideas to try and the list of checks. Pictures are drawings from Categories.tsx;
// the example cards are made up to show the checks and say so on the page.

import { useState } from "react";
import { Pic } from "@/components/Categories";

const SHELL = "mx-auto w-full max-w-[1200px] px-[var(--gutter)]";
const KICKER = "text-[12px] font-medium uppercase tracking-[0.14em] text-muted";
const H2 = "font-serif text-[30px] font-medium leading-tight tracking-[-0.01em] sm:text-[40px]";

// Scroll back to the chat box and put the cursor in it.
function toChat() {
  window.scrollTo({ top: 0, behavior: "smooth" });
  document.querySelector<HTMLTextAreaElement>("textarea[aria-label='Message']")?.focus({ preventScroll: true });
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

function PillButton({ children, onClick, href, light }: { children: React.ReactNode; onClick?: () => void; href?: string; light?: boolean }) {
  const cls = `inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-colors ${
    light ? "bg-paper text-ink hover:bg-wash" : "bg-ink text-paper hover:bg-ink/85"
  }`;
  return href ? (
    <a href={href} className={cls}>
      {children} <Arrow />
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children} <Arrow />
    </button>
  );
}

function TextLink({ children, onClick, href }: { children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls = "inline-flex items-center gap-1.5 border-b border-ink pb-0.5 text-sm font-medium";
  return href ? (
    <a href={href} className={cls}>
      {children} <Arrow />
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children} <Arrow />
    </button>
  );
}

function Verdict({ fits, text }: { fits: boolean; text: string }) {
  return fits ? (
    <p className="mt-1.5 rounded-lg bg-pass/10 px-2 py-1 text-[12px] leading-snug text-pass">
      <span className="font-semibold">Fits</span>: {text}
    </p>
  ) : (
    <p className="mt-1.5 rounded-lg bg-[#c98a12]/10 px-2 py-1 text-[12px] leading-snug text-[#9a6a0c]">
      <span className="font-semibold">Differs</span>: {text}
    </p>
  );
}

/* ── 1. On your phone ─────────────────────────────────────────── */

function Phone() {
  return (
    <div className="relative mx-auto w-[230px] rounded-[38px] border-[7px] border-ink bg-paper p-3 pt-6 shadow-[0_30px_60px_rgb(40_30_80/0.25)]">
      <span aria-hidden className="absolute left-1/2 top-2 h-1.5 w-14 -translate-x-1/2 rounded-full bg-ink" />
      <p className="text-center font-serif text-[15px] font-medium">AsAsked</p>
      <p className="mt-4 text-center font-serif text-[17px] leading-tight">Tell it what you want.</p>
      <div className="mt-3 ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-wash px-3 py-1.5 text-[11px]">
        Hiking boots, size 10, under $120
      </div>
      <div className="mt-2 rounded-xl border border-line p-2">
        <div className="flex gap-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#eef2f6] p-1">
            <Pic name="hightop" color="#7a4a26" />
          </span>
          <span className="min-w-0 text-[10px] leading-snug">
            <span className="block font-medium">Leather hiking boot</span>
            <span className="block font-semibold">$98</span>
          </span>
        </div>
        <p className="mt-1.5 rounded-md bg-pass/10 px-1.5 py-0.5 text-[9.5px] text-pass">
          <span className="font-semibold">Fits</span>: size 10 · under $120
        </p>
      </div>
      <div className="mt-2 rounded-xl border border-line p-2">
        <div className="flex gap-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#f6efe6] p-1">
            <Pic name="hightop" color="#3d5a8c" />
          </span>
          <span className="min-w-0 text-[10px] leading-snug">
            <span className="block font-medium">Waterproof trail boot</span>
            <span className="block font-semibold">$145</span>
          </span>
        </div>
        <p className="mt-1.5 rounded-md bg-[#c98a12]/10 px-1.5 py-0.5 text-[9.5px] text-[#9a6a0c]">
          <span className="font-semibold">Differs</span>: over $120
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-full border border-line py-1 pl-3 pr-1 text-[10px] text-faint">
        Ask anything
        <span className="grid size-5 place-items-center rounded-full bg-ink text-paper">↑</span>
      </div>
    </div>
  );
}

function Pocket() {
  return (
    <section className={`${SHELL} py-16 sm:py-24`} aria-labelledby="pocket">
      <div className="grid items-center gap-10 md:grid-cols-[minmax(0,85fr)_minmax(0,63fr)] md:gap-16">
        <div className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(160deg,#f4efe6,#e8e1f6_60%,#f9e3d8)] px-6 pt-12 sm:pt-16">
          <div className="translate-y-6">
            <Phone />
          </div>
        </div>
        <div>
          <p className={KICKER}>On your phone</p>
          <h2 id="pocket" className={`mt-2 ${H2}`}>
            A shopping agent in your pocket.
          </h2>
          <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-muted">
            No app to install. Open the site in your phone&apos;s browser, type what you want and get the same checked results.
          </p>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 font-mono text-sm">
            <span aria-hidden className="text-signal">●</span> lab.asasked.dev
          </p>
          <div className="mt-6">
            <PillButton onClick={toChat}>Start chatting</PillButton>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 2. Refine any search ─────────────────────────────────────── */

type Example = { title: string; price: string; pic: string; color: string; bg: string; fits: boolean; why: string };
const REFINE: { chip: string; request: string; items: Example[] }[] = [
  {
    chip: "Sneakers",
    request: "White sneakers, size 10, under $150",
    items: [
      { title: "Low-top leather sneaker", price: "$128", pic: "sneaker", color: "#f4f1ea", bg: "#eef2f6", fits: true, why: "white · size 10 · under $150" },
      { title: "Canvas court shoe", price: "$65", pic: "sneaker", color: "#9aa3ad", bg: "#f2f2f0", fits: false, why: "grey, not white" },
      { title: "High-top trainer", price: "$175", pic: "hightop", color: "#f4f1ea", bg: "#f6efe6", fits: false, why: "over $150" },
      { title: "Knit runner", price: "$110", pic: "sneaker", color: "#ffffff", bg: "#eef4ee", fits: true, why: "white · size 10 · under $150" },
      { title: "Retro trainer", price: "$140", pic: "hightop", color: "#ffffff", bg: "#f3eef6", fits: false, why: "only sizes 7–9 left" },
    ],
  },
  {
    chip: "Tents",
    request: "Tent for two people under $300",
    items: [
      { title: "Two-person dome tent", price: "$249", pic: "tent", color: "#557a52", bg: "#eef4ee", fits: true, why: "sleeps 2 · under $300" },
      { title: "Ultralight trekking tent", price: "$389", pic: "tent", color: "#d9553a", bg: "#f6efe6", fits: false, why: "over $300" },
      { title: "Pop-up beach tent", price: "$89", pic: "tent", color: "#3d8cb0", bg: "#eef2f6", fits: false, why: "a sun shelter, sleeps 0" },
      { title: "Backpacking tent 2P", price: "$279", pic: "tent", color: "#e0b93a", bg: "#f8f3e4", fits: true, why: "sleeps 2 · under $300" },
      { title: "Camp lantern", price: "$35", pic: "lantern", color: "#557a52", bg: "#f2f2f0", fits: false, why: "a lantern, not a tent" },
    ],
  },
  {
    chip: "Coffee",
    request: "Pour-over coffee kit under $80",
    items: [
      { title: "Ceramic dripper set", price: "$54", pic: "cup", color: "#b8542f", bg: "#f6efe6", fits: true, why: "pour-over · under $80" },
      { title: "Stovetop espresso pot", price: "$42", pic: "moka", color: "#8a8f96", bg: "#f2f2f0", fits: false, why: "a moka pot, not pour-over" },
      { title: "Whole bean sampler", price: "$28", pic: "beans", color: "#7a4a26", bg: "#f8f3e4", fits: false, why: "beans only, no kit" },
      { title: "Glass pour-over kit", price: "$72", pic: "cup", color: "#3d5a8c", bg: "#eef2f6", fits: true, why: "pour-over · under $80" },
      { title: "Stoneware mug pair", price: "$36", pic: "mug", color: "#c8406a", bg: "#f6eef2", fits: false, why: "mugs, not a kit" },
    ],
  },
];

function Refine({ onPick }: { onPick: (q: string) => void }) {
  const [i, setI] = useState(0);
  const r = REFINE[i];
  return (
    <section className="border-y border-line bg-wash/60 py-16 sm:py-24" aria-labelledby="refine">
      <div className={`${SHELL} text-center`}>
        <p className={KICKER}>Refine any search</p>
        <h2 id="refine" className={`mt-2 ${H2}`}>
          {r.request}
        </h2>
        <div role="tablist" aria-label="Example requests" className="mt-6 flex flex-wrap justify-center gap-2">
          {REFINE.map((x, j) => (
            <button
              key={x.chip}
              role="tab"
              aria-selected={i === j}
              type="button"
              onClick={() => setI(j)}
              className={`rounded-full border px-4 py-2 text-sm transition-colors ${
                i === j ? "border-ink bg-ink text-paper" : "border-line bg-panel text-ink hover:border-ink"
              }`}
            >
              {x.chip}
            </button>
          ))}
        </div>
      </div>
      <ul
        key={r.chip}
        className="mt-10 flex snap-x snap-mandatory scroll-px-[var(--gutter)] gap-3 overflow-x-auto px-[var(--gutter)] pb-4 after:block after:w-8 after:shrink-0 after:content-[''] [scrollbar-width:none] xl:justify-center [&::-webkit-scrollbar]:hidden"
      >
        {r.items.map((x) => (
          <li key={x.title} className="w-[210px] shrink-0 snap-start text-left">
            <div className="grid aspect-[4/5] place-items-center rounded-[18px] p-8" style={{ background: x.bg }}>
              <Pic name={x.pic} color={x.color} />
            </div>
            <p className="mt-3 truncate text-sm font-medium">{x.title}</p>
            <p className="text-sm">
              <span className="font-semibold">{x.price}</span>
              <span className="text-muted"> · Example store</span>
            </p>
            <Verdict fits={x.fits} text={x.why} />
          </li>
        ))}
      </ul>
      <div className={`${SHELL} mt-6 flex flex-col items-center gap-3 text-center`}>
        <PillButton onClick={() => onPick(r.request)}>Ask this for real</PillButton>
        <p className="meta">Made-up cards to show the checks. In the chat, products and prices come live from the stores.</p>
      </div>
    </section>
  );
}

/* ── 3. How it works (tabs) ───────────────────────────────────── */

const STEPS: { tab: string; title: string; text: string; pics: [string, string][] }[] = [
  {
    tab: "Ask",
    title: "Say it the way you would say it to a friend.",
    text: "Type what you want, with a size, colour and budget if you have them. The agent searches online stores that ship to the country you pick.",
    pics: [["sneaker", "#3d5a8c"], ["tent", "#557a52"], ["headphones", "#e0703a"], ["plant", "#d26b46"], ["record", "#e0b93a"], ["mug", "#c8406a"]],
  },
  {
    tab: "Check",
    title: "Every result comes with a verdict.",
    text: "Each card says Fits, or exactly what differs: another size, another colour, over budget. You see why, not just a list of links.",
    pics: [["hightop", "#c8553a"], ["sock", "#3d5a8c"], ["sneaker", "#f4f1ea"], ["lamp", "#e0703a"], ["keyboard", "#48484d"], ["cup", "#b8542f"]],
  },
  {
    tab: "Save",
    title: "Keep the ones you like.",
    text: "Sign in with your wallet and the agent can save a cart for later. It remembers your sizes and budget, so you do not repeat them.",
    pics: [["gift", "#c8406a"], ["candle", "#e0b93a"], ["bear", "#a86b3c"], ["cactus", "#557a52"], ["can", "#d26b46"], ["ball", "#d8e05a"]],
  },
  {
    tab: "Pay",
    title: "You pay the store. We never touch the money.",
    text: "The agent never places an order and never pays. When you are ready, you check out on the store's own site, yourself.",
    pics: [["moka", "#8a8f96"], ["beans", "#7a4a26"], ["cassette", "#67558a"], ["player", "#3a2d55"], ["bowl", "#c8553a"], ["bone", "#e0b93a"]],
  },
];
const TILE_BG = ["#eef2f6", "#f6efe6", "#eef4ee", "#f3eef6", "#f8f3e4", "#f6eef2"];

function HowItWorks() {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  return (
    <section className={`${SHELL} py-16 sm:py-24`} aria-labelledby="how">
      <div className="text-center">
        <p className={KICKER}>How it works</p>
        <h2 id="how" className={`mt-2 ${H2}`}>
          Made to check, not to sell.
        </h2>
      </div>
      <div role="tablist" aria-label="How it works" className="mx-auto mt-8 flex max-w-[640px] justify-center gap-1 border-b border-line">
        {STEPS.map((x, j) => (
          <button
            key={x.tab}
            role="tab"
            id={`how-tab-${j}`}
            aria-selected={i === j}
            aria-controls="how-panel"
            type="button"
            onClick={() => setI(j)}
            className={`-mb-px border-b-2 px-4 py-3 font-serif text-[19px] transition-colors sm:px-6 ${
              i === j ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {x.tab}
          </button>
        ))}
      </div>
      <div
        id="how-panel"
        role="tabpanel"
        aria-labelledby={`how-tab-${i}`}
        className="mt-10 grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-16"
      >
        <div key={s.tab} aria-hidden className="grid grid-cols-3 gap-3 [mask-image:linear-gradient(to_bottom,#000_75%,transparent)]">
          {[0, 1, 2].map((col) => (
            <div key={col} className={`flex flex-col gap-3 ${col === 1 ? "-mt-8" : col === 2 ? "mt-6" : ""}`}>
              {[s.pics[col], s.pics[col + 3]].map(([p, c], k) => (
                <div
                  key={k}
                  className={`grid place-items-center rounded-[16px] p-5 ${(col + k) % 2 ? "aspect-[4/5]" : "aspect-[4/6]"}`}
                  style={{ background: TILE_BG[(col * 2 + k + i) % TILE_BG.length] }}
                >
                  <Pic name={p} color={c} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div>
          <p className="font-mono text-[12px] text-faint">
            {String(i + 1).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}
          </p>
          <h3 className="mt-3 font-serif text-[28px] leading-tight sm:text-[34px]">{s.title}</h3>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-relaxed text-muted">{s.text}</p>
          <div className="mt-8">
            {i < STEPS.length - 1 ? (
              <PillButton onClick={() => setI(i + 1)}>Next: {STEPS[i + 1].tab}</PillButton>
            ) : (
              <PillButton onClick={toChat}>Start chatting</PillButton>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 4. Account features ──────────────────────────────────────── */

function SizeCard() {
  const rows: [string, string][] = [
    ["Shoes", "EU 42"],
    ["Jeans", "32 / 32"],
    ["T-shirt", "M"],
    ["Budget", "$200"],
  ];
  return (
    <div className="w-[260px] rotate-[-3deg] rounded-[18px] bg-paper p-5 shadow-[0_20px_40px_rgb(40_30_20/0.15)]">
      <p className="font-serif text-[18px]">My sizes</p>
      <dl className="mt-3 divide-y divide-line text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between py-2">
            <dt className="text-muted">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="meta mt-2">Tied to your wallet</p>
    </div>
  );
}

function AgentCard() {
  const rows: [string, boolean][] = [
    ["Search stores", true],
    ["Read your sizes", true],
    ["Save a cart", true],
    ["Pay or place an order", false],
  ];
  return (
    <div className="w-[270px] rotate-[2deg] rounded-[18px] bg-ink p-5 text-paper shadow-[0_20px_40px_rgb(20_20_30/0.25)]">
      <p className="font-mono text-[12px] text-paper/60">Your agent can</p>
      <ul className="mt-3 space-y-2 text-sm">
        {rows.map(([k, ok]) => (
          <li key={k} className="flex items-center justify-between gap-3">
            <span className={ok ? "" : "text-paper/60 line-through"}>{k}</span>
            <span className={`grid size-5 place-items-center rounded-full text-[11px] ${ok ? "bg-pass text-paper" : "bg-signal text-paper"}`}>
              {ok ? "✓" : "✕"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Features() {
  return (
    <section className={`${SHELL} pb-16 sm:pb-24`} aria-label="Account features">
      <div className="grid gap-10 md:grid-cols-2 md:gap-6">
        <article>
          <div aria-hidden className="grid aspect-[4/3] place-items-center rounded-[24px] bg-[#f1ece3]">
            <SizeCard />
          </div>
          <h3 className="mt-6 font-serif text-[26px] leading-tight">Your size card.</h3>
          <p className="mt-3 max-w-[48ch] text-[15px] leading-relaxed text-muted">
            Save your sizes and budget once. The agent reads them when you allow it, so every search starts from what fits
            you.
          </p>
          <div className="mt-5">
            <TextLink href="/account">Open your account</TextLink>
          </div>
        </article>
        <article>
          <div aria-hidden className="grid aspect-[4/3] place-items-center rounded-[24px] bg-[#e7e9f3]">
            <AgentCard />
          </div>
          <h3 className="mt-6 font-serif text-[26px] leading-tight">Bring your own agent.</h3>
          <p className="mt-3 max-w-[48ch] text-[15px] leading-relaxed text-muted">
            Give Claude, ChatGPT or another agent the same search and checks. It can read your sizes if you allow it. It still
            cannot pay.
          </p>
          <div className="mt-5">
            <TextLink href="/account">Set it up</TextLink>
          </div>
        </article>
      </div>
    </section>
  );
}

/* ── 5. Try asking ────────────────────────────────────────────── */

const TRY: { kicker: string; ask: string; pic: string; color: string; bg: string }[] = [
  { kicker: "By size", ask: "Running shoes in size 11, wide fit", pic: "sneaker", color: "#e0703a", bg: "#f6efe6" },
  { kicker: "By budget", ask: "A desk lamp under $40", pic: "lamp", color: "#3d5a8c", bg: "#eef2f6" },
  { kicker: "By colour", ask: "A green ceramic pot for a big plant", pic: "plant", color: "#557a52", bg: "#eef4ee" },
];

function TryAsking({ onPick }: { onPick: (q: string) => void }) {
  const big = "Everything for a weekend camping trip for two, under $400";
  return (
    <section className={`${SHELL} py-16 sm:py-24`} aria-labelledby="try">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 id="try" className={H2}>
            Try asking.
          </h2>
          <p className="mt-2 text-[17px] text-muted">Requests that show what the checks can do.</p>
        </div>
        <PillButton onClick={toChat}>Start chatting</PillButton>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:gap-10">
        <button type="button" onClick={() => onPick(big)} className="group text-left">
          <span
            aria-hidden
            className="relative flex aspect-[16/11] items-end justify-center gap-2 overflow-hidden rounded-[24px] bg-[linear-gradient(180deg,#9fc3d8,#e8d6b8_70%,#d7c49d)] px-8 pb-6"
          >
            <span className="absolute left-[12%] top-[14%] size-16 rounded-full bg-[#ffe9a8]" />
            <span className="w-[22%] transition-transform duration-300 group-hover:-translate-y-1">
              <Pic name="lantern" color="#557a52" />
            </span>
            <span className="w-[44%] transition-transform duration-300 group-hover:-translate-y-1.5">
              <Pic name="tent" color="#d9553a" />
            </span>
            <span className="w-[22%] transition-transform duration-300 group-hover:-translate-y-1">
              <Pic name="mug" color="#3d5a8c" />
            </span>
          </span>
          <span className={`mt-5 flex items-center gap-2 ${KICKER}`}>
            <span aria-hidden className="text-signal">✦</span> By occasion
          </span>
          <span className="mt-2 block font-serif text-[26px] leading-tight group-hover:underline sm:text-[30px]">{big}</span>
          <span className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-[0.12em]">
            Ask this <Arrow />
          </span>
        </button>
        <ul className="divide-y divide-line">
          {TRY.map((t) => (
            <li key={t.ask}>
              <button type="button" onClick={() => onPick(t.ask)} className="group flex w-full items-center gap-5 py-5 text-left first:pt-0">
                <span aria-hidden className="grid aspect-[4/5] w-24 shrink-0 place-items-center rounded-[14px] p-3" style={{ background: t.bg }}>
                  <Pic name={t.pic} color={t.color} />
                </span>
                <span className="min-w-0">
                  <span className={`block ${KICKER}`}>{t.kicker}</span>
                  <span className="mt-1.5 block font-serif text-[20px] leading-snug group-hover:underline">{t.ask}</span>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    Ask this <Arrow />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── 6. What it checks (moving line) ──────────────────────────── */

const CHECKS = [
  "Size",
  "Colour",
  "Budget",
  "Ships to your country",
  "Price and old price",
  "Rating and reviews",
  "Who really sells it",
  "Card payment at the store",
];

function Checks() {
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-8 pr-8">
      {CHECKS.map((c) => (
        <li key={c} className="flex items-center gap-8 whitespace-nowrap font-serif text-[22px] text-muted">
          {c}
          <span aria-hidden className="text-[10px] text-signal">
            ●
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="py-12 sm:py-16" aria-labelledby="checks">
      <h2 id="checks" className="px-[var(--gutter)] text-center font-serif text-[24px] sm:text-[28px]">
        What it looks at on every result.
      </h2>
      <div className="mt-8 flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_10%,#000_90%,transparent)]">
        <div className="flex motion-safe:animate-[marquee_45s_linear_infinite]">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </section>
  );
}

export function Landing({ onPick }: { onPick: (q: string) => void }) {
  return (
    <>
      <Pocket />
      <Refine onPick={onPick} />
      <HowItWorks />
      <Features />
      <TryAsking onPick={onPick} />
      <Checks />
    </>
  );
}
