// Sign in with a Solana or EVM wallet (MetaMask, Coinbase Wallet…) by signing a short text. No transaction, no fee, no money moves.
// The search history stays in this browser's storage and is never sent to us. When the lab server
// is running, the same signature also signs in to the account (profile, agent access, saved carts).

export type Session = { address: string; wallet: string; at: string; server?: boolean };
export type Past = { q: string; at: string; fits?: number };

export type WalletChoice = { name: string; icon?: string; evm?: boolean; connect(): Promise<{ address: string; sign(msg: Uint8Array): Promise<Uint8Array> }> };

const SESSION = "asasked.session";
const HISTORY = (a: string) => `asasked.history.${a}`;
const EVENT = "asasked:wallet";
const MAX = 50;

// ---- storage (may be blocked: private windows, cleared site data) ----

function read<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

export const getSession = () => read<Session>(SESSION);
const changed = () => dispatchEvent(new Event(EVENT));
export function onWalletChange(fn: () => void) {
  addEventListener(EVENT, fn);
  addEventListener("storage", fn);
  return () => {
    removeEventListener(EVENT, fn);
    removeEventListener("storage", fn);
  };
}

// ---- the lab server (accounts). The static site works without it. ----

let open: Promise<boolean> | null = null;
export function serverOpen(): Promise<boolean> {
  open ??= fetch("/api/health", { credentials: "same-origin" })
    .then((r) => r.json())
    .then((j) => j?.ok === true)
    .catch(() => false);
  return open;
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? "Something went wrong. Try again.");
  return j as T;
}

// Makes this browser agree with the server: a server sign-in made elsewhere on the site shows up
// here, and a server session that expired is no longer shown as one.
export async function syncServer() {
  if (!(await serverOpen())) return;
  try {
    const { address } = await (await fetch("/api/me", { credentials: "same-origin" })).json();
    const s = getSession();
    if (address && (s?.address !== address || !s?.server)) {
      write(SESSION, { address, wallet: s && s.address === address ? s.wallet : "a wallet", at: new Date().toISOString(), server: true });
      changed();
    } else if (!address && s?.server) {
      write(SESSION, { ...s, server: false });
      changed();
    }
  } catch {}
}

export async function signOut() {
  const s = getSession();
  write(SESSION, null);
  changed();
  if (s?.server) await post("/api/auth/logout").catch(() => {});
}

// After the account is deleted on the server: forget it here too, search history included.
export function forget() {
  const s = getSession();
  if (s) write(HISTORY(s.address), null);
  write(SESSION, null);
  changed();
}

export function getHistory(): Past[] {
  const s = getSession();
  return s ? (read<Past[]>(HISTORY(s.address)) ?? []) : [];
}

export function remember(q: string, fits?: number) {
  const s = getSession();
  if (!s || !q) return;
  const rest = getHistory().filter((h) => h.q.toLowerCase() !== q.toLowerCase());
  write(HISTORY(s.address), [{ q, at: new Date().toISOString(), fits }, ...rest].slice(0, MAX));
  changed();
}

export function clearHistory() {
  const s = getSession();
  if (s) write(HISTORY(s.address), null);
  changed();
}

// ---- base58 ----

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58decode(text: string): Uint8Array {
  let n = BigInt(0);
  for (const c of text) {
    const i = B58.indexOf(c);
    if (i < 0) throw new Error("not base58");
    n = n * BigInt(58) + BigInt(i);
  }
  const out: number[] = [];
  while (n > BigInt(0)) {
    out.unshift(Number(n % BigInt(256)));
    n /= BigInt(256);
  }
  for (const c of text) {
    if (c !== "1") break;
    out.unshift(0);
  }
  return new Uint8Array(out);
}

export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

// ---- finding wallets: the Wallet Standard handshake, plus the older injected objects ----

type Std = { name: string; icon?: string; chains: readonly string[]; accounts: readonly { address: string; chains: readonly string[] }[]; features: Record<string, any> };

