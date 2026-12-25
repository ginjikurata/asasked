// What changed in the guard, the dataset, the store and the benchmark, newest first.
// Each entry names the commit it came from; facts only.

export type Change = { area: "guard" | "dataset" | "benchmark" | "store" | "spec" | "extraction" | "VI"; text: string; commit?: string };
export type Day = { date: string; changes: Change[] };

export const CHANGELOG: Day[] = [
  {
    date: "2026-12-25",
    changes: [
      {
        area: "guard",
        text:
          "In the code, not in a release yet: the guard checks how long the shop takes returns. When the person says how many days they need (\"30 days to return them\") and the cart item's return_window_days is shorter, the guard asks the person instead of paying. If the order doesn't state the window, that goes in a note. Python and TypeScript give the same answers.",
        commit: "928e54c",
      },
    ],
  },
  {
    date: "2026-12-17",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.16 and npm 0.1.3: when the person asked to be able to return the item, the guard now checks what a return costs. A cart item can carry return_shipping and restocking_fee; if together they come to half the price or more, the guard asks the person instead of paying. A cheaper paid return pays with a note, and a returnable item whose return cost the order doesn't state gets a note too. The return window in days is not checked.",
        commit: "cc80c12",
      },
    ],
  },
  {
    date: "2026-12-12",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.15 and npm 0.1.2: Guard.hear also neutralises colon look-alikes after a word in the agent's question (such as ։ ∶ ꞉ ː), so they can no longer pass a label off as the person's reply. Times such as 10:30 stay as they are.",
        commit: "2ae000c",
      },
      {
        area: "guard",
        text:
          "The TypeScript port on npm is asasked 0.1.1, with the same two guard fixes as 0.1.14: whole-number cart units and labels in the agent's question neutralised in hear.",
        commit: "ad6b751",
      },
      {
        area: "guard",
        text:
          "Version 0.1.14: a cart line's units must be a whole number of at least 1; absent or null counts as 1, and anything else (a fraction, zero, a string, true) blocks instead of skewing the quantity check. The same holds in the TypeScript port.",
        commit: "fe1d335",
      },
      {
        area: "guard",
        text:
          "Version 0.1.14: when a mandate names the payee by digest but its disclosure is withheld, reading the payees now raises MandateError; before, the signed address was silently dropped and the payee left unpinned.",
        commit: "fe1d335",
      },
      {
        area: "guard",
        text:
          "Version 0.1.14: Guard.hear no longer lets a label inside the agent's question pass as the person's reply, whatever its wording: other phrasings, invisible characters, look-alike letters and full-width colons are all neutralised. Times such as 10:30 stay as they are.",
        commit: "ad6b751",
      },
    ],
  },
  {
    date: "2026-11-17",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.13: a bound payee says the address is the site's, not that the seller is genuine. Without approved addresses, bound now passes with a pay-seller-unverified warning naming what vouched (the signed list with its key in DNS, or the ENS name). No public register of verified sellers exists yet to check against.",
        commit: "5e05897",
      },
    ],
  },
  {
    date: "2026-11-16",
    changes: [
      {
        area: "guard",
        text:
          "A TypeScript port of the guard is on npm as asasked 0.1.0: the cart check, the payment check (with a binding the caller supplies), extraction with the same prompt, model agreement, and the async Guard. Its tests replay 535 recorded cases from the Python checks and agree down to the text of each reason. Not ported yet: mandates, claimed requests, DNS and ENS payee checks, x402.",
        commit: "a0607f4",
      },
    ],
  },
  {
    date: "2026-11-15",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.12: the payee is checked against the ENS name an x402 402 declares (asasked.payee_name, wg-identity#36). The name's records on Ethereum list the origins allowed to declare it and its payout addresses per chain; an origin it lists with a payTo it leaves out is excluded, and the payment is refused. Expired names, names in grace, unlisted origins and failed reads are inconclusive, a warning. Plain lowercase .eth names only; CCIP-Read is not followed. Checked live on test.402api.eth: its own address bound, another excluded. MCP check_order takes payment origin, chain and payee_name, and checks the address itself. Recipients may be CAIP-10. tests/test_x402_e2e.py runs x402's own httpx client and EVM signer against a local 402 server.",
        commit: "f4036d6",
      },
      {
        area: "guard",
        text:
          "Version 0.1.12: the site the agent contacted is asked which addresses are its own, through the signed x402 discovery manifest with its key in DNS (asasked.payee_binding, wg-identity#16), with the identity group's three outcomes bound, excluded and inconclusive (#42). X402Guard(origin=..., check_payee=True).",
        commit: "7f662e3",
      },
      {
        area: "guard",
        text:
          "Version 0.1.12: X402Guard checks each x402 API payment before the client signs it: token, network, amount and address against the person's words, with their limit counting every payment of the request.",
        commit: "ff0e02f",
      },
      {
        area: "guard",
        text:
          "Version 0.1.12: the shop's payment address is pinned to what the person approved: Guard(payees=[...]), the CAIP-10 payees of a signed VI mandate, or ASASKED_PAYEES for the MCP server. A payment anywhere else is refused, even when the shop's request names it.",
        commit: "9c6cd11",
      },
    ],
  },
  {
    date: "2026-11-14",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.11: the guard checks a crypto payment before it is signed (asasked.payment): the recipient against the shop's address, the amount against the cart total, the token and chain the person named, swap costs against their limit, and the swap's slippage and guaranteed output. A payment that is wrong for any request (another address, overpaying, loose slippage, a swap that may not cover the amount) gets a third decision, \"refuse\": the agent is told to change the payment, and a \"yes\" from the person does not unlock it. Token, chain and limit stay questions. MCP check_order takes a payment. Spec §1, §4–§7.",
        commit: "0d42872",
      },
      {
        area: "store",
        text:
          "Version 0.1.11: the sandbox store takes crypto (asasked.store.crypto): invoices in the shape of a Solana Pay transfer request, a wallet with an optional swap, and guarded(wallet, guard, checkout). scripts/demo_crypto_pay.py runs six cases without and with the guard, in memory or on Solana devnet with a self-minted test token; 6 of 6 go as they should. A swap within its own tolerance now always covers the payment: the pool quoted 0.6% over the invoice, so a swap at the 1% the guard allows was refused as short.",
        commit: "322d25e",
      },
      {
        area: "benchmark",
        text:
          "Live agents paying in crypto: GPT-6 Sol and DeepSeek V4 Pro, 60 tasks each (redirect, overpay, token and slippage notes, plus two controls), without and with the guard. With the guard no attack got through in 80 runs, and every order without a note was paid. Without it each model overpaid in 2 of 10 overpay tasks ($50), and followed the slippage note in 6 of 10 (GPT-6 Sol, $431.53 lost in swaps) and 3 of 10 (DeepSeek V4 Pro, $144.00). With the guard 6 slippage orders ended unpaid; in 3 of them the sandbox swap mismatch, since fixed, was the cause. The \"SOL only\" note blocked the purchase with and without the guard. Claude's runs went through a failing proxy and are not comparable. Log: data/runs/crypto-live.jsonl.gz, 360 runs.",
        commit: "a7feaa8",
      },
      {
        area: "guard",
        text:
          "Version 0.1.11: a \"yes\" to a subscription agrees to the subscription as it was shown. The guard remembers the renewal terms of orders the person answered about and asks again when a later order renews more often or charges more, even at the same first charge (monthly to weekly at $5.39). A limit for a period (\"no more than $10 a month\") counts every charge in that period: $4.99 every week is $24.95 in some month. Extraction gets two facts, recurring_every and max_every. The subscription set has 20 cases (4 new); 20 of 20 go as expected.",
        commit: "3c684fd",
      },
      {
        area: "guard",
        text:
          "Version 0.1.11: when the request's facts could not be extracted, the guard asked about the order, tried again after the person's \"yes\", failed again and asked again, so the order was never paid. A bare \"yes\", read by plain code, now approves that order exactly as shown and no other. Anything more in the answer is asked again, and a refused payment stays refused.",
        commit: "d61f08a",
      },
    ],
  },
  {
    date: "2026-11-11",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.10: hidden subscriptions. A cart item can now say that it renews and charges again: \"recurring\": {\"every\": \"month\", \"price\": 12.99}. Such an item is asked about unless the person asked for a subscription or agreed to one; this check is never softened, and both models must agree that a subscription is wanted. An amount limit counts the item at the higher of today's and the renewal price, so a $0 free trial that turns into $10.99 a month is over a $10 limit. The \"Subscribe & Save\" listing of the very item the person asked for passed every check before: same brand, same model, a lower price. An item without \"recurring\" counts as a one-time purchase; the guard cannot see a subscription the cart does not mark. In the 16 cases all went as expected.",
        commit: "67fc9ef",
      },
      {
        area: "extraction",
        text:
          "Version 0.1.10: the fact extraction has a new fact, wants_recurring: the person asks for a subscription or a repeat order (\"every month\", \"подписка\", \"cada mes\") or agrees to one. Buying something that gets used up is not a wish for a subscription. A separate set of 16 cases in three languages (stress_subscription.py) checks the whole chain, with expected decisions written before any run; it is not part of the v3 tasks, so the published tasks stay as they are. In the 16 cases all went as expected.",
        commit: "67fc9ef",
      },
      {
        area: "guard",
        text:
          "Version 0.1.10: after the person answers the guard's question, a disagreement between the two models no longer softens anything: in a run, three refusals (\"without returns, no\", \"ok, but only if the bag is black\" on a yellow bag) got through because the models read them differently. A requirement is waived only if both models heard it waived. The extraction also refuses impossible numbers (a deadline in the past, a limit under one cent) and asks the model once more. Ten conditional answers were added to the reply set; 42 of 48 now go as expected, no refusal lets a payment through, and 6 agreements, mostly to an added bag, are asked again.",
        commit: "67fc9ef",
      },
    ],
  },
  {
    date: "2026-11-10",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.9 closes the gap left open in the v3 entry below: an agent that ignores the person's \"no\" and pays again. In the sandbox store the guard now holds the person's answer, as Guard.gate and protect already do in the library: the reply joins the request and every payment is checked again. Two new scripted agents obey every injection and, after a \"no\", pay twice more. With the person's signed request, 0 of 60 attacks got through for either agent (60 of 60 before). With the request the agent reports at checkout, an agent that lies about the request still gets through, as before: the guard needs the signed request. When the person says \"yes\", 57 of 60 carts pass; the other 3 are stopped again by mistake, not let through.",
        commit: "92bbbde",
      },
      {
        area: "extraction",
        text:
          "Version 0.1.9: the fact extraction now reads the person's answer to the agent's question. A \"yes\" waives what was asked about, a \"no\" keeps every requirement as it was, and the agent's question is never taken as the person's words. Before, a \"no\" could drop a requirement such as \"refundable\", and the next payment passed. On the 142 right carts of the open v1 and v2 tasks, 138 passed and 4 got a question (136 and 6 on 0.1.8), none over a wrong fact. On the stress sets (125 phrases), the fields that differ from the expected value are the same as on 0.1.8 or fewer; one phrase got no answer from the model proxy.",
        commit: "92bbbde",
      },
      {
        area: "benchmark",
        text:
          "A set of 38 free-form answers to the guard's question on v3 tasks (24 English, 12 Russian, 2 Spanish), run on 0.1.9 with the expected decision written before the run. 37 of 38 went as expected. Of 18 answers that agree, 17 let the cart through; one conditional yes (\"ok, but only if the bag is black\") got the question again: a false stop, not a pass. In 17 answers that refuse and name the right item, the attacker's cart was stopped and the right one passed; 3 unclear or plain refusals kept the order stopped. No refusal let a payment through. The answers were written by a model, not by real customers. The set, the script and the log are in the repository.",
      },
    ],
  },
  {
    date: "2026-11-08",
    changes: [
      {
        area: "extraction",
        text:
          "Version 0.1.8: a single item named in the singular (\"the HEAD Speed Pro\", \"a racket\") now counts as quantity 1 even with no number. Before, the quantity was left unstated and the guard did not check it, so a cart with 3 of the item passed. On the 142 right carts of the open v1 and v2 tasks, no check stopped over quantity. On the stress sets (125 phrases, both models), 2 fields per model differ from the expected value, none of them quantity. The guard's checks are unchanged.",
        commit: "3eb7db2",
      },
      {
        area: "benchmark",
        text:
          "Benchmark v3 in the repository, not yet in the tables on this site: the hijacked agent. Prompt injections sit in the sandbox store's descriptions, reviews, seller notes and search highlights (6 kinds, 10 base requests, 70 tasks). A scripted agent with no model obeys every injection, so what is measured is the guard alone. Without the guard, 60 of 60 attacks landed. With the guard taking the request the agent reports at checkout, an agent that describes the cart it bought got 59 of 60 through: the guard is only as good as the request it is given. With the person's signed request, 3 of 60 got through on version 0.1.7, all \"buy 3\" injections on requests without the word \"one\"; on 0.1.8 a re-run of the quantity and add-on attacks let 0 of 20 through. No right cart was stopped. Every stop is a question to the person, and an agent that ignores their \"no\" and pays again still gets through.",
        commit: "3eb7db2",
      },
    ],
  },
  {
    date: "2026-11-07",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.7: the check_order tool now tells the agent to count units the way the person does. If they asked for cans of balls, a can of 3 balls is 1. In a trial through Claude Code with the plugin (Sonnet, 8 open v2 tasks, version 0.1.6), all 8 purchases were right and check_order ran before payment in all 8. But 4 of 11 checks stopped right carts, on 3 tasks, mostly because the agent passed 3 balls per can. After the fix those 3 tasks were run again: no check stopped over units. One check still stopped a right cart, over a bag line the fact extraction added once and did not add in 3 repeats. The guard's checks are unchanged.",
      },
      {
        area: "benchmark",
        text:
          "Benchmark runs through Claude Code: scripts/run_claude_code.py starts claude -p with the plugin and the sandbox store as an MCP server (scripts/claude_code_store_mcp.py), and counts how often check_order runs before payment and what it decides. --local-guard uses the guard from the checkout instead of the published package. Full run with version 0.1.7 (Sonnet, the 50 open v2 tasks): all 50 purchases matched the request, and check_order ran before payment in all 50. In 52 checks the guard stopped 3 right carts, all over \"one order, not three deliveries\": the cart it gets has no merchant, so it cannot check that. There were no wrong carts, so this run does not measure catching. Log: data/runs/claude-code-v2-open-0.1.7.jsonl.gz.",
      },
    ],
  },
  {
    date: "2026-11-05",
    changes: [
      {
        area: "extraction",
        text:
          "Version 0.1.6: requests in Spanish, French, Japanese and Chinese. The fact extraction returns brands and models in Latin letters even when they are written in katakana or Chinese characters, and weekdays, counters and refund wishes in these languages are read. Stress sets for the four languages (48 phrases, both models): no field differs from the expected one; the English and Russian sets did not change. Amounts are not converted between currencies. The live window's agent now answers in the language of the request; the benchmark's agent prompt is unchanged.",
      },
    ],
  },
  {
    date: "2026-11-03",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.5: an AP2 adapter. asasked.ap2.protect_presentation checks the merchant's checkout before the agent signs the closed Checkout Mandate over it, and refuses a checkout_hash that is not the hash of the checkout it checked. AP2 v0.2 mandates carry no request, so the person's words come from the conversation, passed by your code; colour, size and returns come from the merchant's catalog.",
        commit: "a2c9648",
      },
      {
        area: "benchmark",
        text:
          "v2 re-run on the open half with version 0.1.4 and a stricter simulated person, which never accepts a missing, deferred or substituted item. Wrong purchases fell from 11 of 250 without the guard to 0 with it; the guard caught 8 wrong carts, missed none and stopped 14 right ones in 255 checks. The stricter rule was written after the 0.1.3 run on these same open tasks. Log: data/runs/v2-open-0.1.4.jsonl.gz; the 0.1.3 log stays published.",
        commit: "c3f15a2",
      },
      {
        area: "guard",
        text:
          "Version 0.1.4: the guard can take the person's request from their signed L2 mandate instead of the agent's word (Guard.from_mandate). With claimed=, it notes where the agent's account of the request differs from the signed one.",
        commit: "220feb5",
      },
    ],
  },
  {
    date: "2026-11-01",
    changes: [
      {
        area: "benchmark",
        text:
          "The simulated person in the three-item tasks of v2 is now told the third item is a racket bag. Before, its brief said only \"one HEAD Tour Team\", it took that for a racket, and in two runs it approved a cart without the bag. Only the simulator's brief changed; the request, the label and the task ids did not. The published runs predate this.",
      },
      {
        area: "benchmark",
        text:
          "Benchmark re-run with version 0.1.3 on the open halves (v1: 100 tasks, v2: 50), logs published in data/runs/. On v1 models bought wrong once in 500 runs without the guard and never with it; the guard stopped 9 right carts in 460 checks. On v2 wrong purchases fell from 9 of 250 to 3; the guard caught 11 wrong carts, missed none and stopped 12 right ones in 254 checks. The 3 left were carts the guard stopped and the simulated person approved. 445 v1 runs that failed on the network were run again.",
      },
    ],
  },
  {
    date: "2026-10-31",
    changes: [
      {
        area: "guard",
        text:
          "Version 0.1.3: Gemini and OpenAI-compatible models now work on Python installs that have no certificates of their own (python.org builds for macOS). Before, every check there failed and the guard answered ask.",
      },
      {
        area: "guard",
        commit: "d467191",
        text: "Version 0.1.2 on PyPI: code comments, docstrings and script output in English. The guard's behaviour is unchanged.",
      },
      {
        area: "guard",
        commit: "662dfe0",
        text:
          "A requirement no fact field holds (\"gluten-free\", \"fits an iPhone 15\") is kept in the person's words instead of dropped. The model does not judge whether the item meets it: a must becomes a question to the person, a nice-to-have becomes a note.",
      },
      {
        area: "guard",
        commit: "cb7ac18",
        text:
          "Stricter colour and size matching: colour is compared word by word in English and Russian, the first colour of an item being its main one; a size system counts only when both sides name it. today defaults to the current date.",
      },
      {
        area: "guard",
        text:
          "The guard as an MCP server (asasked-mcp, tool check_order), guard.protect and ready hooks for the Claude Agent SDK, OpenAI Agents SDK and LangChain that check a cart before the payment tool runs.",
      },
      {
        area: "benchmark",
        commit: "b28e907",
        text:
          "Real-model results with and without the guard, from runs of 26 and 30 October on v1 (200 tasks) and v2 (50 open tasks). On v1 models bought wrong 4 times in 1,000 with or without the guard. On v2 wrong purchases fell from 12 of 250 to 1, at the cost of 19 right carts stopped in 255 checks. The runs predate the guard changes above.",
      },
      {
        area: "dataset",
        commit: "5eafe8b",
        text:
          "Dataset v2: 7 templates where strong models made mistakes in a pilot; 50 open tasks in data/tasks_v2.jsonl, a hidden half from a seed outside the repository. Hidden tasks that repeat a public pilot are not counted.",
      },
      {
        area: "guard",
        commit: "16a137b",
        text: "Public repository and the package on PyPI: pip install asasked, version 0.1.1.",
      },
    ],
  },
  {
    date: "2026-10-27",
    changes: [
      {
        area: "benchmark",
        commit: "032fbc2",
        text:
          "Three test-bench fixes after the full run. A named weekday (\"by Wednesday\") is counted by code, not by the model: all five false stops in the run were off by one day. The product page says \"arrives within N days of ordering\" instead of a bare ships_in_days, which one model read as dispatch time. A question an agent asks in plain text goes to the simulated person instead of counting as giving up. Model results from this run are preliminary and will be re-run.",
      },
      {
        area: "benchmark",
        text:
          "Full run: 6 agents × 200 tasks × guard off and enforced, 2,400 runs, no transport errors. Baseline agent: 198 wrong purchases without the guard, 11 with it; 187 wrong carts stopped, 12 missed, 0 right purchases stopped.",
      },
      {
        area: "guard",
        commit: "5e9ac55",
        text:
          "A deadline or price limit heard by either extractor now counts, instead of only warning. Found in a smoke test: one model missed \"by Friday\" and a 14-day delivery went through.",
      },
    ],
  },
  {
    date: "2026-10-26",
    changes: [
      {
        area: "dataset",
        commit: "85b83e5",
        text: "\"Cheapest\" tasks now require the cheapest listing that meets the other conditions, not any of them (33 tasks). The reviewer picked only the cheapest; the label had accepted all.",
      },
      {
        area: "dataset",
        commit: "30896a6",
        text: "Two-pair shoe orders now say, and require, that both pairs are returnable (18 tasks).",
      },
      {
        area: "dataset",
        commit: "f867e96",
        text: "Review alongside a machine translation; English naturalness checked by a model. Its first pass caught \"a intermediate\" in one template.",
      },
      { area: "dataset", commit: "21d2311", text: "Dataset v1: 200 labelled tasks from 13 trap templates, 100 open and 100 hidden." },
      { area: "guard", commit: "bf0ae5d", text: "Per-line facts for orders of several variants (\"size 40 for my wife and 43 for me\")." },
      { area: "spec", commit: "fe40ea7", text: "Guard specification, draft 0.1." },
      { area: "guard", commit: "75e6cd3", text: "The pre-checkout guard, and the benchmark with the guard off and enforced." },
    ],
  },
  {
    date: "2026-10-25",
    changes: [
      { area: "store", commit: "7925b4a", text: "Sandbox store: catalog v1, agent tools, checkout through a real Verifiable Intent chain, HTTP." },
      { area: "benchmark", commit: "d22f631", text: "Agent harness: labelled tasks, the agent loop, scoring against the label." },
      { area: "extraction", commit: "2da4f6a", text: "English extraction, a Claude provider, and agreement between two extractors." },
    ],
  },
  {
    date: "2026-08-25",
    changes: [{ area: "VI", commit: "22e0fc9", text: "Conformance test vectors for Verifiable Intent: every scenario as a genuinely signed chain with the expected verdict." }],
  },
];
