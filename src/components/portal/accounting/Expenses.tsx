"use client";

import { Check, Download, Pencil, Plus, Receipt, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { costsByCategory, EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/portal/accounts";
import { cn } from "@/lib/cn";
import { toCsv } from "@/lib/portal/finance";
import { compact, date, money, num, percent, pick, sep } from "@/lib/portal/format";
import { expenseCategoryLabel } from "@/lib/portal/labels";
import { newId } from "@/lib/portal/store";
import type { Row } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { DateQuick, MoneyInput, todayIso } from "../fields";
import { useCollection, usePortal } from "../PortalProvider";
import { normalizeSearch } from "../SearchPalette";
import { Button, Card, Empty, Field, Input, Pill, Select, Sheet, Skeleton } from "../ui";
import { downloadText } from "../crm/shared";
import { NotReady } from "../website/NotReady";

export type Expense = Row<"expenses">;

/** The selected exhibition's costs. Empty with a reason when the database doesn't have them yet. */
export function useExpenses() {
  const { can } = usePortal();
  const x = useExhibition();
  const state = useCollection("expenses", x.exhibition ? { column: "exhibition_id", value: x.exhibition.id } : null, can.finance && Boolean(x.exhibition));
  return state;
}

/** One colour per kind of cost, in a fixed order, so a kind keeps its colour everywhere. */
export const COST_COLOR: Record<ExpenseCategory, string> = {
  venue: "var(--p-info)",
  build: "var(--p-brand)",
  equipment: "var(--p-gold)",
  marketing: "var(--p-rose)",
  staff: "var(--p-violet)",
  transport: "var(--p-teal)",
  hospitality: "var(--p-orange)",
  permits: "var(--p-slate)",
  other: "var(--p-ink-3)",
};

export function Expenses() {
  const { lang, can, store, toast } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const currency = x.exhibition?.currency ?? "IRR";
  const { rows, status, error } = useExpenses();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [paid, setPaid] = useState<"all" | "paid" | "owed">("all");
  const [editing, setEditing] = useState<Expense | "new" | null>(null);

  const sorted = useMemo(() => [...rows].sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at)), [rows]);
  const by = useMemo(() => costsByCategory(rows), [rows]);
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const owed = rows.filter((e) => !e.paid).reduce((s, e) => s + e.amount, 0);
  const q = normalizeSearch(query);
  const shown = sorted.filter(
    (e) =>
      (!category || e.category === category) &&
      (paid === "all" || (paid === "paid" ? e.paid : !e.paid)) &&
      (!q || normalizeSearch(`${e.title} ${e.payee ?? ""} ${e.reference ?? ""} ${e.notes ?? ""}`).includes(q)),
  );

  if (error) return <NotReady error={error} note={fa ? "پرونده: aratta-update-2027-01-01-costs.sql" : "File: aratta-update-2027-01-01-costs.sql"} />;
  if (status === "loading")
    return (
      <div className="grid gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    );

  const exportCsv = () =>
    downloadText(
      `costs-${todayIso()}.csv`,
      toCsv([
        fa ? ["تاریخ", "نوع", "شرح", "دریافت کننده", "مبلغ", "پرداخت شده", "شماره سند", "توضیح"] : ["Date", "Kind", "What", "Paid to", "Amount", "Paid", "Reference", "Note"],
        ...shown.map((e) => [e.spent_on, expenseCategoryLabel[e.category][lang], e.title, e.payee, e.amount, e.paid ? (fa ? "بله" : "yes") : fa ? "خیر" : "no", e.reference, e.notes]),
      ]),
      "text/csv",
    );

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card className="grid content-start gap-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-p-ink-3">{fa ? "هزینه های این نمایشگاه" : "This exhibition's costs"}</p>
              <p className="mt-0.5 text-2xl font-bold" title={money(lang, total, currency)}>
                {compact(lang, total)} <span className="text-sm font-medium text-p-ink-3">{fa ? "ریال" : currency}</span>
              </p>
            </div>
            {can.finance ? (
              <Button tone="primary" icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>
                {fa ? "هزینه تازه" : "New cost"}
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            <div className="rounded-xl bg-p-ok-soft px-3 py-2">
              <span className="block text-xs text-p-ink-3">{fa ? "پرداخت شده" : "Paid"}</span>
              <b className="tabular text-p-ok">{compact(lang, total - owed)}</b>
            </div>
            <div className={cn("rounded-xl px-3 py-2", owed ? "bg-p-warn-soft" : "bg-p-sunken")}>
              <span className="block text-xs text-p-ink-3">{fa ? "بدهی به طرف ها" : "Still to pay"}</span>
              <b className={cn("tabular", owed ? "text-p-warn" : "text-p-ink-3")}>{compact(lang, owed)}</b>
            </div>
          </div>
        </Card>
        <Card className="grid content-start gap-2 p-4">
          <p className="text-xs font-medium text-p-ink-3">{fa ? "به تفکیک نوع" : "By kind"}</p>
          {by.length === 0 ? <p className="py-4 text-center text-sm text-p-ink-3">{fa ? "هنوز هزینه ای ثبت نشده" : "No costs yet"}</p> : null}
          <ul className="grid gap-1.5">
            {by.map((b) => (
              <li key={b.category}>
                <button
                  type="button"
                  onClick={() => setCategory((c) => (c === b.category ? "" : b.category))}
                  aria-pressed={category === b.category}
                  className={cn("grid w-full grid-cols-[minmax(0,11rem)_minmax(3rem,1fr)_auto] items-center gap-2 rounded-lg px-1 py-0.5 text-start text-[13px] hover:bg-p-sunken", category === b.category && "bg-p-sunken")}
                  title={money(lang, b.amount, currency)}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: COST_COLOR[b.category as ExpenseCategory] }} />
                    {expenseCategoryLabel[b.category as ExpenseCategory][lang]}
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-p-sunken">
                    <span className="block h-full rounded-full" style={{ width: `${Math.max(2, b.share * 100)}%`, background: COST_COLOR[b.category as ExpenseCategory] }} />
                  </span>
                  <span className="tabular w-24 text-end text-xs text-p-ink-2">
                    {compact(lang, b.amount)}
                    <span className="text-p-ink-3">{sep(lang)}{percent(lang, b.share)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-p-ink-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={fa ? "شرح، دریافت کننده یا شماره سند" : "What, paid to or reference"}
            className="h-11 w-full rounded-xl border border-p-line bg-p-surface-2 ps-9 pe-3 text-sm outline-none focus:border-p-brand"
            aria-label={fa ? "جستجو" : "Search"}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={category} onChange={(e) => setCategory(e.target.value)} compact aria-label={fa ? "نوع" : "Kind"}>
            <option value="">{fa ? "همه انواع" : "Every kind"}</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {expenseCategoryLabel[c][lang]}
              </option>
            ))}
          </Select>
          <Select value={paid} onChange={(e) => setPaid(e.target.value as typeof paid)} compact aria-label={fa ? "پرداخت" : "Paid"}>
            <option value="all">{fa ? "پرداخت شده و نشده" : "Paid and unpaid"}</option>
            <option value="paid">{fa ? "پرداخت شده" : "Paid"}</option>
            <option value="owed">{fa ? "پرداخت نشده" : "Not paid yet"}</option>
          </Select>
          <span className="flex-1" />
          <Button size="sm" icon={<Download className="size-4" />} onClick={exportCsv} disabled={!shown.length}>
            {fa ? "خروجی اکسل" : "Export CSV"}
          </Button>
        </div>
      </Card>

      {shown.length === 0 ? (
        <Card>
          <Empty
            icon={<Receipt className="size-6" />}
            title={rows.length ? (fa ? "هزینه ای با این مشخصات نیست" : "No cost matches") : fa ? "هزینه ها را این جا ثبت کنید" : "Enter the costs here"}
            hint={rows.length ? null : fa ? "اجاره سالن، ساخت، تبلیغات و دستمزدها. با فروش، سود هر نمایشگاه در «گزارش» حساب می شود." : "Venue, building, advertising and wages. With sales, the Report tab works out the profit."}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-p-line">
            {shown.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: COST_COLOR[e.category] }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span dir="auto" className="block text-sm font-medium">{e.title}</span>
                  <span className="block text-xs text-p-ink-3">
                    {date(lang, e.spent_on, "short")}
                    {sep(lang)}
                    {expenseCategoryLabel[e.category][lang]}
                    {e.payee ? (
                      <>
                        {sep(lang)}
                        <bdi>{e.payee}</bdi>
                      </>
                    ) : null}
                  </span>
                </span>
                <span className="tabular shrink-0 text-sm font-bold">{num(lang, e.amount)}</span>
                {e.paid ? (
                  <Pill tone="ok">
                    <Check className="size-3" />
                    {fa ? "پرداخت شد" : "Paid"}
                  </Pill>
                ) : can.finance ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await store.update("expenses", e.id, { paid: true });
                      if (res.ok) toast(fa ? "پرداخت شده ثبت شد" : "Marked as paid");
                    }}
                    className="h-6 rounded-full bg-p-warn-soft px-2 text-xs font-medium text-p-warn hover:brightness-95"
                    title={fa ? "بزنید تا پرداخت شده ثبت شود" : "Tap to mark as paid"}
                  >
                    {fa ? "پرداخت نشده" : "Not paid"}
                  </button>
                ) : (
                  <Pill tone="warn">{fa ? "پرداخت نشده" : "Not paid"}</Pill>
                )}
                {can.finance ? (
                  <button type="button" onClick={() => setEditing(e)} className="grid size-8 place-items-center rounded-lg text-p-ink-3 hover:bg-p-sunken hover:text-p-ink" aria-label={fa ? "ویرایش" : "Edit"}>
                    <Pencil className="size-3.5" />
                  </button>
                ) : null}
              </li>
            ))}
            <li className="flex items-center justify-between bg-p-surface-2 px-4 py-2.5 text-[13px] font-semibold">
              <span>{fa ? `جمع ${num(lang, shown.length)} هزینه` : `Total of ${shown.length} costs`}</span>
              <span className="tabular">{money(lang, shown.reduce((s, e) => s + e.amount, 0), currency)}</span>
            </li>
          </ul>
        </Card>
      )}

      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} closeLabel={fa ? "بستن" : "Close"} title={editing === "new" ? (fa ? "هزینه تازه" : "New cost") : fa ? "ویرایش هزینه" : "Edit cost"}>
        {editing ? <ExpenseForm key={editing === "new" ? "new" : editing.id} expense={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      </Sheet>
    </div>
  );
}

