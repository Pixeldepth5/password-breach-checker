const $ = (id) => document.getElementById(id);
const body = document.body;
const form = $("form"), input = $("password"), go = $("go"), idea = $("idea"), reveal = $("reveal"), speak = $("speak");

const START = [$("title").textContent, $("message").textContent];
let latest = 0; // ignores an answer that arrives after the password was changed

function say(state, title, message) {
  body.dataset.state = state;
  $("title").textContent = title;
  $("message").textContent = message;
  if (window.speechSynthesis) speechSynthesis.cancel();
}

function drawCode(prefix) {
  $("cells").replaceChildren(...Array.from({ length: 40 }, (_, i) => {
    const cell = document.createElement("span");
    cell.textContent = prefix[i] ?? "\u2022";
    if (i < 5) cell.className = "sent";
    return cell;
  }));
}

function showIdea(suggestion) {
  idea.hidden = !suggestion;
  body.classList.toggle("has-idea", Boolean(suggestion));
  $("suggestion").textContent = suggestion ?? "";
  $("ideaTitle").textContent = "Try this strong one";
  $("copy").textContent = "Copy password";
}

function showResult(result) {
  showIdea(result.suggestion);
  if (result.status === "leaked") {
    const times = result.count === 1 ? "1 time" : `${result.count.toLocaleString("en-US")} times`;
    say("leaked", "Uh oh! Stolen!", `Raccoon has it! It was found ${times}. Do not use it.`);
  } else if (result.status === "weak") {
    say("weak", "Hmm. Too easy!", "Raccoon does not have it, but he could guess it.");
  } else {
    say("good", "Yay! Not stolen.", "Raccoon does not have it. Keep it secret!");
  }
  drawCode(result.prefix);
  $("codeNote").textContent = `The password you checked. Only ${result.prefix} was sent. The other 35 characters stayed on this computer.`;
  $("crowd").textContent = result.lookalikes.toLocaleString("en-US");
  for (const item of $("rules").children) item.dataset.pass = result.checks[item.dataset.rule];
}

function reset() {
  latest += 1;
  go.disabled = false;
  showIdea(null);
  if (body.dataset.state !== "idle") say("idle", ...START);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (go.disabled) return;
  if (!input.value) {
    say("idle", "Type a password first.", "Then Lock can check it for you.");
    input.focus();
    return;
  }
  const mine = ++latest;
  go.disabled = true;
  showIdea(null);
  say("checking", "Lock is looking...", "Is it on Raccoon's list?");
  const pause = new Promise((done) => setTimeout(done, 900)); // long enough to see Lock look
  let show;
  try {
    const reply = await fetch("/api/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: input.value }),
    });
    if (!reply.ok) throw new Error("check failed");
    const result = await reply.json();
    show = () => showResult(result);
  } catch {
    show = () => say("error", "Oops! I can't look.", "Lock could not reach the list. Check the internet and try again.");
  }
  await pause;
  if (mine !== latest) return;
  go.disabled = false;
  show();
});

input.addEventListener("input", reset);
input.addEventListener("focus", () => body.classList.add("typing"));
input.addEventListener("blur", () => body.classList.remove("typing"));

$("another").addEventListener("click", async () => {
  const mine = latest;
  try {
    const reply = await fetch("/api/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: input.value }),
    });
    if (!reply.ok) throw new Error("no idea");
    const { suggestion } = await reply.json();
    if (mine === latest) showIdea(suggestion);
  } catch {
    $("ideaTitle").textContent = "No new idea right now. This one is still strong.";
  }
});

$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("suggestion").textContent);
    $("copy").textContent = "Copied";
  } catch {
    getSelection().selectAllChildren($("suggestion"));
    $("copy").textContent = "Selected, now copy it";
  }
});

reveal.addEventListener("click", () => {
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  reveal.textContent = show ? "Hide" : "Show";
  reveal.setAttribute("aria-pressed", show);
});

if (window.speechSynthesis) {
  speak.hidden = false;
  speak.addEventListener("click", () => {
    speechSynthesis.cancel();
    // Only the message on screen is read out. The password never is.
    const line = new SpeechSynthesisUtterance(`${$("title").textContent} ${$("message").textContent}`);
    line.lang = "en-US";
    line.rate = 0.9;
    speechSynthesis.speak(line);
  });
}

drawCode("CBFDA");
