"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { answer, QUESTIONS, type AnswerFacts, type AnswerKey } from "@/lib/portal/answers";
import { num, pick, shortExhibitionName } from "@/lib/portal/format";
import { stockByItem } from "@/lib/portal/stock";
import type { EquipmentOrder } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { useCollection, usePortal } from "../PortalProvider";
import { Card, Skeleton } from "../ui";

const FIRST = 8;

/** The records an answer is worked out from. `orders` are every exhibition's, for the shared store room. */
export function factsOf(lang: AnswerFacts["lang"], x: ReturnType<typeof useExhibition>, orders?: readonly EquipmentOrder[]): AnswerFacts | null {
  if (!x.exhibition || !x.ready) return null;
  return {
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
    stock: orders ? stockByItem(x.items, orders) : new Map(),
  };
}

/** The everyday questions as buttons. The portal answers them itself, without any AI. */
export function ReadyQuestions({ onAsk }: { onAsk: (key: AnswerKey) => void }) {
  const { lang, can } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  if (!x.exhibition) return null;
  return (
    <section aria-labelledby="ready-questions" className="grid gap-2.5" data-tour="assistant-ready">
      <h2 id="ready-questions" className="text-[13px] font-semibold text-p-ink-3">
        {fa ? "پاسخ فوری از داده های پورتال، بدون هوش مصنوعی" : "Instant answers from the portal's records, no AI needed"}
      </h2>
      <div className="flex flex-wrap gap-2">
        {QUESTIONS.filter((q) => !q.finance || can.finance).map((q) => (
          <button
            key={q.key}
            type="button"
            onClick={() => onAsk(q.key)}
            className="min-h-10 rounded-xl border border-p-line bg-p-surface px-3 py-2 text-start text-[13px] font-medium leading-5 transition-colors hover:border-p-line-strong hover:bg-p-surface-2"
          >
            {q[lang]}
          </button>
        ))}
      </div>
    </section>
  );
}

/** One answer, always from the records as they are now. */
export function ReadyAnswer({ ask }: { ask: AnswerKey }) {
  const { lang } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const [all, setAll] = useState(false);
  // The store room is shared, so what runs short depends on every exhibition's lists.
  const orders = useCollection("equipment_orders", null, ask === "short");
  const waiting = !x.ready || (ask === "short" && orders.status === "loading");
  const found = useMemo(() => {
    const facts = waiting ? null : factsOf(lang, x, ask === "short" ? orders.rows : undefined);
    return facts ? answer(ask, facts) : null;
  }, [ask, waiting, lang, x, orders.rows]);

  if (waiting) return <Skeleton className="h-40 rounded-2xl" />;
  if (!found || !x.exhibition) return null;
  const Chevron = fa ? ChevronLeft : ChevronRight;
  const rows = all ? found.rows : found.rows.slice(0, FIRST);
  return (
    <Card className="overflow-hidden" aria-live="polite" data-ready-answer={ask}>
      <div className="px-4 py-3.5">
        <p className="font-semibold leading-relaxed">{found.summary}</p>
        <p className="mt-0.5 text-[13px] leading-6 text-p-ink-3">{shortExhibitionName(pick(lang, x.exhibition.name_fa, x.exhibition.name_en), 80)}</p>
      </div>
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
  );
}
