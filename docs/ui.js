// Small pieces both pages share.
export const $ = (id) => document.getElementById(id);

const ICONS = { idle: "lock", checking: "shield", good: "shield", open: "unlocked", weak: "warning", leaked: "leaked", error: "offline" };

/** Change the color, the icon and the words together. */
export function say(state, title, message = "") {
  document.body.dataset.state = state;
  $("icon").setAttribute("href", `icons.svg#${ICONS[state]}`);
  $("title").textContent = title;
  $("message").textContent = message;
}

/** An icon with a spoken name. */
export function icon(name, label) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  use.setAttribute("href", `icons.svg#${name}`);
  svg.append(use);
  return svg;
}

/** Change a button's text. data-about finishes the sentence for screen readers. */
export function relabel(button, text) {
  button.textContent = text;
  if (button.dataset.about) button.setAttribute("aria-label", `${text} ${button.dataset.about}`);
}

/** Show an error under its field, or remove it when there is no text. */
export function fieldError(input, text = "") {
  const error = $(`${input.id}Error`);
  error.textContent = text;
  error.hidden = !text;
  if (text) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", error.id);
  } else {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
}

/** Copy text, or show it in an element and select it if the browser refuses. */
export async function copyText(text, source, button) {
  try {
    await navigator.clipboard.writeText(text);
    relabel(button, "Copied");
    setTimeout(() => { if (button.textContent === "Copied") relabel(button, "Copy"); }, 3000);
  } catch {
    source.textContent = text;
    getSelection().selectAllChildren(source);
    relabel(button, "Selected, now copy");
  }
}

export function setShown(input, button, show) {
  input.type = show ? "text" : "password";
  button.textContent = show ? "Hide" : "Show";
  button.setAttribute("aria-pressed", show);
}

/** Make the Show/Hide buttons work, and remove a field's error as soon as it is edited. */
export function wirePage() {
  for (const input of document.querySelectorAll("input")) input.addEventListener("input", () => fieldError(input));
  for (const button of document.querySelectorAll("button.reveal")) {
    const input = button.previousElementSibling;
    button.addEventListener("click", () => setShown(input, button, input.type === "password"));
  }
}
