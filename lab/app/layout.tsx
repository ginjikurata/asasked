import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter_Tight, Newsreader } from "next/font/google";
import { FooterAccount } from "@/components/FooterAccount";
import { ShipToPicker } from "@/components/ShipToPicker";
import { WalletButton } from "@/components/WalletButton";
import { MARK_END, MARK_PATH } from "@/lib/mark";
import { LAUNCHED } from "@/lib/site";
import "./globals.css";

const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"], weight: ["400", "500"] });


export const metadata: Metadata = {
  metadataBase: new URL("https://lab.asasked.dev"),
  title: { default: "Shopping agent chat · AsAsked Lab", template: "%s · AsAsked Lab" },
  description:
    "Say what you want in a chat. The agent searches online stores and checks each result against your size, colour and budget. You pay the store directly; we never hold your money.",
  robots: LAUNCHED ? undefined : { index: false, follow: false },
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    siteName: "AsAsked Lab",
    title: "Shopping agent chat · AsAsked Lab",
    description: "Say what you want. The agent searches online stores and checks each result. You pay the store directly.",
    url: "./",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "AsAsked Lab" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"], title: "Shopping agent chat · AsAsked Lab", description: "Say what you want. The agent searches online stores and checks each result." },
};

// Who runs the site, for search engines (schema.org).
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://asasked.dev/#org", name: "AsAsked", url: "https://asasked.dev" },
    {
      "@type": "WebSite",
      "@id": "https://lab.asasked.dev/#site",
      name: "AsAsked Lab",
      url: "https://lab.asasked.dev",
      publisher: { "@id": "https://asasked.dev/#org" },
    },
  ],
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

function Mark() {
  return (
    <svg viewBox="0 0 6 4" className="h-4 w-6" aria-hidden shapeRendering="crispEdges">
      {MARK_PATH.map(([x, y]) => (
        <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" className="fill-ink" />
      ))}
      <rect x={MARK_END[0]} y={MARK_END[1]} width="1" height="1" className="fill-signal" />
    </svg>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${interTight.variable} ${plexMono.variable} ${newsreader.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        <a
          href="#content"
          className="sr-only rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-paper focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-30"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-20 bg-paper/80 backdrop-blur">
          <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 px-[var(--gutter)]">
            <nav aria-label="Main" className="flex items-center justify-self-start">
              <div className="flex items-center rounded-full border border-line p-1 text-sm">
                <a href="/" className="rounded-full px-3 py-1.5 hover:bg-wash">
                  Chat
                </a>
                <a href="/account" className="rounded-full px-3 py-1.5 hover:bg-wash max-[419px]:hidden">
                  Account
                </a>
                <a href="/coming" className="hidden rounded-full px-3 py-1.5 hover:bg-wash md:block">
                  What&apos;s coming
                </a>
              </div>
            </nav>
            <a href="/" className="flex items-center gap-2 font-serif text-[22px] font-medium tracking-tight">
              <Mark />
              <span className="max-[359px]:hidden">AsAsked</span>
            </a>
            <div className="flex items-center justify-self-end gap-2 sm:gap-3">
              <ShipToPicker />
              <a
                href="/coming"
                title="What's coming next"
                className="hidden rounded-full border border-signal/30 bg-signal-soft px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-signal-ink hover:border-signal sm:block"
              >
                Beta
              </a>
              <WalletButton />
            </div>
          </div>
        </header>
        <div id="content" tabIndex={-1} className="outline-none">
          {children}
        </div>
        <footer className="mt-16 bg-ink text-paper">
          <div className="mx-auto w-full max-w-[1200px] px-[var(--gutter)] pt-14 sm:pt-20">
            <div className="grid gap-10 border-b border-paper/15 pb-12 md:grid-cols-2">
              <FooterAccount />
              <div>
                <p className="font-serif text-[28px] leading-tight sm:text-[34px]">Use it from any browser.</p>
                <p className="mt-2 max-w-[42ch] text-[15px] text-paper/65">Nothing to install, on your phone or your computer.</p>
                <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-paper/25 px-4 py-2 font-mono text-sm">
                  <span aria-hidden className="text-signal">●</span> lab.asasked.dev
                </p>
              </div>
            </div>
            <div className="grid gap-8 py-10 text-sm text-paper/60 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-16">
              <div>
                <a href="/" className="flex items-center gap-2 font-serif text-[22px] font-medium text-paper">
                  AsAsked
                </a>
                <p className="mt-2 max-w-[30ch]">A shopping agent that checks what it finds. You pay the store.</p>
                <nav className="mt-4 flex flex-wrap gap-x-5 text-paper" aria-label="Site">
                  <a href="/" className="py-2 hover:underline">Chat</a>
                  <a href="/stores" className="py-2 hover:underline">Stores</a>
                  <a href="/search" className="py-2 hover:underline">Products</a>
                  <a href="/gift-cards" className="py-2 hover:underline">Gift cards</a>
                  <a href="/account" className="py-2 hover:underline">Account</a>
                  <a href="/coming" className="py-2 hover:underline">What&apos;s coming</a>
                  <a href="https://asasked.dev" className="py-2 hover:underline">asasked.dev</a>
                </nav>
              </div>
              <div className="flex flex-col gap-3 [&_a]:text-paper">
                <p>
                  An experiment by{" "}
                  <a href="https://asasked.dev" className="link">
                    AsAsked
                  </a>
                  , made by{" "}
                  <a href="https://concord.solutions" className="link">
                    Concord
                  </a>
                  . Store names and trademarks belong to their owners; a listing here is not an endorsement.
                </p>
                <p>
                  This is a beta.{" "}
                  <a href="/coming" className="link">
                    See what&apos;s coming
                  </a>{" "}
                  or{" "}
                  <a href="/demo" className="link">
                    watch the agent demo
                  </a>
                  .
                </p>
                <p>
                  No ads, no trackers, no email or password. Chat messages go to our server and to an AI model to get an answer; we do not save them. If
                  you open an{" "}
                  <a href="/account" className="link">
                    account
                  </a>{" "}
                  with your wallet, we keep your wallet address, the sizes and budget you save and the carts your agent saves, with
                  one cookie that keeps you signed in. A delivery address, if you add one, is locked with your wallet before it
                  leaves your browser, and we cannot read it. You can delete all of it from the account page.
                </p>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
