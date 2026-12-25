// The whole check, done in the browser. The password is never sent to any server.
//
// k-anonymity: the password is hashed here with SHA-1 and only the first 5 of the
// hash's 40 characters go to Have I Been Pwned. It replies with every leaked hash
// that starts with those 5, and the match is made on this device.
// breach.py holds the same rules for the terminal version. tests/cases.json keeps them equal.

export const API = "https://api.pwnedpasswords.com/range/";
const SEQUENCES = ["abcdefghijklmnopqrstuvwxyz", "01234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
const COMMON_WORDS = ["password", "letmein", "welcome", "admin", "iloveyou", "monkey", "dragon", "football"];
const RANDOM_WORDS = 4;
const SAMPLE = 14; // look-alikes to show on the page

const flip = (text) => [...text].reverse().join("");
const RUNS = SEQUENCES.flatMap((seq) => [seq, flip(seq)])
  .flatMap((seq) => Array.from({ length: seq.length - 3 }, (_, i) => seq.slice(i, i + 4)));

export async function splitHash(password) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password)));
  const digest = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return [digest.slice(0, 5), digest.slice(5)];
}

/** Every leaked hash with this prefix, as a Map of suffix to times seen. Throws if the list cannot be read. */
export async function fetchRange(prefix) {
  const reply = await fetch(API + prefix, {
    headers: { "Add-Padding": "true" }, // random filler rows, so the reply size gives nothing away
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!reply.ok) throw new Error("Could not reach the breach list.");
  const found = new Map();
  for (const line of (await reply.text()).split(/\r?\n/).filter(Boolean)) {
    if (!/^[0-9A-F]{35}:\d+$/.test(line)) throw new Error("The breach list sent something unexpected.");
    const [suffix, count] = line.split(":");
    if (Number(count) > 0) found.set(suffix, Number(count)); // a count of 0 is filler
  }
  return found;
}

function hasEasyPattern(password) {
  const text = password.toLowerCase();
  return /(.)\1{3}/u.test(text) || [...COMMON_WORDS, ...RUNS].some((easy) => text.includes(easy));
}

export function checkStrength(password) {
  const length = [...password].length;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((kind) => kind.test(password)).length;
  return {
    long: length >= 12,
    mixed: kinds >= 3 || length >= 20, // a long passphrase needs no symbols
    no_pattern: !hasEasyPattern(password),
  };
}

export async function checkPassword(password) {
  if (!password) throw new Error("Type a password first.");
  const [prefix, suffix] = await splitHash(password);
  const leaked = await fetchRange(prefix);
  const count = leaked.get(suffix) ?? 0;
  const checks = checkStrength(password);
  const strong = Object.values(checks).every(Boolean);
  const others = [...leaked.keys()].filter((other) => other !== suffix);
  const sample = others.filter((_, i) => i % Math.ceil(others.length / SAMPLE) === 0); // spread over the whole reply
  return { status: count ? "leaked" : strong ? "good" : "weak", count, prefix, lookalikes: leaked.size, sample, checks };
}

let words;
export function loadWords() {
  words ??= fetch(new URL("wordlist.txt", import.meta.url)).then(async (reply) => {
    if (!reply.ok) throw new Error("No word list.");
    return (await reply.text()).split(/\s+/).filter(Boolean);
  }).catch((err) => { words = undefined; throw err; }); // try again next time
  return words;
}

/** A fair random whole number from 0 to max - 1. Plain "% max" would favor small numbers. */
export function randomBelow(max) {
  const limit = 2 ** 32 - (2 ** 32 % max);
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % max;
}

const longest = (parts) => parts.reduce((best, part) => (part.length > best.length ? part : best), "");
const capitalize = (word) => word.slice(0, 1).toUpperCase() + word.slice(1).toLowerCase();

/** A stronger password. The typed word and number are only a memory aid. The strength is 4 random words. */
export function suggestPassword(password, wordList) {
  const word = capitalize(longest((password.match(/\p{L}{4,}/gu) ?? []).filter((w) => w.length <= 16 && !hasEasyPattern(w))));
  const number = longest((password.match(/\d+/g) ?? []).filter((n) => n.length <= 4 && !hasEasyPattern(n)));
  for (;;) {
    const picks = Array.from({ length: RANDOM_WORDS }, () => wordList[randomBelow(wordList.length)]);
    if (!word) picks[0] = capitalize(picks[0]);
    const suggestion = [word, ...picks, number || String(randomBelow(90) + 10)].filter(Boolean).join("-");
    if (Object.values(checkStrength(suggestion)).every(Boolean)) return suggestion;
  }
}
