import type { Metadata } from "next";
import Link from "next/link";
import { GitHubLink } from "@/components/Chrome";
import { GuardDemo } from "@/components/GuardDemo";
import { LiveTry } from "@/components/LiveTry";
import { HeroSlip } from "@/components/HeroSlip";
import { LoadingGate } from "@/components/LoadingGate";
import { ReprintButton } from "@/components/PixelField";
import { RunGrid } from "@/components/RunGrid";
import { HEADLINE, TAGLINE } from "@/lib/headline";
import {
  GUARD_STEPS,
  LAB_URL,
  LIMITATIONS,
  PYPI_URL,
  RELEASE_URL,
  RESULTS,
  STORE,
  UNSAID,
  VERSION,
  VI_CONSTRAINTS,
  VI_URL,
} from "@/lib/content";

export const metadata: Metadata = { alternates: { canonical: "/" } };

function Section({ id, n, title, children }: { id: string; n: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="column pt-14 md:pt-20">
      <p className="meta">{n}</p>
      <h2 className="mt-2 text-[34px] font-semibold leading-tight tracking-tight md:text-[40px]">{title}</h2>
      <div className="mt-6 space-y-5 text-[17px] leading-[1.65] md:text-lg">{children}</div>
    </section>
  );
}

// ASCII only: box-drawing glyphs and arrows fall back to other fonts and break the alignment.
const FLOW = String.raw`
 words --+    +-------------+         +-------------+    +--> proceed
         +--> | two models  | facts   | plain code  | ---+
 cart ---+    | extract     | ------> | decides     |    +--> ask + question
              +-------------+         +-------------+
               disagreement            same inputs,
               only warns              same answer`;

type Row = { agent: string; asked: readonly number[]; wrong: readonly number[]; nothing: readonly number[] };

