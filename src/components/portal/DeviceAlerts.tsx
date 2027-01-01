"use client";

import { BellRing } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isNativeApp } from "@/lib/native/app";
import type { Notification as PortalNotification } from "@/lib/portal/types";
import { usePersistentState, usePortal } from "./PortalProvider";

const none = () => () => {};
const supported = () => !isNativeApp() && "Notification" in window && "serviceWorker" in navigator;

/**
 * System notifications while the portal is open behind other windows. The
 * phone apps have their own push; this covers browsers and the installed web app.
 */
export function useDeviceAlerts(rows: readonly PortalNotification[], label: (kind: string) => string) {
  const { lang } = usePortal();
  const [pref] = usePersistentState<"" | "on">("aratta.portal.alerts", "");
  // Rows from before the page opened were already waiting in the bell.
  const since = useRef("");
  const shown = useRef(new Set<string>());
  useEffect(() => {
    since.current ||= new Date().toISOString();
    if (pref !== "on" || !supported() || Notification.permission !== "granted") return;
    const fresh = rows.filter((n) => !n.read_at && n.created_at > since.current && !shown.current.has(n.id));
    for (const n of fresh) shown.current.add(n.id);
    if (!fresh.length || (document.visibilityState === "visible" && document.hasFocus())) return;
    void navigator.serviceWorker.getRegistration(`/${lang}/staff`).then((reg) => {
      for (const n of fresh.slice(0, 3)) {
        void reg?.showNotification(label(n.kind), {
          body: n.title,
          tag: n.id,
          icon: "/staff-app/icon-192.png",
          lang,
          dir: lang === "fa" ? "rtl" : "ltr",
          data: { path: n.link?.startsWith("/staff/") ? `/${lang}${n.link}` : `/${lang}/staff` },
        });
      }
    });
  }, [rows, pref, lang, label]);
}

/** The switch at the foot of the bell's list. */
export function DeviceAlertsSwitch() {
  const { lang, toast } = usePortal();
  const fa = lang === "fa";
  const [pref, setPref] = usePersistentState<"" | "on">("aratta.portal.alerts", "");
  const can = useSyncExternalStore(none, supported, () => false);
  const [blocked, setBlocked] = useState(false);
  if (!can) return null;
  const on = pref === "on" && Notification.permission === "granted";
  const toggle = async () => {
    if (on) return setPref("");
    const answer = await Notification.requestPermission();
    if (answer === "granted") {
      setPref("on");
      toast(fa ? "از این پس اعلان ها روی این دستگاه هم می آید، تا وقتی پورتال باز است" : "Notifications now appear on this device too, while the portal is open");
    } else setBlocked(true);
  };
  return (
    <div className="mt-1 border-t border-p-line px-2.5 pb-1 pt-2">
      <button type="button" role="switch" aria-checked={on} onClick={() => void toggle()} className="flex min-h-10 w-full items-center gap-2.5 text-start text-[13px]">
        <BellRing className="size-4 shrink-0 text-p-ink-3" />
        <span className="flex-1">{fa ? "نمایش اعلان روی این دستگاه" : "Show notifications on this device"}</span>
        <span aria-hidden className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${on ? "justify-end bg-p-brand" : "justify-start bg-p-line-strong"}`}>
          <span className="size-5 rounded-full bg-white shadow" />
        </span>
      </button>
      {blocked ? (
        <p className="pb-1 text-xs leading-5 text-p-warn">
          {fa ? "مرورگر اجازه نداد. در تنظیمات مرورگر برای این سایت، Notifications را روشن کنید." : "The browser refused. Turn on Notifications for this site in the browser's settings."}
        </p>
      ) : null}
    </div>
  );
}
