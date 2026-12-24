// Small pieces both pages share.
import "./scene.js";

export const $ = (id) => document.getElementById(id);

/** Change the picture and the words together. */
export function say(state, title, message) {
  document.body.dataset.state = state;
  $("title").textContent = title;
  $("message").textContent = message;
  if (window.speechSynthesis) speechSynthesis.cancel();
}

/** Copy text, or show it in an element and select it if the browser refuses. */
export async function copyText(text, source, button) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    source.textContent = text;
    getSelection().selectAllChildren(source);
    button.textContent = "Selected, now copy it";
  }
}

export function setShown(input, button, show) {
  input.type = show ? "text" : "password";
  button.textContent = show ? "Hide" : "Show";
  button.setAttribute("aria-pressed", show);
}

/** Show/Hide buttons, Lock closing its eyes, and Read to me. */
export function wirePage() {
  for (const button of document.querySelectorAll("button.reveal")) {
    const input = button.previousElementSibling;
    button.addEventListener("click", () => setShown(input, button, input.type === "password"));
    input.addEventListener("focus", () => document.body.classList.add("typing"));
    input.addEventListener("blur", () => document.body.classList.remove("typing"));
  }
  if (!window.speechSynthesis) return;
  $("speak").hidden = false;
  $("speak").addEventListener("click", () => {
    speechSynthesis.cancel();
    // Only the message on screen is read out. A password never is.
    const line = new SpeechSynthesisUtterance(`${$("title").textContent} ${$("message").textContent}`);
    line.lang = "en-US";
    line.rate = 0.9;
    speechSynthesis.speak(line);
  });
}
