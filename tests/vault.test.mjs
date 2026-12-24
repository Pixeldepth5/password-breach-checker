// Run: node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { lockItems, makeKey, newSalt, unlockItems } from "../docs/vault-crypto.js";

const MASTER = "Lantern-umbrella-tugboat-58";
const ITEMS = [{ name: "Pretend email", secret: "na\u00efve \u2602 pickle" }];
const salt = newSalt();
const key = await makeKey(MASTER, salt);
const saved = await lockItems(ITEMS, key, salt);

test("the right master password opens the box", async () => {
  const stored = JSON.parse(JSON.stringify(saved)); // as it comes back from the browser's storage
  assert.deepEqual((await unlockItems(stored, MASTER)).items, ITEMS);
});

test("a wrong master password does not", async () => {
  for (const wrong of ["", "lantern-umbrella-tugboat-58", `${MASTER} `]) await assert.rejects(unlockItems(saved, wrong));
});

test("nothing readable is saved", () => {
  const text = JSON.stringify(saved) + atob(saved.data);
  for (const word of [MASTER, "Pretend", "pickle", "name", "secret"]) assert.ok(!text.includes(word), word);
});

test("changing any saved part is noticed", async () => {
  for (const part of ["salt", "iv", "data"]) {
    const bytes = Buffer.from(saved[part], "base64");
    bytes[0] ^= 1;
    await assert.rejects(unlockItems({ ...saved, [part]: bytes.toString("base64") }, MASTER), undefined, part);
  }
});

test("saving the same thing twice never looks the same", async () => {
  const again = await lockItems(ITEMS, key, salt);
  assert.notEqual(again.iv, saved.iv);
  assert.notEqual(again.data, saved.data);
  assert.notDeepEqual(newSalt(), newSalt());
});

test("the key cannot be read out, and uses AES-256", async () => {
  assert.deepEqual([key.algorithm.name, key.algorithm.length, key.extractable], ["AES-GCM", 256, false]);
  await assert.rejects(crypto.subtle.exportKey("raw", key));
});

test("an independent library opens it too: the key matches a standard PBKDF2 with 600,000 rounds", async () => {
  const { pbkdf2Sync, createDecipheriv } = await import("node:crypto");
  const raw = pbkdf2Sync(MASTER, salt, 600_000, 32, "sha256");
  const data = Buffer.from(saved.data, "base64");
  const opener = createDecipheriv("aes-256-gcm", raw, Buffer.from(saved.iv, "base64"));
  opener.setAuthTag(data.subarray(-16));
  assert.deepEqual(JSON.parse(opener.update(data.subarray(0, -16), undefined, "utf8") + opener.final("utf8")), ITEMS);
});
