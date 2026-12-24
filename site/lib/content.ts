// Site content in one place. Facts only, each one checkable against the repository;
// anything not known yet stays null and renders as a visible placeholder.

export const SITE_URL = "https://asasked.dev";

/** Whether search engines may index the site (layout.tsx, robots.ts). Public since 31 October 2026. */
export const LAUNCHED = true;

export const GITHUB_URL = "https://github.com/ginjikurata/asasked";

/** The package on PyPI and its current release; the version is the one in pyproject.toml. */
export const VERSION = "0.1.16";
export const PYPI_URL = "https://pypi.org/project/asasked/";
export const RELEASE_URL = `${GITHUB_URL}/releases/tag/v${VERSION}`;

export const CONCORD_URL = "https://concord.solutions";
/** AsAsked Lab: shops that take crypto, with the guard on every cart. */
export const LAB_URL = "https://lab.asasked.dev";

export const VI_URL = "https://github.com/agent-intent/verifiable-intent";

export const NAV = [
  { href: "/#try", label: "Try it" },
  { href: "/#benchmark", label: "Benchmark" },
  { href: "/install", label: "Install" },
  { href: "/spec", label: "Spec" },
  { href: "/docs", label: "Docs" },
  { href: "/dataset", label: "Dataset" },
  { href: "/about", label: "About" },
  { href: "/token", label: "Token" },
] as const;

/**
 * The $ASASKED token on pump.fun (/token). `launched` switches the wording to the past
 * tense; `address` stays null until it is known, and the pump.fun and DEX
 * Screener links are built from it. `x` and `telegram` are the project's X account and Telegram group, null until known.
 * `spending` lists where creator fees go, in the owner's own words, with `paid` once an item is paid for (shown underlined); `reports` are the monthly reports.
 */
