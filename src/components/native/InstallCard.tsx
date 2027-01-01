"use client";

import { Check, Download, MonitorSmartphone } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { deviceKind, installState, promptInstall, subscribeInstall, type Device } from "@/lib/install-prompt";
import type { Lang } from "@/lib/lang";
import { InstallSteps } from "./InstallSteps";

type Styles = { card: string; mark: string; title: string; muted: string; faint: string; primary: string; secondary: string; step: string; pill: string };

const none = () => () => {};

/** Installing straight from the browser: works on every phone and computer, today. */
export function InstallCard({ lang, styles: s }: { lang: Lang; styles: Styles }) {
  const fa = lang === "fa";
  const state = useSyncExternalStore(subscribeInstall, installState, () => "manual" as const);
  const here = useSyncExternalStore(none, () => deviceKind(navigator.userAgent, navigator.maxTouchPoints), () => "computer" as const);
  const [picked, setPicked] = useState<Device | null>(null);
  const device = picked ?? here;
  const names: Array<[Device, string]> = [
    ["iphone", fa ? "آیفون و آیپد" : "iPhone and iPad"],
    ["android", fa ? "اندروید" : "Android"],
    ["computer", fa ? "کامپیوتر" : "Computer"],
  ];
  return (
    <section className={cn(s.card, "grid gap-5")} data-tour="install-steps" aria-label={fa ? "نصب از مرورگر" : "Install from the browser"}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", s.mark)}>
            <MonitorSmartphone aria-hidden className="size-6" />
          </span>
          <div className="min-w-0">
            <h2 className={cn("text-lg font-bold leading-tight", s.title)}>{fa ? "نصب سریع از مرورگر" : "Quick install from the browser"}</h2>
            <p className={cn("mt-0.5 text-sm leading-6", s.faint)}>{fa ? "روی هر گوشی و کامپیوتر، بدون دانلود فایل. همیشه آخرین نسخه است." : "On any phone or computer, with nothing to download. Always the latest version."}</p>
          </div>
        </div>
        {state === "installed" ? (
          <p className={cn("inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 text-sm font-semibold", s.pill)}>
            <Check aria-hidden className="size-5" />
            {fa ? "روی این دستگاه نصب است" : "Installed on this device"}
          </p>
        ) : state === "ready" ? (
          <button type="button" onClick={() => void promptInstall()} className={cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-6 text-[15px] font-bold transition", s.primary)}>
            <Download aria-hidden className="size-5" />
            {fa ? "نصب روی این دستگاه" : "Install on this device"}
          </button>
        ) : null}
      </div>
      <div className="grid gap-4">
        <div role="radiogroup" aria-label={fa ? "دستگاه" : "Device"} className="flex flex-wrap gap-2">
          {names.map(([key, name]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={device === key}
              onClick={() => setPicked(key)}
              className={cn("min-h-11 rounded-xl px-4 text-sm font-semibold transition", device === key ? s.step : s.secondary)}
            >
              {name}
            </button>
          ))}
        </div>
        <InstallSteps lang={lang} device={device} text={s.muted} mark={s.step} className="md:grid-cols-2 md:gap-x-8" />
      </div>
    </section>
  );
}
