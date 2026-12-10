// Node tests for the pet twin's reads (public/agent). Run: node --test "scripts/agent/*.test.mjs"
import assert from "node:assert/strict";
import { test } from "node:test";
import { TwinData } from "../../public/agent/twin-data.js";
import { TwinActions } from "../../public/agent/site-actions.js";

const LINK = {
  link: { kind: "playdate", label: "Playdate invite" },
  pet: { name: "Coco", species: "dog", breed: "Labrador Retriever" },
  sharedKinds: ["Play", "Walks"],
  memories: [
    { id: "a", card: "Belly Up Toy Time", line: "I flip over with my toy.", kind: "Play", seen: "Coco on her back with a rope toy.", ownerSaid: null, traces: ["object: rope toy"] },
    { id: "b", card: "Rainy Loop", line: "Puddles are fine by me.", kind: "Walks", seen: "Coco on a wet path.", ownerSaid: "She loves rain walks", traces: ["weather: rain"] },
  ],
};

TwinData.pending = Promise.resolve(LINK);

test("the token is read from the bundle address", () => {
  assert.equal(TwinData.tokenFrom("https://www.cocoverse.app/a/abcDEF123456_-x/site.js"), "abcDEF123456_-x");
  assert.equal(TwinData.tokenFrom("https://www.cocoverse.app/agent/site.js"), null);
});

test("the profile counts memories per shared kind and says what is not shared", async () => {
  const profile = await TwinData.profile();
  assert.deepEqual(profile.memoriesPerKind, { Play: 1, Walks: 1 });
  assert.equal(profile.totalMemories, 2);
  assert.match(profile.notShared, /medicine/);
});

test("memories narrow by kind and by words, owner's words included", async () => {
  assert.deepEqual((await TwinData.memories({ kind: "Play" })).memories.map((m) => m.id), ["a"]);
  assert.deepEqual((await TwinData.memories({ words: "rain" })).memories.map((m) => m.id), ["b"]);
  assert.equal((await TwinData.memories({})).count, 2);
});

test("a kind the link does not share is refused with the shared kinds", async () => {
  const result = await TwinData.memories({ kind: "Food and treats" });
  assert.equal(result.ok, false);
  assert.match(result.reason, /Play, Walks/);
});

test("both actions only read, and the bridge copies share them with every site", () => {
  const shared = { availability: "bridge", callerOrigins: ["*"] };
  for (const action of [TwinActions.profileAction(shared), TwinActions.memoriesAction(shared)]) {
    assert.equal(action.effect, "read");
    assert.deepEqual(action.callerOrigins, ["*"]);
  }
});
