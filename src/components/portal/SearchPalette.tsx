"use client";

import { Armchair, Building2, CalendarRange, Contact, Search, Sparkles, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { handOver } from "@/lib/assistant/hand-over";
import { cn } from "@/lib/cn";
import { area, date, num, pick, sep } from "@/lib/portal/format";
import { boothStatusLabel, dealStageLabel, t } from "@/lib/portal/i18n";
import { companyKindLabel, equipmentCategoryLabel } from "@/lib/portal/labels";
import { useAssistantLink } from "./assistant/useAssistantLink";
import { useExhibition } from "./ExhibitionProvider";
import { usePortal } from "./PortalProvider";
import { Kbd } from "./ui";

export function normalizeSearch(s: string) {
  return s
    .replace(/[‌‏‎]/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

type Result =
  | { kind: "booth"; id: string; title: string; hint: string; tone: string }
  | { kind: "deal" | "company" | "item" | "exhibition"; id: string; title: string; hint: string };

const ICONS = { booth: Square, deal: Building2, company: Contact, item: Armchair, exhibition: CalendarRange };
/** How many of each kind to show, so a common word doesn't hide the other kinds. */
const MOST = { booth: 12, deal: 8, company: 12, item: 8, exhibition: 6 };

export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <Palette onClose={onClose} />;
}

function Palette({ onClose }: { onClose: () => void }) {
  const { lang } = usePortal();
  const { booths, deals, dealById, companies, companyById, boothsByDeal, halls, items, exhibitions, selectExhibition } = useExhibition();
  const router = useRouter();
  const assistant = useAssistantLink().state === "on";
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const hallName = useMemo(() => new Map(halls.map((h) => [h.id, pick(lang, h.name_fa, h.name_en)])), [halls, lang]);

  // Thousands of companies: their search text is made once, not on every key.
  const companyText = useMemo(() => companies.map((c) => ({ c, text: normalizeSearch(`${c.name_fa} ${c.name_en ?? ""}`) })), [companies]);

  const results = useMemo<Result[]>(() => {
    const q = normalizeSearch(query);
    if (!q) return [];
    const out: Result[] = [];
    const count = { booth: 0, deal: 0, company: 0, item: 0, exhibition: 0 };
    const add = (r: Result) => {
      if (count[r.kind]++ < MOST[r.kind]) out.push(r);
    };
    const shown = new Set<string>();
    for (const b of booths) {
      const company = b.deal_id ? companyById.get(dealById.get(b.deal_id)?.company_id ?? "") : undefined;
      const text = normalizeSearch(`${b.code} ${company?.name_fa ?? ""} ${company?.name_en ?? ""}`);
      if (text.includes(q)) {
        if (company) shown.add(company.id);
        add({
          kind: "booth",
          id: b.id,
          title: `${b.code}${company ? `${sep(lang)}${pick(lang, company.name_fa, company.name_en)}` : ""}`,
          hint: `${hallName.get(b.hall_id) ?? ""}${sep(lang)}${area(lang, b.area_m2)}${sep(lang)}${boothStatusLabel[b.status][lang]}`,
          tone: b.status,
        });
      }
    }
    for (const d of deals) {
      if (boothsByDeal.has(d.id)) continue;
      const company = companyById.get(d.company_id);
      if (!company) continue;
      if (normalizeSearch(`${company.name_fa} ${company.name_en ?? ""}`).includes(q)) {
        shown.add(company.id);
        add({ kind: "deal", id: d.id, title: pick(lang, company.name_fa, company.name_en), hint: dealStageLabel[d.stage][lang] });
      }
    }
    for (const { c, text } of companyText) {
      if (count.company >= MOST.company) break;
      if (shown.has(c.id) || !text.includes(q)) continue;
      add({ kind: "company", id: c.id, title: pick(lang, c.name_fa, c.name_en), hint: `${companyKindLabel[c.kind][lang]}${c.city ? `${sep(lang)}${c.city}` : ""}` });
    }
    for (const i of items) {
      if (i.archived_at || !normalizeSearch(`${i.name_fa} ${i.name_en ?? ""} ${i.item_code ?? ""}`).includes(q)) continue;
      add({ kind: "item", id: i.id, title: pick(lang, i.name_fa, i.name_en), hint: `${equipmentCategoryLabel[i.category][lang]}${sep(lang)}${lang === "fa" ? `موجودی ${num(lang, i.on_hand)}` : `${i.on_hand} in stock`}` });
    }
    for (const e of exhibitions) {
      if (!normalizeSearch(`${e.name_fa} ${e.name_en ?? ""} ${e.city_fa ?? ""}`).includes(q)) continue;
      add({ kind: "exhibition", id: e.id, title: pick(lang, e.name_fa, e.name_en), hint: `${lang === "fa" ? "نمایشگاه" : "Exhibition"}${e.starts_on ? `${sep(lang)}${date(lang, e.starts_on)}` : ""}` });
    }
    return out;
  }, [query, booths, deals, dealById, companyById, companyText, boothsByDeal, hallName, items, exhibitions, lang]);

  // A request is longer than a booth code: from there on the assistant can take it, as the last line.
  const words = query.trim();
  const offer = assistant && words.length > 3;
  const lastRow = results.length - (offer ? 0 : 1);
  const tell = () => {
    onClose();
    handOver(words);
    router.push(`/${lang}/staff/assistant`);
  };

  const go = (r: Result) => {
    onClose();
    const base = `/${lang}/staff`;
    if (r.kind === "booth") router.push(`${base}/map?booth=${r.id}`);
    else if (r.kind === "deal") router.push(`${base}/map?assign=${r.id}`);
    else if (r.kind === "company") router.push(`${base}/crm/${r.id}`);
    else if (r.kind === "item") router.push(`${base}/equipment?item=${r.id}`);
    else {
      selectExhibition(r.id);
      router.push(`${base}/map`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-3 pt-[10dvh]" role="dialog" aria-modal="true" aria-label={t(lang, "search")}>
      <div className="animate-fade absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div className="animate-sheet relative w-full max-w-xl overflow-hidden rounded-2xl border border-p-line bg-p-surface shadow-[var(--p-shadow-lg)]">
        <div className="flex items-center gap-3 border-b border-p-line px-4">
          <Search className="size-5 text-p-ink-3" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(lastRow, a + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              }
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              if (results[active]) go(results[active]);
              else if (offer) tell();
            }}
            placeholder={t(lang, "search")}
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-p-ink-3"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div className="thin-scroll max-h-[55dvh] overflow-y-auto p-1.5">
          {query && results.length === 0 && !offer ? (
            <p className="px-3 py-10 text-center text-sm text-p-ink-3">{lang === "fa" ? "چیزی پیدا نشد" : "Nothing found"}</p>
          ) : null}
          {!query ? (
            <p className="px-3 py-8 text-center text-sm text-p-ink-3">
              {lang === "fa"
                ? `کد غرفه (مثل B04)، نام شرکت، کالای انبار یا نمایشگاه را بنویسید${assistant ? "، یا کاری که دستیار انجام دهد" : ""}`
                : `Type a booth code (like B04), a company, a store item or an exhibition${assistant ? ", or a job for the assistant" : ""}`}
            </p>
          ) : null}
          {results.map((r, index) => {
            const Icon = ICONS[r.kind];
            return (
              <button
                key={`${r.kind}:${r.id}`}
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => go(r)}
                className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start", index === active ? "bg-p-brand-soft" : "hover:bg-p-sunken")}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-p-sunken text-p-ink-2">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span dir="auto" className="block text-sm font-medium company-name">{r.title}</span>
                  <span className="block truncate text-xs text-p-ink-3">{r.hint}</span>
                </span>
              </button>
            );
          })}
          {offer ? (
            <button
              type="button"
              onMouseEnter={() => setActive(results.length)}
              onClick={tell}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start", active >= results.length ? "bg-p-brand-soft" : "hover:bg-p-sunken")}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-p-gold-soft text-p-gold">
                <Sparkles className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span dir="auto" className="line-clamp-2 text-sm font-medium">{words}</span>
                <span className="block text-xs text-p-ink-3">{lang === "fa" ? "به دستیار هوشمند بگو" : "Tell the AI assistant"}</span>
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