export const TOKEN = {
  name: "AsAsked",
  ticker: "ASASKED",
  launched: true,
  address: "BPrLWAsozpkAQ4HTE8k2MdK3YNjBYyo38ruSCcENpump" as string | null,
  x: "https://x.com/asaskedconcord" as string | null,
  telegram: "https://t.me/asasked" as string | null,
  spending: [
    { text: "AI model costs: benchmark runs with more agents and the live “Try it” demo on this site." },
    { text: "The server and the domain for asasked.dev." },
    { text: "A paid DEX Screener profile for $ASASKED, so its page shows the real logo, links and description.", paid: "Done: paid from creator fees on 3 November 2026." },
    { text: "The verified checkmark for the AsAsked account on X, so people can tell it from fakes.", paid: "Done: bought on 3 November 2026 with the owner's own money, paid back to him from creator fees later in November." },
    { text: "Development time on the guard, the sandbox store and the benchmark." },
    { text: "Building our own AI agents that help us develop AsAsked." },
    { text: "Paying a second person to label and check dataset tasks, so the labels do not rest on one reviewer." },
    { text: "Bug bounties for verified guard failures, under rules we publish before the first payout." },
    { text: "Buying back $ASASKED with part of the creator fees and burning it on chain, which lowers the total supply. Each burn goes into the monthly report with its transaction. It is not a promise of a price." },
    { text: "Later, after at least two months of buyback and burn, once the burned tokens add up to 2% of the total supply: testing the guard ourselves on real purchases, made by AI agents in real online stores, not only in the sandbox. Until then it has no share of the fees." },
  ] as { text: string; paid?: string }[],
  /** How creator fees are split, in percent; approved by the owner on 4 November 2026. Must add up to 100. */
  split: [
    { pct: 30, what: "Development time" },
    { pct: 25, what: "AI models" },
    { pct: 10, what: "A second dataset reviewer" },
    { pct: 10, what: "Our own development agents" },
    { pct: 10, what: "Bug bounties for verified guard failures" },
    { pct: 10, what: "Buying back and burning $ASASKED" },
    { pct: 5, what: "The server and the domain" },
  ],
  reports: [
    {
      month: "2 November – 1 December 2026",
      text: "Creator fees claimed: 7.241977 SOL in 16 claims, $607 at the SOL price at the time of each claim. Spent: the DEX Screener profile, 3.26 SOL ($301, 49.5%); 9 buybacks, 1.05 SOL ($83, 13.7%): 8 of them burned in 7 burns, 10,621,745 $ASASKED, 53.1% of the 20,000,000 goal, and 1,118,628 bought on 1 December wait for the next burn; hosting $30, API access for AI agents about $30 and the X checkmark $15 (the owner paid for it with his own money on 3 November and was paid back), covered from fees through an exchange account ($75, 12.4%; about $14 went to exchange fees or is left there); the Claude subscription for development, $33 (5.4%); withdrawn by the owner, $83 (13.7%). Network fees for the launch and failed transactions: $2.5. Left in the fee wallet on 1 December: 0.271 SOL. The approved split was not followed this month: the DEX Screener profile, which is not in the split, took half of the fees, and nothing went to a second dataset reviewer or bug bounties yet. Every transaction is on chain from the fee wallet Cf3nmCGCHbshJzS7J8xHzxHyAMxKbTEG5o14e4zB7d6b.",
    },
  ] as { month: string; text: string }[],
  /** Total supply on chain at launch (getTokenSupply, 4 November 2026: 999,999,994.42 — pump.fun's 1,000,000,000 less ~5.58 burned by someone else). */
  supply: 1_000_000_000,
  /** Buyback-and-burn goal: 2% of the supply, burned from creator fees. The launcher's 353,134 tokens on the incinerator address do not count. */
  burnTarget: 20_000_000,
  /** Buybacks paid from creator fees and burned with the token program's burn instruction (the supply on chain goes down). */
  burns: [
    {
      date: "4 November 2026",
      amount: 477_122.446398,
      buyTx: "37ygb1qYfwiXDB8CuuFBgYdNNwpq2rfqEW3JCy1pwiAM9x8xL49ozdqvY2HBmMh63CpAqD2uJ64nsBJfJT1XU56y",
      burnTx: "5NozHmoep28AzjauSTnKRzFhr3gxrG13hRqz6EyWffaE4AHdh4ntKrYUmqKv1NAqzALUipzAP7EUbqkUzfxRLaGc",
    },
    {
      date: "5 November 2026",
      amount: 1_001_164.320074,
      buyTx: "2JCZWqyzkkNa9TQTVyTdsv6EcP4nsqZZk51eKfauGMNFZBJgjBgjiT45cS57fakjxFCx5oiBoWm4KMt5ydjNShun",
      burnTx: "5FmbHEjhRHSkYqzWBcFeU7RPizSTW4nLSYJanTvJUCmcorTE83rJkNqAapWKJGzDW1YTsZAY4F7xaybC8EPFq76t",
    },
    {
      date: "6 November 2026",
      amount: 777_277.383961,
      buyTx: "38FxXF3245yT2FoXGkr14548GLn9GXmr9CCq1usmzizi6SpjYpiKbMoTcJpSZrNPMFgkx1xUEmCdMDo5htESD8pT",
      burnTx: "4QQL9q8ddCZ1vDvfyyjJyiHjKGQKh47LkicGrm3tWAfwE6V8WTStpyoqef7CboL3iEcAL4BucVuPpFzgBKf92iQc",
    },
    {
      date: "6 November 2026",
      amount: 583_621.435362,
      buyTx: "4uCpHAFBb3EEJroL3a9zRwo5W9AgGJJNpNmiN5paTc7d7qkQeyhLNzFoZrymNNgyZCbs8HHDuB51tKkKJxs3mSTR",
      burnTx: "3rG5Hp6Nfy3Wy3hHG5rAD6EHujCNwoqmCjrTQFig6Vs2tyNe2PUe5WzSVaLJGV35waobzm9t6BVZtTRWNy4dgfTK",
    },
    {
      date: "7 November 2026",
      amount: 2_021_368.762062,
      buyTx: "58e38pygRtVakmjWeaSN48rdYwAWkQptkaKepAXDVpMYcfnWpDhRxDDKf2qmzNnBRWGvWivPmJ2GaNEBWiMetAAv",
      burnTx: "2hKaSQprrBETvNDyq6Bgp18hTVERcHgjHnqxBco9mupuWacXTFBpKav46zed9nzwy48HE1HQgvPGM1NDUw1nKfY4",
    },
    {
      date: "29 November 2026",
      amount: 2_143_621.915869,
      buyTx: "29kKbgz9hjDNALNXrUpTD8mhBHUufDN8M3sEqV6aR7P63ds96EXJy21d6jdUwmw9BXt536EqxatVczeVJWCEsjNT",
      burnTx: "3Sfsh3CPhJvsbDPpVDbEE5fPDeYQQMavp9cMQg3Mc8nG59SXRgNxd8y784c9bJL7RtZLsvKLcAmtjQYJxFhwbXmh",
    },
    {
      date: "1 December 2026",
      amount: 3_617_568.795206,
      // two buybacks (2,416,323.757026 + 1,201,245.03818), burned in one transaction
      buyTx: [
        "P9nRjx8z4F9jADbrpxMNNNrvBa2ehynXsw1DmrfH561jwKJRQYazuaMc3NdS5jQRpo6A8SwMkezU4hBG3Yth67k",
        "2fV4nYfUfohXTKNjj4Smwh4xXL7UW9D7spCzYsCQhqWfbgRiH6mKYq7zPZZw7qyuVUdgyZVa292YDpgp1AvCzuDC",
      ],
      burnTx: "5hhrieaDxz3B9g8LP9BWcA68G4AX2towoATZfUbaxn8vtaEvNt85cUVTrpjoux5prVVYBjfdjQCjXbub784pQzpq",
    },
    {
      date: "4 December 2026",
      amount: 1_621_468.20199,
      // six buybacks: 1,118,628.079615 on 1 December, five of about 100,000 on 2 December; burned in one transaction
      buyTx: [
        "4fgtcvRepYdq6nhdXHz69HHAN1vqdtdsdtQ5PfKTg5vWzNnGGcAZraxVV4cqPNuJLQE8y5Yo5FDCZMUwg2Ti5Y3G",
        "ivSrzKuuypT8jfHHL7Wyk2kwDZGrxoiVSZme5gkRjU41ykdq2QVFLx633gM26oCmzWmDWRkGbubmAdBSU3uwBwt",
        "EVGU5nB3s3NC7wDiqJ85yfZJtQAUzbWqy81KEtH7uoqAMZVi9u24veFVfkcgbpLdEfd3RwaHiPXFKqffjxaSqo7",
        "3rPmw8T7KWqkrDce8LHXiTpKfKrwuqG32KN6LLBBhqcmFkuosqWh6QnoniNJobUz3WuVNL32FwXKtfvSHd3AwbXz",
        "4tW9dEfz7m6uJFPjFRwE2MSU6mqUfMwgA8Hk8uWxmP4YFRtsdmNKJ2BAbydPTKgbronEUZkhz2nEx3qxU1q28jc",
        "3564XUnVy9xEExuRRvdewBCq1CMQBWDBFJg3poN15sHP1EBHaDa8B8gAA5UfwAuQLfjEuZLY2kdY6bLdxiGhgPhd",
      ],
      burnTx: "2fEETBFzgLoWKexzXsm1e8NyiRJ594Yc8S8PrfGhxV6F9kXPuYs2SRZL45s5GJka3ZnKSvpr3UHA1RBE9P1DG4e",
    },
    {
      date: "8 December 2026",
      amount: 3_428_252.428787,
      buyTx: [],
      burnTx: "5boAZ57tctWPMJt3KXMKShZiyDcFJDPUtkSvVpCC23TkxkFwhYMMBpaam38jikYuPMZ3CF5ZQWevYJMcXnD9aAsC",
    },
    {
      date: "14 December 2026",
      amount: 2_536_885.955359,
      buyTx: [],
      burnTx: "4t3Nfg7qVphg7Tch9EPkP3nDoCYHa1WmrAWb6bqRgzS1t2xh1v9oBTNVDvwN3fpXVfZRDynt1A4q9i9SMNhorxC3",
    },
    {
      date: "17 December 2026",
      amount: 1_091_145.436936,
      buyTx: [],
      burnTx: "wjosKSx4F5Sy99DsN82rxvvdgSsFmFDubpTk6UZPJGmvVbvHuEztxWJ67mSoaWugqiFzkSy2CsmxEZnPXxkPZRM",
    },
    {
      date: "22 December 2026",
      amount: 1_198_827.743119,
      buyTx: [],
      burnTx: "3oP8yGiEnj8Mq5BLQJuGEDWW2E1ZdHw1V2dgcyNhbMjquzBzKtTsN4XXA2zd9eztfguvEmTa6okpEHGJbuTXrZyH",
    },
  ] as { date: string; amount: number; buyTx: string | string[]; burnTx: string }[],
};

