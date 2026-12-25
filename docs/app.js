import { checkPassword, loadWords, suggestPassword } from "./check.js";
import { startMotion, streamSpeed } from "./motion.js";
import { $, copyText, fieldError, icon, say, wirePage } from "./ui.js";

const form = $("form"), input = $("password"), go = $("go"), idea = $("idea"), rules = $("rules");

let latest = 0; // ignores an answer that arrives after the password was changed

// Real leaked hashes that start with CBFDA, like the hash of "password123"
const EXAMPLE = ["014BD2A0B6A9CE1553A4E1F48F57A88B40A", "114E509E34FC90D282535E0AE3912E7735F", "23421B051ACBADC4C602D31FFDF8EB26389",
  "329B154BAE744E4DF3066C37CEE58892FAF", "42D833C787B9E6A45C0B90B1004CE481A2F", "552172455051570FB331A23DF464C5FBD34",
  "675FCE633B432A3F4ADC9083D1D02EB6B09", "7686314A3C4A08E14456BB256995B5DE242", "889C6BBEEE7B8661E3C243CC23F7DCD8073",
  "987511D0D0628A15046D3BAD8E6493EA2F0", "A8F6D29BBEE7F768A67B8D61B262D7F3DA0", "BA94D13DCDD5FA5D1D74BC478514ABE0836",
  "CBE370A7077B1A3116076A309208BE0A399", "DD3955A7B73864DBC4DCFDD93226DBFD2D7"];

/** Your hash in the middle, with the leaked look-alikes above and below it. */
function drawHashes(prefix, sample) {
  const rows = sample.map((suffix) => {
    const row = document.createElement("p");
    const start = document.createElement("b");
    start.textContent = prefix;
    row.append(start, suffix);
    return row;
  });
  // Both lists hold every row twice, so they can loop. The lower one starts where the upper one ends.
  for (const [id, order] of [["above", rows], ["below", [...rows.slice(7), ...rows.slice(0, 7)]]]) {
    $(id).firstElementChild.replaceChildren(...[...order, ...order].map((row) => row.cloneNode(true)));
  }
  $("sent").textContent = prefix;
  $("request").textContent = prefix;
}

const EXAMPLE_NOTE = $("codeNote").textContent, EXAMPLE_REQUEST = $("requestNote").textContent;
function showExample() {
  drawHashes("CBFDA", EXAMPLE);
  $("codeNote").textContent = EXAMPLE_NOTE;
  $("requestNote").textContent = EXAMPLE_REQUEST;
}

function showIdea(suggestion) {
  idea.hidden = !suggestion;
  $("suggestion").textContent = suggestion ?? "";
  $("copy").textContent = "Copy";
}

function showResult(result) {
  showIdea(result.suggestion);
  if (result.status === "leaked") {
    const times = result.count === 1 ? "1 time" : `${result.count.toLocaleString("en-US")} times`;
    say("leaked", "Found in known breaches", `It appears ${times} in leaked data. Do not use it, and change it anywhere you already do.`);
  } else if (result.status === "weak") {
    say("weak", "Not found, but easy to guess", "It is not in the breach data, but an attacker could still guess it.");
  } else {
    say("good", "Not found in known breaches", "It also passes the strength checks. Use it for one account only.");
  }
  drawHashes(result.prefix, result.sample);
  const match = result.status === "leaked" ? "One is an exact match." : "None is an exact match.";
  $("codeNote").textContent = `Only ${result.prefix} was sent. ${result.lookalikes.toLocaleString("en-US")} leaked hashes start the same way. ${match}`;
  $("requestNote").textContent = "The request this page just sent.";
  for (const item of rules.children) {
    const pass = result.checks[item.dataset.rule];
    item.dataset.pass = pass;
    item.querySelector("svg")?.remove();
    item.prepend(pass ? icon("check", "Passed:") : icon("cross", "Failed:"));
  }
  rules.hidden = false;
}

function clear() {
  showIdea(null);
  rules.hidden = true;
  if ($("codeNote").textContent !== EXAMPLE_NOTE) showExample(); // never leave an old answer on the screen
}

function reset() {
  latest += 1;
  streamSpeed(1);
  go.disabled = false;
  clear();
  say("idle", "");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (go.disabled) return;
  if (!input.value) {
    reset();
    fieldError(input, "Enter a password to check.");
    input.focus();
    return;
  }
  const mine = ++latest;
  go.disabled = true;
  clear();
  say("checking", "Checking known breaches");
  streamSpeed(14);
  const pause = new Promise((done) => setTimeout(done, 700)); // so a fast answer does not flicker
  let show;
  try {
    const result = await checkPassword(input.value);
    if (result.status !== "good") {
      // Still show the answer if the word list cannot load
      result.suggestion = await loadWords().then((words) => suggestPassword(input.value, words), () => null);
    }
    show = () => showResult(result);
  } catch {
    show = () => say("error", "The check could not be completed", "Have I Been Pwned could not be reached. Check your connection and try again.");
  }
  await pause;
  if (mine !== latest) return;
  go.disabled = false;
  streamSpeed(1);
  show();
});

input.addEventListener("input", reset);

$("another").addEventListener("click", async () => {
  const mine = latest;
  const words = await loadWords();
  if (mine === latest) showIdea(suggestPassword(input.value, words));
});
$("copy").addEventListener("click", () => copyText($("suggestion").textContent, $("suggestion"), $("copy")));

wirePage();
showExample();
startMotion();
