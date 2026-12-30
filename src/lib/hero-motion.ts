// People who ask their system for less motion get the finished stand as a picture.
// They can still ask to see the build itself; that holds for this visit only, so a
// new visit starts calm again.

const KEY = "aratta-hero-motion";
let asked = false;

/** The visitor pressed the button that plays the build. */
export function askForHeroMotion() {
  asked = true;
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    // Storage blocked: it holds until the page is closed.
  }
}

/** Whether the hero has to stay still: the system asks for less motion and the visitor didn't ask for the build. */
export function heroStaysStill() {
  if (typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (asked) return false;
  try {
    return window.sessionStorage.getItem(KEY) !== "1";
  } catch {
    return true;
  }
}
