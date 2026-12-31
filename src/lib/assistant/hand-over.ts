// Carries what someone typed on another portal page to the assistant. It stays
// in memory on purpose: the assistant works at once, so a link someone sends
// must never be able to give it a job.
let words: string | null = null;
const EVENT = "aratta:assistant";

export function handOver(text: string) {
  words = text.trim() || null;
  window.dispatchEvent(new Event(EVENT));
}

export function takeOver() {
  const text = words;
  words = null;
  return text;
}

/** For when the assistant is open already. */
export function onHandOver(listen: () => void) {
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
