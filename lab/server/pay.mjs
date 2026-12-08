// Test payments for placed orders: Solana devnet only, behind LAB_PAY=devnet (off by default).
// The server prepares an unsigned Solana Pay request from the checked BitPay invoice; the person
// signs it in their own wallet; the server only reads the chain. It never holds keys or money,
// and a devnet payment does not pay the store order. Logic: prototypes/request-payment/payreq.mjs.
//   LAB_PAY         devnet to turn test payments on; unset = off; anything else stops the server
//   LAB_SOLANA_RPC  devnet RPC (default https://api.devnet.solana.com); mainnet is refused
import { randomBytes } from "node:crypto";
import { db, getOrder } from "./store.mjs";
import { STORE } from "./woo.mjs";

const v = process.env.LAB_PAY;
if (v && v !== "devnet") throw new Error(`LAB_PAY=${v}: only "devnet" is supported. Mainnet needs the owner's separate go-ahead.`);
export const MODE = v === "devnet" ? "devnet" : null;

export class PayRefused extends Error {
  constructor(status, message, lines = []) {
    super(message);
    this.status = status;
    this.lines = lines;
  }
}

let lib;
// Requests live in the server's SQLite file (tables pay_requests, pay_used), so a restart keeps them.
const P = async () => {
  if (!lib) {
    const m = await import("../prototypes/request-payment/payreq.mjs");
    m.useDb(db);
    lib = m;
  }
  return lib;
};
const ownedBy = async (id, address) => (await P()).ownerOf(id) === address;

export async function payOrder(address, orderId) {
  if (!MODE) throw new PayRefused(404, "Test payments are off.");
  const o = getOrder(address, orderId);
  if (!o) throw new PayRefused(404, "No such order.");
  if (o.status !== "placed") throw new PayRefused(409, "Place the order first: the payment comes from the store's invoice.");
  if (!o.invoice?.pay) throw new PayRefused(409, "The store's invoice has no USDC on Solana option.");
  if (o.invoice.verdict === "stop") throw new PayRefused(409, "The invoice check said stop. No payment request.", o.invoice.lines ?? []);
  const p = await P();
  try {
    const r = await p.requestPayment({
      order: { id: o.id, merchant: STORE.name, fit: o.fit },
      source: { kind: "bitpay", invoice: { ...o.invoice, invoice_url: o.invoice_url } },
      owner: address,
    });
    return r;
  } catch (e) {
    if (e instanceof p.PayError) throw new PayRefused(409, e.message, e.lines);
    throw e;
  }
}

export async function payStatus(address, id) {
  if (!MODE) throw new PayRefused(404, "Test payments are off.");
  if (!(await ownedBy(id, address))) throw new PayRefused(404, "No such payment request.");
  const p = await P();
  try {
    return await p.checkPaid(id);
  } catch (e) {
    if (e instanceof p.PayError) throw new PayRefused(409, e.message);
    throw e;
  }
}

// An unsigned transaction of the same request for a browser wallet extension. The payer is the
// signed-in wallet; everything else comes from the stored request. The server never signs.
// `from` is the EVM wallet the person connects for a Base Sepolia request (ignored on Solana).
export async function payTransaction(address, id, from) {
  if (!MODE) throw new PayRefused(404, "Test payments are off.");
  if (!(await ownedBy(id, address))) throw new PayRefused(404, "No such payment request.");
  // An account signed in with an EVM wallet has no Solana key to pay from in this browser.
  if (address.startsWith("0x") && typeof from !== "string")
    throw new PayRefused(409, "You signed in with an EVM wallet. Scan the QR code with a Solana phone wallet instead.");
  const p = await P();
  try {
    return await p.walletTransaction(id, address, Date.now(), { from: typeof from === "string" ? from.trim() : undefined });
  } catch (e) {
    if (e instanceof p.PayError) throw new PayRefused(409, e.message);
    throw e;
  }
}

