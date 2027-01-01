"use client";

import { Check, Lightbulb } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { localDayKey, moneyCompact, num, percent } from "@/lib/portal/format";
import { areaLabel, MAX_SHORTCUTS, type Area, type HomePrefs, type Suggestion } from "@/lib/portal/home-feed";
import { summariseMoney, summariseSpace } from "@/lib/portal/metrics";
import { useExhibition } from "../ExhibitionProvider";
import { useNow, usePortal } from "../PortalProvider";
import { Button, Card, SectionTitle } from "../ui";
import { HOME_PAGES } from "./pages";

/** The places somebody needs most, as on a phone's home screen. */
export function ShortcutsCard({ paths }: { paths: readonly string[] }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <nav className="grid grid-cols-4 gap-1 rounded-2xl border border-p-line bg-p-surface p-2 shadow-[var(--p-shadow)]" data-tour="my-shortcuts" aria-label={fa ? "میانبرها" : "Shortcuts"}>
      {paths.map((path) => {
        const page = HOME_PAGES.find((p) => p.path === path)!;
        const Icon = page.icon;
        return (
          <Link key={path} href={`/${lang}/staff${path}`} className="grid content-start justify-items-center gap-1.5 rounded-xl px-1 py-2.5 text-center hover:bg-p-sunken">
            <span className="grid size-11 place-items-center rounded-2xl bg-p-brand-soft text-p-brand"><Icon className="size-5" aria-hidden /></span>
            <span className="text-xs font-medium leading-[1.15rem] text-p-ink-2">{page[lang]}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The state of the exhibition in four numbers; amounts only for people who may see invoices. */
export function NumbersCard() {
  const { lang, can } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const space = useMemo(() => summariseSpace(x.booths), [x.booths]);
  const owed = useMemo(() => (can.finance ? summariseMoney(x.balanceByDeal.values()).balance : 0), [can.finance, x.balanceByDeal]);
  const packing = x.phase === "strike" || x.phase === "after";
  let pieces = 0;
  for (const s of x.equipmentByBooth.values()) pieces += packing ? s.toCollect : s.toDeliver;
  const free = x.booths.filter((b) => b.status === "available").length;
  const cells = [
    { path: "?view=overview", value: percent(lang, space.soldShare), label: fa ? "فضای فروخته شده" : "Space sold" },
    { path: "/map", value: num(lang, free), label: fa ? "غرفه آزاد" : "Free booths" },
    { path: "/handover", value: num(lang, pieces), label: packing ? (fa ? "قلم برای جمع آوری" : "Pieces to collect") : fa ? "قلم برای تحویل" : "Pieces to deliver" },
    can.finance
      ? { path: "/accounting", value: moneyCompact(lang, Math.max(0, owed), x.exhibition?.currency ?? "IRR"), label: fa ? "مانده طلب" : "Outstanding" }
      : { path: "/problems", value: num(lang, x.openProblems.length), label: fa ? "مشکل باز" : "Open problems" },
  ];
  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle title={fa ? "وضع نمایشگاه" : "The exhibition in numbers"} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        {cells.map((c) => (
          <Link key={c.path} href={`/${lang}/staff${c.path}`} className="rounded-xl bg-p-surface-2 px-3.5 py-3 hover:bg-p-sunken">
            <span className={cn("block font-bold leading-7", c.value.length > 9 ? "text-base" : "text-xl")}>{c.value}</span>
            <span className="block text-xs leading-5 text-p-ink-3">{c.label}</span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

/** One suggestion at a time, from what this person opens most. Nothing changes without a yes. */
export function SuggestionCard({ suggestion: s, prefs, save, areas, shortcuts }: { suggestion: Suggestion; prefs: HomePrefs; save: (next: HomePrefs) => void; areas: readonly Area[]; shortcuts: readonly string[] }) {
  const { lang, toast } = usePortal();
  const now = useNow();
  const fa = lang === "fa";
  const name = s.kind === "area" ? areaLabel[s.area][lang] : (HOME_PAGES.find((p) => p.path === s.path)?.[lang] ?? "");
  const yes = () => {
    if (s.kind === "area") save({ ...prefs, areas: [...areas, s.area] });
    else save({ ...prefs, shortcuts: [s.path, ...shortcuts.filter((p) => p !== s.replaces)].slice(0, MAX_SHORTCUTS) });
    toast(fa ? "به صفحه شما اضافه شد" : "Added to your page");
  };
  return (
    <Card className="flex flex-col gap-3 border-p-gold/50 bg-p-gold-soft p-4 sm:flex-row sm:items-center">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-p-surface text-p-gold max-sm:hidden"><Lightbulb className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-6">
          {s.kind === "area"
            ? fa
              ? `بیشتر در بخش «${name}» کار می کنید. کارهایش بالای صفحه شما بیاید؟`
              : `You often work in ${name}. Put its work at the top of your page?`
            : fa
              ? `«${name}» را زیاد باز می کنید. میانبر صفحه شما شود؟`
              : `You open ${name} a lot. Make it a shortcut?`}
        </p>
        <p className="text-xs leading-5 text-p-ink-2">{fa ? `${num(lang, s.times)} بار در دو هفته اخیر، روی همین دستگاه` : `${s.times} times in the last two weeks, on this device`}</p>
      </div>
      <div className="flex gap-2">
        <Button tone="primary" size="sm" icon={<Check className="size-4" />} onClick={yes} className="max-sm:flex-1">{fa ? "بله" : "Yes"}</Button>
        <Button size="sm" onClick={() => save({ ...prefs, declined: { ...prefs.declined, [s.key]: localDayKey(new Date(now)) } })} className="max-sm:flex-1">{fa ? "نه، ممنون" : "No, thanks"}</Button>
      </div>
    </Card>
  );
}