export function findWallets(onChange: (w: WalletChoice[]) => void): () => void {
  const std = new Map<string, Std>();
  const emit = () => {
    const list: WalletChoice[] = [];
    for (const w of std.values()) {
      if (!w.chains.some((c) => c.startsWith("solana:")) || !w.features["standard:connect"] || !w.features["solana:signMessage"]) continue;
      list.push({
        name: w.name,
        icon: w.icon,
        async connect() {
          let accounts = w.accounts;
          if (!accounts.length) accounts = (await w.features["standard:connect"].connect()).accounts;
          const account = accounts.find((a) => a.chains.some((c) => c.startsWith("solana:"))) ?? accounts[0];
          if (!account) throw new Error(`${w.name} gave no account`);
          return {
            address: account.address,
            async sign(message: Uint8Array) {
              const [r] = await w.features["solana:signMessage"].signMessage({ account, message });
              return r.signature as Uint8Array;
            },
          };
        },
      });
    }
    // EVM wallets (EIP-6963, else window.ethereum): personal_sign of the same text. The account is
    // the 0x address in lower case.
    for (const { name: base, icon, provider } of evmList()) {
      const name = list.some((w) => w.name === base) ? `${base} (EVM)` : base;
      list.push({
        name,
        icon,
        evm: true,
        async connect() {
          const [addr] = (await provider.request({ method: "eth_requestAccounts" })) as string[];
          if (!addr) throw new Error(`${base} gave no account`);
          const address = addr.toLowerCase();
          evmChosen.set(name, provider);
          return {
            address,
            async sign(message: Uint8Array) {
              const hex = `0x${Array.from(message, (b) => b.toString(16).padStart(2, "0")).join("")}`;
              const sig = String(await provider.request({ method: "personal_sign", params: [hex, addr] }));
              if (!/^0x[0-9a-fA-F]{130}$/.test(sig)) throw new Error(`${base} gave an unexpected signature.`);
              return Uint8Array.from(sig.slice(2).match(/../g)!, (h) => parseInt(h, 16));
            },
          };
        },
      });
    }
    // Wallets too old for the standard still inject an object on window.
    const win = window as any;
    const legacy: [string, any][] = [
      ["Phantom", win.phantom?.solana],
      ["Solflare", win.solflare],
    ];
    for (const [name, p] of legacy) {
      if (!p?.signMessage || list.some((w) => w.name === name)) continue;
      list.push({
        name,
        async connect() {
          const r = await p.connect();
          const address = String((r?.publicKey ?? p.publicKey).toString());
          return {
            address,
            async sign(message: Uint8Array) {
              const s = await p.signMessage(message, "utf8");
              return (s?.signature ?? s) as Uint8Array;
            },
          };
        },
      });
    }
    onChange(list);
  };
  const register = (...ws: Std[]) => {
    for (const w of ws) std.set(w.name, w);
    emit();
    return () => {};
  };
  const onRegister = (e: Event) => (e as CustomEvent).detail?.({ register });
  addEventListener("wallet-standard:register-wallet", onRegister);
  addEventListener("eip6963:announceProvider", onAnnounce);
  addEventListener("eip6963:announceProvider", emit);
  dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: { register } }));
  dispatchEvent(new Event("eip6963:requestProvider"));
  emit();
  const late = setTimeout(emit, 600); // legacy objects can appear a moment after load
  return () => {
    clearTimeout(late);
    removeEventListener("wallet-standard:register-wallet", onRegister);
    removeEventListener("eip6963:announceProvider", emit);
  };
}

// ---- signing in ----

export function signInText(address: string) {
  const host = location.host;
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  // Plain text on purpose: a first line like "<host> wants you to sign in with your Solana account:"
  // makes Phantom parse it as strict Sign-In With Solana and reject anything not in that exact shape.
  return [
    `Sign in to AsAsked Lab (${host})`,
    "",
    "This is not a transaction and costs nothing. It only keeps your search history in this browser.",
    "",
    `Wallet: ${address}`,
    `Time: ${new Date().toISOString()}`,
    `Code: ${nonce}`,
  ].join("\n");
}

