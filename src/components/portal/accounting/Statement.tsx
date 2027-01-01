"use client";

import { ArrowLeft, ArrowRight, Download, Lock, Printer, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { statement } from "@/lib/portal/accounts";
import { cn } from "@/lib/cn";
import { toCsv } from "@/lib/portal/finance";
import { date, money, num, pick, sep } from "@/lib/portal/format";
import { paymentMethodLabel } from "@/lib/portal/labels";
import { useExhibition } from "../ExhibitionProvider";
import { todayIso } from "../fields";
import { usePortal } from "../PortalProvider";
import { Button, Card, Empty, Skeleton } from "../ui";
import { downloadText } from "../crm/shared";
import { PaymentForm } from "./PaymentForm";
import { invoiceTitle } from "./shared";

const SELLER = { fa: "شرکت توسعه تجارت اَرَتَ (اَرَتَ اکسپو)", en: "Aratta Expo" };

/** A company's account in the selected exhibition, with a running balance. Prints on one page. */
export function Statement({ companyId }: { companyId: string }) {
  const { lang, can } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const base = `/${lang}/staff`;
  const currency = x.exhibition?.currency ?? "IRR";
  const company = x.companyById.get(companyId) ?? null;
  const [paying, setPaying] = useState(false);
  const s = useMemo(() => statement(companyId, x.invoices, x.invoiceTotalsById, x.payments), [companyId, x.invoices, x.invoiceTotalsById, x.payments]);
  const Arrow = fa ? ArrowRight : ArrowLeft;

  if (!can.finance)
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Card>
          <Empty icon={<Lock className="size-6" />} title={fa ? "صورت حساب فقط برای تیم مالی و مدیران است" : "Statements are for the finance team and managers"} />
        </Card>
      </div>
    );
  if (!x.ready)
    return (
      <div className="mx-auto grid max-w-4xl gap-2 px-4 py-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );

  const name = company ? pick(lang, company.name_fa, company.name_en) : "—";
  const exportCsv = () =>
    downloadText(
      `statement-${todayIso()}.csv`,
      toCsv([
        fa ? ["تاریخ", "شرح", "بدهکار", "بستانکار", "مانده"] : ["Date", "Line", "Debit", "Credit", "Balance"],
        ...s.rows.map((r) => [r.day, describe(r), r.debit || "", r.credit || "", r.balance]),
        [fa ? "جمع" : "Total", "", s.debit, s.credit, s.balance],
      ]),
      "text/csv",
    );

  function describe(r: (typeof s.rows)[number]) {
    if (r.invoice) return invoiceTitle(r.invoice as Parameters<typeof invoiceTitle>[0], lang);
    const p = r.payment!;
    return `${fa ? "دریافتی" : "Payment"}${sep(lang)}${paymentMethodLabel[p.method as keyof typeof paymentMethodLabel]?.[lang] ?? p.method}${p.reference ? ` ${p.reference}` : ""}`;
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-4 px-4 py-5 sm:px-6 lg:py-7 print:max-w-none print:p-0 print:text-black">
      <Link href={`${base}/accounting?tab=receivables`} className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-p-ink-3 hover:text-p-ink print:hidden">
        <Arrow className="size-4" />
        {fa ? "حسابداری" : "Accounting"}
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-p-ink pb-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-p-gold print:text-black">{fa ? "صورت حساب" : "Statement of account"}</p>
          <h1 dir="auto" className="company-name text-2xl font-bold">
            {company ? (
              <Link href={`${base}/crm/${company.id}`} className="hover:text-p-brand print:no-underline">
                {name}
              </Link>
            ) : (
              name
            )}
          </h1>
          <p className="text-[13px] text-p-ink-3 print:text-black">
            {x.exhibition ? pick(lang, x.exhibition.name_fa, x.exhibition.name_en) : ""}
            {sep(lang)}
            {fa ? `تا ${date(lang, todayIso())}` : `as of ${date(lang, todayIso())}`}
          </p>
          <p className="hidden text-[13px] print:block">{SELLER[lang]}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button size="sm" icon={<Wallet className="size-4" />} onClick={() => setPaying(true)} disabled={!company}>
            {fa ? "ثبت دریافتی" : "Record payment"}
          </Button>
          <Button size="sm" icon={<Download className="size-4" />} onClick={exportCsv}>
            {fa ? "اکسل" : "CSV"}
          </Button>
          <Button size="sm" tone="primary" icon={<Printer className="size-4" />} onClick={() => window.print()}>
            {fa ? "چاپ" : "Print"}
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2 print:gap-4">
        {[
          [fa ? "جمع فاکتورها" : "Invoiced", s.debit, "text-p-ink"],
          [fa ? "جمع پرداخت ها" : "Paid", s.credit, "text-p-ok"],
          [s.balance >= 0 ? (fa ? "مانده بدهی" : "Still owed") : fa ? "بستانکار (اضافه پرداخت)" : "In credit", Math.abs(s.balance), s.balance > 0 ? "text-p-warn" : "text-p-ok"],
        ].map(([label, value, tone]) => (
          <Card key={label as string} className="grid gap-0.5 p-3 print:border-black print:shadow-none">
            <span className="text-xs text-p-ink-3 print:text-black">{label}</span>
            <span className={cn("tabular text-lg font-bold print:text-black", tone as string)}>{num(lang, value as number)}</span>
          </Card>
        ))}
      </div>

      {s.rows.length === 0 ? (
        <Card>
          <Empty title={fa ? "در این نمایشگاه فاکتور صادر شده یا پرداختی ندارد" : "No issued invoice or payment in this exhibition"} />
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0 print:overflow-visible print:border-black print:shadow-none">
          <table className="w-full min-w-[36rem] text-[13px] print:min-w-0">
            <thead className="border-b border-p-line bg-p-surface-2 text-xs text-p-ink-3 print:border-black print:bg-transparent print:text-black">
              <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-medium">
                <th>{fa ? "تاریخ" : "Date"}</th>
                <th>{fa ? "شرح" : "Line"}</th>
                <th className="!text-end">{fa ? "بدهکار" : "Debit"}</th>
                <th className="!text-end">{fa ? "بستانکار" : "Credit"}</th>
                <th className="!text-end">{fa ? "مانده" : "Balance"}</th>
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.key} className="border-b border-p-line last:border-0 print:border-black/40 [&>td]:px-3 [&>td]:py-2">
                  <td className="whitespace-nowrap">{date(lang, r.day)}</td>
                  <td>
                    {r.invoice ? (
                      <Link href={`${base}/accounting/invoices/${r.invoice.id}`} className="font-medium text-p-brand hover:underline print:text-black">
                        {describe(r)}
                      </Link>
                    ) : (
                      <span>{describe(r)}</span>
                    )}
                    {r.payment && r.payment.paid_on > todayIso() ? <span className="ms-1 text-xs text-p-info">{fa ? "(چک سررسید نشده)" : "(cheque not yet due)"}</span> : null}
                  </td>
                  <td className="tabular text-end">{r.debit ? num(lang, r.debit) : ""}</td>
                  <td className="tabular text-end text-p-ok print:text-black">{r.credit ? num(lang, r.credit) : ""}</td>
                  <td className={cn("tabular text-end font-semibold", r.balance > 0 ? "text-p-warn print:text-black" : "text-p-ink")}>{num(lang, r.balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-p-line-strong bg-p-surface-2 font-semibold print:border-black print:bg-transparent">
              <tr className="[&>td]:px-3 [&>td]:py-2">
                <td colSpan={2}>{fa ? "جمع" : "Total"}</td>
                <td className="tabular text-end">{num(lang, s.debit)}</td>
                <td className="tabular text-end">{num(lang, s.credit)}</td>
                <td className="tabular text-end">{money(lang, s.balance, currency)}</td>
              </tr>
            </tfoot>
          </table>
        </Card>
      )}
      <p className="hidden pt-8 text-[10pt] print:flex print:justify-between">
        <span>{fa ? "مهر و امضای اَرَتَ اکسپو" : "Aratta Expo stamp and signature"}</span>
        <span>{fa ? "مهر و امضای شرکت" : "Company stamp and signature"}</span>
      </p>
      <PaymentForm open={paying} onClose={() => setPaying(false)} company={company} />
    </div>
  );
}
