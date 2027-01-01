"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Sends a page of this site on: the device's own share sheet (Telegram, WhatsApp, Eitaa and so on)
 * where there is one, otherwise the address is copied. `path` starts with the language.
 */
export function ShareButton({ path, title, lang, className = "" }: { path: string; title: string; lang: "fa" | "en"; className?: string }) {
  const fa = lang === "fa";
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), 3200);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closing the sheet is an answer too; anything else falls back to copying.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button type="button" onClick={share} className={`inline-flex min-h-11 items-center gap-2 ${className}`}>
      {state === "copied" ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}
      <span aria-live="polite" className="text-sm font-bold">
        {state === "copied"
          ? fa ? "نشانی کپی شد" : "Link copied"
          : state === "failed"
            ? fa ? "نشانی را از بالای مرورگر بردارید" : "Copy the address from the bar above"
            : fa ? "فرستادن برای دیگران" : "Share"}
      </span>
    </button>
  );
}