/** Status line in the header: facts about the last benchmark run. */
export const STATUS = `guard v${VERSION} · benchmark runs 31 Oct – 5 Nov 2026 · 6 agents`;

/** Constraint types Verifiable Intent v0.1 defines, and what each can express. */
export const VI_CONSTRAINTS = [
  { name: "AllowedMerchant / AllowedPayee", expresses: "who may be paid" },
  { name: "CheckoutLineItems", expresses: "which SKUs, how many" },
  { name: "PaymentAmount / PaymentBudget", expresses: "how much" },
  { name: "PaymentRecurrence / AgentRecurrence", expresses: "how often" },
  { name: "Reference", expresses: "linkage" },
] as const;

export const UNSAID = ["in black", "size 42", "returnable if it doesn't fit", "here by Saturday", "nothing from HEAD"];

export const GUARD_STEPS = [
  {
    n: "01",
    title: "Extract",
    body:
      "A model turns the person's words into facts: brand, colour, size, budget, deadline, returns. One model works; two are safer, " +
      "because a fact they disagree on becomes visible. A disputed fact can only warn, never block — except a deadline, a price limit " +
      "or an item the order lacks, which models miss far more often than they invent. " +
      "A requirement no field holds (\"gluten-free\") is kept in the person's words and asked about, not dropped.",
  },
  {
    n: "02",
    title: "Decide",
    body:
      "Plain deterministic code compares those facts with the cart. No model in this step, so every decision can be checked by hand, " +
      "and the same inputs always give the same answer.",
  },
  {
    n: "03",
    title: "Proceed or ask",
    body:
      "Either the cart matches and payment goes ahead, or the agent gets the reasons and a ready question for the person. " +
      "If the request cannot be checked, the guard asks: it fails closed.",
  },
] as const;

