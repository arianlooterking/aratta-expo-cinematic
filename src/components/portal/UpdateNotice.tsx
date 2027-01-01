"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { APP_VERSION } from "@/lib/app-version";
import { usePortal } from "./PortalProvider";

const EVERY_MS = 10 * 60_000;
/** Back after this long, an untouched page takes the new version by itself. */
const AWAY_MS = 5 * 60_000;

/** True while reloading would lose something: an open form, or text being written. */
function busy() {
  if (document.querySelector("[role=dialog]")) return true;
  return [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input[type=text], input:not([type])")].some((el) => el.value.trim() && el.value !== el.defaultValue);
}

/**
 * Staff keep the portal open for days. When a newer version is online, it
 * reloads by itself on returning to an idle page, and offers a button otherwise.
 */
export function UpdateNotice() {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [ready, setReady] = useState(false);
  const known = useRef(false);

  useEffect(() => {
    if (APP_VERSION === "local") return;
    let hiddenAt = 0;
    let stopped = false;
    const check = async (returned: boolean) => {
      if (!known.current) {
        try {
          const res = await fetch("/api/version", { cache: "no-store" });
          const { version } = (await res.json()) as { version?: string };
          if (stopped || !res.ok || !version || version === "local" || version === APP_VERSION) return;
        } catch {
          return;
        }
        known.current = true;
      }
      if (returned && !busy()) window.location.reload();
      else setReady(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      void check(hiddenAt > 0 && Date.now() - hiddenAt > AWAY_MS);
    };
    const timer = setInterval(() => document.visibilityState === "visible" && void check(false), EVERY_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (!ready) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-3 border-t border-p-line bg-p-brand-soft px-4 py-1.5 text-[13px] text-p-ink">
      <span>{fa ? "نسخه تازه پورتال آماده است." : "A new version of the portal is ready."}</span>
      <button type="button" onClick={() => window.location.reload()} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-p-brand px-3 font-semibold text-p-brand-ink hover:brightness-110">
        <RefreshCw className="size-3.5" />
        {fa ? "به روزرسانی" : "Update"}
      </button>
    </div>
  );
}
