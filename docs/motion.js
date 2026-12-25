// The moving parts of the checker page. They explain the check, so they stop when
// nobody can see them, when Pause is pressed, and when the device asks for less motion.
import { loadWords, randomBelow } from "./check.js";
import { $, relabel } from "./ui.js";

const less = matchMedia("(prefers-reduced-motion: reduce)");
const visible = new Set();
const loops = []; // start or stop each countdown
const COMBINATIONS = 7772 ** 4; // 4 words from a list of 7,772
let paused = false;

const moves = (section) => visible.has(section) && !paused && !less.matches && !document.hidden;

/** Run a step again and again, but only while its section is moving. */
const repeat = (section, every, step) => setInterval(() => { if (moves(section)) step(); }, every);

function update() {
  document.body.dataset.motion = paused ? "off" : "on";
  for (const section of document.querySelectorAll("[data-moves]")) section.classList.toggle("moving", moves(section));
  for (const check of loops) check();
}

/** The list of hashes runs faster during a check. */
export function streamSpeed(rate) {
  for (const track of document.querySelectorAll(".track")) {
    for (const animation of track.getAnimations()) animation.updatePlaybackRate(rate);
  }
}

function part(tag, name, text = "") {
  const made = document.createElement(tag);
  made.className = name;
  made.textContent = text;
  return made;
}

/** Random characters sweep across the hash and leave the real ones behind. */
function sweepHash(section) {
  const [start, rest] = [$("hashStart"), $("hashRest")];
  const real = start.textContent + rest.textContent;
  let at = 0;
  const draw = (text) => { start.textContent = text.slice(0, 5); rest.textContent = text.slice(5); };
  repeat(section, 60, () => {
    at = (at + 1) % (real.length + 16); // a short rest before the next sweep
    draw([...real].map((real, i) => (i < at && i >= at - 9 ? randomBelow(16).toString(16).toUpperCase() : real)).join(""));
  });
  return () => draw(real);
}

/** Count down fast, stay on the real number, then start again. draw gets 1 at the start and 0 at the end. */
function countdown(section, run, hold, draw) {
  let start = 0;
  let next = 0; // the waiting frame, 0 when stopped
  const frame = (now) => {
    draw(Math.max(0, 1 - (Math.max(0, now - start) % (run + hold)) / run) ** 3);
    next = requestAnimationFrame(frame);
  };
  loops.push(() => {
    if (moves(section) === next > 0) return;
    if (next) {
      cancelAnimationFrame(next);
      next = 0;
      draw(0); // always stop on the real number
    } else {
      start = performance.now();
      next = requestAnimationFrame(frame);
    }
  });
}

/** Pick one new random word at a time, the way a suggestion is made. */
function rollWords(section) {
  let next = 0;
  repeat(section, 800, async () => {
    const words = await loadWords().catch(() => null);
    if (!words) return; // offline: the example stays
    $("picks").children[next].replaceWith(part("span", "pick", words[randomBelow(words.length)]));
    next = (next + 1) % 4;
  });
}

export function startMotion() {
  const [how, build] = [$("how"), $("build")];
  const ticks = Array.from({ length: 40 }, (_, i) => part("i", i < 5 ? "tick lit" : "tick"));
  for (let i = 0; i < 5; i += 1) ticks[i].style.animationDelay = `${i * 0.12}s`;
  $("ticks").append(...ticks);
  countdown(how, 1100, 2500, (left) => {
    const count = Math.round(5 + 35 * left);
    $("sentCount").textContent = count;
    ticks.forEach((tick, i) => tick.classList.toggle("lit", i < count));
  });
  const digits = new Intl.NumberFormat("en-US");
  countdown(build, 2400, 2500, (left) => {
    $("number").textContent = digits.format(Math.round(COMBINATIONS + (9e15 - COMBINATIONS) * left));
  });
  const showRealHash = sweepHash(how);
  rollWords(build);

  const watcher = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) isIntersecting ? visible.add(target) : visible.delete(target);
    update();
  });
  for (const section of document.querySelectorAll("[data-moves]")) watcher.observe(section);
  document.addEventListener("visibilitychange", update);
  less.addEventListener("change", () => { showRealHash(); update(); });
  $("motion").addEventListener("click", () => {
    paused = !paused;
    relabel($("motionText"), paused ? "Play" : "Pause");
    $("motion").setAttribute("aria-label", paused ? "Play animations" : "Pause animations");
    $("motionIcon").setAttribute("href", `icons.svg#${paused ? "play" : "pause"}`);
    if (paused) showRealHash();
    update();
  });
  update();
}