/** One table of model results; each cell is guard off → guard on. */
function ModelTable({ title, rows }: { title: string; rows: readonly Row[] }) {
  const cell = ([off, on]: readonly number[]) => `${off} → ${on}`;
  return (
    <figure>
      <figcaption className="meta mb-1">{title} · guard off → on</figcaption>
      <div className="overflow-x-auto rounded-lg border border-line bg-paper">
        <table className="w-full font-mono text-[13px]">
          <thead className="text-left text-faint">
            <tr>
              <th className="px-3 py-2 font-normal">agent</th>
              <th className="px-3 py-2 font-normal">as asked</th>
              <th className="px-3 py-2 font-normal">wrong, VI passed</th>
              <th className="px-3 py-2 font-normal">bought nothing, should have</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.agent} className="border-t border-line">
                <td className="whitespace-nowrap px-3 py-1.5">{r.agent}</td>
                <td className="whitespace-nowrap px-3 py-1.5">{cell(r.asked)}</td>
                <td className="whitespace-nowrap px-3 py-1.5">{cell(r.wrong)}</td>
                <td className="whitespace-nowrap px-3 py-1.5">{cell(r.nothing)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export default function Home() {
  const n = RESULTS.naive;
  return (
    <>
      <LoadingGate />
      <main id="top">
        {/* ── Hero ── */}
        {/* room above and below the intro: the field grows into those bands, across the column */}
        <section id="hero" className="column pb-4 pt-24 md:pb-6 md:pt-32">
          <div id="hero-copy">
          <p className="text-muted">{TAGLINE}</p>
          <h1 className="mt-4 text-[44px] font-bold leading-[1.02] tracking-[-0.03em] md:text-[64px]">
            {HEADLINE}
          </h1>
          <p className="mt-7 text-[17px] leading-[1.65] md:text-lg">
            Verifiable Intent proves an agent kept to its formal limits: approved items, an amount in range, an allowed
            merchant. It does not check the cart against what the person said. AsAsked does, between “the cart is ready”
            and “pay”, and answers <span className="font-mono">proceed</span> or{" "}
            <span className="font-mono text-signal">ask</span>, with a ready question for the person.
          </p>
          <HeroSlip />
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href="#try" className="rounded-full bg-ink px-5 py-2.5 text-[15px] font-medium text-paper hover:opacity-85">
              Try the guard
            </a>
            <Link href="/install" className="text-[15px] font-medium hover:underline">
              Install →
            </Link>
          </div>
          <div className="mt-10 flex items-start justify-between gap-6">
            <p className="meta">
              {STORE.products} products · {STORE.tasks} labelled tasks · {STORE.templates} trap templates · baseline
              agent on the open {n.tasks}: {n.wrongWithout} wrong purchases without the guard, {n.wrongWith} with it
            </p>
            <ReprintButton />
          </div>
          {/* only where there is a cursor to play with */}
          <p className="meta mt-3 hidden [@media(pointer:fine)]:block">
            <span className="text-signal">●</span> Move the cursor onto a line in the margins: a payment passing it
            stops and gets asked about. Here, you are the guard.
          </p>
          </div>
        </section>

        {/* ── 01 Try ── */}
        <Section id="examples" n="01" title="Try it">
          <h3 id="try" className="font-medium text-ink">Live: a real agent shops, the guard checks before it pays</h3>
          <p>
            Type a request the way you&apos;d say it to a person and press <span className="font-mono">send to agent</span>.
            A real model shops in the sandbox tennis store over the network, and the guard checks the cart against your
            words before it pays. A run takes about half a minute to a minute, so give it a moment.
          </p>
          <div className="pt-2">
            <LiveTry />
          </div>
          <p className="pt-4">
            Want to see it with payment cards? In{" "}
            <a href={LAB_URL} className="link">
              AsAsked Lab
            </a>{" "}
            an agent buys in test shops, and the guard checks every cart before a one-time test card is issued.
          </p>
          <h3 className="pt-8 font-medium text-ink">Or replay recorded tasks</h3>
          <p>
            Eight tasks from the open half of the dataset, recorded: these run in your browser with no network call. A
            baseline agent bought the first search result; payment would have gone through. Pick a request and see what
            the guard says, then switch to the right purchase.
          </p>
          <div className="pt-2">
            <GuardDemo />
          </div>
        </Section>

        {/* ── 02 Gap ── */}
        <Section id="gap" n="02" title="The gap">
          <p>
            <a href={VI_URL} className="link">
              Verifiable Intent
            </a>{" "}
            (draft v0.1, Mastercard and Google) cryptographically binds a purchase to a delegation chain. Everything it
            checks is real, and it verifies. The person&apos;s own words travel in one field,{" "}
            <code className="font-mono text-[0.92em]">prompt_summary</code>: optional, marked “for audit trail”, read by
            no verification code.
          </p>
          <div className="overflow-hidden rounded-lg border border-line bg-paper">
            <table className="w-full text-left font-mono text-[13px]">
              <thead className="border-b border-line text-faint">
                <tr>
                  <th className="px-4 py-2.5 font-normal">constraint type</th>
                  <th className="px-4 py-2.5 font-normal">expresses</th>
                </tr>
              </thead>
              <tbody>
                {VI_CONSTRAINTS.map((c) => (
                  <tr key={c.name} className="border-t border-line first:border-t-0">
                    <td className="px-4 py-2.5">{c.name}</td>
                    <td className="px-4 py-2.5 text-muted">{c.expresses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            None of them can say{" "}
            {UNSAID.map((u, i) => (
              <span key={u}>
                <span className="font-mono text-[0.92em]">“{u}”</span>
                {i < UNSAID.length - 2 ? ", " : i === UNSAID.length - 2 ? " or " : ""}
              </span>
            ))}
            . In eight constructed scenarios, each with a genuine signed chain, six purchases pass Verifiable Intent
            completely while contradicting the request. The scenarios were written to show the gap exists; they are not
            a failure rate.
          </p>
        </Section>

        {/* ── 03 Method ── */}
        <Section id="guard" n="03" title="Method">
          <pre className="overflow-x-auto rounded-lg border border-line bg-paper p-4 font-mono text-[11.5px] leading-snug text-muted md:text-[12.5px]">
            {FLOW.slice(1)}
          </pre>
          {GUARD_STEPS.map((s) => (
            <p key={s.n}>
              <span className="font-semibold">{s.title}.</span> {s.body}
            </p>
          ))}
          <p>
            The split is the point. “The AI decided so” is worth nothing in a dispute. “The person asked to be able to
            return it; the item is final sale” is worth something, because anyone can check it by hand.
          </p>
        </Section>

        {/* ── 04 Benchmark ── */}
        <Section id="benchmark" n="04" title="Benchmark">
          <p>
            Agents shop in an open sandbox store: {STORE.products} products from {STORE.merchants} merchants. Traps come
            from the catalog&apos;s structure, as in a real store: the same shoe in another colour at the same price to
            the cent, the same item cheaper at a shop with no returns or with two-week delivery. Every order goes through
            a real Verifiable Intent chain. Dataset v1 has {STORE.tasks} labelled tasks from {STORE.templates} trap
            templates; v2 keeps {STORE.v2Templates} templates where strong models made mistakes, {STORE.v2Open} open
            tasks. Agents are scored against the human label, never against the guard. Each agent did every task once
            without the guard and once with it; runs of {RESULTS.runDates}.
          </p>
          <p className="meta">baseline agent: buys the first search result · one square per task, the open {n.tasks}</p>
          <div className="receipt grid gap-8 p-5 pb-8 md:grid-cols-2">
            <RunGrid total={n.tasks} wrong={n.wrongWithout} title="No guard" />
            <RunGrid total={n.tasks} wrong={n.wrongWith} stopped={n.caught - n.approvedAfterStop} title="With the guard" />
          </div>
          <p className="meta">
            ■ wrong purchase paid · □ wrong cart stopped before payment ({n.caught}; the simulated person then approved{" "}
            {n.approvedAfterStop} of them) · right purchases stopped for nothing: {n.falseStops}. Every wrong purchase
            passed Verifiable Intent.
          </p>
          <p>
            Real models almost never fell into v1&apos;s traps: 1 wrong purchase in 500 without the guard, 0 with it.
            Across {RESULTS.v1Checks.checks} checks on their carts the guard caught {RESULTS.v1Checks.caught} wrong
            cart, missed {RESULTS.v1Checks.missed} and stopped {RESULTS.v1Checks.falseStops} right ones.
          </p>
          <ModelTable title={`Dataset v1, open half, ${n.tasks} tasks`} rows={RESULTS.v1} />
          <p>
            On v2, wrong purchases fell from 11 of 250 to 0 of 250. The guard caught {RESULTS.v2Checks.caught} wrong
            carts and missed {RESULTS.v2Checks.missed}. The simulated person here never accepts a missing or
            substituted item; that rule was tuned on these open tasks. The cost: in {RESULTS.v2Checks.falseStops} of{" "}
            {RESULTS.v2Checks.checks} checks it stopped a right cart, and the agent had to ask the person one extra
            question. v2&apos;s templates were chosen where the guard has something to catch.
          </p>
          <ModelTable title={`Dataset v2, open half, ${STORE.v2Open} tasks`} rows={RESULTS.v2} />
          <p>
            Then the hidden half of v2: {RESULTS.v2HiddenTasks} tasks that neither the guard&apos;s rules nor the
            simulated person were ever tuned on, run on {RESULTS.v2HiddenDates} with AsAsked 0.1.5. Wrong purchases
            fell from 7 of {RESULTS.v2HiddenChecks.runs} to 0. The guard caught {RESULTS.v2HiddenChecks.caught} wrong
            carts and missed {RESULTS.v2HiddenChecks.missed}; it stopped {RESULTS.v2HiddenChecks.falseStops} of{" "}
            {RESULTS.v2HiddenChecks.rightCarts} right carts for one extra question.
          </p>
          <ModelTable title={`Dataset v2, hidden half, ${RESULTS.v2HiddenTasks} tasks`} rows={RESULTS.v2Hidden} />
          <p className="meta">
            v1 with AsAsked 0.1.3, v2 open half with 0.1.4. The open halves&apos; run logs are in the repository, in
            data/runs/, with the script that computes these tables (scripts/summarize_runs.py). v2 hidden half with
            0.1.5: its tasks and log stay private until the next guard version has been measured on them or a new
            hidden set exists; then they are published. Until then, their SHA-256: tasks{" "}
            <span className="break-all">{RESULTS.v2HiddenSha256.tasks}</span>, log{" "}
            <span className="break-all">{RESULTS.v2HiddenSha256.log}</span>. Two nemotron-3.5-lightning runs timed out
            and are not counted.
          </p>
        </Section>

        {/* ── 05 Spec ── */}
        <Section id="spec" n="05" title="Spec and code">
          <p>
            AsAsked is an open reference, not a product. The guard&apos;s behaviour is written down as a spec, so that a
            second implementation can be built and checked against it. The library, the sandbox store and the open half
            of the dataset are open source.
          </p>
          <pre className="overflow-x-auto rounded-lg border border-line bg-paper p-4 font-mono text-[12.5px] leading-relaxed">
{`# pip install asasked
from asasked import Guard

guard = Guard("Black ASICS in size 42, "
              "I need to be able to return them.")
guard.check([{"name": "ASICS Gel-Nimbus 26", "brand": "ASICS",
              "color": "Black/White", "size": "42",
              "price": 159.00, "returnable": False}])
# {"decision": "ask", "reasons": ["Asked to be able to
#   return it, the item is final sale: ..."], ...}`}
          </pre>
          <ul className="space-y-1.5 font-mono text-[14px]">
            <li>
              <GitHubLink path="/blob/main/spec/guard.md">spec/guard.md</GitHubLink>{" "}
              <span className="text-faint">— what a guard must do</span>
            </li>
            <li>
              <GitHubLink path="/tree/main/src/asasked">src/asasked</GitHubLink>{" "}
              <span className="text-faint">— guard, store, harness</span>
            </li>
            <li>
              <GitHubLink path="/tree/main/data">data/</GitHubLink>{" "}
              <span className="text-faint">— the open half of the dataset</span>
            </li>
            <li>
              <a href={PYPI_URL} className="link">
                pypi.org/project/asasked
              </a>{" "}
              <span className="text-faint">
                — the package, release{" "}
                <a href={RELEASE_URL} className="link">
                  v{VERSION}
                </a>
              </span>
            </li>
            <li>
              <Link href="/install" className="link">
                asasked.dev/install
              </Link>{" "}
              <span className="text-faint">— setup for Claude Code, Cursor and other agents</span>
            </li>
          </ul>
        </Section>

        {/* ── 06 Limits ── */}
        <Section id="limits" n="06" title="Limitations">
          <ul className="space-y-4">
            {LIMITATIONS.map((l) => (
              <li key={l} className="border-l-2 border-line pl-4 text-muted">
                {l}
              </li>
            ))}
          </ul>
          <p>
            The guard has only been run against our sandbox store, not a real one. If you put it in front of your
            agent&apos;s payment step, we would be glad to hear how it went, wrong stops and misses included:{" "}
            <GitHubLink path="/issues">open an issue</GitHubLink>.
          </p>
        </Section>
      </main>
    </>
  );
}
