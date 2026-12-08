// Where Shopify store results must ship. The person picks it in the header and the choice is kept in
// this browser; the default is US until they pick. No location or IP lookup.
// Fixed names, not Intl.DisplayNames: the server and the browser name some regions differently,
// and the prerendered page must match.
export const COUNTRIES: Record<string, string> = {
  AE: "United Arab Emirates", AR: "Argentina", AT: "Austria", AU: "Australia", BE: "Belgium", BR: "Brazil",
  CA: "Canada", CH: "Switzerland", CL: "Chile", CN: "China", CO: "Colombia", CZ: "Czechia", DE: "Germany",
  DK: "Denmark", EE: "Estonia", ES: "Spain", FI: "Finland", FR: "France", GB: "United Kingdom", GE: "Georgia",
  GR: "Greece", HK: "Hong Kong", HU: "Hungary", ID: "Indonesia", IE: "Ireland", IL: "Israel", IN: "India",
  IT: "Italy", JP: "Japan", KR: "South Korea", KZ: "Kazakhstan", LT: "Lithuania", LV: "Latvia", MX: "Mexico",
  MY: "Malaysia", NL: "Netherlands", NO: "Norway", NZ: "New Zealand", PE: "Peru", PH: "Philippines", PL: "Poland",
  PT: "Portugal", RO: "Romania", RS: "Serbia", RU: "Russia", SA: "Saudi Arabia", SE: "Sweden", SG: "Singapore",
  SK: "Slovakia", TH: "Thailand", TR: "Turkey", TW: "Taiwan", UA: "Ukraine", US: "United States", VN: "Vietnam",
  ZA: "South Africa",
};

export const DEFAULT_SHIP_TO = "US";
export const SHIP_OPTIONS = Object.keys(COUNTRIES).sort((a, b) => COUNTRIES[a].localeCompare(COUNTRIES[b], "en"));

const KEY = "asasked-ship-to";
const EVENT = "asasked-ship-to";

// The flag emoji from the two-letter code (regional indicator letters).
export const flag = (code: string) => String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));

export function getShipTo(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && saved in COUNTRIES) return saved;
  } catch {}
  return DEFAULT_SHIP_TO;
}

export function setShipTo(code: string) {
  if (!(code in COUNTRIES)) return;
  try {
    localStorage.setItem(KEY, code);
  } catch {}
  dispatchEvent(new CustomEvent(EVENT, { detail: code }));
}

// Calls back when the country changes in this tab or another one.
export function onShipToChange(cb: (code: string) => void) {
  const here = (e: Event) => cb((e as CustomEvent<string>).detail);
  const other = (e: StorageEvent) => e.key === KEY && cb(getShipTo());
  addEventListener(EVENT, here);
  addEventListener("storage", other);
  return () => {
    removeEventListener(EVENT, here);
    removeEventListener("storage", other);
  };
}
