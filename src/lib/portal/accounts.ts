// Accounting views that need no extra tables: cheques by due day, receipts by
// Persian month, a company's statement with a running balance, and the profit
// of an exhibition once its costs are entered. Plain functions, so tests and
// the assistant can use them as well as the screens.

type PaymentLike = {
  id: string;
  company_id: string;
  invoice_id: string | null;
  deal_id: string | null;
  amount: number;
  paid_on: string;
  method: string;
  reference: string | null;
  voided_at: string | null;
  void_reason: string | null;
  created_at?: string;
};
type InvoiceLike = { id: string; company_id: string; status: string; number: string | null; kind: string; issued_on: string | null; created_at: string };
type TotalLike = { subtotal: number; vat: number; total: number; balance: number };
type ExpenseLike = { category: string; amount: number; paid: boolean };

const DAY = 86_400_000;

/** Whole days from today to a yyyy-mm-dd day, both read at local noon. */
export function daysFrom(today: string, day: string) {
  return Math.round((Date.parse(`${day}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / DAY);
}

export type ChequeGroup = "overdue" | "week" | "month" | "later" | "cleared" | "bounced";

/** A bounced cheque is a voided one whose reason says so. */
export function isBounced(p: Pick<PaymentLike, "voided_at" | "void_reason">) {
  return Boolean(p.voided_at) && /برگشت|bounce/i.test(p.void_reason ?? "");
}

/**
 * Where a cheque stands. Its date is the day it can be cashed. Up to two weeks
 * after that it is still worth a look ("overdue": did it clear?); older ones
 * count as cleared.
 */
export function chequeGroup(p: Pick<PaymentLike, "paid_on" | "voided_at" | "void_reason">, today: string): ChequeGroup | null {
  if (p.voided_at) return isBounced(p) ? "bounced" : null;
  const d = daysFrom(today, p.paid_on);
  if (d < -14) return "cleared";
  if (d < 0) return "overdue";
  if (d <= 7) return "week";
  if (d <= 31) return "month";
  return "later";
}

export function chequeSummary<T extends PaymentLike>(payments: readonly T[], today: string) {
  const groups: Record<ChequeGroup, T[]> = { overdue: [], week: [], month: [], later: [], cleared: [], bounced: [] };
  for (const p of payments) {
    if (p.method !== "cheque") continue;
    const g = chequeGroup(p, today);
    if (g) groups[g].push(p);
  }
  for (const list of Object.values(groups)) list.sort((a, b) => a.paid_on.localeCompare(b.paid_on));
  groups.cleared.reverse();
  groups.bounced.reverse();
  const sum = (list: readonly T[]) => list.reduce((s, p) => s + p.amount, 0);
  return {
    groups,
    /** Not yet due: money promised, not in the bank. */
    ahead: sum(groups.week) + sum(groups.month) + sum(groups.later),
    week: sum(groups.week),
    overdue: sum(groups.overdue),
    bounced: sum(groups.bounced),
  };
}

const persianParts = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "numeric" });

/** "1405-10" for a day in Dey 1405: the Persian year and month. */
export function persianMonthKey(day: string) {
  const parts = persianParts.formatToParts(new Date(`${day.slice(0, 10)}T12:00:00`));
  const y = parts.find((p) => p.type === "year")?.value ?? "0";
  const m = parts.find((p) => p.type === "month")?.value ?? "0";
  return `${y}-${m.padStart(2, "0")}`;
}

/** The last `count` Persian months up to the one holding `today`, oldest first. */
export function lastPersianMonths(today: string, count: number) {
  const keys: string[] = [];
  // Step back from the 15th, so every step lands in the month before.
  let cursor = new Date(`${today}T12:00:00`);
  for (let i = 0; keys.length < count && i < count * 2; i++) {
    const key = persianMonthKey(cursor.toISOString().slice(0, 10));
    if (!keys.includes(key)) keys.unshift(key);
    cursor = new Date(cursor.getTime() - 30 * DAY);
  }
  return keys;
}

export const PERSIAN_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const PERSIAN_MONTHS_EN = ["Farvardin", "Ordibehesht", "Khordad", "Tir", "Mordad", "Shahrivar", "Mehr", "Aban", "Azar", "Dey", "Bahman", "Esfand"];

export function persianMonthName(key: string, lang: "fa" | "en") {
  const m = Number(key.split("-")[1]) - 1;
  return (lang === "fa" ? PERSIAN_MONTHS : PERSIAN_MONTHS_EN)[m] ?? key;
}

/**
 * Money received in each of the last months. A cheque counts in the month it
 * falls due; one not due yet is left out, it is not in the bank.
 */
export function monthlyReceipts(payments: readonly PaymentLike[], today: string, count = 6) {
  const keys = lastPersianMonths(today, count);
  const totals = new Map(keys.map((k) => [k, { key: k, amount: 0, count: 0 }]));
  for (const p of payments) {
    if (p.voided_at || p.paid_on > today) continue;
    const row = totals.get(persianMonthKey(p.paid_on));
    if (!row) continue;
    row.amount += p.amount;
    row.count += 1;
  }
  return keys.map((k) => totals.get(k)!);
}

/** Received money by how it was paid, largest first. Cheques not yet due are left out. */
export function receiptsByMethod(payments: readonly PaymentLike[], today: string) {
  const out = new Map<string, number>();
  for (const p of payments) {
    if (p.voided_at || p.paid_on > today) continue;
    out.set(p.method, (out.get(p.method) ?? 0) + p.amount);
  }
  return [...out.entries()].map(([method, amount]) => ({ method, amount })).sort((a, b) => b.amount - a.amount);
}

export type StatementRow = {
  key: string;
  day: string;
  kind: "invoice" | "payment";
  id: string;
  debit: number;
  credit: number;
  balance: number;
  invoice?: InvoiceLike;
  payment?: PaymentLike;
};

/**
 * A company's account in one exhibition, oldest first: invoices it owes
 * (issued or filed), money it paid, and what is left after each line.
 */
export function statement(companyId: string, invoices: readonly InvoiceLike[], totals: Map<string, TotalLike>, payments: readonly PaymentLike[]) {
  const rows: Omit<StatementRow, "balance">[] = [];
  for (const i of invoices) {
    if (i.company_id !== companyId || (i.status !== "issued" && i.status !== "registered")) continue;
    rows.push({ key: `i:${i.id}`, day: i.issued_on ?? i.created_at.slice(0, 10), kind: "invoice", id: i.id, debit: totals.get(i.id)?.total ?? 0, credit: 0, invoice: i });
  }
  for (const p of payments) {
    if (p.company_id !== companyId || p.voided_at) continue;
    rows.push({ key: `p:${p.id}`, day: p.paid_on, kind: "payment", id: p.id, debit: 0, credit: p.amount, payment: p });
  }
  // Same day: the invoice first, then what was paid against it.
  rows.sort((a, b) => a.day.localeCompare(b.day) || (a.kind === b.kind ? 0 : a.kind === "invoice" ? -1 : 1));
  let balance = 0;
  const out: StatementRow[] = rows.map((r) => {
    balance += r.debit - r.credit;
    return { ...r, balance };
  });
  const debit = out.reduce((s, r) => s + r.debit, 0);
  const credit = out.reduce((s, r) => s + r.credit, 0);
  return { rows: out, debit, credit, balance: debit - credit };
}

/**
 * The profit of an exhibition. Sales count without VAT (that belongs to the
 * tax office); "cash" is what came in minus what was paid out so far.
 */
export function profitSummary(
  invoices: readonly Pick<InvoiceLike, "id" | "status">[],
  totals: Map<string, TotalLike>,
  payments: readonly Pick<PaymentLike, "amount" | "voided_at" | "paid_on">[],
  expenses: readonly ExpenseLike[],
  today: string,
) {
  let sales = 0;
  let vat = 0;
  for (const i of invoices) {
    if (i.status !== "issued" && i.status !== "registered") continue;
    sales += totals.get(i.id)?.subtotal ?? 0;
    vat += totals.get(i.id)?.vat ?? 0;
  }
  const received = payments.filter((p) => !p.voided_at && p.paid_on <= today).reduce((s, p) => s + p.amount, 0);
  const costs = expenses.reduce((s, e) => s + e.amount, 0);
  const paidOut = expenses.filter((e) => e.paid).reduce((s, e) => s + e.amount, 0);
  const profit = sales - costs;
  return { sales, vat, costs, paidOut, unpaidCosts: costs - paidOut, profit, margin: sales ? profit / sales : 0, received, cash: received - paidOut };
}

export const EXPENSE_CATEGORIES = ["venue", "build", "equipment", "marketing", "staff", "transport", "hospitality", "permits", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** Costs per kind, largest first, with each one's share of the whole. */
export function costsByCategory(expenses: readonly ExpenseLike[]) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const by = new Map<string, number>();
  for (const e of expenses) by.set(e.category, (by.get(e.category) ?? 0) + e.amount);
  return [...by.entries()].map(([category, amount]) => ({ category, amount, share: total ? amount / total : 0 })).sort((a, b) => b.amount - a.amount);
}