function ExpenseForm({ expense, onClose }: { expense: Expense | null; onClose: () => void }) {
  const { lang, can, store, toast } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "venue");
  const [amount, setAmount] = useState<number | null>(expense?.amount ?? null);
  const [spentOn, setSpentOn] = useState<string | null>(expense?.spent_on ?? todayIso());
  const [paid, setPaid] = useState(expense?.paid ?? true);
  const [busy, setBusy] = useState(false);
  if (!x.exhibition) return null;
  const exhibitionId = x.exhibition.id;
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const title = String(f.get("title") ?? "").trim();
        if (!title || !amount) return;
        const fields = {
          category,
          title,
          payee: String(f.get("payee") ?? "").trim() || null,
          amount,
          spent_on: spentOn ?? todayIso(),
          paid,
          reference: String(f.get("reference") ?? "").trim() || null,
          notes: String(f.get("notes") ?? "").trim() || null,
        };
        setBusy(true);
        const res = expense
          ? await store.update("expenses", expense.id, fields)
          : await store.insert("expenses", { id: newId(), exhibition_id: exhibitionId, currency: x.exhibition?.currency ?? "IRR", ...fields });
        setBusy(false);
        if (res.ok) {
          toast(fa ? "هزینه ذخیره شد" : "Cost saved");
          onClose();
        }
      }}
    >
      <p className="text-xs text-p-ink-3">{pick(lang, x.exhibition.name_fa, x.exhibition.name_en)}</p>
      <Field label={fa ? "نوع هزینه" : "Kind"}>
        <div className="flex flex-wrap gap-1.5">
          {EXPENSE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors",
                category === c ? "bg-p-ink text-p-bg" : "bg-p-sunken text-p-ink-2 hover:bg-p-line",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: COST_COLOR[c] }} />
              {expenseCategoryLabel[c][lang]}
            </button>
          ))}
        </div>
      </Field>
      <Field label={fa ? "شرح" : "What for"}>
        <Input name="title" defaultValue={expense?.title ?? ""} required placeholder={fa ? "مثلاً اجاره سالن شماره ۲" : "e.g. Rent of hall 2"} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={fa ? "مبلغ (ریال)" : `Amount (${x.exhibition.currency})`}>
          <MoneyInput value={amount} onChange={setAmount} required />
        </Field>
        <Field label={fa ? "دریافت کننده" : "Paid to"}>
          <Input name="payee" defaultValue={expense?.payee ?? ""} />
        </Field>
      </div>
      <DateQuick label={fa ? "تاریخ" : "Date"} value={spentOn} onChange={setSpentOn} allowEmpty={false} past />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-4 accent-[var(--p-brand)]" />
        {fa ? "پرداخت شده است" : "Already paid"}
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={fa ? "شماره سند یا فاکتور" : "Reference"}>
          <Input name="reference" defaultValue={expense?.reference ?? ""} dir="auto" />
        </Field>
        <Field label={fa ? "توضیح" : "Note"}>
          <Input name="notes" defaultValue={expense?.notes ?? ""} />
        </Field>
      </div>
      <div className="flex items-center gap-2">
        {expense && can.admin ? (
          <Button
            tone="danger"
            icon={<Trash2 className="size-4" />}
            onClick={async () => {
              setBusy(true);
              const res = await store.remove("expenses", expense.id);
              setBusy(false);
              if (res.ok) {
                toast(fa ? "هزینه حذف شد" : "Cost removed");
                onClose();
              }
            }}
            disabled={busy}
          >
            {fa ? "حذف" : "Remove"}
          </Button>
        ) : null}
        <span className="flex-1" />
        <Button tone="ghost" onClick={onClose}>
          {fa ? "انصراف" : "Cancel"}
        </Button>
        <Button tone="primary" type="submit" disabled={!amount || busy}>
          {fa ? "ذخیره" : "Save"}
        </Button>
      </div>
    </form>
  );
}
