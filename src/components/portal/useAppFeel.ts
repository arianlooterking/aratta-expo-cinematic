"use client";

import { useEffect } from "react";

type BadgeNavigator = Navigator & { setAppBadge?: (count?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
const quiet = () => {
  // Not installed, or the phone doesn't allow badges: nothing to show.
};

/** The number on the app's icon: what waits for this person. Only installed apps show it. */
export function useAppBadge(count: number, on: boolean) {
  useEffect(() => {
    const nav = navigator as BadgeNavigator;
    if (!on || !nav.setAppBadge) return;
    (count ? nav.setAppBadge(count) : nav.clearAppBadge?.())?.catch(quiet);
  }, [count, on]);
  // Signed out: the next person on this phone shouldn't see it.
  useEffect(() => () => void (navigator as BadgeNavigator).clearAppBadge?.().catch(quiet), []);
}

/** The phone's own bars take the portal's colour, light or dark. */
export function useBarColour(theme: "light" | "dark") {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = theme === "dark" ? "#0b1210" : "#f3f4f1";
    document.head.append(meta);
    return () => meta.remove();
  }, [theme]);
}
