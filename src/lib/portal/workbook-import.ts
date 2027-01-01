// Brings the office's whole "CRM of Exhibitions" workbook into the portal:
// exhibitions, hall plans, companies, people, sales, bills, receipts and
// equipment. Every row carries a stable key, and only rows that are missing are
// added, so the same file (or a newer copy) can be loaded again at any time and
// nothing a colleague changed in the portal is touched.
import { companyKey } from "./company-import.ts";
import type { PortalStore } from "./store.ts";
import { isArattaWorkbook } from "../../../scripts/workbook/names.mjs";
import type { Booth, Company, Contact, Deal, EquipmentOrder, Exhibition, Hall, HallFeature, Insert, InventoryItem, Invoice, InvoiceLine, Payment, PortalTable, StaffMember } from "./types";

type WorkbookExhibition = { slug: string; name_fa: string; year_label: string | null };
type WorkbookCompany = { key: string; name_fa: string; kind: Company["kind"]; sector: string | null; phones: Set<string>; notes: string[]; tags: Set<string> };
type WorkbookBooth = {
  code: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  area: number | null;
  areaFromLabel?: boolean;
  status: Booth["status"];
  companyKey?: string;
  note?: string | null;
};
type WorkbookHall = {
  key: string;
  exhibition: string;
  name_fa: string;
  width: number;
  depth: number;
  booths: WorkbookBooth[];
  features: Array<{ kind: HallFeature["kind"]; label: string | null; x: number; y: number; width: number; depth: number }>;
};
type WorkbookInvoice = {
  key: string;
  exhibition: string;
  companyKey: string;
  boothKey?: string;
  status: Invoice["status"];
  official: boolean;
  vatRate?: number;
  issuedOn?: string | null;
  lines: Array<{ service: InvoiceLine["service"]; quantity: number; unit: string; unit_price: number; discount?: number }>;
  collected: number;
  notes: string | null;
};

/** What scripts/workbook/build.mjs makes of the file. */
export type WorkbookDataset = {
  exhibitions: Map<string, WorkbookExhibition>;
  companies: Map<string, WorkbookCompany>;
  contacts: Map<string, { key: string; companyKey: string; full_name: string; phone: string | null; phone_alt: string | null; job_title: string | null }>;
  deals: Map<string, { key: string; exhibition: string; companyKey: string; stage: Deal["stage"]; owner: string | null; notes: string[] }>;
  halls: WorkbookHall[];
  invoices: WorkbookInvoice[];
  items: Map<string, { sku: string; item_code: string | null; name_fa: string; category: InventoryItem["category"]; on_hand?: number }>;
  orders: Array<{ key: string; exhibition: string; companyKey: string; sku: string; quantity: number }>;
  warnings: Array<{ sheet: string; row: number | null; message: string }>;
};

export type OpenedWorkbook = { data: WorkbookDataset; unknown: string[] };

/** Tables in the order their rows depend on each other. */
export const WORKBOOK_TABLES = [
  "exhibitions",
  "companies",
  "contacts",
  "inventory_items",
  "deals",
  "halls",
  "hall_features",
  "booths",
  "invoices",
  "invoice_lines",
  "payments",
  "equipment_orders",
] as const satisfies readonly PortalTable[];
export type WorkbookTable = (typeof WORKBOOK_TABLES)[number];

export type ExistingRows = {
  exhibitions: readonly Exhibition[];
  companies: readonly Company[];
  contacts: readonly Contact[];
  inventory_items: readonly InventoryItem[];
  deals: readonly Deal[];
  halls: readonly Hall[];
  hall_features: readonly HallFeature[];
  booths: readonly Booth[];
  invoices: readonly Invoice[];
  invoice_lines: readonly InvoiceLine[];
  payments: readonly Payment[];
  equipment_orders: readonly EquipmentOrder[];
  staff_members: readonly StaffMember[];
};

type NewRow<T extends PortalTable> = Insert<T> & { id: string };
export type WorkbookRows = { [T in WorkbookTable]: NewRow<T>[] };

export type ExhibitionSummary = { slug: string; name: string; halls: number; booths: number; companies: number; invoices: number; equipment: number };

/** Told by the names of its sheets, before the heavy reader is loaded. */
export const isOfficeWorkbook = (sheetNames: string[]): boolean => isArattaWorkbook(sheetNames);

