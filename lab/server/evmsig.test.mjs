// node --test server/evmsig.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { _publicKey, _testSign, addressOf, evmSignedBy, keccak256 } from "./evmsig.mjs";

test("keccak256 known values", () => {
  assert.equal(keccak256(Buffer.alloc(0)).toString("hex"), "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
  assert.equal(
    keccak256(Buffer.from("Transfer(address,address,uint256)")).toString("hex"),
    "ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
  );
  // Longer than one 136-byte block.
  assert.equal(keccak256(Buffer.alloc(200, 0x61)).length, 32);
});

test("addresses of known private keys", () => {
  assert.equal(addressOf(_publicKey(1n)), "0x7e5f4552091a69125d5dfcb7b8c2659029395bdf");
  assert.equal(addressOf(_publicKey(2n)), "0x2b5ad5c4795c026514f8317c7a215e218dccd6cf");
});

test("published personal_sign vector (web3.js docs)", () => {
  const sig =
    "0xb91467e570a6466aa9e9876cbcd013baba02900b8979d43fe208a4a4f339f5fd6007e74cd82e037b800186422fc2da167c747ef045e5d18a5f5d4300f8e1a0291c";
  assert.equal(evmSignedBy("0x2c7536E3605D9C16a7a3D7b1898e529396a65c23", "Some data", sig), true);
  assert.equal(evmSignedBy("0x2c7536E3605D9C16a7a3D7b1898e529396a65c23", "Some other data", sig), false);
});

test("sign and check, both encodings, wrong key, junk", () => {
  const key = 0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318n;
  const addr = addressOf(_publicKey(key));
  const text = "Sign in to AsAsked Lab (lab.asasked.dev)\n\nWallet: x\nCode: 1";
  for (let i = 0; i < 5; i++) {
    const sig = _testSign(key, text);
    assert.equal(evmSignedBy(addr, text, sig), true);
    assert.equal(evmSignedBy(addr.toUpperCase().replace("0X", "0x"), text, sig), true);
    assert.equal(evmSignedBy(addr, text, Buffer.from(sig.slice(2), "hex").toString("base64")), true);
    assert.equal(evmSignedBy(addressOf(_publicKey(2n)), text, sig), false);
    assert.equal(evmSignedBy(addr, text + " ", sig), false);
  }
  assert.equal(evmSignedBy(addr, text, "0x00"), false);
  assert.equal(evmSignedBy(addr, text, null), false);
  assert.equal(evmSignedBy("not an address", text, _testSign(key, text)), false);
});
