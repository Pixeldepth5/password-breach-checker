import { checkPassword, loadWords, suggestPassword } from "./check.js";
import { $, copyText, fieldError, relabel, say, setShown, wirePage } from "./ui.js";
import { lockItems, makeKey, newSalt, unlockItems } from "./vault-crypto.js";

const STORE = "practice-vault";
const AUTO_LOCK = 2 * 60 * 1000;
const master = $("master"), open = $("open"), inside = $("inside"), unlock = $("unlock"), erase = $("erase");

let session = null; // { items, key, salt, undo } while the vault is open, and only in memory
let timer;

const read = () => {
  try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; }
};

function showStolenView() {
  const saved = read();
  const text = saved ? saved.data : "Nothing is saved yet. ";
  $("cipher").textContent = text;
  $("blank").textContent = "\u2022".repeat(Math.max(0, 640 - text.length)); // fills the rest of the space
}

function sayClosed(message) {
  if (read()) say("idle", "Vault locked", message ?? "Enter the master password to unlock it.");
  else say("idle", "Create a vault", message ?? "Choose a master password to start.");
}

function showClosed(message) {
  session = null;
  clearTimeout(timer);
  const made = Boolean(read());
  inside.hidden = true;
  unlock.hidden = false;
  $("items").replaceChildren();
  $("removed").hidden = true;
  $("removedText").textContent = "";
  $("confirm").hidden = true;
  for (const input of [master, $("name"), $("secret")]) fieldError(input);
  $("add").reset();
  setShown($("secret"), $("secretShow"), false);
  unlock.reset();
  setShown(master, $("masterShow"), false);
  $("masterLabel").textContent = made ? "Master password" : "New master password";
  open.textContent = made ? "Unlock" : "Create vault";
  open.disabled = false;
  $("invent").hidden = made;
  erase.hidden = !made;
  sayClosed(message);
  showStolenView();
}

function button(text, about, action, look = "quiet") {
  const made = document.createElement("button");
  made.type = "button";
  made.className = look;
  made.dataset.about = about;
  relabel(made, text);
  made.addEventListener("click", () => action(made));
  return made;
}

function drawItems() {
  $("items").replaceChildren(...session.items.map((item) => {
    const row = document.createElement("li");
    const name = document.createElement("strong");
    const secret = document.createElement("output");
    const buttons = document.createElement("div");
    const about = `the password for ${item.name}`;
    name.textContent = item.name;
    secret.textContent = "\u2022".repeat(8);
    buttons.className = "actions";
    buttons.append(
      button("Show", about, (made) => {
        const show = made.textContent === "Show";
        secret.textContent = show ? item.secret : "\u2022".repeat(8);
        relabel(made, show ? "Hide" : "Show");
      }),
      button("Copy", about, (made) => copyText(item.secret, secret, made)),
      button("Remove", about, () => remove(item), "quiet danger"),
    );
    row.append(name, secret, buttons);
    return row;
  }));
}

/** Remove an item, and keep the old list in memory until the next change so it can come back. */
async function remove(item) {
  const before = session.items;
  if (!await save(before.filter((other) => other !== item))) return;
  session.undo = { items: before, index: before.indexOf(item) };
  $("removedText").textContent = `${item.name} was removed.`;
  $("removed").hidden = false;
  $("undo").focus({ preventScroll: true });
}

function showOpen() {
  unlock.hidden = true;
  inside.hidden = false;
  $("removed").hidden = true;
  session.undo = null;
  const count = session.items.length;
  say("open", "Vault unlocked", count ? `${count} ${count === 1 ? "password" : "passwords"} saved. It locks after 2 minutes without activity.` : "It is empty. Add a pretend password below.");
  drawItems();
  showStolenView();
  stayOpen();
}

/** Lock, save, then show. Nothing on screen changes unless the save worked. */
async function save(items) {
  const mine = session;
  const saved = await lockItems(items, mine.key, mine.salt);
  if (session !== mine) return false; // the vault was locked while this was running
  try {
    localStorage.setItem(STORE, JSON.stringify(saved));
  } catch {
    say("error", "The vault could not be saved", "This browser is blocking storage for this page.");
    return false;
  }
  mine.items = items;
  showOpen();
  return true;
}

function stayOpen() {
  clearTimeout(timer);
  if (session) timer = setTimeout(() => showClosed("It locked after 2 minutes without activity."), AUTO_LOCK);
}

/** Say what is wrong under the field. What was typed stays there to be corrected. */
function refuse(text) {
  sayClosed();
  fieldError(master, text);
  master.focus();
}

async function make(password) {
  const { status } = await checkPassword(password);
  if (status !== "good") {
    const why = status === "leaked" ? "This password was found in known breaches." : "This password is easy to guess.";
    return () => refuse(`${why} Choose another, or generate one.`);
  }
  const salt = newSalt();
  const key = await makeKey(password, salt);
  return async () => {
    session = { items: [], key, salt };
    if (!await save([])) session = null;
  };
}

async function reopen(saved, password) {
  try {
    const found = await unlockItems(saved, password);
    return () => { session = found; showOpen(); };
  } catch {
    return () => refuse("Incorrect master password. Try again.");
  }
}

unlock.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (open.disabled) return;
  if (!master.value) {
    refuse("Enter a master password.");
    return;
  }
  open.disabled = true;
  fieldError(master);
  const saved = read();
  say("checking", saved ? "Unlocking the vault" : "Checking the master password");
  let next;
  try {
    next = await (saved ? reopen(saved, master.value) : make(master.value));
  } catch {
    next = () => say("error", "The check could not be completed", "Have I Been Pwned could not be reached. Check your connection and try again.");
  }
  open.disabled = false;
  await next();
  if (session) {
    unlock.reset();
    $("name").focus({ preventScroll: true });
  }
});

$("add").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("name").value.trim(), secret = $("secret").value;
  if (!name || !secret) {
    fieldError($("name"), name ? "" : "Enter an account name.");
    fieldError($("secret"), secret ? "" : "Enter a pretend password.");
    (name ? $("secret") : $("name")).focus();
    return;
  }
  if (!await save([...session.items, { name, secret }])) return;
  $("add").reset();
  setShown($("secret"), $("secretShow"), false);
  $("name").focus({ preventScroll: true });
});

for (const [id, input, toggle] of [["invent", master, "masterShow"], ["inventSecret", $("secret"), "secretShow"]]) {
  $(id).addEventListener("click", async () => {
    input.value = suggestPassword("", await loadWords());
    fieldError(input);
    setShown(input, $(toggle), true);
    if (!session) say("idle", "Master password generated", "Write it down. It cannot be recovered if you lose it.");
  });
}

function askErase(ask) {
  $("confirm").hidden = !ask;
  erase.hidden = ask;
  (ask ? $("eraseNo") : erase).focus({ preventScroll: true });
}
erase.addEventListener("click", () => askErase(true));
$("eraseNo").addEventListener("click", () => askErase(false));
$("eraseYes").addEventListener("click", () => {
  localStorage.removeItem(STORE);
  showClosed("The old vault was erased. You can create a new one.");
  master.focus({ preventScroll: true });
});

$("undo").addEventListener("click", async () => {
  const { items, index } = session.undo;
  if (await save(items)) $("items").children[index].querySelector("button").focus({ preventScroll: true });
});

$("shut").addEventListener("click", () => { showClosed(); master.focus({ preventScroll: true }); });
for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, stayOpen);
addEventListener("pagehide", () => showClosed()); // also when the browser keeps the page for the Back button
addEventListener("storage", (event) => { if (event.key === STORE || event.key === null) showClosed(); }); // changed in another tab

wirePage();
showClosed();