export async function openWorkbook(file: Blob): Promise<OpenedWorkbook> {
  const [{ default: ExcelJS }, { arattaPlan }, { buildDataset }] = await Promise.all([
    import("exceljs"),
    import("../../../scripts/workbook/aratta.mjs"),
    import("../../../scripts/workbook/build.mjs"),
  ]);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const plan = arattaPlan(workbook);
  return { data: buildDataset(workbook, plan) as unknown as WorkbookDataset, unknown: plan.unknown };
}

export function summariseWorkbook(data: WorkbookDataset): ExhibitionSummary[] {
  return [...data.exhibitions.values()]
    .map((e) => {
      const mine = <R extends { exhibition: string }>(rows: Iterable<R>) => [...rows].filter((r) => r.exhibition === e.slug);
      const halls = mine(data.halls);
      return {
        slug: e.slug,
        name: e.name_fa,
        halls: halls.length,
        booths: halls.reduce((n, h) => n + h.booths.length, 0),
        companies: mine(data.deals.values()).filter((d) => d.stage !== "lost").length,
        invoices: mine(data.invoices).length,
        equipment: mine(data.orders).length,
      };
    })
    .sort((a, b) => b.booths + b.invoices - (a.booths + a.invoices));
}

/** Loads what is already on file, so only the rest is added. */
export async function readExisting(store: Pick<PortalStore, "list">): Promise<ExistingRows | null> {
  const names = [...WORKBOOK_TABLES, "staff_members"] as const;
  const lists = await Promise.all(names.map((t) => store.list(t)));
  if (lists.some((l) => !l)) return null;
  return Object.fromEntries(names.map((t, i) => [t, lists[i]])) as unknown as ExistingRows;
}

