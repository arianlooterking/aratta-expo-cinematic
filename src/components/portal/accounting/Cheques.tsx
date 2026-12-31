"use client";

import { Ban, CalendarClock, Download, ScrollText } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { chequeSummary, daysFrom, type ChequeGroup } from "@/lib/portal/accounts";
import { cn } from "@/lib/cn";
import { toCsv } from "@/lib/portal/finance";
import { compact, date, money, num, pick, sep, weekdayDate } from "@/lib/portal/format";
import type { Payment } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { todayIso } from "../fields";
import { usePortal } from "../PortalProvider";
import { Button, Card, Empty, Pill } from "../ui";
import { downloadText } from "../crm/shared";
import { VoidPayment } from "./PaymentForm";
import { invoiceTitle } from "./shared";

const ORDER: ChequeGroup[] = ["overdue", "week", "month", "later", "bounced", "cleared"];

/** Dated cheques: what falls due this week, what should have cleared, what bounced. */
export function Cheques() {
  const { lang } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const base = `/${lang}/staff`;
  const currency = x.exhibition?.currency ?? "IRR";
  const today = todayIso();
  const [voiding, setVoiding] = useState<Payment | null>(null);
  const [showCleared, setShowCleared] = useState(false);
  const s = useMemo(() => chequeSummary(x.payments, today), [x.payments, today]);
  const invoiceById = useMemo(() => new Map(x.invoices.map((i) => [i.id, i])), [x.invoices]);
  const all = ORDER.flatMap((g) => s.groups[g]);

  const titles: Record<ChequeGroup, { label: string; hint: string; tone: string }> = {
    overdue: {
      label: fa ? "سررسید گذشته، وصول شد؟" : "Past due: did it clear?",
      hint: fa ? "در دو هفته گذشته سررسید شده اند. اگر برگشت خورد، «برگشت خورد» را بزنید." : "Fell due in the last two weeks. If one bounced, tap “Bounced”.",
      tone: "text-p-warn",
    },
    week: { label: fa ? "این هفته" : "This week", hint: fa ? "تا هفت روز دیگر قابل وصول" : "Can be cashed within seven days", tone: "text-p-info" },
    month: { label: fa ? "تا یک ماه دیگر" : "Within a month", hint: "", tone: "text-p-ink" },
    later: { label: fa ? "بعدتر" : "Later", hint: "", tone: "text-p-ink" },
    bounced: { label: fa ? "برگشتی" : "Bounced", hint: fa ? "مبلغشان دوباره جزو مانده شرکت است" : "Their amount is owed again", tone: "text-p-danger" },
    cleared: { label: fa ? "وصول شده" : "Cleared", hint: fa ? "بیش از دو هفته از سررسیدشان گذشته" : "More than two weeks past their date", tone: "text-p-ok" },
  };

  const exportCsv = () =>
    downloadText(
      `cheques-${today}.csv`,
      toCsv([
        fa ? ["سررسید", "وضعیت", "شرکت", "شماره چک", "بابت", "مبلغ"] : ["Due", "State", "Company", "Cheque no.", "Against", "Amount"],
        ...ORDER.flatMap((g) =>
          s.groups[g].map((p) => {
            const company = x.companyById.get(p.company_id);
            const invoice = p.invoice_id ? invoiceById.get(p.invoice_id) : null;
            return [p.paid_on, titles[g].label, company ? pick(lang, company.name_fa, company.name_en) : "", p.reference, invoice ? invoice.number : fa ? "علی الحساب" : "On account", p.amount];
          }),
        ),
      ]),
      "text/csv",
    );

  if (all.length === 0)
    return (
      <Card>
        <Empty
          icon={<ScrollText className="size-6" />}
          title={fa ? "چکی ثبت نشده" : "No cheques yet"}
          hint={fa ? "دریافتی با روش «چک» این جا با روز سررسیدش می آید." : "A payment recorded with the method “Cheque” shows here by its due day."}
        />
      </Card>
    );

  const tiles = [
    { label: fa ? "سررسید نشده" : "Not yet due", value: s.ahead, hint: fa ? "هنوز به حساب نیامده" : "Not in the bank yet", tone: "text-p-info", ring: "before:bg-p-info" },
    { label: fa ? "قابل وصول این هفته" : "Due this week", value: s.week, hint: fa ? `${num(lang, s.groups.week.length)} چک` : `${s.groups.week.length} cheques`, tone: "text-p-brand", ring: "before:bg-p-brand" },
    { label: fa ? "سررسید گذشته" : "Past due", value: s.overdue, hint: fa ? "وصولشان را بررسی کنید" : "Check that they cleared", tone: s.overdue ? "text-p-warn" : undefined, ring: "before:bg-p-warn" },
    { label: fa ? "برگشتی" : "Bounced", value: s.bounced, hint: fa ? `${num(lang, s.groups.bounced.length)} چک` : `${s.groups.bounced.length} cheques`, tone: s.bounced ? "text-p-danger" : undefined, ring: "before:bg-p-danger" },
  ];

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className={cn("accent-tile grid min-w-0 content-start gap-1 p-3 sm:p-4", t.ring)}>
            <span className="text-xs font-medium text-p-ink-3">{t.label}</span>
            <span className={cn("truncate text-xl font-bold leading-tight sm:text-2xl", t.tone)} title={money(lang, t.value, currency)}>
              {compact(lang, t.value)}
            </span>
            <span className="truncate text-[11px] text-p-ink-3 sm:text-xs">{t.hint}</span>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={showCleared}
          onClick={() => setShowCleared((v) => !v)}
          className={cn("h-8 rounded-lg px-2.5 text-[13px] font-medium", showCleared ? "bg-p-ok-soft text-p-ok" : "bg-p-sunken text-p-ink-2 hover:bg-p-line")}
        >
          {fa ? `وصول شده ها (${num(lang, s.groups.cleared.length)})` : `Cleared (${s.groups.cleared.length})`}
        </button>
        <span className="flex-1" />
        <Button size="sm" icon={<Download className="size-4" />} onClick={exportCsv}>
          {fa ? "خروجی اکسل" : "Export CSV"}
        </Button>
      </div>

      {ORDER.filter((g) => s.groups[g].length && (g !== "cleared" || showCleared)).map((g) => (
        <Card key={g} className="overflow-hidden p-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-p-line px-4 py-3">
            <h3 className={cn("text-[15px] font-semibold", titles[g].tone)}>{titles[g].label}</h3>
            <span className="tabular text-xs text-p-ink-3">
              {num(lang, s.groups[g].length)}
              {sep(lang)}
              {money(lang, s.groups[g].reduce((sum, p) => sum + p.amount, 0), currency)}
            </span>
            {titles[g].hint ? <p className="basis-full text-xs text-p-ink-3">{titles[g].hint}</p> : null}
          </div>
          <ul className="divide-y divide-p-line">
            {s.groups[g].map((p) => {
              const company = x.companyById.get(p.company_id);
              const invoice = p.invoice_id ? invoiceById.get(p.invoice_id) : null;
              const days = daysFrom(today, p.paid_on);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                  <span className="grid w-24 shrink-0 leading-tight">
                    <span className="text-[13px] font-semibold">{date(lang, p.paid_on, "short")}</span>
                    <span className="text-[11px] text-p-ink-3" title={weekdayDate(lang, p.paid_on)}>
                      {g === "bounced" || g === "cleared"
                        ? weekdayDate(lang, p.paid_on).split(/[,،]/)[0]
                        : days === 0
                          ? fa ? "امروز" : "today"
                          : days > 0
                            ? fa ? `${num(lang, days)} روز دیگر` : `in ${days} days`
                            : fa ? `${num(lang, -days)} روز پیش` : `${-days} days ago`}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    {company ? (
                      <Link href={`${base}/crm/${company.id}`} dir="auto" className="company-name block text-sm font-medium hover:text-p-brand">
                        {pick(lang, company.name_fa, company.name_en)}
                      </Link>
                    ) : (
                      "—"
                    )}
                    <span className="block text-xs text-p-ink-3">
                      {p.reference ? (
                        <>
                          {fa ? "چک" : "Cheque"} <bdi dir="ltr">{p.reference}</bdi>
                          {sep(lang)}
                        </>
                      ) : null}
                      {invoice ? (
                        <Link href={`${base}/accounting/invoices/${invoice.id}`} className="text-p-brand hover:underline">
                          {invoiceTitle(invoice, lang)}
                        </Link>
                      ) : fa ? (
                        "علی الحساب"
                      ) : (
                        "On account"
                      )}
                      {p.voided_at ? <span className="text-p-danger">{`${sep(lang)}${p.void_reason}`}</span> : null}
                    </span>
                  </span>
                  <span className={cn("tabular shrink-0 text-sm font-bold", g === "bounced" ? "text-p-danger line-through" : g === "cleared" ? "text-p-ok" : "text-p-ink")}>{num(lang, p.amount)}</span>
                  {g === "overdue" || g === "week" ? (
                    <Button size="sm" tone="danger" icon={<Ban className="size-3.5" />} onClick={() => setVoiding(p)}>
                      {fa ? "برگشت خورد" : "Bounced"}
                    </Button>
                  ) : g === "bounced" ? (
                    <Pill tone="danger">{fa ? "برگشتی" : "Bounced"}</Pill>
                  ) : g !== "cleared" ? (
                    <Pill tone="info">
                      <CalendarClock className="size-3" />
                      {fa ? "در راه" : "Coming"}
                    </Pill>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
      <VoidPayment key={voiding?.id ?? "none"} payment={voiding} onClose={() => setVoiding(null)} bounced />
    </div>
  );
}
