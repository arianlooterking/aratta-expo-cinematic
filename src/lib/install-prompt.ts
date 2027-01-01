// The browser offers its install prompt once, early, and only to whoever is
// listening. It is kept here until someone presses the install button.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let event: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

export type InstallState = "installed" | "ready" | "manual";

export function watchInstallPrompt() {
  const onPrompt = (e: Event) => {
    e.preventDefault();
    event = e as InstallEvent;
    changed();
  };
  const onInstalled = () => {
    event = null;
    installed = true;
    changed();
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function installState(): InstallState {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (installed || standalone) return "installed";
  return event ? "ready" : "manual";
}

export async function promptInstall() {
  if (!event) return false;
  const current = event;
  // Each event can be used once.
  event = null;
  await current.prompt();
  const { outcome } = await current.userChoice;
  if (outcome === "accepted") installed = true;
  changed();
  return outcome === "accepted";
}

export type Device = "iphone" | "android" | "computer";

export function deviceKind(ua: string, touchPoints: number): Device {
  if (/iPhone|iPad|iPod/i.test(ua)) return "iphone";
  // iPads present themselves as Macs, but with a touch screen.
  if (/Macintosh/i.test(ua) && touchPoints > 1) return "iphone";
  if (/Android/i.test(ua)) return "android";
  return "computer";
}

/**
 * A page opened inside another app (Telegram, Instagram, ...) can't be put on the home screen.
 * On iPhones only real browsers name Safari; on Android an embedded page says "; wv)".
 */
export function insideAnotherApp(ua: string): boolean {
  if (/Instagram|FBAN|FBAV|Telegram|Twitter|LinkedInApp|\bLine\//i.test(ua)) return true;
  if (/iPhone|iPad|iPod/i.test(ua)) return !/Safari\//.test(ua);
  return /Android/i.test(ua) && /; wv\)/.test(ua);
}
