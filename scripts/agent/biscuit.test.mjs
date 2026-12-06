// Node tests for Biscuit's reads (sites/biscuit). Run: node --test "scripts/agent/*.test.mjs"
import assert from "node:assert/strict";
import { test } from "node:test";
import { BiscuitData } from "../../sites/biscuit/biscuit-data.js";

test("every memory has a card, a kind from the list and what was seen", () => {
  for (const memory of BiscuitData.MEMORIES) {
    assert.ok(memory.card && memory.seen && memory.traces.length);
    assert.ok(BiscuitData.KINDS.includes(memory.kind));
  }
});

test("Biscuit says it is a demo pet", () => {
  assert.match(BiscuitData.profile().pet.demo, /demo pet/);
});

test("memories narrow by kind and words, and leave the image path out", () => {
  assert.deepEqual(BiscuitData.memories({ kind: "Play" }).memories.map((m) => m.card), ["Tennis Ball Dash"]);
  assert.equal(BiscuitData.memories({ words: "golden retriever" }).count, 1);
  assert.equal("image" in BiscuitData.memories({}).memories[0], false);
});