// Ed25519 check of the wallet's signature against its own address. Browsers without Ed25519 in
// WebCrypto skip the check; the session only lives in this browser either way.
async function verify(address: string, message: Uint8Array, signature: Uint8Array) {
  if (address.startsWith("0x")) return true; // EVM: only the server checks (it needs keccak and secp256k1)
  try {
    const key = await crypto.subtle.importKey("raw", b58decode(address) as BufferSource, { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, signature as BufferSource, message as BufferSource);
  } catch {
    return true;
  }
}

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));

export async function signIn(w: WalletChoice): Promise<Session> {
  const acct = await w.connect();
  if (await serverOpen()) {
    const c = await post<{ nonce: string; text: string }>("/api/auth/challenge", { address: acct.address });
    const signature = await acct.sign(new TextEncoder().encode(c.text));
    await post("/api/auth/verify", { nonce: c.nonce, signature: b64(signature) });
    const s: Session = { address: acct.address, wallet: w.name, at: new Date().toISOString(), server: true };
    write(SESSION, s);
    changed();
    return s;
  }
  const message = new TextEncoder().encode(signInText(acct.address));
  const signature = await acct.sign(message);
  if (!(await verify(acct.address, message, signature))) throw new Error("The signature did not match this wallet.");
  const s: Session = { address: acct.address, wallet: w.name, at: new Date().toISOString() };
  write(SESSION, s);
  changed();
  return s;
}

// ---- paying a devnet test request from a browser wallet extension ----
// Extensions do not open solana: links, so the lab server builds the same transfer as an UNSIGNED
// transaction and the extension shows it, signs it and sends it. Only the account the person signed
// in with may pay. Neither this page nor the server ever sees a key.

function b58encode(bytes: Uint8Array): string {
  let n = BigInt(0);
  for (const b of bytes) n = n * BigInt(256) + BigInt(b);
  let out = "";
  while (n > BigInt(0)) {
    out = B58[Number(n % BigInt(58))] + out;
    n /= BigInt(58);
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

function standardWallets(): Std[] {
  const found = new Map<string, Std>();
  const register = (...ws: Std[]) => {
    for (const w of ws) found.set(w.name, w);
    return () => {};
  };
  const onRegister = (e: Event) => (e as CustomEvent).detail?.({ register });
  addEventListener("wallet-standard:register-wallet", onRegister);
  dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: { register } }));
  removeEventListener("wallet-standard:register-wallet", onRegister);
  return [...found.values()];
}

export function canSendFromBrowser(): boolean {
  return standardWallets().some((w) => w.features["solana:signAndSendTransaction"] && w.features["standard:connect"]);
}

// Returns the transaction signature once the wallet has sent it.
export async function payFromBrowser(address: string, transaction: Uint8Array, chain = "solana:devnet"): Promise<string> {
  const able = standardWallets().filter((w) => w.features["solana:signAndSendTransaction"] && w.features["standard:connect"]);
  if (!able.length) throw new Error("No wallet extension in this browser can send a transaction. Scan the QR code with a phone wallet instead.");
  const pref = getSession()?.wallet;
  able.sort((a, b) => Number(b.name === pref) - Number(a.name === pref));
  for (const w of able) {
    let accounts = w.accounts;
    if (!accounts.some((a) => a.address === address)) accounts = (await w.features["standard:connect"].connect()).accounts;
    const account = accounts.find((a) => a.address === address);
    if (!account) continue;
    const [r] = await w.features["solana:signAndSendTransaction"].signAndSendTransaction({ account, transaction, chain });
    return b58encode(r.signature as Uint8Array);
  }
  throw new Error(`Your wallet is on another account. Switch it to the one you signed in with (${short(address)}), then try again.`);
}

