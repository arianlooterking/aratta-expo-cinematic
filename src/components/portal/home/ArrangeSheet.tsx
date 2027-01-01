"use client";

import { ChevronDown, ChevronUp, Eye, EyeOff, RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import { num } from "@/lib/portal/format";
import { areaLabel, cardLabel, FIXED_CARDS, MAX_SHORTCUTS, moveCard, type Area, type CardKey, type HomePrefs } from "@/lib/portal/home-feed";
import { usePortal } from "../PortalProvider";
import { Button, IconButton, Sheet } from "../ui";
import { AREA_ICON, type HOME_PAGES } from "./pages";

const toggle = <T,>(list: readonly T[], item: T) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);

/** Everybody arranges their own first page: what is theirs, which cards, in which order, which shortcuts. */
export function ArrangeSheet({
  open,
  onClose,
  prefs,
  save,
  seen,
  areas,
  pages,
  shortcuts,
  cards,
}: {
  open: boolean;
  onClose: () => void;
  prefs: HomePrefs;
  save: (next: HomePrefs | null) => void;
  seen: readonly Area[];
  areas: readonly Area[];
  pages: typeof HOME_PAGES;
  shortcuts: readonly string[];
  /** The cards this person can have at all. */
  cards: readonly CardKey[];
}) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const order = prefs.order.filter((c) => cards.includes(c));
  const shown = order.filter((c) => !prefs.hidden.includes(c));
  const full = shortcuts.length >= MAX_SHORTCUTS;
  // Cards somebody can't have are left out of the order, so an arrow always moves past a visible one.
  const move = (c: CardKey, by: -1 | 1) => save({ ...moveCard({ ...prefs, order }, c, by), hidden: prefs.hidden });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      closeLabel={fa ? "بستن" : "Close"}
      title={fa ? "چیدن میز کار من" : "Arrange my desk"}
      footer={
        <>
          <Button tone="ghost" icon={<RotateCcw className="size-4" />} onClick={() => save(null)} className="me-auto">
            {fa ? "مثل اول" : "Start over"}
          </Button>
          <Button tone="primary" onClick={onClose}>
            {fa ? "تمام" : "Done"}
          </Button>
        </>
      }
    >
      <div className="grid gap-6">
        <section className="grid gap-2.5">
          <div>
            <h3 className="text-sm font-semibold">{fa ? "بخش های من" : "My sections"}</h3>
            <p className="text-[13px] leading-6 text-p-ink-3">{fa ? "کارهای این بخش ها بالاتر می آید." : "Work from these comes first."}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {seen.map((a) => {
              const Icon = AREA_ICON[a];
              const on = areas.includes(a);
              return (
                <button key={a} type="button" aria-pressed={on} onClick={() => save({ ...prefs, areas: toggle(areas, a) })} className={cn("flex min-h-11 items-center gap-2.5 rounded-xl border px-3 text-start text-sm font-medium", on ? "border-p-brand bg-p-brand-soft text-p-brand" : "border-p-line text-p-ink-2 hover:border-p-line-strong")}>
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {areaLabel[a][lang]}
                </button>
              );
            })}
          </div>
        </section>

        <section className="grid gap-2.5">
          <h3 className="text-sm font-semibold">{fa ? "کارت های صفحه" : "Cards on the page"}</h3>
          <ul className="divide-y divide-p-line rounded-2xl border border-p-line">
            {order.map((c) => {
              const hidden = prefs.hidden.includes(c);
              const fixed = FIXED_CARDS.includes(c);
              const at = shown.indexOf(c);
              return (
                <li key={c} className="flex items-center gap-1 py-1.5 pe-1.5 ps-3.5">
                  <span className={cn("min-w-0 flex-1 text-sm", hidden ? "text-p-ink-3" : "font-medium")}>{cardLabel[c][lang]}</span>
                  <IconButton size="sm" label={`${fa ? "بالاتر" : "Up"}: ${cardLabel[c][lang]}`} disabled={hidden || at <= 0} onClick={() => move(c, -1)}>
                    <ChevronUp className="size-4" />
                  </IconButton>
                  <IconButton size="sm" label={`${fa ? "پایین تر" : "Down"}: ${cardLabel[c][lang]}`} disabled={hidden || at === shown.length - 1} onClick={() => move(c, 1)}>
                    <ChevronDown className="size-4" />
                  </IconButton>
                  <IconButton size="sm" label={`${hidden ? (fa ? "نشان بده" : "Show") : fa ? "پنهان کن" : "Hide"}: ${cardLabel[c][lang]}`} disabled={fixed} onClick={() => save({ ...prefs, hidden: toggle(prefs.hidden, c) })}>
                    {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </IconButton>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="grid gap-2.5">
          <div>
            <h3 className="text-sm font-semibold">{fa ? "میانبرها" : "Shortcuts"}</h3>
            <p className="text-[13px] leading-6 text-p-ink-3">{fa ? `تا ${num(lang, MAX_SHORTCUTS)} صفحه که بیشتر لازم دارید.` : `Up to ${MAX_SHORTCUTS} pages you need most.`}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {pages.map(({ path, icon: Icon, ...label }) => {
              const on = shortcuts.includes(path);
              return (
                <button key={path} type="button" aria-pressed={on} disabled={!on && full} onClick={() => save({ ...prefs, shortcuts: toggle(shortcuts, path) })} className={cn("flex h-10 items-center gap-2 rounded-xl border px-3 text-[13px] font-medium disabled:opacity-45", on ? "border-p-brand bg-p-brand-soft text-p-brand" : "border-p-line text-p-ink-2 hover:border-p-line-strong")}>
                  <Icon className="size-4" aria-hidden />
                  {label[lang]}
                </button>
              );
            })}
          </div>
        </section>
        <p className="text-xs leading-5 text-p-ink-3">{fa ? "این چیدن فقط روی همین دستگاه می ماند و فقط خودتان آن را می بینید." : "This arrangement stays on this device, and only you see it."}</p>
      </div>
    </Sheet>
  );
}
