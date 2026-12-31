// Every exhibition at a glance: its halls, booths, companies and money, and the
// years they fall in.
import { dealBalances, invoiceTotals } from "./money.ts";
import { exhibitionPhase, summariseMoney, summariseSpace, type Phase } from "./metrics.ts";
import type { Booth, Deal, Exhibition, Hall, Invoice, InvoiceLine, Payment } from "./types";

export type ExhibitionSummary = {
  exhibition: Exhibition;
  phase: Phase;
  /** Persian year the exhibition falls in, or null while it has no dates. */
  year: number | null;
  halls: Array<{ hall: Hall; booths: Booth[] }>;
  booths: number;
  soldBooths: number;
  area: number;
  soldArea: number;
  /** Companies with an open or won deal. */
  companies: number;
  invoiced: number;
  paid: number;
};

type Tables = {
  exhibitions: readonly Exhibition[];
  halls: readonly Hall[];
  booths: readonly Booth[];
  deals: readonly Pick<Deal, "id" | "exhibition_id" | "company_id" | "stage">[];
  invoices: readonly Invoice[];
  lines: readonly InvoiceLine[];
  payments: readonly Payment[];
};

const persianYear = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", { year: "numeric", timeZone: "UTC" });

export function yearOf(e: Pick<Exhibition, "starts_on" | "year_label">): number | null {
  if (e.starts_on) return Number(persianYear.format(new Date(`${e.starts_on.slice(0, 10)}T12:00:00Z`)).match(/\d+/)?.[0]) || null;
  const label = e.year_label?.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).match(/1[34]\d\d/)?.[0];
  return label ? Number(label) : null;
}

function groupBy<T>(rows: readonly T[], key: (row: T) => string | null) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!k) continue;
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return map;
}

/** Without a year, one still being planned is ahead of the rest and an old one on file is behind them. */
const yearForSort = (s: ExhibitionSummary) => s.year ?? (s.phase === "after" ? 0 : 9999);

/** Newest first. */
export function summariseExhibitions(t: Tables, now = new Date()): ExhibitionSummary[] {
  const halls = groupBy(t.halls, (h) => h.exhibition_id);
  const boothsByHall = groupBy(t.booths, (b) => b.hall_id);
  const booths = groupBy(t.booths, (b) => b.exhibition_id);
  const deals = groupBy(t.deals, (d) => d.exhibition_id);
  const invoices = groupBy(t.invoices, (i) => i.exhibition_id);
  const lines = groupBy(t.lines, (l) => l.invoice_id);
  const exhibitionOfDeal = new Map(t.deals.map((d) => [d.id, d.exhibition_id]));
  const invoiceById = new Map(t.invoices.map((i) => [i.id, i]));
  const payments = groupBy(t.payments, (p) => {
    const invoice = p.invoice_id ? invoiceById.get(p.invoice_id) : undefined;
    return invoice?.exhibition_id ?? (p.deal_id ? (exhibitionOfDeal.get(p.deal_id) ?? null) : null);
  });

  return t.exhibitions
    .map((exhibition) => {
      const id = exhibition.id;
      const space = summariseSpace(booths.get(id) ?? []);
      const bills = invoices.get(id) ?? [];
      const paid = payments.get(id) ?? [];
      const totals = invoiceTotals(bills, bills.flatMap((i) => lines.get(i.id) ?? []), paid);
      const money = summariseMoney(dealBalances(bills, totals, paid, (invoiceId) => invoiceById.get(invoiceId)?.deal_id ?? null).values());
      return {
        exhibition,
        phase: exhibitionPhase(exhibition, now),
        year: yearOf(exhibition),
        halls: (halls.get(id) ?? [])
          .sort((a, b) => a.sort_order - b.sort_order || a.name_fa.localeCompare(b.name_fa))
          .map((hall) => ({ hall, booths: boothsByHall.get(hall.id) ?? [] })),
        booths: space.booths,
        soldBooths: space.byStatus.reserved + space.byStatus.contracted + space.byStatus.paid,
        area: space.areaTotal,
        soldArea: space.areaSold,
        companies: new Set((deals.get(id) ?? []).filter((d) => d.stage !== "lost").map((d) => d.company_id)).size,
        invoiced: money.invoiced,
        paid: money.paid,
      };
    })
    .sort(
      (a, b) =>
        yearForSort(b) - yearForSort(a) ||
        (b.exhibition.starts_on ?? "9999").localeCompare(a.exhibition.starts_on ?? "9999") ||
        a.exhibition.name_fa.localeCompare(b.exhibition.name_fa),
    );
}
