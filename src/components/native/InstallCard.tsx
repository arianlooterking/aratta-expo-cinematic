"use client";

import { Check, Download, MonitorSmartphone } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { deviceKind, installState, promptInstall, subscribeInstall, type Device } from "@/lib/install-prompt";
import type { Lang } from "@/lib/lang";

type Styles = { card: string; mark: string; title: string; muted: string; faint: string; primary: string; secondary: string; step: string; pill: string };

const none = () => () => {};
const faDigits = "۱۲۳۴";

function Menu({ children }: { children: string }) {
  return (
    <bdi dir="ltr" className="font-semibold">
      {children}
    </bdi>
  );
}

const steps: Record<Device, Record<Lang, ReactNode[]>> = {
  iphone: {
    fa: [
      <>این صفحه را در Safari باز کنید.</>,
      <>دکمه اشتراک گذاری (مربع با فلش رو به بالا) را بزنید و <Menu>Add to Home Screen</Menu> را انتخاب کنید.</>,
      <>روی <Menu>Add</Menu> بزنید. نشان اَرَتَ کنار بقیه اپ ها می آید؛ از آن وارد شوید.</>,
    ],
    en: [
      <>Open this page in Safari.</>,
      <>Tap the Share button (a square with an arrow up), then <Menu>Add to Home Screen</Menu>.</>,
      <>Tap <Menu>Add</Menu>. The Aratta icon appears with your other apps; sign in from there.</>,
    ],
  },
  android: {
    fa: [
      <>این صفحه را در Chrome باز کنید.</>,
      <>منوی سه نقطه را بزنید و <Menu>Add to Home screen</Menu> یا <Menu>Install app</Menu> را انتخاب کنید.</>,
      <>نشان اَرَتَ کنار بقیه اپ ها می آید؛ از آن وارد شوید.</>,
    ],
    en: [
      <>Open this page in Chrome.</>,
      <>Tap the three-dot menu, then <Menu>Add to Home screen</Menu> or <Menu>Install app</Menu>.</>,
      <>The Aratta icon appears with your other apps; sign in from there.</>,
    ],
  },
  computer: {
    fa: [
      <>این صفحه را در Chrome یا Edge باز کنید.</>,
      <>نشان نصب را در انتهای نوار آدرس بزنید، یا از منوی مرورگر <Menu>Install</Menu> را انتخاب کنید.</>,
      <>پورتال در پنجره خودش باز می شود و در منوی برنامه ها و نوار وظیفه می ماند.</>,
    ],
    en: [
      <>Open this page in Chrome or Edge.</>,
      <>Press the install icon at the end of the address bar, or choose <Menu>Install</Menu> from the browser&apos;s menu.</>,
      <>The portal opens in its own window and stays in your apps and taskbar.</>,
    ],
  },
};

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
    <section className={cn(s.card, "grid gap-5")} aria-label={fa ? "نصب از مرورگر" : "Install from the browser"}>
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
        <ol className="grid gap-3 md:grid-cols-3 md:gap-5">
          {steps[device][lang].map((step, i) => (
            <li key={i} className={cn("flex gap-3 text-sm leading-7", s.muted)}>
              <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", s.step)}>{fa ? faDigits[i] : i + 1}</span>
              <span className="min-w-0">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