// --- EVM wallets (Base Sepolia test payments only) ---
// Any EIP-1193 wallet the browser has: announced by EIP-6963, else window.ethereum.
type Eip1193 = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
const BASE_SEPOLIA_HEX = "0x14a34"; // 84532

type EvmWallet = { name: string; icon?: string; rdns?: string; provider: Eip1193 };
const announced = new Map<string, EvmWallet>(); // by rdns or name
const evmChosen = new Map<string, Eip1193>(); // sign-in wallet name -> its provider
let evmAsked = false;

function onAnnounce(e: Event) {
  const d = (e as CustomEvent).detail as { info?: { name?: string; icon?: string; rdns?: string }; provider?: Eip1193 } | undefined;
  if (!d?.provider?.request || !d.info?.name) return;
  announced.set(d.info.rdns || d.info.name, { name: d.info.name, icon: d.info.icon, rdns: d.info.rdns, provider: d.provider });
}

// Every EVM wallet the browser has: announced by EIP-6963, else the one on window.ethereum.
function evmList(): EvmWallet[] {
  if (typeof window === "undefined") return [];
  // Ask once. Wallets answer requestProvider synchronously, and findWallets re-lists on every
  // answer, so asking again here looped forever (the tab froze) whenever an EVM wallet was installed.
  if (!evmAsked) {
    evmAsked = true;
    addEventListener("eip6963:announceProvider", onAnnounce);
    dispatchEvent(new Event("eip6963:requestProvider"));
  }
  const found = [...announced.values()];
  const legacy = (globalThis as { ethereum?: Eip1193 & { isMetaMask?: boolean; isCoinbaseWallet?: boolean } }).ethereum;
  if (!found.length && legacy?.request)
    found.push({ name: legacy.isCoinbaseWallet ? "Coinbase Wallet" : legacy.isMetaMask ? "MetaMask" : "Browser wallet (EVM)", provider: legacy });
  return found;
}

// The signed-in EVM wallet first, so a payment opens the same wallet the person signed in with.
function evmProviders(): Eip1193[] {
  const all = evmList();
  const list = all.map((w) => w.provider);
  const name = getSession()?.wallet ?? "";
  const mine = evmChosen.get(name) ?? all.find((w) => w.name === name || `${w.name} (EVM)` === name)?.provider;
  return mine ? [mine, ...list.filter((p) => p !== mine)] : list;
}

export const canSendFromEvm = () => typeof window !== "undefined" && evmProviders().length > 0;

const code = (e: unknown) => (e as { code?: number })?.code;

// Connects an EVM wallet, moves it to Base Sepolia (asks to add it if missing), lets the server build
// the unsigned call for that payer, and sends it. Returns the transaction hash.
export async function payFromEvm(build: (from: string) => Promise<{ to: string; data: string; value: string; chainId: string }>): Promise<string> {
  const [p] = evmProviders();
  if (!p) throw new Error("No EVM wallet in this browser. Scan the QR code with a phone wallet instead.");
  const [from] = (await p.request({ method: "eth_requestAccounts" })) as string[];
  if (!from) throw new Error("The wallet gave no account.");
  if ((await p.request({ method: "eth_chainId" })) !== BASE_SEPOLIA_HEX) {
    try {
      await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: BASE_SEPOLIA_HEX }] });
    } catch (e) {
      if (code(e) !== 4902) throw e;
      await p.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: BASE_SEPOLIA_HEX,
            chainName: "Base Sepolia",
            nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: ["https://sepolia.base.org"],
            blockExplorerUrls: ["https://sepolia.basescan.org"],
          },
        ],
      });
    }
    if ((await p.request({ method: "eth_chainId" })) !== BASE_SEPOLIA_HEX) throw new Error("The wallet is not on Base Sepolia. Switch it there, then try again.");
  }
  const call = await build(from);
  if (call.chainId !== BASE_SEPOLIA_HEX) throw new Error("This payment is not for Base Sepolia.");
  return (await p.request({ method: "eth_sendTransaction", params: [{ from, to: call.to, data: call.data, value: call.value }] })) as string;
}
