// Run: node --test tests/
// No test touches the network: fetch is replaced with a fake.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { API, checkPassword, checkStrength, randomBelow, splitHash, suggestPassword } from "../docs/check.js";

const cases = JSON.parse(readFileSync(new URL("cases.json", import.meta.url)));
const words = readFileSync(new URL("../docs/wordlist.txt", import.meta.url), "utf8").split(/\s+/).filter(Boolean);

let sent, reply;
beforeEach(() => {
  sent = [];
  reply = () => new Response("");
  globalThis.fetch = async (...request) => { sent.push(request); return reply(); };
});
const row = async (password, count) => `${(await splitHash(password))[1]}:${count}`;

test("only five hash characters are sent", async () => {
  const password = "correct-Horse-battery-7";
  await checkPassword(password);
  const [prefix, suffix] = await splitHash(password);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], API + prefix);
  assert.equal(prefix.length, 5);
  const everything = JSON.stringify(sent);
  assert.ok(!everything.includes(password) && !everything.includes(suffix));
});

test("hashes match the Python version", async () => {
  for (const [password, digest] of cases.hashes) assert.equal((await splitHash(password)).join(""), digest);
});

test("strength rules match the Python version", () => {
  for (const [password, failed] of cases.strength) {
    const checks = checkStrength(password);
    assert.deepEqual(Object.keys(checks).filter((rule) => !checks[rule]), failed, password);
  }
});

test("a leaked password reports its count, even if it looks strong", async () => {
  const text = `${"0".repeat(35)}:4\r\n${await row("Tr1cky!Lantern", 3)}`;
  reply = () => new Response(text);
  const result = await checkPassword("Tr1cky!Lantern");
  assert.deepEqual([result.status, result.count, result.lookalikes], ["leaked", 3, 2]);
});

test("the look-alikes shown on the page never include your own hash", async () => {
  const [, own] = await splitHash("Tr1cky!Lantern");
  const others = Array.from({ length: 200 }, (_, i) => i.toString(16).toUpperCase().padStart(35, "0"));
  reply = () => new Response([...others, own].map((suffix) => `${suffix}:2`).join("\r\n"));
  const { sample, lookalikes } = await checkPassword("Tr1cky!Lantern");
  assert.equal(lookalikes, 201);
  assert.ok(sample.length > 10 && sample.length <= 14 && sample.every((suffix) => others.includes(suffix)));
});

test("filler rows are not leaks", async () => {
  const text = await row("Tr1cky!Lantern", 0);
  reply = () => new Response(text);
  assert.equal((await checkPassword("Tr1cky!Lantern")).status, "good");
});

test("a broken service is never reported as safe", async () => {
  const broken = [
    () => { throw new TypeError("offline"); },
    () => new Response("", { status: 503 }),
    () => new Response("<html>sign in to wifi</html>"),
  ];
  for (reply of broken) await assert.rejects(checkPassword("Tr1cky!Lantern"));
});

test("suggestions match what was typed", () => {
  for (const [typed, start, end] of cases.suggestions) {
    const suggestion = suggestPassword(typed, words);
    assert.ok(suggestion.startsWith(start) && suggestion.endsWith(end), `${typed} -> ${suggestion}`);
    assert.ok(!/password|1234/i.test(suggestion));
  }
});

test("suggestion strength comes from four random words", () => {
  const made = Array.from({ length: 300 }, () => suggestPassword("tugboat7", words));
  assert.equal(new Set(made).size, 300);
  for (const suggestion of made) {
    const picks = suggestion.split("-").slice(1, -1);
    assert.ok(picks.length === 4 && picks.every((word) => words.includes(word)));
  }
  assert.equal(sent.length, 0);
});

test("random numbers stay in range and reach every value", () => {
  const seen = new Set(Array.from({ length: 2000 }, () => randomBelow(7)));
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5, 6]);
});
