// Encryption for the practice vault. Uses only the browser's built-in Web Crypto.
//
// master password + random salt -> PBKDF2, 600,000 rounds of SHA-256 -> 256-bit key
// the list of passwords + that key + a new random IV -> AES-256-GCM -> what gets saved
//
// The rounds make every wrong guess slow. GCM also detects any change to the saved data.

const ROUNDS = 600_000; // OWASP's advice for PBKDF2 with SHA-256
const VERSION = 1;

const toText = (bytes) => btoa(Array.from(new Uint8Array(bytes), (byte) => String.fromCharCode(byte)).join(""));
const toBytes = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

export const newSalt = () => crypto.getRandomValues(new Uint8Array(16));

export async function makeKey(master, salt) {
  const raw = new TextEncoder().encode(master.normalize("NFKC")); // the same letters on every keyboard
  const base = await crypto.subtle.importKey("raw", raw, "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS },
    base,
    { name: "AES-GCM", length: 256 },
    false, // the key can be used but never read back out
    ["encrypt", "decrypt"],
  );
}

export async function lockItems(items, key, salt) {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // new every time: reusing one breaks GCM
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(items)));
  return { version: VERSION, salt: toText(salt), iv: toText(iv), data: toText(data) };
}

/** Returns { items, key, salt }. Throws if the master password is wrong or the saved data was changed. */
export async function unlockItems(saved, master) {
  if (saved.version !== VERSION) throw new Error("This vault was made by another version.");
  const salt = toBytes(saved.salt);
  const key = await makeKey(master, salt);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toBytes(saved.iv) }, key, toBytes(saved.data));
  return { items: JSON.parse(new TextDecoder().decode(plain)), key, salt };
}
