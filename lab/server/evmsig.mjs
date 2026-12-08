// Checks an EVM wallet's personal_sign (EIP-191) signature, so a person can sign in with MetaMask,
// Coinbase Wallet or any other EVM wallet. Only checking: nothing here can sign for anyone.
// Node has SHA3-256 but not Keccak-256 (different padding), and no secp256k1 recovery, so both are
// written out below with BigInt. Slow next to a native library, but a sign-in checks one signature.

const M64 = (1n << 64n) - 1n;
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const rotl = (x, n) => (n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64);

function keccakF(s) {
  for (let round = 0; round < 24; round++) {
    const c = [0, 1, 2, 3, 4].map((x) => s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20]);
    for (let x = 0; x < 5; x++) {
      const d = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1);
      for (let y = 0; y < 25; y += 5) s[x + y] ^= d;
    }
    const b = new Array(25);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(s[x + 5 * y], ROT[x + 5 * y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) s[x + 5 * y] = b[x + 5 * y] ^ (~b[((x + 1) % 5) + 5 * y] & M64 & b[((x + 2) % 5) + 5 * y]);
    s[0] ^= RC[round];
  }
}

// Keccak-256 as Ethereum uses it (padding 0x01, not SHA3's 0x06).
export function keccak256(data) {
  const msg = Buffer.from(data);
  const rate = 136;
  const padded = Buffer.alloc(Math.ceil((msg.length + 1) / rate) * rate);
  msg.copy(padded);
  padded[msg.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const s = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) s[i] ^= padded.readBigUInt64LE(off + i * 8);
    keccakF(s);
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) out.writeBigUInt64LE(s[i], i * 8);
  return out;
}

// --- secp256k1 ---
const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];

const mod = (a, m = P) => ((a % m) + m) % m;
function inv(a, m = P) {
  let [r0, r1, t0, t1] = [mod(a, m), m, 1n, 0n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  if (r0 !== 1n) throw new Error("no inverse");
  return mod(t0, m);
}
function powmod(b, e, m = P) {
  let r = 1n;
  b = mod(b, m);
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return r;
}

// Jacobian points [X, Y, Z]; Z = 0 is the point at infinity.
const INF = [0n, 1n, 0n];
function dbl([X, Y, Z]) {
  if (Z === 0n || Y === 0n) return INF;
  const s = mod(4n * X * Y * Y);
  const m = mod(3n * X * X);
  const X3 = mod(m * m - 2n * s);
  return [X3, mod(m * (s - X3) - 8n * Y ** 4n), mod(2n * Y * Z)];
}
function add(p, q) {
  if (p[2] === 0n) return q;
  if (q[2] === 0n) return p;
  const [X1, Y1, Z1] = p;
  const [X2, Y2, Z2] = q;
  const z1 = mod(Z1 * Z1);
  const z2 = mod(Z2 * Z2);
  const u1 = mod(X1 * z2);
  const u2 = mod(X2 * z1);
  const s1 = mod(Y1 * z2 * Z2);
  const s2 = mod(Y2 * z1 * Z1);
  if (u1 === u2) return s1 === s2 ? dbl(p) : INF;
  const h = mod(u2 - u1);
  const r = mod(s2 - s1);
  const h2 = mod(h * h);
  const h3 = mod(h2 * h);
  const X3 = mod(r * r - h3 - 2n * u1 * h2);
  return [X3, mod(r * (u1 * h2 - X3) - s1 * h3), mod(h * Z1 * Z2)];
}
function mul(pt, k) {
  let r = INF;
  for (let i = BigInt(k.toString(2).length - 1); i >= 0n; i--) {
    r = dbl(r);
    if ((k >> i) & 1n) r = add(r, pt);
  }
  return r;
}
function affine([X, Y, Z]) {
  if (Z === 0n) return null;
  const zi = inv(Z);
  const zi2 = mod(zi * zi);
  return [mod(X * zi2), mod(Y * zi2 * zi)];
}

const big = (buf) => BigInt(`0x${Buffer.from(buf).toString("hex") || "0"}`);
const bytes32 = (n) => Buffer.from(n.toString(16).padStart(64, "0"), "hex");

// The public key (x, y) that made a 65-byte signature r || s || v of a 32-byte hash, or null.
export function recoverPublicKey(hash, sig) {
  if (sig.length !== 65) return null;
  const r = big(sig.subarray(0, 32));
  const s = big(sig.subarray(32, 64));
  let v = sig[64];
  if (v >= 27) v -= 27;
  if (v !== 0 && v !== 1) return null;
  if (r <= 0n || r >= N || s <= 0n || s >= N) return null;
  // EIP-2: only the low-s form, so one signature has one encoding.
  if (s > N / 2n) return null;
  const x = r;
  const c = mod(x ** 3n + 7n);
  let y = powmod(c, (P + 1n) / 4n);
  if (mod(y * y) !== c) return null;
  if ((y & 1n) !== BigInt(v)) y = P - y;
  const z = mod(big(hash), N);
  const ri = inv(r, N);
  const q = affine(add(mul([x, y, 1n], mod(s * ri, N)), mul([G[0], G[1], 1n], mod(N - z * ri, N))));
  return q;
}

export const addressOf = ([x, y]) => `0x${keccak256(Buffer.concat([bytes32(x), bytes32(y)])).subarray(12).toString("hex")}`;

// EIP-191 "personal_sign": what MetaMask and the others sign when a site asks to sign a text.
export const personalHash = (text) => {
  const msg = Buffer.from(text, "utf8");
  return keccak256(Buffer.concat([Buffer.from(`\x19Ethereum Signed Message:\n${msg.length}`, "utf8"), msg]));
};

export const isEvmAddress = (a) => typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);

// True when `signature` (0x hex or base64, 65 bytes) is `address` signing `text` with personal_sign.
export function evmSignedBy(address, text, signature) {
  try {
    if (!isEvmAddress(address)) return false;
    const str = String(signature ?? "");
    const sig = /^0x[0-9a-fA-F]{130}$/.test(str) ? Buffer.from(str.slice(2), "hex") : Buffer.from(str, "base64");
    const q = recoverPublicKey(personalHash(text), sig);
    return Boolean(q) && addressOf(q) === address.toLowerCase();
  } catch {
    return false;
  }
}

// For tests only: a signature by a known test key (random k, so it differs each run). Never used by the server.
export function _testSign(privateKey, text) {
  const z = big(personalHash(text));
  for (;;) {
    const k = mod(big(globalThis.crypto.getRandomValues(new Uint8Array(32))), N);
    if (k === 0n) continue;
    const R = affine(mul([G[0], G[1], 1n], k));
    const r = mod(R[0], N);
    if (r === 0n) continue;
    let s = mod(inv(k, N) * (z + r * privateKey), N);
    if (s === 0n) continue;
    let v = Number(R[1] & 1n) ^ (R[0] >= N ? 2 : 0);
    if (s > N / 2n) {
      s = N - s;
      v ^= 1;
    }
    if (v > 1) continue;
    return `0x${bytes32(r).toString("hex")}${bytes32(s).toString("hex")}${(27 + v).toString(16)}`;
  }
}
export const _publicKey = (privateKey) => affine(mul([G[0], G[1], 1n], privateKey));
