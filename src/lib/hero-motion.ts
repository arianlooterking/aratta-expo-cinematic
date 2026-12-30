// The booth builds itself only as far as the visitor scrolls, so it also plays for people whose
// system asks for less motion: nothing moves on its own for them (no parallax, no entrances), and
// one press keeps the hero a still picture from then on.

const KEY = "aratta-hero-still";
let chosen: boolean | null = null;

/** The system asks for less motion. */
export function prefersLessMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The visitor chose the still picture, or went back to the build. Remembered on this device. */
export function setHeroStill(still: boolean) {
  chosen = still;
  try {
    if (still) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: it holds until the page is closed.
  }
}

/** Whether the hero has to stay a still picture. */
export function heroStaysStill() {
  if (typeof window === "undefined") return false;
  if (chosen !== null) return chosen;
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