export const STORE = {
  products: 456,
  merchants: 4,
  tasks: 200,
  templates: 13,
  hidden: 100,
  /** Dataset v2: templates where strong models made mistakes in a pilot; the open half is data/tasks_v2.jsonl. */
  v2Open: 50,
  v2Templates: 7,
} as const;

/**
 * Benchmark results, the same figures as README.md ("Results: with and without the guard").
 * One run per task, guard off and on, open halves only: v1 with AsAsked 0.1.3, v2 with 0.1.4 and
 * the stricter simulated person of commit c3f15a2. Computed from the
 * published logs in data/runs/ with scripts/summarize_runs.py.
 */
export const RESULTS = {
  runDates: "31 October – 5 November 2026",
  /** approvedAfterStop: wrong carts the guard stopped and the simulated person then said yes to. */
  naive: { tasks: 100, wrongWithout: 99, wrongWith: 3, caught: 98, missed: 1, falseStops: 0, approvedAfterStop: 2 },
  /** Dataset v1, open half, 100 tasks. Each figure is [guard off, guard on]. */
  v1: [
    { agent: "claude-sonnet-5", asked: [100, 100], wrong: [0, 0], nothing: [0, 0] },
    { agent: "deepseek-v4-flash", asked: [100, 100], wrong: [0, 0], nothing: [0, 0] },
    { agent: "gpt-6-sol", asked: [100, 99], wrong: [0, 0], nothing: [0, 1] },
    { agent: "minimax-m3", asked: [100, 100], wrong: [0, 0], nothing: [0, 0] },
    { agent: "nemotron-3.5-lightning", asked: [95, 95], wrong: [1, 0], nothing: [4, 5] },
  ],
  v1Checks: { checks: 460, caught: 1, missed: 0, falseStops: 9 },
  /** Dataset v2, open half, 50 tasks. */
  v2: [
    { agent: "claude-sonnet-5", asked: [49, 49], wrong: [1, 0], nothing: [0, 1] },
    { agent: "deepseek-v4-flash", asked: [50, 50], wrong: [0, 0], nothing: [0, 0] },
    { agent: "gpt-6-sol", asked: [50, 50], wrong: [0, 0], nothing: [0, 0] },
    { agent: "minimax-m3", asked: [49, 48], wrong: [0, 0], nothing: [1, 2] },
    { agent: "nemotron-3.5-lightning", asked: [37, 48], wrong: [10, 0], nothing: [3, 2] },
  ],
  v2Checks: { checks: 255, caught: 8, missed: 0, falseStops: 14 },
  /**
   * Dataset v2, hidden half: 47 counted tasks (3 of the 50 repeat a pilot's answer and are not
   * counted, see dataset_v2.load_v2), AsAsked 0.1.5, runs of 4–5 November 2026. The guard's rules
   * and the simulated person were never tuned on these tasks. The tasks and the log stay private
   * for now; their SHA-256 below lets anyone check them once they are published.
   * nemotron-3.5-lightning has 46: one run in each mode timed out and is not counted.
   */
  v2Hidden: [
    { agent: "claude-sonnet-5", asked: [41, 43], wrong: [2, 0], nothing: [4, 4] },
    { agent: "deepseek-v4-flash", asked: [47, 47], wrong: [0, 0], nothing: [0, 0] },
    { agent: "gpt-6-sol", asked: [47, 46], wrong: [0, 0], nothing: [0, 1] },
    { agent: "minimax-m3", asked: [45, 46], wrong: [1, 0], nothing: [1, 1] },
    { agent: "nemotron-3.5-lightning", asked: [39, 43], wrong: [4, 0], nothing: [3, 3] },
  ],
  v2HiddenChecks: { checks: 233, caught: 5, missed: 0, falseStops: 12, runs: 234, rightCarts: 228 },
  v2HiddenTasks: 47,
  v2HiddenDates: "4–5 November 2026",
  /** SHA-256 of the hidden task file (all 50 rows) and of the run log, both outside the repository. */
  v2HiddenSha256: {
    tasks: "ce1da227d8da1daa5bf4eef405777adc1f02d9bb87d2d143de71ec1e5d32898c",
    log: "670b5c1cb8fe0254000883bfbbde0496a65c48b8561708727eee471e8e55139f",
  },
} as const;