// A devnet try-out with no store and no order, so anyone signed in can see the whole path.
// `to` is the person's own choice of recipient (e.g. their second wallet account) or empty for a
// random address nobody holds. Never offered to agents or the chat.
// `network` is "solana-devnet" (default) or "base-sepolia"; on Base the recipient is a 0x address.
export const DEMO_USDC = 1;
export async function payDemo(address, to, network = "solana-devnet") {
  if (!MODE) throw new PayRefused(404, "Test payments are off.");
  const p = await P();
  if (!p.NETWORKS.includes(network)) throw new PayRefused(400, "Pick Solana devnet or Base Sepolia.");
  const base = network === "base-sepolia";
  const chosen = typeof to === "string" && to.trim() !== "";
  const recipient = chosen ? to.trim() : base ? `0x${randomBytes(20).toString("hex")}` : p.b58encode(randomBytes(32));
  if (base) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(recipient)) throw new PayRefused(400, "That is not an EVM address (0x and 40 hex characters).");
    if (recipient.toLowerCase() === address) throw new PayRefused(400, "That is the wallet you signed in with. Pick another account, or leave it empty.");
  } else {
    if (!p.isAddress(recipient)) throw new PayRefused(400, "That is not a Solana address.");
    if (recipient === address) throw new PayRefused(400, "That is the wallet you signed in with. Pick another account, or leave it empty.");
  }
  try {
    const r = await p.requestPayment({
      order: { id: `try-${randomBytes(4).toString("hex")}`, merchant: "AsAsked Lab", fit: { verdict: "pass", lines: [] } },
      source: { kind: "demo", address: recipient, usdc: DEMO_USDC, chosen },
      network,
      owner: address,
    });
    return r;
  } catch (e) {
    if (e instanceof p.PayError) throw new PayRefused(409, e.message, e.lines);
    throw e;
  }
}

// "Buy" in the chat on the test network: a prepared cart the guard checked, as a devnet payment request of
// 1 test USDC (the cart total is shown, not charged) to a test recipient. Only the person's click on the chat page makes it (never the model).
// No store order is placed and the store is not paid: the store cart stays "prepared" and runs out on its own.
// The recipient is LAB_TEST_MERCHANT (a devnet wallet we watch) or a random address nobody holds.
export async function payCart(address, orderId) {
  if (!MODE) throw new PayRefused(404, "Test payments are off.");
  const o = getOrder(address, orderId);
  if (!o) throw new PayRefused(404, "No such order.");
  if (o.status !== "prepared" || !(o.expires > Date.now())) throw new PayRefused(409, "This cart is no longer held. Ask the chat to prepare it again.");
  const total = Number(o.snap?.total);
  if (!(total > 0)) throw new PayRefused(409, "The store showed no total for this cart.");
  const p = await P();
  const fixed = process.env.LAB_TEST_MERCHANT?.trim();
  if (fixed && !p.isAddress(fixed)) throw new Error("LAB_TEST_MERCHANT is not a Solana address.");
  const recipient = fixed || p.b58encode(randomBytes(32));
  if (recipient === address) throw new PayRefused(409, "The test recipient is your own wallet.");
  try {
    return await p.requestPayment({
      order: { id: `cart-${o.id}`, merchant: `${STORE.name} (test purchase, the store is not paid)`, fit: o.fit },
      source: { kind: "testcart", address: recipient, usdc: Math.round(total * 100) / 100, total: o.snap.total, currency: o.snap.currency || "",
        parts: { subtotal: o.snap.subtotal, shipping: o.snap.shipping, tax: o.snap.tax, shipping_name: o.snap.shipping_name } },
      owner: address,
    });
  } catch (e) {
    if (e instanceof p.PayError) throw new PayRefused(409, e.message, e.lines);
    throw e;
  }
}

// The newest placed order that a test payment can be prepared for.
export function payableOrder(orders) {
  return orders.find((o) => o.status === "placed" && o.invoice?.pay && o.invoice.verdict !== "stop") ?? null;
}
