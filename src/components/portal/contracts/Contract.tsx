"use client";

import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, FileSignature, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import {
  ARTICLE_KEYS,
  ARTICLE_TITLE,
  FORM,
  checkPlan,
  contractLines,
  contractNumber,
  contractTotals,
  splitPlan,
  termsAreOwn,
  type ArticleKey,
  type ContractBasis,
  type ContractLang,
  type Instalment,
  type PlanKind,
} from "@/lib/portal/contract";
import { money, num, pick, sep } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import { stagePatch } from "@/lib/portal/work";
import { invoiceTitle } from "../accounting/shared";
import { CompanyForm } from "../crm/CompanyForm";
import { DatePicker } from "../DatePicker";
import { useExhibition } from "../ExhibitionProvider";
import { MoneyInput, parseDigits, todayIso } from "../fields";
import { useCollection, usePersistentState, usePortal } from "../PortalProvider";
import { Button, Card, Empty, Field, IconButton, Input, Segmented, Select, Skeleton, Textarea } from "../ui";
import { ContractSheet } from "./ContractSheet";

/** What a person fills in by hand. Kept on this device only, so a second print looks like the first. */
type Draft = {
  lang: ContractLang;
  basis: ContractBasis;
  number: string;
  day: string;
  rate: number | null;
  discount: number | null;
  vat: string;
  signer: string;
  signerRole: string;
  ours: string;
  oursRole: string;
  pay: "full" | "parts";
  parts: Instalment[];
  off: ArticleKey[];
  extra: string;
};

const HOW: Record<PlanKind, Record<ContractLang, string>> = {
  transfer: { fa: "واریز", en: "Transfer" },
  cheque: { fa: "چک", en: "Cheque" },
  cash: { fa: "نقد", en: "Cash" },
};

function readDraft(raw: string): Partial<Draft> {
  if (!raw) return {};
  try {
    const d: unknown = JSON.parse(raw);
    return d && typeof d === "object" && !Array.isArray(d) ? (d as Partial<Draft>) : {};
  } catch {
    return {};
  }
}

