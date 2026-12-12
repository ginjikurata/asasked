// The payment link from the store's /checkout gets our cart token, so it must stay on the store's site.
// Runs against local stubs only: node --test woo.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

const listen = (fn) => new Promise((ok) => { const s = http.createServer(fn); s.listen(0, "127.0.0.1", () => ok(s)); });
let store, other, woo, redirect = "", otherHits = 0, storeHits = [];

before(async () => {
  other = await listen((req, res) => { otherHits++; res.writeHead(302, { location: "https://bitpay.com/i/STOLEN" }).end(); });
  store = await listen((req, res) => {
    storeHits.push({ url: req.url, token: req.headers["cart-token"] });
    if (req.url.endsWith("/checkout")) return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ order_id: 7, status: "pending", payment_result: { redirect_url: redirect } }));
    if (req.url.startsWith("/order-received")) return res.writeHead(302, { location: "https://bitpay.com/i/GOOD" }).end();
    res.writeHead(404).end();
  });
  process.env.LAB_WOO_BASE = `http://127.0.0.1:${store.address().port}/wp-json/wc/store/v1`;
  woo = await import("./woo.mjs");
});
after(() => { store.close(); other.close(); });

const place = () => woo.place("TOKEN", "NONCE", { country: "US" }, 100);

test("the store's own order-received link leads to the BitPay invoice", async () => {
  redirect = `http://127.0.0.1:${store.address().port}/order-received/7`;
  const r = await place();
  assert.equal(r.invoice, "https://bitpay.com/i/GOOD");
});

test("a direct BitPay invoice link is taken without another request", async () => {
  redirect = "https://bitpay.com/i/DIRECT";
  storeHits = [];
  const r = await place();
  assert.equal(r.invoice, "https://bitpay.com/i/DIRECT");
  assert.equal(storeHits.length, 1); // only /checkout
});

for (const [name, bad] of [
  ["a host that only starts with 127.0.0.1", () => `http://127.0.0.1.evil.example:${store.address().port}/x`],
  ["another local port", () => `http://127.0.0.1:${other.address().port}/x`],
  ["another https site", () => "https://evil.example/order-received/7"],
  ["a look-alike of bitpay.com", () => "https://bitpay.com.evil.example/i/X"],
]) {
  test(`refuses a payment link off the store: ${name}`, async () => {
    redirect = bad();
    otherHits = 0;
    const r = await place();
    assert.equal(r.invoice, null);
    assert.match(r.note, /not on the store's own https site/);
    assert.equal(otherHits, 0);
  });
}
