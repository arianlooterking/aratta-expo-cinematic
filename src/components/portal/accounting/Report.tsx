"use client";

import { Printer, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { monthlyReceipts, persianMonthName, profitSummary, receiptsByMethod } from "@/lib/portal/accounts";
import { cn } from "@/lib/cn";
import { compact, money, num, percent, sep } from "@/lib/portal/format";
import { paymentMethodLabel } from "@/lib/portal/labels";
import { isLastingError } from "@/lib/portal/store";
import { useExhibition } from "../ExhibitionProvider";
import { todayIso } from "../fields";
import { usePortal } from "../PortalProvider";
import { Button, Card, Segmented } from "../ui";
import { useExpenses } from "./Expenses";

/** Profit of the exhibition, money in by month, by method and by seller. */
export function Report() {
  const { lang } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const currency = x.exhibition?.currency ?? "IRR";
  const today = todayIso();
  const costs = useExpenses();
  const costsMissing = isLastingError(costs.error);
  const p = useMemo(() => profitSummary(x.invoices, x.invoiceTotalsById, x.payments, costs.rows, today), [x.invoices, x.invoiceTotalsById, x.payments, costs.rows, today]);

  return (
    <div className="grid gap-3">
      <Card className="grid gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold">{fa ? "سود و زیان این نمایشگاه" : "This exhibition's profit"}</h3>
            <p className="text-xs text-p-ink-3">{fa ? "فروش بدون ارزش افزوده (که سهم دارایی است)، منهای هزینه ها" : "Sales without VAT (that belongs to the tax office), minus costs"}</p>
          </div>
          <Button size="sm" tone="ghost" icon={<Printer className="size-4" />} onClick={() => window.print()} className="print:hidden">
            {fa ? "چاپ" : "Print"}
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Figure label={fa ? "فروش (فاکتور شده)" : "Sales (invoiced)"} value={p.sales} currency={currency} tone="text-p-info" bar="bg-p-info" />
          <Figure
            label={fa ? "هزینه ها" : "Costs"}
            value={p.costs}
            currency={currency}
            tone="text-[color:var(--p-rose)]"
            bar="bg-[var(--p-rose)]"
            hint={costsMissing ? (fa ? "پس از به روز رسانی پایگاه داده" : "After the database update") : p.unpaidCosts ? (fa ? `${compact(lang, p.unpaidCosts)} هنوز پرداخت نشده` : `${compact(lang, p.unpaidCosts)} not paid yet`) : undefined}
          />
          <Figure
            label={p.profit >= 0 ? (fa ? "سود" : "Profit") : fa ? "زیان" : "Loss"}
            value={Math.abs(p.profit)}
            currency={currency}
            tone={p.profit >= 0 ? "text-p-ok" : "text-p-danger"}
            bar={p.profit >= 0 ? "bg-p-ok" : "bg-p-danger"}
            icon={p.profit >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
            hint={p.sales ? (fa ? `حاشیه سود ${percent(lang, p.margin)}` : `${percent(lang, p.margin)} margin`) : undefined}
          />
        </div>
        <div className="grid gap-2 rounded-xl bg-p-sunken p-3 text-[13px] sm:grid-cols-3">
          <Line label={fa ? "دریافت شده تا امروز" : "Received so far"} value={money(lang, p.received, currency)} />
          <Line label={fa ? "هزینه پرداخت شده" : "Costs paid"} value={money(lang, p.paidOut, currency)} />
          <Line label={fa ? "مانده نقد در دست" : "Cash in hand"} value={money(lang, p.cash, currency)} strong tone={p.cash < 0 ? "text-p-danger" : "text-p-ok"} />
        </div>
        <p className="text-xs text-p-ink-3">
          {fa ? `ارزش افزوده فاکتورها: ${money(lang, p.vat, currency)}. این مبلغ جزو سود نیست.` : `VAT on invoices: ${money(lang, p.vat, currency)}. It isn't part of the profit.`}
        </p>
      </Card>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <MonthlyChart />
        <ByMethod />
      </div>
      <BySeller />
    </div>
  );
}

function Figure({ label, value, currency, tone, bar, hint, icon }: { label: string; value: number; currency: string; tone: string; bar: string; hint?: string; icon?: React.ReactNode }) {
  const { lang } = usePortal();
  return (
    <div className="relative grid gap-0.5 overflow-hidden rounded-xl border border-p-line bg-p-surface-2 p-3 ps-4">
      <span className={cn("absolute inset-y-0 start-0 w-1", bar)} aria-hidden />
      <span className="text-xs font-medium text-p-ink-3">{label}</span>
      <span className={cn("flex items-center gap-1.5 text-2xl font-bold", tone)} title={money(lang, value, currency)}>
        {icon}
        {compact(lang, value)}
      </span>
      {hint ? <span className="text-[11px] text-p-ink-3">{hint}</span> : null}
    </div>
  );
}

function Line({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className="grid">
      <span className="text-xs text-p-ink-3">{label}</span>
      <span className={cn("tabular", strong ? "font-bold" : "font-medium", tone)}>{value}</span>
    </div>
  );
}

/** Money received in each of the last months: one series, one colour, a value on hover and in the table. */
function MonthlyChart() {
  const { lang } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const currency = x.exhibition?.currency ?? "IRR";
  const [months, setMonths] = useState<"6" | "12">("6");
  const [hover, setHover] = useState<string | null>(null);
  const [asTable, setAsTable] = useState(false);
  const data = useMemo(() => monthlyReceipts(x.payments, todayIso(), Number(months)), [x.payments, months]);
  const max = Math.max(1, ...data.map((d) => d.amount));
  const total = data.reduce((s, d) => s + d.amount, 0);
  const focus = data.find((d) => d.key === hover) ?? null;
  return (
    <Card className="grid content-start gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold">{fa ? "دریافتی هر ماه" : "Received each month"}</h3>
          <p className="text-xs text-p-ink-3">
            {focus
              ? `${persianMonthName(focus.key, lang)} ${num(lang, Number(focus.key.slice(0, 4)))}: ${money(lang, focus.amount, currency)}${sep(lang)}${fa ? `${num(lang, focus.count)} دریافتی` : `${focus.count} payments`}`
              : fa
                ? `جمع ${money(lang, total, currency)}. چک سررسید نشده حساب نمی شود.`
                : `Total ${money(lang, total, currency)}. Cheques not yet due are left out.`}
          </p>
        </div>
        <div className="flex items-center gap-1.5 print:hidden">
          <Segmented size="sm" value={months} onChange={setMonths} options={[{ value: "6", label: fa ? "۶ ماه" : "6 mo" }, { value: "12", label: fa ? "۱۲ ماه" : "12 mo" }]} />
          <Button size="sm" tone="ghost" onClick={() => setAsTable((t) => !t)} aria-pressed={asTable}>
            {asTable ? (fa ? "نمودار" : "Chart") : fa ? "جدول" : "Table"}
          </Button>
        </div>
      </div>
      {asTable ? (
        <table className="w-full text-[13px]">
          <thead className="text-xs text-p-ink-3">
            <tr className="[&>th]:py-1.5 [&>th]:text-start [&>th]:font-medium">
              <th>{fa ? "ماه" : "Month"}</th>
              <th>{fa ? "تعداد" : "Count"}</th>
              <th className="!text-end">{fa ? "مبلغ" : "Amount"}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key} className="border-t border-p-line [&>td]:py-1.5">
                <td>
                  {persianMonthName(d.key, lang)} {num(lang, Number(d.key.slice(0, 4)))}
                </td>
                <td className="tabular">{num(lang, d.count)}</td>
                <td className="tabular text-end font-medium">{num(lang, d.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="grid h-44 items-end gap-1.5 border-b border-p-line-strong" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} onMouseLeave={() => setHover(null)}>
          {data.map((d) => (
            <button
              key={d.key}
              type="button"
              className="group relative flex h-full flex-col items-center justify-end outline-none"
              onMouseEnter={() => setHover(d.key)}
              onFocus={() => setHover(d.key)}
              onBlur={() => setHover(null)}
              aria-label={`${persianMonthName(d.key, lang)}: ${money(lang, d.amount, currency)}`}
            >
              {d.amount ? <span className={cn("tabular mb-1 text-[10px] text-p-ink-3 transition-opacity", hover && hover !== d.key ? "opacity-0" : "opacity-100")}>{compact(lang, d.amount)}</span> : null}
              <span
                className={cn("block w-full max-w-12 rounded-t-[4px] transition-[filter,opacity]", hover && hover !== d.key ? "opacity-50" : "", d.amount ? "bg-p-brand" : "bg-p-line")}
                style={{ height: `${d.amount ? Math.max(3, (d.amount / max) * 80) : 1}%` }}
              />
            </button>
          ))}
        </div>
      )}
      {!asTable ? (
        <div className="-mt-1.5 grid gap-1.5 text-center text-[11px] text-p-ink-3" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
          {data.map((d) => (
            <span key={d.key} className={cn("truncate", hover === d.key && "font-semibold text-p-ink")}>
              {persianMonthName(d.key, lang)}
            </span>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

const METHOD_COLOR: Record<string, string> = {
  bank_transfer: "var(--p-info)",
  pos: "var(--p-brand)",
  cheque: "var(--p-gold)",
  cash: "var(--p-violet)",
  other: "var(--p-ink-3)",
};

function ByMethod() {
  const { lang } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const rows = useMemo(() => receiptsByMethod(x.payments, todayIso()), [x.payments]);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <Card className="grid content-start gap-3 p-4">
      <h3 className="text-[15px] font-semibold">{fa ? "روش پرداخت" : "How they paid"}</h3>
      {total ? (
        <>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {rows.map((r) => (
              <span key={r.method} style={{ width: `${(r.amount / total) * 100}%`, background: METHOD_COLOR[r.method] }} />
            ))}
          </div>
          <ul className="grid gap-1.5 text-[13px]">
            {rows.map((r) => (
              <li key={r.method} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: METHOD_COLOR[r.method] }} />
                <span className="flex-1">{paymentMethodLabel[r.method as keyof typeof paymentMethodLabel]?.[lang] ?? r.method}</span>
                <span className="tabular text-p-ink-2">{compact(lang, r.amount)}</span>
                <span className="tabular w-10 text-end text-xs text-p-ink-3">{percent(lang, r.amount / total)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="py-6 text-center text-sm text-p-ink-3">{fa ? "هنوز دریافتی ای نیست" : "Nothing received yet"}</p>
      )}
    </Card>
  );
}

/** Who sold what: invoiced and received per person who owns the sales file. */
function BySeller() {
  const { lang } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const currency = x.exhibition?.currency ?? "IRR";
  const rows = useMemo(() => {
    const dealOwner = new Map(x.deals.map((d) => [d.id, d.owner_id]));
    const by = new Map<string, { invoiced: number; received: number; deals: Set<string> }>();
    const get = (owner: string | null | undefined) => {
      const key = owner ?? "";
      let row = by.get(key);
      if (!row) by.set(key, (row = { invoiced: 0, received: 0, deals: new Set() }));
      return row;
    };
    for (const i of x.invoices) {
      if (i.status !== "issued" && i.status !== "registered") continue;
      const row = get(i.deal_id ? dealOwner.get(i.deal_id) : null);
      row.invoiced += x.invoiceTotalsById.get(i.id)?.total ?? 0;
      if (i.deal_id) row.deals.add(i.deal_id);
    }
    for (const p of x.payments) {
      if (p.voided_at || p.paid_on > todayIso()) continue;
      get(p.deal_id ? dealOwner.get(p.deal_id) : null).received += p.amount;
    }
    return [...by.entries()].map(([owner, v]) => ({ owner, ...v, deals: v.deals.size })).sort((a, b) => b.invoiced - a.invoiced);
  }, [x.deals, x.invoices, x.invoiceTotalsById, x.payments]);
  if (!rows.length) return null;
  const max = Math.max(1, ...rows.map((r) => r.invoiced));
  return (
    <Card className="grid content-start gap-3 p-4">
      <div>
        <h3 className="text-[15px] font-semibold">{fa ? "فروش هر کارشناس" : "Sales by person"}</h3>
        <p className="text-xs text-p-ink-3">{fa ? "بر اساس مسئول پرونده فروش. نوار پر: دریافت شده، کمرنگ: فاکتور شده" : "By the owner of the sales file. Solid: received, light: invoiced"}</p>
      </div>
      <ul className="grid gap-2">
        {rows.map((r) => {
          const person = r.owner ? x.staffById.get(r.owner) : null;
          return (
            <li key={r.owner || "none"} className="grid gap-1 text-[13px] sm:grid-cols-[10rem_minmax(0,1fr)_15rem] sm:items-center sm:gap-3">
              <span className="truncate font-medium">{person ? (person.display_name ?? person.email) : fa ? "بدون مسئول" : "No owner"}</span>
              <span className="relative h-3 overflow-hidden rounded-full bg-p-sunken" title={`${money(lang, r.received, currency)} / ${money(lang, r.invoiced, currency)}`}>
                <span className="absolute inset-y-0 start-0 rounded-full bg-p-info/30" style={{ width: `${(r.invoiced / max) * 100}%` }} />
                <span className="absolute inset-y-0 start-0 rounded-full bg-p-info" style={{ width: `${(Math.min(r.received, r.invoiced || r.received) / max) * 100}%` }} />
              </span>
              <span className="tabular text-xs text-p-ink-2 sm:text-end">
                {compact(lang, r.received)} / {compact(lang, r.invoiced)}
                <span className="text-p-ink-3">{sep(lang)}{fa ? `${num(lang, r.deals)} پرونده` : `${r.deals} files`}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