export function Contract({ dealId }: { dealId: string }) {
  const { lang, store, can, toast, user } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const base = `/${lang}/staff`;
  const Back = fa ? ArrowRight : ArrowLeft;
  const deal = x.dealById.get(dealId) ?? null;
  const company = deal ? (x.companyById.get(deal.company_id) ?? null) : null;
  const e = x.exhibition;
  const booths = useMemo(
    () => [...(x.boothsByDeal.get(dealId) ?? [])].sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })),
    [x.boothsByDeal, dealId],
  );
  const contacts = useCollection("contacts", company ? { column: "company_id", value: company.id } : null, Boolean(company));
  const [raw, setRaw] = usePersistentState<string>(`aratta.portal.contract.${dealId}`, "");
  const saved = useMemo(() => readDraft(raw), [raw]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const back = (
    <Link href={`${base}/contracts`} className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-p-ink-3 hover:text-p-ink print:hidden">
      <Back className="size-4" />
      {fa ? "قراردادها" : "Contracts"}
    </Link>
  );

  if (!x.ready)
    return (
      <div className="mx-auto grid max-w-6xl gap-3 px-4 py-6">
        <Skeleton className="h-16" />
        <Skeleton className="h-[60vh]" />
      </div>
    );
  if (!deal || !company || !e || !booths.length)
    return (
      <div className="mx-auto grid max-w-3xl gap-4 px-4 py-8">
        {back}
        <Card>
          <Empty
            icon={<FileSignature className="size-6" />}
            title={deal && company ? (fa ? "این شرکت هنوز غرفه ندارد" : "This company has no booth yet") : fa ? "این قرارداد در نمایشگاه انتخاب شده نیست" : "This contract isn't in the selected exhibition"}
            hint={deal && company ? (fa ? "اول روی نقشه سالن غرفه اش را انتخاب کنید." : "Pick its booth on the hall map first.") : fa ? "شاید نمایشگاه دیگری را از بالای صفحه انتخاب کرده اید." : "Another exhibition may be selected at the top."}
            action={
              deal && company ? (
                <Link href={`${base}/map?assign=${deal.id}`} className="text-sm font-semibold text-p-brand hover:underline">
                  {fa ? "انتخاب غرفه روی نقشه" : "Pick a booth on the map"}
                </Link>
              ) : undefined
            }
          />
        </Card>
      </div>
    );

  const basis = saved.basis ?? "local";
  const d: Draft = {
    lang: saved.lang ?? lang,
    basis,
    number: saved.number ?? contractNumber(e.slug, booths.map((b) => b.code)),
    day: saved.day ?? todayIso(),
    rate: saved.rate ?? null,
    discount: saved.discount ?? null,
    vat: saved.vat ?? String(Math.round((e.vat_rate ?? 0.1) * 10000) / 100),
    signer: saved.signer ?? "",
    signerRole: saved.signerRole ?? "",
    ours: saved.ours ?? "",
    oursRole: saved.oursRole ?? "",
    pay: saved.pay ?? "full",
    parts: saved.parts ?? [],
    off: saved.off ?? [],
    extra: saved.extra ?? "",
  };
  const set = (patch: Partial<Draft>) => setRaw(JSON.stringify({ ...saved, ...patch }));

  const currency = basis === "foreign" ? "EUR" : e.currency;
  const rate = d.rate ?? (basis === "foreign" ? FORM.euroRate : e.space_rate);
  const vatRate = Number(parseDigits(d.vat || "0")) / 100;
  const vatOk = Number.isFinite(vatRate) && vatRate >= 0 && vatRate < 1;
  const lines = contractLines(booths, rate, basis);
  const totals = contractTotals(lines, d.discount ?? 0, vatOk ? vatRate : 0);
  const plan = checkPlan(d.parts, totals.total);
  const invoices = can.finance ? x.invoices.filter((i) => i.company_id === company.id && i.status !== "cancelled") : [];
  const signed = booths.every((b) => b.status === "contracted" || b.status === "paid");

  const missing = [
    [company.national_id, fa ? "شناسه ملی" : "national ID"],
    [company.address, fa ? "نشانی" : "address"],
    [company.phone, fa ? "تلفن" : "phone"],
    [d.signer.trim(), fa ? "نام امضاکننده" : "who signs"],
  ]
    .filter(([v]) => !v)
    .map(([, label]) => label as string);

  const problem = !vatOk
    ? fa
      ? "درصد ارزش افزوده درست نیست."
      : "The VAT percentage isn't right."
    : totals.total <= 0
      ? fa
        ? "قیمت هنوز معلوم نیست. نرخ هر متر را وارد کنید."
        : "There is no price yet. Enter the rate per m²."
      : d.pay === "parts" && !plan.ok
        ? plan.missing
          ? fa
            ? "مبلغ و تاریخ همه قسط ها را وارد کنید."
            : "Give every instalment an amount and a day."
          : plan.left > 0
            ? fa
              ? `جمع قسط ها ${money(lang, plan.left, currency)} کمتر از مبلغ قرارداد است.`
              : `The instalments are ${money(lang, plan.left, currency)} short of the contract.`
            : fa
              ? `جمع قسط ها ${money(lang, -plan.left, currency)} بیشتر از مبلغ قرارداد است.`
              : `The instalments are ${money(lang, -plan.left, currency)} over the contract.`
        : null;

  const setPart = (i: number, patch: Partial<Instalment>) => set({ parts: d.parts.map((p, n) => (n === i ? { ...p, ...patch } : p)) });

  /** Uses what the portal already has: booth status, sales stage and the company's history. */
  const markSigned = async () => {
    setBusy(true);
    let ok = true;
    for (const b of booths) if (b.status !== "contracted" && b.status !== "paid") ok = (await store.update("booths", b.id, { status: "contracted" })).ok && ok;
    const stage = stagePatch(deal, "won");
    if (ok && stage) ok = (await store.update("deals", deal.id, stage)).ok;
    if (ok)
      ok = (
        await store.insert("activities", {
          id: newId(),
          company_id: company.id,
          deal_id: deal.id,
          kind: "note",
          summary: fa ? `قرارداد ${d.number} امضا شد` : `Contract ${d.number} signed`,
          body: `${fa ? "غرفه" : "Booth"} ${booths.map((b) => b.code).join(", ")}${sep(lang)}${money(lang, totals.total, currency)}`,
          author_id: user.id,
        })
      ).ok;
    setBusy(false);
    if (ok) toast(fa ? "امضا شد: غرفه «قرارداد» شد و در سابقه شرکت ثبت شد" : "Signed: the booth is now Contracted and it's in the company's history");
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 py-5 sm:px-6 lg:py-7 print:block print:max-w-none print:p-0">
      {back}
      <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-p-gold">{fa ? "قرارداد غرفه" : "Booth contract"}</p>
          <h1 dir="auto" className="company-name text-2xl font-bold">
            <Link href={`${base}/crm/${company.id}`} className="hover:text-p-brand">
              {pick(lang, company.name_fa, company.name_en)}
            </Link>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {signed ? (
            <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-p-ok-soft px-3 text-sm font-semibold text-p-ok">
              <CheckCircle2 className="size-4" />
              {fa ? "امضا شده" : "Signed"}
            </span>
          ) : can.edit ? (
            <Button icon={<CheckCircle2 className="size-4" />} onClick={markSigned} disabled={busy || Boolean(problem)}>
              {fa ? "امضا شد" : "Mark as signed"}
            </Button>
          ) : null}
          <Button tone="primary" icon={<Printer className="size-4" />} onClick={() => window.print()} disabled={Boolean(problem)}>
            {fa ? "چاپ یا PDF" : "Print or PDF"}
          </Button>
        </div>
      </header>

      {problem ? (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-p-danger-soft px-4 py-3 text-sm font-medium text-p-danger print:hidden">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {problem}
        </p>
      ) : null}
      {!termsAreOwn(e.slug) ? (
        <p className="flex items-start gap-2 rounded-2xl bg-p-warn-soft px-4 py-3 text-sm text-p-warn print:hidden">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {fa
            ? "ماده های این قرارداد از فرم رسمی جیمکس ۱۴۰۵ گرفته شده است. برای این نمایشگاه پیش از امضا بازبینی کنید و هر کدام را که لازم نیست بردارید."
            : "The articles come from the official JIMEX 1405 form. Check them for this exhibition before anyone signs, and take out what doesn't apply."}
        </p>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)] print:block">
        <div className="grid min-w-0 gap-4 print:hidden">
          {missing.length ? (
            <Card className="grid gap-2 p-4 text-sm">
              <p>
                {fa ? "در قرارداد خالی می ماند و دستی پر می شود: " : "Left as dotted lines to fill in by hand: "}
                <b>{missing.join(fa ? "، " : ", ")}</b>
              </p>
              {can.edit ? (
                <Button size="sm" className="justify-self-start" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
                  {fa ? "کامل کردن مشخصات شرکت" : "Complete the company's details"}
                </Button>
              ) : null}
            </Card>
          ) : null}

          <Card className="grid gap-4 p-4">
            <Field label={fa ? "زبان قرارداد" : "Language of the contract"}>
              <Segmented
                className="w-full [&>button]:flex-1"
                value={d.lang}
                onChange={(v) => set({ lang: v })}
                options={[
                  { value: "fa", label: "فارسی" },
                  { value: "en", label: "English" },
                ]}
              />
            </Field>
            <Field label={fa ? "شرکت کننده" : "Exhibitor"} hint={basis === "foreign" ? (fa ? `طبق فرم: متری ${num(lang, FORM.euroRate)} یورو` : `By the form: ${FORM.euroRate} euro per m²`) : undefined}>
              <Segmented
                className="w-full [&>button]:flex-1"
                value={basis}
                // Another currency: amounts typed for the first one no longer hold.
                onChange={(v) => set({ basis: v, rate: null, discount: null, parts: [], pay: "full" })}
                options={[
                  { value: "local", label: fa ? "ایرانی" : "Iranian" },
                  { value: "foreign", label: fa ? "خارجی (یورو)" : "Foreign (euro)" },
                ]}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <Field label={fa ? "شماره" : "Number"}>
                <Input dir="ltr" value={d.number} onChange={(ev) => set({ number: ev.target.value })} maxLength={40} />
              </Field>
              <Field label={fa ? "تاریخ" : "Date"}>
                <DatePicker value={d.day} onChange={(v) => set({ day: v ?? todayIso() })} clearable={false} className="w-full" />
              </Field>
            </div>
          </Card>

          <Card className="grid gap-4 p-4">
            <h2 className="text-[15px] font-semibold">{fa ? "مبلغ" : "Price"}</h2>
            {basis === "foreign" || e.space_rate == null ? (
              <Field label={fa ? `نرخ هر متر مربع` : "Rate per m²"}>
                <MoneyInput value={rate} onChange={(v) => set({ rate: v })} />
              </Field>
            ) : (
              <p className="text-[13px] leading-6 text-p-ink-3">
                {fa ? "نرخ از نمایشگاه می آید. برای فضای باز یا قیمت توافقی، " : "The rate comes from the exhibition. For open air or an agreed price, set the "}
                <Link href={`${base}/map?booth=${booths[0].id}`} className="font-semibold text-p-brand hover:underline">
                  {fa ? "«قیمت ویژه» غرفه را روی نقشه" : "booth's special price on the map"}
                </Link>
                {fa ? " وارد کنید." : "."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label={fa ? "تخفیف" : "Discount"}>
                <MoneyInput value={d.discount} onChange={(v) => set({ discount: v })} />
              </Field>
              <Field label={fa ? "ارزش افزوده (٪)" : "VAT (%)"}>
                <Input dir="ltr" inputMode="decimal" value={d.vat} onChange={(ev) => set({ vat: ev.target.value })} maxLength={6} />
              </Field>
            </div>
            <p className="flex items-baseline justify-between gap-3 border-t border-p-line pt-3 text-sm">
              <span className="text-p-ink-3">{fa ? "مبلغ قرارداد" : "Contract total"}</span>
              <b className="tabular text-base">{money(lang, totals.total, currency)}</b>
            </p>
            {invoices.length ? (
              <ul className="grid gap-1.5 text-[13px]">
                {invoices.map((i) => {
                  const same = i.currency === currency && x.invoiceTotalsById.get(i.id)?.total === totals.total;
                  return (
                    <li key={i.id} className="flex items-baseline justify-between gap-2">
                      <Link href={`${base}/accounting/invoices/${i.id}`} className="min-w-0 truncate text-p-brand hover:underline">
                        {invoiceTitle(i, lang)}
                      </Link>
                      <span className={cn("tabular shrink-0", same ? "text-p-ok" : "text-p-ink-2")}>
                        {money(lang, x.invoiceTotalsById.get(i.id)?.total ?? 0, i.currency)}
                        {same ? (fa ? " (برابر)" : " (same)") : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </Card>

          <Card className="grid gap-4 p-4">
            <h2 className="text-[15px] font-semibold">{fa ? "پرداخت" : "Payment"}</h2>
            <Segmented
              className="w-full [&>button]:flex-1"
              value={d.pay}
              onChange={(v) => set(v === "parts" && !d.parts.length ? { pay: v, parts: splitPlan(totals.total, 2, d.day, e.starts_on) } : { pay: v })}
              options={[
                { value: "full", label: fa ? "یکجا، طبق فرم" : "At once, as on the form" },
                { value: "parts", label: fa ? "قسطی" : "Instalments" },
              ]}
            />
            {d.pay === "parts" ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-p-ink-3">{fa ? "تقسیم مساوی:" : "Split evenly:"}</span>
                  {[2, 3, 4].map((n) => (
                    <button key={n} type="button" onClick={() => set({ parts: splitPlan(totals.total, n, d.day, e.starts_on) })} className="h-7 rounded-lg bg-p-sunken px-2.5 font-medium text-p-ink-2 hover:bg-p-line">
                      {fa ? `${num(lang, n)} قسط` : `${n} parts`}
                    </button>
                  ))}
                </div>
                <ul className="grid gap-3">
                  {d.parts.map((p, i) => (
                    <li key={i} className="grid gap-2 rounded-xl border border-p-line p-3">
                      <div className="flex items-center gap-2">
                        <span className="flex-1 text-[13px] font-semibold">{fa ? `قسط ${num(lang, i + 1)}` : `Instalment ${i + 1}`}</span>
                        <IconButton size="sm" label={fa ? "حذف قسط" : "Remove instalment"} onClick={() => set({ parts: d.parts.filter((_, n) => n !== i) })}>
                          <Trash2 className="size-4" />
                        </IconButton>
                      </div>
                      <MoneyInput value={p.amount} onChange={(v) => setPart(i, { amount: v })} placeholder={fa ? "مبلغ" : "Amount"} />
                      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-2">
                        <DatePicker value={p.due} onChange={(v) => setPart(i, { due: v })} className="w-full" />
                        <Select value={p.how} onChange={(ev) => setPart(i, { how: ev.target.value as PlanKind })} aria-label={fa ? "روش پرداخت" : "How it is paid"}>
                          {(Object.keys(HOW) as PlanKind[]).map((k) => (
                            <option key={k} value={k}>
                              {HOW[k][lang]}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <Input value={p.note} onChange={(ev) => setPart(i, { note: ev.target.value })} placeholder={fa ? "شماره چک و بانک (اختیاری)" : "Cheque number and bank (optional)"} maxLength={80} />
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" icon={<Plus className="size-4" />} onClick={() => set({ parts: [...d.parts, { amount: plan.left > 0 ? plan.left : null, due: null, how: "cheque", note: "" }] })}>
                    {fa ? "قسط بعدی" : "Add an instalment"}
                  </Button>
                  {plan.left !== 0 && d.parts.length && (d.parts.at(-1)!.amount ?? 0) + plan.left > 0 ? (
                    <Button size="sm" tone="ghost" onClick={() => setPart(d.parts.length - 1, { amount: (d.parts.at(-1)!.amount ?? 0) + plan.left })}>
                      {fa ? "تفاوت را در قسط آخر بگذار" : "Put the difference in the last one"}
                    </Button>
                  ) : null}
                </div>
              </>
            ) : null}
          </Card>

          <Card className="grid gap-4 p-4">
            <h2 className="text-[15px] font-semibold">{fa ? "امضاکنندگان" : "Who signs"}</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label={fa ? "نماینده شرکت" : "For the company"}>
                <Input dir="auto" value={d.signer} onChange={(ev) => set({ signer: ev.target.value })} maxLength={80} />
              </Field>
              <Field label={fa ? "سمت" : "Position"}>
                <Input dir="auto" value={d.signerRole} onChange={(ev) => set({ signerRole: ev.target.value })} maxLength={60} />
              </Field>
            </div>
            {contacts.rows.length ? (
              <div className="-mt-1 flex flex-wrap gap-1.5">
                {contacts.rows.slice(0, 4).map((c) => (
                  <button key={c.id} type="button" onClick={() => set({ signer: c.full_name, signerRole: c.job_title ?? "" })} className="rounded-lg bg-p-sunken px-2.5 py-1 text-xs font-medium text-p-ink-2 hover:bg-p-line">
                    {c.full_name}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <Field label={fa ? "نماینده اَرَتَ" : "For Aratta"}>
                <Input dir="auto" value={d.ours} onChange={(ev) => set({ ours: ev.target.value })} maxLength={80} />
              </Field>
              <Field label={fa ? "سمت" : "Position"}>
                <Input dir="auto" value={d.oursRole} onChange={(ev) => set({ oursRole: ev.target.value })} maxLength={60} />
              </Field>
            </div>
          </Card>

          <Card className="grid gap-3 p-4">
            <h2 className="text-[15px] font-semibold">{fa ? "ماده ها" : "Articles"}</h2>
            <div className="grid gap-2">
              {ARTICLE_KEYS.map((k) => (
                <label key={k} className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--p-brand)]"
                    checked={!d.off.includes(k)}
                    onChange={(ev) => set({ off: ev.target.checked ? d.off.filter((o) => o !== k) : [...d.off, k] })}
                  />
                  {ARTICLE_TITLE[k][lang]}
                </label>
              ))}
            </div>
            <Field label={fa ? "توافق های دیگر" : "Other agreements"} hint={fa ? "مثلاً تجهیزات یا خدمات توافق شده. یک ماده جدا می شود." : "For example equipment or services agreed on. Becomes its own article."}>
              <Textarea dir="auto" value={d.extra} onChange={(ev) => set({ extra: ev.target.value })} maxLength={3000} />
            </Field>
          </Card>
        </div>

        <ContractSheet
          lang={d.lang}
          basis={basis}
          exhibition={e}
          company={company}
          booths={booths}
          halls={x.halls}
          lines={lines}
          totals={totals}
          vatRate={vatOk ? vatRate : 0}
          currency={currency}
          number={d.number}
          day={d.day}
          signer={d.signer}
          signerRole={d.signerRole}
          ours={d.ours}
          oursRole={d.oursRole}
          plan={d.pay === "parts" ? d.parts.map((p) => ({ ...p, how: HOW[p.how][d.lang] })) : null}
          articles={ARTICLE_KEYS.filter((k) => !d.off.includes(k))}
          extra={d.extra}
        />
      </div>
      <CompanyForm open={editing} onClose={() => setEditing(false)} company={company} />
    </div>
  );
}