const firstName = (name: string | null) => (name ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";

/** The last day of a Persian year, close enough for a receipt without a date. */
function endOfYear(label: string | null | undefined) {
  const year = Number(label);
  return Number.isInteger(year) && year > 1380 && year < 1450 ? `${year + 622}-03-19` : null;
}

/** The rows that are missing from the portal, with their links worked out. */
export function workbookRows(data: WorkbookDataset, have: ExistingRows, options: { newId: () => string; userId: string; today: string }): WorkbookRows {
  const { newId, userId, today } = options;
  const rows: WorkbookRows = {
    exhibitions: [],
    companies: [],
    contacts: [],
    inventory_items: [],
    deals: [],
    halls: [],
    hall_features: [],
    booths: [],
    invoices: [],
    invoice_lines: [],
    payments: [],
    equipment_orders: [],
  };
  const byImportKey = (list: ReadonlyArray<{ id: string; import_key: string | null }>) =>
    new Map(list.filter((r) => r.import_key).map((r) => [r.import_key as string, r.id]));
  /** The id under this key: the one on file, or a new row's. */
  const keep = <T extends WorkbookTable>(table: T, ids: Map<string, string>, key: string, row: Omit<NewRow<T>, "id">) => {
    const known = ids.get(key);
    if (known) return known;
    const id = newId();
    ids.set(key, id);
    rows[table].push({ ...row, id } as NewRow<T>);
    return id;
  };

  // Exhibitions: the ones on the website are on file already.
  const exhibitions = new Map(have.exhibitions.map((e) => [e.slug, { id: e.id, day: e.starts_on ?? endOfYear(e.year_label), currency: e.currency }]));
  for (const e of data.exhibitions.values()) {
    if (exhibitions.has(e.slug)) continue;
    const id = newId();
    rows.exhibitions.push({
      id,
      slug: e.slug,
      name_fa: e.name_fa,
      year_label: e.year_label,
      status: "archived",
      notes: "از فایل اکسل نمایشگاه ها؛ تاریخ دقیق در فایل نیست.",
      import_key: `exhibition:${e.slug}`,
    });
    exhibitions.set(e.slug, { id, day: endOfYear(e.year_label), currency: "IRR" });
  }
  const dayOf = (slug: string) => {
    const day = exhibitions.get(slug)?.day ?? today;
    return day < today ? day : today;
  };

  // Companies: the key first, then the same name typed in by hand.
  const companyIds = byImportKey(have.companies);
  for (const c of have.companies) {
    const key = `company:${companyKey(c.name_fa)}`;
    if (!companyIds.has(key)) companyIds.set(key, c.id);
  }
  for (const c of data.companies.values()) {
    keep("companies", companyIds, `company:${c.key}`, {
      name_fa: c.name_fa,
      kind: c.kind,
      sector: c.sector,
      phone: [...c.phones][0] ?? null,
      tags: [...c.tags],
      notes: c.notes.join("\n") || null,
      import_key: `company:${c.key}`,
    });
  }
  const companyId = (key: string) => companyIds.get(`company:${key}`)!;

  const contactIds = byImportKey(have.contacts);
  const withPeople = new Set(have.contacts.map((c) => c.company_id));
  for (const c of data.contacts.values()) {
    const company_id = companyId(c.companyKey);
    const before = rows.contacts.length;
    keep("contacts", contactIds, `contact:${c.key}`, {
      company_id,
      full_name: c.full_name,
      phone: c.phone,
      phone_alt: c.phone_alt,
      job_title: c.job_title,
      is_primary: !withPeople.has(company_id),
      import_key: `contact:${c.key}`,
    });
    if (rows.contacts.length > before) withPeople.add(company_id);
  }

  // The workbook knows sellers by first name only: linked when exactly one colleague has it.
  const sellers = new Map<string, string | null>();
  for (const s of have.staff_members) {
    const name = firstName(s.display_name);
    if (name) sellers.set(name, sellers.has(name) ? null : s.id);
  }

  const dealIds = byImportKey(have.deals);
  const pairs = new Map(have.deals.map((d) => [`${d.exhibition_id}|${d.company_id}`, d.id]));
  for (const d of data.deals.values()) {
    const exhibition = exhibitions.get(d.exhibition);
    if (!exhibition) continue;
    const company_id = companyId(d.companyKey);
    const pair = pairs.get(`${exhibition.id}|${company_id}`);
    if (pair) {
      dealIds.set(`deal:${d.key}`, pair);
      continue;
    }
    const owner = d.owner ? (sellers.get(firstName(d.owner)) ?? null) : null;
    const notes = d.owner && !owner ? [`کارشناس فروش: ${d.owner}`, ...d.notes] : d.notes;
    const id = keep("deals", dealIds, `deal:${d.key}`, {
      exhibition_id: exhibition.id,
      company_id,
      stage: d.stage,
      owner_id: owner,
      source: "workbook",
      won_at: d.stage === "won" ? dayOf(d.exhibition) : null,
      notes: notes.join(" · ") || null,
      import_key: `deal:${d.key}`,
    });
    pairs.set(`${exhibition.id}|${company_id}`, id);
  }
  const dealId = (exhibition: string, key: string) => dealIds.get(`deal:${exhibition}|${key}`) ?? null;

  // Hall plans. A hall that is on file keeps its booths as they are now.
  const hallIds = byImportKey(have.halls);
  const boothIds = byImportKey(have.booths);
  const featureIds = byImportKey(have.hall_features);
  const codes = new Set(have.booths.map((b) => `${b.hall_id}|${b.code}`));
  const boothOfDeal = new Map<string, string | null>();
  data.halls.forEach((h, order) => {
    const exhibition = exhibitions.get(h.exhibition);
    if (!exhibition) return;
    const hall_id = keep("halls", hallIds, `hall:${h.key}`, {
      exhibition_id: exhibition.id,
      name_fa: h.name_fa,
      width_m: Math.max(1, h.width),
      depth_m: Math.max(1, h.depth),
      sort_order: order,
      import_key: `hall:${h.key}`,
    });
    h.features.forEach((f, i) => {
      keep("hall_features", featureIds, `feature:${h.key}|${i}`, {
        hall_id,
        exhibition_id: exhibition.id,
        kind: f.kind,
        label_fa: f.label,
        x: f.x,
        y: f.y,
        width: f.width,
        depth: f.depth,
        import_key: `feature:${h.key}|${i}`,
      });
    });
    for (const b of h.booths) {
      const key = `booth:${h.key}|${b.code}`;
      const deal_id = b.companyKey ? dealId(h.exhibition, b.companyKey) : null;
      if (!boothIds.has(key) && codes.has(`${hall_id}|${b.code}`)) continue;
      // Taken, but the drawing names nobody: a booth without a file can't be "sold".
      const nameless = !deal_id && (b.status === "reserved" || b.status === "contracted" || b.status === "paid");
      const id = keep("booths", boothIds, key, {
        hall_id,
        exhibition_id: exhibition.id,
        code: b.code,
        x: b.x,
        y: b.y,
        width: b.width,
        depth: b.depth,
        ...(b.area === null ? {} : { area_m2: b.area, area_is_manual: Boolean(b.areaFromLabel) }),
        status: nameless ? "blocked" : b.status,
        deal_id,
        notes: b.note ?? (nameless ? "در نقشه اکسل پر است اما نام شرکت نوشته نشده." : null),
        import_key: key,
      });
      if (deal_id) boothOfDeal.set(deal_id, boothOfDeal.has(deal_id) ? null : id);
    }
  });

  // Bills and what was received on them.
  const invoiceIds = byImportKey(have.invoices);
  const lineIds = byImportKey(have.invoice_lines);
  const paymentIds = byImportKey(have.payments);
  for (const i of data.invoices) {
    const exhibition = exhibitions.get(i.exhibition);
    if (!exhibition) continue;
    const company_id = companyId(i.companyKey);
    const deal_id = dealId(i.exhibition, i.companyKey);
    const invoice_id = keep("invoices", invoiceIds, `invoice:${i.key}`, {
      exhibition_id: exhibition.id,
      company_id,
      deal_id,
      kind: "proforma",
      status: i.status,
      official: i.official,
      issued_on: i.issuedOn ?? dayOf(i.exhibition),
      vat_rate: i.vatRate ?? 0.1,
      currency: exhibition.currency,
      notes: i.notes,
      created_by: userId,
      import_key: `invoice:${i.key}`,
    });
    i.lines.forEach((line, n) => {
      keep("invoice_lines", lineIds, `line:${i.key}|${n}`, {
        invoice_id,
        service: line.service,
        quantity: line.quantity,
        unit: line.unit,
        unit_price: line.unit_price,
        discount: line.discount ?? 0,
        booth_id: i.boothKey && line.service === "space" ? (boothIds.get(`booth:${i.boothKey}`) ?? null) : null,
        sort_order: n,
        import_key: `line:${i.key}|${n}`,
      });
    });
    if (i.collected > 0) {
      keep("payments", paymentIds, `payment:${i.key}`, {
        invoice_id,
        company_id,
        deal_id,
        amount: Math.round(i.collected),
        currency: exhibition.currency,
        paid_on: i.issuedOn ?? dayOf(i.exhibition),
        method: "other",
        recorded_by: userId,
        notes: i.issuedOn ? "مبلغ دریافتی طبق فایل اکسل" : "مبلغ دریافتی طبق فایل اکسل؛ تاریخ دقیق در فایل نیست.",
        import_key: `payment:${i.key}`,
      });
    }
  }

  // The equipment list, and who had what.
  const itemIds = new Map(have.inventory_items.map((i) => [i.sku, i.id]));
  for (const item of data.items.values()) {
    keep("inventory_items", itemIds, item.sku, {
      sku: item.sku,
      item_code: item.item_code,
      name_fa: item.name_fa,
      category: item.category,
      on_hand: item.on_hand ?? 0,
    });
  }
  const orderIds = byImportKey(have.equipment_orders);
  for (const o of data.orders) {
    const exhibition = exhibitions.get(o.exhibition);
    const item_id = itemIds.get(o.sku);
    if (!exhibition || !item_id) continue;
    const deal_id = dealId(o.exhibition, o.companyKey);
    keep("equipment_orders", orderIds, `order:${o.key}`, {
      exhibition_id: exhibition.id,
      deal_id,
      booth_id: deal_id ? (boothOfDeal.get(deal_id) ?? null) : null,
      item_id,
      quantity: o.quantity,
      // These exhibitions are over: everything went out and came back.
      stage: "collected",
      delivered_qty: o.quantity,
      collected_qty: o.quantity,
      import_key: `order:${o.key}`,
    });
  }
  return rows;
}

export const countRows = (rows: WorkbookRows) => WORKBOOK_TABLES.reduce((n, t) => n + rows[t].length, 0);

/** Saves table by table. After a failure, running it again adds only the rest. */
export async function saveWorkbook(store: Pick<PortalStore, "insertMany">, rows: WorkbookRows, onProgress: (saved: number) => void) {
  const STEP = 200;
  let saved = 0;
  for (const table of WORKBOOK_TABLES) {
    const list = rows[table] as NewRow<typeof table>[];
    for (let i = 0; i < list.length; i += STEP) {
      const res = await store.insertMany(table, list.slice(i, i + STEP));
      saved += res.saved;
      onProgress(saved);
      if (!res.ok) return { ok: false, saved, table };
    }
  }
  return { ok: true, saved, table: null };
}
