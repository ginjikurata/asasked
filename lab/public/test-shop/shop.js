// The test shop's checkout. It plays the store and its card processor: on Place test order it asks
// the card network for an authorization. Here the "network" is the AsAsked Lab extension's test
// issuer, reached through window messages. Nothing is sent to any server and nothing is stored.
(function () {
  const ITEMS = {
    notebook: { name: "Field Notebook - A5", price: 24 },
    tote: { name: "Canvas Tote - Large", price: 38 },
  };
  const SHIPPING = 6;
  const q = new URLSearchParams(location.search);
  const tamper = q.get("tamper");
  let item = ITEMS[q.get("item")] || ITEMS.notebook;
  if (tamper === "swap") item = ITEMS.notebook;
  const qty = tamper === "qty" ? 2 : 1;
  const price = item.price + (tamper === "price" ? 5 : 0);
  let fee = 0;
  const usd = (n) => `$${n.toFixed(2)}`;
  const total = () => price * qty + SHIPPING + fee;

  function draw() {
    const rows = [
      `<tr class="cart_item" data-name="${item.name}" data-qty="${qty}" data-total="${price * qty}"><td class="product-name">${item.name} <b class="product-quantity">× ${qty}</b></td><td>${usd(price * qty)}</td></tr>`,
      `<tr class="subtotal"><td>Subtotal</td><td id="subtotal">${usd(price * qty)}</td></tr>`,
      `<tr><td>Shipping</td><td>${usd(SHIPPING)}</td></tr>`,
      fee ? `<tr><td>Handling fee</td><td>${usd(fee)}</td></tr>` : "",
      `<tr class="total"><td>Total</td><td id="total">${usd(total())}</td></tr>`,
    ];
    document.querySelector("#cart tbody").innerHTML = rows.join("");
  }
  draw();
  document.getElementById("fee").onclick = () => {
    fee = 4;
    draw();
  };

  const result = document.getElementById("result");
  const say = (text, ok) => {
    result.textContent = text;
    result.className = ok ? "ok" : "bad";
  };
  document.getElementById("pay").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = Math.random().toString(36).slice(2);
    const auth = {
      type: "asasked-test-auth",
      id,
      pan: document.getElementById("card_number").value.replace(/\s+/g, ""),
      exp: document.getElementById("card_exp").value.trim(),
      cvc: document.getElementById("card_cvc").value.trim(),
      amount: total(),
      currency: "USD",
      merchant: "AsAsked Test Shop",
    };
    say("Asking the test issuer…", true);
    const timer = setTimeout(() => {
      removeEventListener("message", onReply);
      say("Declined: no test issuer answered. Install the AsAsked Lab extension.", false);
    }, 3000);
    function onReply(ev) {
      const r = ev.data;
      if (ev.source !== window || !r || r.type !== "asasked-test-auth-result" || r.id !== id) return;
      clearTimeout(timer);
      removeEventListener("message", onReply);
      if (r.approved) say(`Test order placed. ${usd(auth.amount)} authorized on the one-time test card. Nothing was charged.`, true);
      else say(`Declined by the test issuer: ${r.reason}`, false);
    }
    addEventListener("message", onReply);
    postMessage(auth, location.origin);
  });
})();
