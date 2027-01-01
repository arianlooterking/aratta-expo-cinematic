"use client";

import { Building2, CalendarRange, Check, Map as MapIcon, Plus, Search, Settings2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { countdownText } from "@/lib/portal/countdown";
import { summariseExhibitions, type ExhibitionSummary } from "@/lib/portal/exhibition-list";
import { area, date, moneyCompact, num, percent, pick, sep } from "@/lib/portal/format";
import { exhibitionStatusLabel } from "@/lib/portal/i18n";
import type { Booth, Hall } from "@/lib/portal/types";
import { PageHeader } from "../crm/shared";
import { useExhibition } from "../ExhibitionProvider";
import { NewExhibitionSheet } from "../NewExhibitionSheet";
import { useCollection, usePortal } from "../PortalProvider";
import { normalizeSearch } from "../SearchPalette";
import { Button, Card, Empty, Pill, Segmented, Skeleton } from "../ui";

type View = "all" | "ahead" | "held";

/** Every exhibition Aratta has on file, year by year, with its halls, booths, companies and money. */
export function Exhibitions() {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { exhibitions, exhibition: current, selectExhibition, ready: listReady } = useExhibition();
  const router = useRouter();
  const halls = useCollection("halls");
  const booths = useCollection("booths");
  const deals = useCollection("deals");
  const invoices = useCollection("invoices", null, can.finance);
  const lines = useCollection("invoice_lines", null, can.finance);
  const payments = useCollection("payments", null, can.finance);
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const all = useMemo(
    () =>
      summariseExhibitions({
        exhibitions,
        halls: halls.rows,
        booths: booths.rows,
        deals: deals.rows,
        invoices: can.finance ? invoices.rows : [],
        lines: can.finance ? lines.rows : [],
        payments: can.finance ? payments.rows : [],
      }),
    [exhibitions, halls.rows, booths.rows, deals.rows, invoices.rows, lines.rows, payments.rows, can.finance],
  );
  const q = normalizeSearch(query);
  const years = useMemo(() => {
    const map = new Map<number | null, ExhibitionSummary[]>();
    for (const s of all) {
      if (view === "ahead" && s.phase === "after") continue;
      if (view === "held" && s.phase !== "after") continue;
      const e = s.exhibition;
      if (q && !normalizeSearch(`${e.name_fa} ${e.name_en ?? ""} ${e.city_fa ?? ""} ${e.city_en ?? ""} ${e.venue_fa ?? ""} ${e.venue_en ?? ""} ${s.year ?? ""}`).includes(q)) continue;
      map.set(s.year, [...(map.get(s.year) ?? []), s]);
    }
    return [...map];
  }, [all, view, q]);

  const ready = listReady && [halls, booths, deals].every((c) => c.status !== "loading");
  const held = all.filter((s) => s.phase === "after").length;
  const sum = (of: (s: ExhibitionSummary) => number) => all.reduce((n, s) => n + of(s), 0);

  const open = (s: ExhibitionSummary, path: string) => {
    selectExhibition(s.exhibition.id);
    router.push(`/${lang}/staff${path}`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 lg:py-7">
      <PageHeader
        title={fa ? "همه نمایشگاه ها" : "All exhibitions"}
        hint={
          fa
            ? "هر نمایشگاه با نقشه سالن ها، غرفه ها و شرکت هایش. برای کار روی هر کدام، آن را باز کنید."
            : "Each exhibition with its hall maps, booths and companies. Open one to work on it."
        }
        actions={
          can.manage ? (
            <>
              <Link href={`/${lang}/staff/crm?import=1`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-p-line bg-p-surface px-3.5 text-sm font-medium hover:bg-p-sunken">
                <Upload className="size-4" />
                {fa ? "ورود از اکسل" : "Import from Excel"}
              </Link>
              <Button tone="primary" onClick={() => setCreating(true)}>
                <Plus className="size-4" />
                {fa ? "نمایشگاه جدید" : "New exhibition"}
              </Button>
            </>
          ) : null
        }
      />

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [fa ? "نمایشگاه" : "Exhibitions", num(lang, all.length), fa ? `${num(lang, held)} برگزار شده` : `${held} held`],
          [fa ? "سالن" : "Halls", num(lang, sum((s) => s.halls.length)), fa ? "با نقشه غرفه ها" : "with booth maps"],
          [fa ? "غرفه" : "Booths", num(lang, sum((s) => s.booths)), area(lang, sum((s) => s.area))],
          [fa ? "حضور شرکت ها" : "Company entries", num(lang, sum((s) => s.companies)), fa ? "در همه نمایشگاه ها" : "over all exhibitions"],
        ].map(([label, value, hint]) => (
          <Card key={label} className="p-4">
            <dt className="text-[13px] text-p-ink-3">{label}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{ready ? value : "…"}</dd>
            <dd className="mt-0.5 text-xs text-p-ink-3">{ready ? hint : " "}</dd>
          </Card>
        ))}
      </dl>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center" data-tour="exhibitions-filters">
        <Segmented<View>
          value={view}
          onChange={setView}
          options={[
            { value: "all", label: fa ? "همه" : "All" },
            { value: "ahead", label: fa ? "پیش رو" : "Ahead" },
            { value: "held", label: fa ? "برگزار شده" : "Held" },
          ]}
        />
        <label className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-p-line bg-p-surface px-3 focus-within:border-p-brand sm:h-10 sm:max-w-sm sm:flex-1 sm:shrink">
          <Search className="size-4 text-p-ink-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={fa ? "نام، شهر یا سال" : "Name, city or year"}
            aria-label={fa ? "جستجوی نمایشگاه" : "Search exhibitions"}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-p-ink-3"
          />
        </label>
      </div>

      {!ready ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : years.length === 0 ? (
        <Empty icon={<CalendarRange className="size-6" />} title={fa ? "نمایشگاهی پیدا نشد" : "No exhibition found"} />
      ) : (
        years.map(([year, list]) => (
          <section key={year ?? "none"} data-tour="exhibitions-list" aria-labelledby={`year-${year ?? "none"}`}>
            <h2 id={`year-${year ?? "none"}`} className="mb-3 flex items-baseline gap-2 text-lg font-bold">
              {year ? (fa ? `سال ${String(year).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])}` : `Persian year ${year}`) : fa ? "بدون تاریخ" : "No dates yet"}
              <span className="text-xs font-normal text-p-ink-3">{fa ? `${num(lang, list.length)} نمایشگاه` : `${list.length} ${list.length === 1 ? "exhibition" : "exhibitions"}`}</span>
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((s) => (
                <ExhibitionCard key={s.exhibition.id} summary={s} active={s.exhibition.id === current?.id} onOpen={(path) => open(s, path)} />
              ))}
            </div>
          </section>
        ))
      )}
      <NewExhibitionSheet open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function ExhibitionCard({ summary: s, active, onOpen }: { summary: ExhibitionSummary; active: boolean; onOpen: (path: string) => void }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const e = s.exhibition;
  const place = [pick(lang, e.venue_fa, e.venue_en), pick(lang, e.city_fa, e.city_en)].filter((v, i, list) => v && list.indexOf(v) === i).join(sep(lang));
  const days = e.starts_on ? `${date(lang, e.starts_on)}${e.ends_on && e.ends_on !== e.starts_on ? (fa ? ` تا ${date(lang, e.ends_on)}` : ` to ${date(lang, e.ends_on)}`) : ""}` : "";
  const facts: Array<[string, string]> = [
    [fa ? "شرکت" : "Companies", num(lang, s.companies)],
    [fa ? "غرفه" : "Booths", s.booths ? `${num(lang, s.soldBooths)} / ${num(lang, s.booths)}` : "—"],
    [fa ? "فضای واگذارشده" : "Space sold", s.area ? percent(lang, s.soldArea / s.area) : "—"],
    ...(can.finance ? ([[fa ? "دریافتی" : "Received", s.invoiced || s.paid ? moneyCompact(lang, s.paid, e.currency) : "—"]] as Array<[string, string]>) : []),
  ];

  return (
    <Card className={cn("@container flex flex-col overflow-hidden", active && "ring-2 ring-p-brand")}>
      <div className="h-1.5" style={{ background: e.color }} />
      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={s.phase === "after" ? "neutral" : s.phase === "show" ? "ok" : "info"}>{e.starts_on ? (s.phase === "after" ? (fa ? "برگزار شده" : "Held") : countdownText(lang, e)) : exhibitionStatusLabel[e.status][lang]}</Pill>
            {active ? (
              <Pill tone="brand">
                <Check className="size-3" />
                {fa ? "نمایشگاه فعال شما" : "Your current one"}
              </Pill>
            ) : null}
          </div>
          <h3 className="mt-2 text-pretty font-bold leading-relaxed">{pick(lang, e.name_fa, e.name_en)}</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-p-ink-3">
            {[days, place].filter(Boolean).join(sep(lang)) || (fa ? "تاریخ و محل ثبت نشده" : "No dates or place yet")}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @lg:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-p-ink-3">{label}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                <span className="whitespace-nowrap">{value}</span>
              </dd>
            </div>
          ))}
        </dl>

        {s.halls.length ? (
          <ul className="thin-scroll -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
            {s.halls.map(({ hall, booths }) => (
              <li key={hall.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onOpen(`/map?hall=${hall.id}`)}
                  className="group w-40 rounded-xl border border-p-line bg-p-canvas p-2 text-start hover:border-p-brand"
                  title={fa ? "باز کردن نقشه این سالن" : "Open this hall's map"}
                >
                  <HallPreview hall={hall} booths={booths} />
                  <span className="mt-1.5 block truncate text-xs font-medium">{pick(lang, hall.name_fa, hall.name_en)}</span>
                  <span className="block text-[11px] text-p-ink-3">{fa ? `${num(lang, booths.length)} غرفه` : `${booths.length} booths`}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-p-sunken px-3 py-2.5 text-[13px] text-p-ink-3">{fa ? "نقشه سالنی برای این نمایشگاه ثبت نشده است." : "No hall map is on file for this exhibition."}</p>
        )}

        <div className="mt-auto flex flex-wrap gap-2">
          <Button tone={active ? "primary" : "secondary"} onClick={() => onOpen("/map")}>
            <MapIcon className="size-4" />
            {fa ? "نقشه و غرفه ها" : "Map and booths"}
          </Button>
          <Button tone="ghost" onClick={() => onOpen("/crm/pipeline")}>
            <Building2 className="size-4" />
            {fa ? "شرکت ها و فروش" : "Companies and sales"}
          </Button>
          {can.manage ? (
            <Button tone="ghost" onClick={() => onOpen("/settings")}>
              <Settings2 className="size-4" />
              {fa ? "تنظیمات" : "Settings"}
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

/** The hall drawn small: each booth in the colour of its state. */
function HallPreview({ hall, booths }: { hall: Hall; booths: readonly Booth[] }) {
  const line = Math.max(hall.width_m, hall.depth_m) / 160;
  return (
    <svg viewBox={`0 0 ${hall.width_m} ${hall.depth_m}`} className="hall-map h-24 w-full rounded-lg bg-p-surface" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect width={hall.width_m} height={hall.depth_m} fill="var(--map-hall)" stroke="var(--map-hall-stroke)" strokeWidth={line} />
      {booths.map((b) => (
        <g key={b.id} data-tone={b.status}>
          <rect
            x={b.x}
            y={b.y}
            width={b.width}
            height={b.depth}
            fill="var(--tone-fill)"
            stroke="var(--tone-stroke)"
            strokeWidth={line}
            transform={b.rotation ? `rotate(${b.rotation} ${b.x + b.width / 2} ${b.y + b.depth / 2})` : undefined}
          />
        </g>
      ))}
    </svg>
  );
}