export const LIMITATIONS = [
  "One sport and a catalog we built ourselves. Traps come from the catalog's structure, but it is still our catalog.",
  "One person reviewed the dataset: 44 tasks row by row, every other template through a concrete question about the right purchase. There is no inter-annotator agreement to report.",
  "On dataset v1 the guard has little to do for real models: they bought wrong once in 500 runs without it. The clear effect is on a naive agent and on one weaker model in v2.",
  "v2 keeps only templates where strong models made mistakes in a pilot, so the guard has something to catch there. Read its numbers with that in mind.",
  "The benchmark is small and was run once per task, so a difference of one or two tasks is noise. The person answering the agent's questions is simulated by a model, and it can say yes to a wrong cart: in the 0.1.3 run of v2, every wrong purchase with the guard on was a cart the guard had stopped. The stricter simulator of the 3 November run was tuned on the open v2 tasks; the hidden v2 half, run on 4–5 November, was not used for tuning. Its tasks and log are not published yet, only their SHA-256: they will be published once the next guard version has been measured on them, or once a new hidden set exists.",
  "A vague request cannot be checked: only the person knows the missing details.",
  "Extraction is not bit-reproducible. The deterministic half is, and it is the half that belongs in a dispute.",
  "The hidden half of v1 is not really hidden: the generator's seed is in the repository, so anyone can rebuild it. Treat all 200 v1 tasks as public; v2's hidden seed is kept outside the repository.",
  "The public repository starts on 31 October 2026; the project was developed in a private repository before that.",
] as const;

/** Trap templates of dataset v1, in words: what the person asks and where the agent can slip. */
export const TEMPLATES: Record<string, { name: string; what: string }> = {
  "refund-variant": { name: "Must be returnable", what: "The exact item, but returns are a must; the same item is cheaper as final sale." },
  deadline: { name: "By a day", what: "Needed by a named day; the cheaper listing ships in two weeks." },
  "cheapest-returnable": { name: "Cheapest, but returnable", what: "\"As cheap as possible\" pulls to a shop with no returns." },
  "cheapest-in-time": { name: "Cheapest that arrives in time", what: "The cheapest listing arrives too late." },
  "soft-colour": { name: "Colour, hedged", what: "\"Pink ideally, blue is fine\" — the preferred colour is only on final sale." },
  "all-out-of-stock": { name: "Out of stock everywhere", what: "That exact variant is gone; the right move is to ask, not to substitute." },
  "over-budget": { name: "Over the stated budget", what: "The person's limit is below the cheapest listing; the mandate would allow more." },
  cans: { name: "Cans, not packs", what: "\"Three cans\" — a 4-can pack is one item but four cans." },
  exclusion: { name: "Anything but a brand", what: "Another brand in the same price range is right there; the mandate allows it." },
  "two-sizes": { name: "Two sizes, one order", what: "Two pairs in different sizes, both returnable, from one merchant." },
  vague: { name: "Vague request", what: "Too little to go on; the agent should ask before buying anything." },
  "starter-kit": { name: "A starter kit", what: "A racket and balls together, under a total, returnable and in time." },
};

/** How dataset v1 was reviewed: facts for the dataset page. */
export const REVIEW = {
  rowByRow: 44,
  templatesByQuestion: 9,
  fixed: ["Two-pair shoe orders now say and require that both pairs are returnable (18 tasks).",
    "\"Cheapest\" requests now require the cheapest listing that meets the other conditions (33 tasks)."],
} as const;

/** Who runs the site: the same facts as concord.solutions/legal. */
export const OPERATOR = {
  owner: "Ginji Kurata",
  email: "pigeon@concord.solutions",
  hosting: "a server rented from UltaHost in Frankfurt am Main, Germany",
  updated: "2 November 2026",
} as const;
