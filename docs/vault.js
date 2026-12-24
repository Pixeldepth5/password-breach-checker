import { checkPassword, loadWords, suggestPassword } from "./check.js";
import { $, copyText, say, setShown, wirePage } from "./ui.js";
import { lockItems, makeKey, newSalt, unlockItems } from "./vault-crypto.js";

const STORE = "practice-vault";
const AUTO_LOCK = 2 * 60 * 1000;
const body = document.body;
const master = $("master"), open = $("open"), inside = $("inside"), unlock = $("unlock"), erase = $("erase");

let session = null; // { items, key, salt } while the box is open, and only in memory
let timer;

const read = () => {
  try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; }
};

function showStolenView() {
  const saved = read();
  $("cipher").textContent = saved ? saved.data : "Nothing yet. Make a box, then look here again.";
}

function showClosed(message) {
  session = null;
  clearTimeout(timer);
  const made = Boolean(read());
  inside.hidden = true;
  unlock.hidden = false;
  $("items").replaceChildren();
  $("add").reset();
  setShown($("secret"), $("secretShow"), false);
  unlock.reset();
  setShown(master, $("masterShow"), false);
  $("masterLabel").textContent = made ? "Master password" : "New master password";
  open.textContent = made ? "Open the box" : "Make the box";
  open.disabled = false;
  $("invent").hidden = made;
  erase.hidden = !made;
  erase.textContent = "Erase the box";
  body.classList.remove("inside");
  if (made) say("idle", "The box is locked.", message ?? "Only your master password opens it.");
  else say("idle", "Make a secret box.", message ?? "One master password locks all the others inside.");
  showStolenView();
}

function button(text, label, action, quiet = true) {
  const made = document.createElement("button");
  made.type = "button";
  made.textContent = text;
  made.setAttribute("aria-label", label);
  if (quiet) made.className = "quiet";
  made.addEventListener("click", () => action(made));
  return made;
}

function drawItems() {
  $("items").replaceChildren(...session.items.map((item) => {
    const row = document.createElement("li");
    const name = document.createElement("strong");
    const secret = document.createElement("output");
    const buttons = document.createElement("div");
    name.textContent = item.name;
    secret.textContent = "\u2022".repeat(8);
    buttons.className = "idea-actions";
    buttons.append(
      button("Show", `Show the password for ${item.name}`, (made) => {
        const show = made.textContent === "Show";
        secret.textContent = show ? item.secret : "\u2022".repeat(8);
        made.textContent = show ? "Hide" : "Show";
      }),
      button("Copy", `Copy the password for ${item.name}`, (made) => copyText(item.secret, secret, made)),
      button("Remove", `Remove ${item.name}`, () => save(session.items.filter((other) => other !== item))),
    );
    row.append(name, secret, buttons);
    return row;
  }));
}

function showOpen() {
  unlock.hidden = true;
  inside.hidden = false;
  body.classList.add("inside");
  const empty = session.items.length === 0;
  say("good", "The box is open!", empty ? "Put a pretend password in." : "Raccoon cannot see inside.");
  drawItems();
  showStolenView();
  stayOpen();
}

/** Lock, save, then show. Nothing on screen changes unless the save worked. */
async function save(items) {
  const mine = session;
  const saved = await lockItems(items, mine.key, mine.salt);
  if (session !== mine) return false; // the box was locked while this was running
  try {
    localStorage.setItem(STORE, JSON.stringify(saved));
  } catch {
    say("error", "Oops! I can't save.", "This browser will not let Lock keep the box.");
    return false;
  }
  mine.items = items;
  showOpen();
  return true;
}

function stayOpen() {
  clearTimeout(timer);
  if (session) timer = setTimeout(() => showClosed("Lock closed it, because nobody was here."), AUTO_LOCK);
}

async function make(password) {
  const { status } = await checkPassword(password);
  if (status !== "good") {
    const why = status === "leaked" ? "Raccoon has that one." : "Raccoon could guess that one.";
    return () => say(status, "Pick a stronger one.", `${why} Lock can make one for you.`);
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
    return () => say("weak", "It did not open.", "That is not the master password. Try again.");
  }
}

unlock.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (open.disabled) return;
  if (!master.value) {
    say("idle", "Type a password first.", "Lock needs it for the box.");
    master.focus();
    return;
  }
  open.disabled = true;
  const saved = read();
  say("checking", "Lock is working...", saved ? "Is it the right one?" : "Is it strong enough?");
  let next;
  try {
    next = await (saved ? reopen(saved, master.value) : make(master.value));
  } catch {
    next = () => say("error", "Oops! I can't look.", "Lock could not reach the list. Check the internet and try again.");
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
    say("good", "Fill in both.", "What is it for, and what is the pretend password?");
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
    setShown(input, $(toggle), true);
    if (!session) say("idle", "Here is a strong one.", "Write it down. Nobody can find it for you later.");
  });
}

erase.addEventListener("click", () => {
  if (erase.textContent === "Erase the box") {
    erase.textContent = "Tap again to erase it";
    return;
  }
  localStorage.removeItem(STORE);
  showClosed("The old box is gone. You can make a new one.");
});

$("shut").addEventListener("click", () => showClosed());
for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, stayOpen);
addEventListener("pagehide", () => showClosed()); // also when the browser keeps the page for the Back button
addEventListener("storage", (event) => { if (event.key === STORE || event.key === null) showClosed(); }); // changed in another tab

wirePage();
showClosed();
