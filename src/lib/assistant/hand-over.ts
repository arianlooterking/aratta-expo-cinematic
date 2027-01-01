// Carries what someone typed on another portal page to the assistant. It stays
// in memory on purpose: the assistant works at once, so a link someone sends
// must never be able to give it a job.
let words: { text: string; send: boolean } | null = null;
const EVENT = "aratta:assistant";

/** `send` off: the words only stand in the box. For text that somebody else wrote. */
export function handOver(text: string, send = true) {
  words = text.trim() ? { text: text.trim(), send } : null;
  window.dispatchEvent(new Event(EVENT));
}

export function takeOver() {
  const taken = words;
  words = null;
  return taken;
}

/** For when the assistant is open already. */
export function onHandOver(listen: () => void) {
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
