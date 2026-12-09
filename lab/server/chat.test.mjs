// node --test server/chat.test.mjs
// A fake AnyModel: the first Claude call asks for a search, every later call never answers.
// The turn has 5 s; when the model stops after a search, the cards it found answer.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

let srv;
let calls = [];
let query = "watch";
let chatTurn;

before(async () => {
  srv = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      calls.push(req.url);
      if (req.url.endsWith("/messages") && calls.length === 1) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "search_products", input: { query } }], usage: {} }));
      }
      // otherwise: no answer, the call runs out of time
    });
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  Object.assign(process.env, {
    LAB_LLM: "claude",
    LAB_CLAUDE_KEY: "test",
    LAB_CLAUDE_BASE_URL: base,
    LAB_FALLBACK_MODEL: "test-backup",
    LAB_FALLBACK_BASE_URL: `${base}/v1`,
    LAB_CHAT_TURN_MS: "5000",
  });
  ({ chatTurn } = await import("./chat.mjs"));
});

after(() => {
  srv.closeAllConnections();
  srv.close();
});

const ask = (content) => chatTurn({ messages: [{ role: "user", content }], state: {} }, null);

test("the model stops after a search: its cards answer, no second search", async () => {
  calls = [];
  query = "watch";
  const t = Date.now();
  const out = await ask("a watch please");
  assert.equal(out.model, "claude");
  assert.equal(out.cards.length, 3);
  assert.equal(out.reply, "Here is what I found.");
  assert.deepEqual(out.steps.map((s) => s.args.query), ["watch"]);
  assert.ok(!calls.some((u) => u.includes("chat/completions")), "the backup model is not called");
  assert.ok(Date.now() - t < 6000);
});

test("the search found nothing: the backup model and the rules answer as before", async () => {
  calls = [];
  query = "zzqx nothing like this";
  const out = await ask("zzqx nothing like this");
  assert.equal(out.model, "stub");
  assert.equal(out.cards.length, 0);
});
