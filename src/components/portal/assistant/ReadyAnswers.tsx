"use client";

import { ChevronLeft, ChevronRight, MessageCircleQuestion } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { answer, QUESTIONS, type AnswerKey } from "@/lib/portal/answers";
import { num, pick, shortExhibitionName } from "@/lib/portal/format";
import { stockByItem } from "@/lib/portal/stock";
import { useExhibition } from "../ExhibitionProvider";
import { useCollection, usePortal } from "../PortalProvider";
import { Card, Skeleton } from "../ui";

const FIRST = 8;

/** The everyday questions, answered from the portal's own records without any AI. */
export function ReadyAnswers() {
  const { lang, can } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const [asked, setAsked] = useState<AnswerKey | null>(null);
  const [all, setAll] = useState(false);
  // The store room is shared, so what runs short depends on every exhibition's lists.
  const orders = useCollection("equipment_orders", null, asked === "short");
  const questions = QUESTIONS.filter((q) => !q.finance || can.finance);
  const waiting = !x.ready || (asked === "short" && orders.status === "loading");

  const found = useMemo(() => {
    if (!asked || !x.exhibition || waiting) return null;
    return answer(asked, {
      lang,
      currency: x.exhibition.currency,
      halls: x.halls,
      booths: x.booths,
      deals: x.deals,
      companies: x.companies,
      orders: x.orders,
      items: x.items,
      problems: x.problems,
      balances: x.balanceByDeal,
      stock: asked === "short" ? stockByItem(x.items, orders.rows) : new Map(),
    });
  }, [asked, waiting, lang, x, orders.rows]);

  if (!x.exhibition) return null;
  const Chevron = fa ? ChevronLeft : ChevronRight;
  const rows = found ? (all ? found.rows : found.rows.slice(0, FIRST)) : [];

  return (
    <section aria-labelledby="ready-answers" className="grid gap-3">
      <div>
        <h2 id="ready-answers" className="flex items-center gap-2 font-bold">
          <MessageCircleQuestion className="size-4 text-p-brand" />
          {fa ? "پرسش های آماده" : "Ready questions"}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-p-ink-3">
          {fa
            ? `پاسخ از داده های خود پورتال می آید و به هوش مصنوعی نیاز ندارد. نمایشگاه: ${shortExhibitionName(pick(lang, x.exhibition.name_fa, x.exhibition.name_en), 60)}`
            : `Answered from the portal's own records, with no AI needed. Exhibition: ${shortExhibitionName(pick(lang, x.exhibition.name_fa, x.exhibition.name_en), 60)}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {questions.map((q) => (
          <button
            key={q.key}
            type="button"
            aria-pressed={asked === q.key}
            onClick={() => {
              setAsked(asked === q.key ? null : q.key);
              setAll(false);
            }}
            className={cn(
              "min-h-10 rounded-xl border px-3 py-2 text-start text-[13px] font-medium leading-5 transition-colors",
              asked === q.key ? "border-p-brand bg-p-brand-soft text-p-brand" : "border-p-line bg-p-surface hover:border-p-line-strong hover:bg-p-surface-2",
            )}
          >
            {q[lang]}
          </button>
        ))}
      </div>
      {asked && waiting ? <Skeleton className="h-40 rounded-2xl" /> : null}
      {found ? (
        <Card className="overflow-hidden" aria-live="polite">
          <p className="px-4 py-3.5 font-semibold leading-relaxed">{found.summary}</p>
          {rows.length ? (
            <ul className="border-t border-p-line">
              {rows.map((r) => (
                <li key={r.key} className="border-b border-p-line last:border-b-0">
                  <Link href={`/${lang}/staff${r.path}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-p-surface-2">
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="block text-sm font-medium company-name">{r.title}</span>
                      {r.hint ? <span className="line-clamp-2 text-xs leading-5 text-p-ink-3">{r.hint}</span> : null}
                    </span>
                    {r.value ? <span className="tabular shrink-0 text-[13px] font-semibold">{r.value}</span> : null}
                    <Chevron className="size-4 shrink-0 text-p-ink-3" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {found.rows.length > rows.length ? (
            <button type="button" onClick={() => setAll(true)} className="w-full border-t border-p-line px-4 py-3 text-sm font-medium text-p-brand hover:bg-p-surface-2">
              {fa ? `نمایش همه ${num(lang, found.rows.length)} مورد` : `Show all ${found.rows.length}`}
            </button>
          ) : null}
        </Card>
      ) : null}
    </section>
  );
}
