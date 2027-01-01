"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Follows a CSS media query; false on the server and in the first paint. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Narrower than Tailwind's `sm`. */
export const usePhone = () => useMediaQuery("(max-width: 639.98px)");
