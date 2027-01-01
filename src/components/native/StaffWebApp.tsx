"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { watchInstallPrompt } from "@/lib/install-prompt";
import { isNativeApp } from "@/lib/native/app";

/**
 * Makes the staff pages installable from the browser: keeps the install prompt
 * for the button on the app page, and registers the small worker that shows the
 * offline page. Does nothing inside the iOS / Android app.
 */
export function StaffWebApp({ worker = true }: { worker?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (isNativeApp()) return;
    const stop = watchInstallPrompt();
    if (!worker || !("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return stop;
    for (const lang of ["fa", "en"]) {
      navigator.serviceWorker.register("/staff-sw.js", { scope: `/${lang}/staff`, updateViaCache: "none" }).catch(() => {
        // Private windows may refuse; the portal works the same without it.
      });
    }
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { type?: string; path?: string } | null;
      if (data?.type === "aratta.open" && data.path && /^\/(fa|en)\/staff(\/|$)/.test(data.path)) router.push(data.path);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      stop();
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [router, worker]);
  return null;
}
