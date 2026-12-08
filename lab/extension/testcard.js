// Prototype of the one-time agent card (ROADMAP §7), on the AsAsked Test Shop only.
// 1. Check the cart against what the person chose (the same guard as for real stores).
// 2. Only if it matches and the person clicks Issue: make a one-time TEST card locked to this
//    merchant and this exact total, and type it into the shop's card fields.
// 3. Play the card issuer: answer the shop's authorization, approve once, then the card is spent.
// The card lives only in this extension's storage and the shop's card fields. It is never sent to
// AsAsked, the chat or an agent: they would only ever learn "card ready". No real card exists.
(function () {
  const meta = document.querySelector('meta[name="asasked-test-merchant"]');
  if (!meta) return;
  const MERCHANT = meta.content;
  const TTL = 30 * 60e3;
  const $ = (s) => document.querySelector(s);
  const usd = (n) => `$${Number(n).toFixed(2)}`;

  function readCart() {
    const items = [...document.querySelectorAll("tr.cart_item")].map((tr) => ({
      name: tr.dataset.name,
      qty: Number(tr.dataset.qty),
      total: Number(tr.dataset.total),
    }));
    return {
      items,
      subtotal: AsGuard.money($("#subtotal") && $("#subtotal").textContent),
      total: AsGuard.money($("#total") && $("#total").textContent),
      currency: AsGuard.currencyOf($("#total") && $("#total").textContent),
    };
  }

  // A Luhn-valid number in the 4000 00 test range; it works nowhere but here.
  function newCard(limit, currency) {
    const rnd = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b % 10).join("");
    const body = "400000" + rnd(9);
    let sum = 0;
    for (let i = 0; i < body.length; i++) {
      let d = Number(body[body.length - 1 - i]);
      if (i % 2 === 0) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
      sum += d;
    }
    const pan = body + ((10 - (sum % 10)) % 10);
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    const exp = `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getFullYear()).slice(2)}`;
    return { id: crypto.randomUUID(), pan, exp, cvc: rnd(3), merchant: MERCHANT, limit, currency, status: "open", at: Date.now() };
  }

  const get = (k) => new Promise((r) => chrome.storage.local.get([k], (o) => r(o[k])));
  const set = (o) => new Promise((r) => chrome.storage.local.set(o, r));

  function put(id, value) {
    const el = document.getElementById(id);
    if (!el) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  let state = { order: null, card: null, result: null };

  function checks() {
    const cart = readCart();
    const lines = AsGuard.cart(state.order, cart);
    if (state.order && state.order.store !== "test-shop")
      lines.unshift({ ok: false, text: "The order you chose was for another store, not the test shop." });
    if (cart.currency !== "USD") lines.push({ ok: false, text: `Currency is ${cart.currency || "unknown"}, the test card is in USD.` });
    return { cart, lines };
  }

  function draw() {
    const { cart, lines } = checks();
    const parts = [{ title: "Cart check", lines }];
    const c = state.card;
    if (state.result) parts.push({ lines: [{ ok: state.result.approved, text: state.result.text }], noVerdict: true });
    if (c && c.status === "open") {
      const card = [
        { ok: true, text: `One-time test card •••• ${c.pan.slice(-4)}` },
        { ok: true, text: `Works only at ${c.merchant}, up to ${usd(c.limit)}, once, for 30 min` },
      ];
      if (isFinite(cart.total) && cart.total > c.limit + 0.005)
        card.push({ ok: false, text: `The total is now ${usd(cart.total)}, more than the card allows. The issuer will decline it.` });
      parts.push({ title: "Card", lines: card, noVerdict: true });
      parts.push({ text: "The number is typed into the card fields only. AsAsked, the chat and agents never see it; an agent is only told the card is ready." , muted: true });
      parts.push({ text: "Your part: check the order, then click Place test order." });
      parts.push({ button: "Cancel the card", secondary: true, onClick: cancel });
    } else if (state.result && state.result.approved) {
      parts.push({ text: "Done. For another purchase, click Buy again.", muted: true });
    } else if (AsGuard.verdict(lines) === "pass") {
      parts.push({ text: "You approve every card yourself. The card is locked to this shop and this total." , muted: true });
      parts.push({ button: `Issue a one-time test card for ${usd(cart.total)}`, onClick: () => issue(cart) });
    } else {
      parts.push({ text: "No card: the cart must match what you chose.", muted: true });
    }
    AsPanel.render(parts);
  }

  async function issue(cart) {
    // Check again at the moment of issuing: the store may have changed the cart meanwhile.
    const now = checks();
    if (AsGuard.verdict(now.lines) !== "pass" || now.cart.total !== cart.total) return draw();
    const cards = (await get("testCards")) || {};
    for (const k of Object.keys(cards)) if (cards[k].merchant === MERCHANT && cards[k].status === "open") cards[k].status = "closed";
    const c = newCard(cart.total, cart.currency);
    cards[c.id] = c;
    await set({ testCards: cards });
    state.card = c;
    state.result = null;
    put("card_number", c.pan);
    put("card_exp", c.exp);
    put("card_cvc", c.cvc);
    draw();
  }

  async function cancel() {
    const cards = (await get("testCards")) || {};
    if (state.card && cards[state.card.id]) cards[state.card.id].status = "closed";
    await set({ testCards: cards });
    state.card = null;
    for (const id of ["card_number", "card_exp", "card_cvc"]) put(id, "");
    draw();
  }

  // The issuer's side of an authorization. It says only approved or declined, with a reason.
  async function authorize(a) {
    const cards = (await get("testCards")) || {};
    const c = Object.values(cards).find((x) => x.pan === String(a.pan));
    let reason = "";
    if (!c) reason = "unknown card";
    else if (c.status !== "open") reason = c.status === "used" ? "the card was already used" : "the card was cancelled";
    else if (Date.now() - c.at > TTL) reason = "the card expired";
    else if (a.exp !== c.exp || a.cvc !== c.cvc) reason = "expiry or CVC does not match";
    else if (a.merchant !== c.merchant) reason = `the card is for ${c.merchant} only`;
    else if (a.currency !== c.currency) reason = `the card is in ${c.currency}`;
    else if (!(Number(a.amount) <= c.limit + 0.005)) reason = `${usd(a.amount)} is more than the card's ${usd(c.limit)}`;
    if (c) {
      if (!reason) c.status = "used";
      else if (c.status === "open" && Date.now() - c.at > TTL) c.status = "closed";
      await set({ testCards: cards });
    }
    return reason ? { approved: false, reason } : { approved: true };
  }

  window.addEventListener("message", async (ev) => {
    const a = ev.data;
    if (ev.source !== window || !a || a.type !== "asasked-test-auth") return;
    const r = await authorize(a);
    window.postMessage({ type: "asasked-test-auth-result", id: a.id, ...r }, location.origin);
    if (state.card && state.card.pan === String(a.pan)) {
      state.result = r.approved
        ? { approved: true, text: `Approved ${usd(a.amount)}. The card is now spent and closed.` }
        : { approved: false, text: `Declined: ${r.reason}.` };
      if (r.approved) state.card = null;
      else if (r.reason.startsWith("$")) state.result.text += " Cancel the card and check the cart again.";
    }
    draw();
  });

  chrome.storage.local.get(["order"], (r) => {
    state.order = r.order && Date.now() - Date.parse(r.order.at) < 864e5 ? r.order : null;
    draw();
  });
  chrome.storage.onChanged.addListener((ch) => {
    if (ch.order) {
      state.order = ch.order.newValue || null;
      draw();
    }
  });
  let t;
  new MutationObserver(() => {
    clearTimeout(t);
    t = setTimeout(draw, 200);
  }).observe($("#cart") || document.body, { childList: true, subtree: true });
})();
