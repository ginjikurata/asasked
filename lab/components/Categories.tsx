// Category cards under the chat box. Each card sends a ready-made request to the chat.
// The pictures are simple drawings made for this site (no store photos).

const INK = "#1f1d1a";
const S = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

type Draw = (c: string) => React.ReactNode;

const D: Record<string, Draw> = {
  sneaker: (c) => (
    <>
      <path d="M12 66 C12 50 20 42 32 42 L44 42 C50 52 62 56 76 58 C86 60 90 62 90 66 Z" fill={c} {...S} />
      <rect x="10" y="66" width="82" height="10" rx="5" fill="#fff" {...S} />
      <path d="M40 48 l8 -4 M44 53 l8 -4 M49 57 l8 -4" fill="none" {...S} />
    </>
  ),
  hightop: (c) => (
    <>
      <path d="M22 72 L22 28 C22 22 26 20 32 20 L46 20 L48 50 C56 56 70 60 78 62 C83 64 84 68 84 72 Z" fill={c} {...S} />
      <rect x="18" y="72" width="70" height="10" rx="5" fill="#fff" {...S} />
      <circle cx="34" cy="48" r="6" fill="#fff" {...S} />
      <path d="M38 27 h8 M38 34 h8 M39 41 h8" fill="none" {...S} />
    </>
  ),
  sock: (c) => (
    <>
      <path d="M40 12 h24 v46 c0 10 -4 16 -12 22 l-14 10 c-8 6 -20 2 -22 -6 c-2 -7 2 -12 8 -16 l16 -10 z" fill={c} {...S} />
      <path d="M40 20 h24 M40 27 h24" fill="none" stroke="#fff" strokeWidth={3} />
      <path d="M40 12 h24" fill="none" {...S} />
    </>
  ),
  tent: (c) => (
    <>
      <path d="M14 80 L50 22 L86 80 Z" fill={c} {...S} />
      <path d="M50 44 L40 80 H60 Z" fill={INK} />
      <path d="M50 22 V12 l10 4 l-10 4" fill="#f5a623" {...S} />
      <path d="M6 80 H94" {...S} />
    </>
  ),
  lantern: (c) => (
    <>
      <path d="M40 22 C40 8 60 8 60 22" fill="none" {...S} />
      <rect x="34" y="22" width="32" height="8" rx="2" fill={c} {...S} />
      <rect x="37" y="30" width="26" height="40" rx="4" fill="#ffe9a8" {...S} />
      <path d="M50 40 c-6 8 -4 16 0 18 c4 -2 6 -10 0 -18 z" fill="#f5a623" {...S} />
      <rect x="32" y="70" width="36" height="10" rx="2" fill={c} {...S} />
    </>
  ),
  mug: (c) => (
    <>
      <path d="M40 26 c-4 -6 4 -8 0 -14 M54 26 c-4 -6 4 -8 0 -14" fill="none" {...S} />
      <path d="M66 42 c13 0 13 22 0 22" fill="none" {...S} strokeWidth={4} />
      <path d="M26 34 h40 v36 c0 6 -4 10 -10 10 h-20 c-6 0 -10 -4 -10 -10 z" fill={c} {...S} />
      <path d="M30 40 h32" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  cup: (c) => (
    <>
      <path d="M30 30 h40 l-5 52 h-30 z" fill="#fff" {...S} />
      <path d="M32 48 h36 l-2 18 h-32 z" fill={c} {...S} />
      <rect x="26" y="22" width="48" height="9" rx="3" fill={INK} />
    </>
  ),
  moka: (c) => (
    <>
      <path d="M64 32 c12 0 13 16 3 19" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <path d="M36 50 L40 26 H60 L64 50 Z" fill="#e4e4e4" {...S} />
      <path d="M38 26 L50 15 L62 26 Z" fill="#cfcfcf" {...S} />
      <path d="M34 53 L30 82 H70 L66 53 Z" fill="#cfcfcf" {...S} />
      <rect x="31" y="48" width="38" height="6" rx="1" fill={c} {...S} />
    </>
  ),
  beans: (c) => (
    <>
      <path d="M28 24 l4 -8 h36 l4 8" fill="#cbb08a" {...S} />
      <path d="M28 24 h44 l4 58 h-52 z" fill="#ddc7a3" {...S} />
      <rect x="36" y="42" width="28" height="24" rx="3" fill={c} {...S} />
      <ellipse cx="50" cy="54" rx="6" ry="8" fill="#5a3a22" {...S} strokeWidth={2} />
      <path d="M50 47 c-3 4 3 10 0 14" fill="none" stroke="#fff" strokeWidth={1.5} />
    </>
  ),
  headphones: (c) => (
    <>
      <path d="M24 62 C24 22 76 22 76 62" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <rect x="15" y="54" width="18" height="28" rx="7" fill={c} {...S} />
      <rect x="67" y="54" width="18" height="28" rx="7" fill={c} {...S} />
    </>
  ),
  keyboard: (c) => (
    <>
      <rect x="8" y="34" width="84" height="40" rx="6" fill="#fff" {...S} />
      {[0, 1, 2].map((r) =>
        [0, 1, 2, 3, 4, 5, 6].map((k) => (
          <rect
            key={`${r}${k}`}
            x={14 + k * 11}
            y={40 + r * 10}
            width="8"
            height="7"
            rx="1.5"
            fill={(r + k) % 5 === 0 ? c : "#ecebe7"}
            stroke={INK}
            strokeWidth={1.2}
          />
        )),
      )}
      <rect x="30" y="64" width="40" height="5" rx="1.5" fill={c} stroke={INK} strokeWidth={1.2} />
    </>
  ),
  lamp: (c) => (
    <>
      <path d="M68 40 L88 72 L56 56 Z" fill="#ffe9a8" opacity={0.8} />
      <path d="M44 78 L36 52 L58 32" fill="none" {...S} strokeWidth={3.5} />
      <circle cx="36" cy="52" r="3.5" fill="#fff" {...S} strokeWidth={2} />
      <path d="M52 24 L76 30 L66 50 Z" fill={c} {...S} />
      <rect x="26" y="78" width="38" height="6" rx="3" fill={INK} />
    </>
  ),
  plant: (c) => (
    <>
      <path d="M50 54 C40 42 30 38 24 22 C40 24 48 34 50 54 Z" fill="#4f8a4b" {...S} />
      <path d="M50 54 C58 40 68 34 78 26 C76 42 62 50 50 54 Z" fill="#6aa864" {...S} />
      <path d="M50 54 C46 38 48 24 54 12 C62 28 58 42 50 54 Z" fill="#3f7a3c" {...S} />
      <path d="M32 60 h36 l-5 24 h-26 z" fill={c} {...S} />
      <rect x="29" y="53" width="42" height="9" rx="2" fill={c} {...S} />
    </>
  ),
  cactus: (c) => (
    <>
      <path d="M44 48 h-6 c-4 0 -6 -3 -6 -6 v-8 c0 -5 7 -5 7 0 v6 h5" fill="#5d9b57" {...S} />
      <path d="M56 42 h6 c3 0 5 -2 5 -5 v-6 c0 -5 -7 -5 -7 0 v5 h-4" fill="#5d9b57" {...S} />
      <path d="M44 66 V28 c0 -8 12 -8 12 0 V66 z" fill="#5d9b57" {...S} />
      <path d="M50 30 v30" fill="none" stroke="#3f7a3c" strokeWidth={1.5} />
      <path d="M34 64 h32 l-4 20 h-24 z" fill={c} {...S} />
    </>
  ),
  can: (c) => (
    <>
      <path d="M36 44 c0 -14 22 -14 22 0" fill="none" {...S} strokeWidth={4} />
      <path d="M64 50 c14 0 14 24 0 24" fill="none" {...S} strokeWidth={4} />
      <path d="M32 58 L14 38" fill="none" {...S} strokeWidth={6} />
      <path d="M8 36 l9 -6 l4 8 z" fill={c} {...S} />
      <path d="M30 44 h34 v34 c0 3 -2 5 -5 5 h-24 c-3 0 -5 -2 -5 -5 z" fill={c} {...S} />
    </>
  ),
  gift: (c) => (
    <>
      <path d="M50 32 C40 16 26 20 33 32 Z M50 32 C60 16 74 20 67 32 Z" fill="#fff" {...S} />
      <rect x="22" y="42" width="56" height="40" rx="3" fill={c} {...S} />
      <rect x="18" y="32" width="64" height="12" rx="3" fill={c} {...S} />
      <path d="M50 33.5 V80.5" stroke="#fff" strokeWidth={7} />
    </>
  ),
  candle: (c) => (
    <>
      <path d="M50 14 c-6 8 -6 16 0 18 c6 -2 6 -10 0 -18 z" fill="#f5a623" {...S} />
      <path d="M50 32 v8" {...S} />
      <rect x="33" y="40" width="34" height="42" rx="4" fill={c} {...S} />
      <rect x="38" y="54" width="24" height="14" rx="2" fill="#fff" {...S} strokeWidth={1.5} />
    </>
  ),
  bear: (c) => (
    <>
      <ellipse cx="50" cy="76" rx="18" ry="12" fill={c} {...S} />
      <circle cx="33" cy="28" r="8" fill={c} {...S} />
      <circle cx="67" cy="28" r="8" fill={c} {...S} />
      <circle cx="50" cy="44" r="20" fill={c} {...S} />
      <ellipse cx="50" cy="52" rx="8" ry="6" fill="#f3e0c8" {...S} strokeWidth={2} />
      <circle cx="43" cy="40" r="2.2" fill={INK} />
      <circle cx="57" cy="40" r="2.2" fill={INK} />
      <circle cx="50" cy="50" r="2.5" fill={INK} />
    </>
  ),
  record: (c) => (
    <>
      <circle cx="50" cy="50" r="34" fill={INK} />
      <circle cx="50" cy="50" r="27" fill="none" stroke="#4a4744" strokeWidth={1} />
      <circle cx="50" cy="50" r="20" fill="none" stroke="#4a4744" strokeWidth={1} />
      <circle cx="50" cy="50" r="11" fill={c} />
      <circle cx="50" cy="50" r="2" fill="#fff" />
    </>
  ),
  player: (c) => (
    <>
      <rect x="10" y="30" width="80" height="46" rx="5" fill="#d9b88f" {...S} />
      <circle cx="42" cy="53" r="18" fill={INK} />
      <circle cx="42" cy="53" r="6" fill={c} />
      <path d="M78 36 L74 60 L62 65" fill="none" {...S} />
      <circle cx="78" cy="36" r="3.5" fill="#fff" {...S} strokeWidth={2} />
    </>
  ),
  cassette: (c) => (
    <>
      <rect x="12" y="28" width="76" height="46" rx="5" fill={c} {...S} />
      <rect x="21" y="36" width="58" height="20" rx="3" fill="#fff" {...S} />
      <circle cx="37" cy="46" r="5" fill="none" {...S} strokeWidth={2} />
      <circle cx="63" cy="46" r="5" fill="none" {...S} strokeWidth={2} />
      <path d="M28 74 l4 -8 h36 l4 8" fill="#fff" {...S} />
    </>
  ),
  bowl: (c) => (
    <>
      <path d="M18 54 h64 l-9 24 h-46 z" fill={c} {...S} />
      <ellipse cx="50" cy="54" rx="32" ry="7" fill="#a86b3c" {...S} />
      <circle cx="42" cy="51" r="3" fill="#7a4a26" />
      <circle cx="54" cy="50" r="3" fill="#7a4a26" />
      <circle cx="61" cy="54" r="3" fill="#7a4a26" />
    </>
  ),
  ball: () => (
    <>
      <circle cx="50" cy="52" r="26" fill="#d8e05a" {...S} />
      <path d="M27 42 c11 5 11 19 0 22 M73 42 c-11 5 -11 19 0 22" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  bone: (c) => (
    <g transform="rotate(-25 50 52)">
      <circle cx="26" cy="46" r="8" fill={c} {...S} />
      <circle cx="26" cy="58" r="8" fill={c} {...S} />
      <circle cx="74" cy="46" r="8" fill={c} {...S} />
      <circle cx="74" cy="58" r="8" fill={c} {...S} />
      <rect x="26" y="45" width="48" height="14" fill={c} />
      <path d="M28 45 H72 M28 59 H72" {...S} />
    </g>
  ),
};

type Category = {
  kicker: string;
  title: string;
  ask: string;
  from: string;
  to: string;
  tint: string;
  pics: [string, string, string];
};

export const CATEGORIES: Category[] = [
  { kicker: "Shoes", title: "Sneakers", ask: "white sneakers under $150", from: "#41557a", to: "#22304a", tint: "#3d5a8c", pics: ["sock", "sneaker", "hightop"] },
  { kicker: "Outdoors", title: "Camping", ask: "tent for two people under $300", from: "#557a52", to: "#2c4530", tint: "#d9553a", pics: ["lantern", "tent", "mug"] },
  { kicker: "Kitchen", title: "Coffee", ask: "pour-over coffee kit", from: "#bb6a45", to: "#8a3f26", tint: "#b8542f", pics: ["beans", "cup", "moka"] },
  { kicker: "Tech", title: "Desk setup", ask: "mechanical keyboard under $120", from: "#48484d", to: "#1f1f22", tint: "#e0703a", pics: ["lamp", "headphones", "keyboard"] },
  { kicker: "Home", title: "Plants & pots", ask: "ceramic plant pot", from: "#b99a4c", to: "#8c6c27", tint: "#d26b46", pics: ["cactus", "plant", "can"] },
  { kicker: "Gifts", title: "Under $50", ask: "a gift under $50", from: "#ad4f74", to: "#7a2b4b", tint: "#c8406a", pics: ["candle", "gift", "bear"] },
  { kicker: "Music", title: "Vinyl", ask: "record player", from: "#67558a", to: "#3a2d55", tint: "#e0b93a", pics: ["cassette", "record", "player"] },
  { kicker: "Pets", title: "For the dog", ask: "dog toys", from: "#447a96", to: "#284d63", tint: "#c8553a", pics: ["ball", "bowl", "bone"] },
];

export function Pic({ name, color }: { name: string; color: string }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
      {D[name](color)}
    </svg>
  );
}

export function Categories({ onPick }: { onPick: (q: string) => void }) {
  return (
    <section aria-labelledby="ideas" className="pb-8">
      <div className="px-[var(--gutter)]">
        <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">Ideas</p>
        <h2 id="ideas" className="mt-2 font-serif text-[30px] font-medium leading-tight tracking-[-0.01em] sm:text-[36px]">
          Not sure where to start?
        </h2>
      </div>
      <ul className="mt-6 flex snap-x snap-mandatory scroll-px-[var(--gutter)] gap-3 overflow-x-auto px-[var(--gutter)] pb-4 after:block after:w-16 after:shrink-0 after:content-[''] [mask-image:linear-gradient(to_right,#000_calc(100%-80px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CATEGORIES.map((c) => (
          <li key={c.title} className="shrink-0 snap-start">
            <button
              type="button"
              onClick={() => onPick(c.ask)}
              aria-label={`${c.title}: ask for “${c.ask}”`}
              className="group relative flex h-[360px] w-[270px] flex-col items-center overflow-hidden rounded-[22px] pt-9 text-center transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:w-[300px]"
              style={{ background: `linear-gradient(180deg, ${c.from}, ${c.to})` }}
            >
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/55">{c.kicker}</span>
              <span className="mt-2 font-serif text-[30px] leading-tight text-white">{c.title}</span>
              <span aria-hidden className="absolute inset-x-0 bottom-6 flex h-[170px] justify-center">
                <span className="absolute bottom-0 left-1/2 h-[136px] w-[104px] -translate-x-[132%] rotate-[-9deg] rounded-[14px] bg-[#efe9df] p-3 shadow-[0_8px_20px_rgb(0_0_0/0.25)] transition-transform duration-300 group-hover:-translate-x-[142%] group-hover:rotate-[-12deg]">
                  <Pic name={c.pics[0]} color={c.tint} />
                </span>
                <span className="absolute bottom-0 left-1/2 h-[136px] w-[104px] translate-x-[32%] rotate-[9deg] rounded-[14px] bg-[#efe9df] p-3 shadow-[0_8px_20px_rgb(0_0_0/0.25)] transition-transform duration-300 group-hover:translate-x-[42%] group-hover:rotate-[12deg]">
                  <Pic name={c.pics[2]} color={c.tint} />
                </span>
                <span className="absolute bottom-0 left-1/2 z-10 h-[164px] w-[128px] -translate-x-1/2 rounded-[16px] bg-[#f8f5f0] p-3 shadow-[0_12px_28px_rgb(0_0_0/0.3)] transition-transform duration-300 group-hover:-translate-y-1.5">
                  <Pic name={c.pics[1]} color={c.tint} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
