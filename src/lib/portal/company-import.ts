// Reads a company list from Excel or CSV in the browser, so anyone can bring
// their list in without a computer specialist. Columns are recognised by their
// Persian or English titles; companies already on file are left alone.
import type { Company, Insert } from "./types";

export type Cell = string | number | boolean | Date | null | undefined;
export type RawSheet = { name: string; rows: readonly (readonly Cell[])[] };

export const IMPORT_FIELDS = ["company", "name_en", "contact", "job_title", "phone", "email", "sector", "city", "address", "website", "national_id", "economic_code", "notes"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const importFieldLabel: Record<ImportField, { fa: string; en: string }> = {
  company: { fa: "نام شرکت", en: "Company name" },
  name_en: { fa: "نام انگلیسی", en: "Name in English" },
  contact: { fa: "فرد رابط", en: "Contact person" },
  job_title: { fa: "سمت", en: "Job title" },
  phone: { fa: "تلفن", en: "Phone" },
  email: { fa: "ایمیل", en: "Email" },
  sector: { fa: "حوزه", en: "Sector" },
  city: { fa: "شهر", en: "City" },
  address: { fa: "نشانی", en: "Address" },
  website: { fa: "وب سایت", en: "Website" },
  national_id: { fa: "شناسه ملی", en: "National ID" },
  economic_code: { fa: "کد اقتصادی", en: "Economic code" },
  notes: { fa: "توضیحات", en: "Notes" },
};

// Checked in order; the first match wins.
const TITLES: Array<[ImportField, RegExp]> = [
  ["name_en", /انگلیسی|لاتین|english|latin/i],
  ["national_id", /شناسه ملی|national id/i],
  ["economic_code", /(?:کد|شماره) اقتصادی|economic/i],
  ["email", /ایمیل|پست الکترونیک|e-?mail/i],
  ["website", /وب ?سایت|^سایت$|website|^url$/i],
  ["job_title", /^سمت|عنوان شغلی|job|position|^title$/i],
  ["phone", /تلفن|موبایل|همراه|شماره تماس|^شماره$|^تماس$|phone|mobile|^tel/i],
  ["company", /^(?:(?:اسم|نام|اسامی|عنوان)\s*)?(?:شرکت|موسسه|سازمان|مشارکت ?کننده)(?:\s*ها)?$|^(?:اسم|نام|اسامی) (?:شرکت|غرفه ?دار|مشارکت ?کننده)|^company(?: name)?$|^exhibitor/i],
  ["contact", /رابط|مدیر|نام و نام خانوادگی|شخص|نماینده|contact|person|representative|^name$/i],
  ["sector", /حوزه|حوضه|زمینه|فعالیت|رشته|sector|industry|field|activity/i],
  ["city", /^شهر|استان|city|province/i],
  ["address", /آدرس|نشانی|address/i],
  ["notes", /توضیح|یادداشت|ملاحظات|note|remark|comment/i],
];

/** One spelling for Arabic and Persian letters and digits, single spaces. */
export function cleanCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  return String(value)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The same key the office workbook import uses, so neither makes doubles of the other. */
export function companyKey(name: string) {
  return cleanCell(name)
    .replace(/\u200c/g, "")
    .replace(/^(?:شرکت|گروه)\s+/u, "")
    .replace(/[()[\]{}«»"'.,،؛:_\-–—/\\|*+]/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

export function phonesIn(value: Cell) {
  const found: string[] = [];
  const pieces = cleanCell(value)
    .split(/[/،,;|]|\s[-–]\s|\sو\s/)
    // Two whole numbers with only a space between them.
    .flatMap((part) => part.split(/(?<=\d{8})\s+(?=\+?\d{8})/))
    .flatMap((part) => part.match(/\+?\d[\d\s-]{6,}\d/g) ?? []);
  for (const raw of pieces) {
    let d = raw.replace(/\D/g, "");
    if (d.startsWith("98") && d.length === 12) d = `0${d.slice(2)}`;
    // Excel drops the leading zero of a number typed as a number.
    if (/^[1-9]\d{9}$/.test(d)) d = `0${d}`;
    if (d.length >= 8 && d.length <= 15) found.push(d);
  }
  return [...new Set(found)];
}

export function fieldFor(title: Cell): ImportField | null {
  const text = cleanCell(title).replace(/\u200c/g, " ").replace(/[*:؟?]/g, "").trim();
  if (!text || text.length > 60) return null;
  return TITLES.find(([, re]) => re.test(text))?.[0] ?? null;
}

export type SheetPlan = { name: string; headerRow: number; columns: Array<{ index: number; title: string; field: ImportField | null }>; rows: readonly (readonly Cell[])[] };

/** Finds the title row (the one naming the company column) in the first ten rows. */
export function planSheet(sheet: RawSheet): SheetPlan {
  let best = { row: 0, score: -1 };
  for (let r = 0; r < Math.min(10, sheet.rows.length); r++) {
    const fields = sheet.rows[r].map(fieldFor).filter(Boolean);
    const score = new Set(fields).size + (fields.includes("company") ? 10 : 0);
    if (score > best.score) best = { row: r, score };
  }
  const width = Math.max(0, ...sheet.rows.slice(0, 50).map((r) => r.length));
  const titles = sheet.rows[best.row] ?? [];
  const used = new Set<ImportField>();
  const columns = Array.from({ length: width }, (_, index) => {
    const title = cleanCell(titles[index]);
    let field = fieldFor(titles[index]);
    // Several phone columns are fine; anything else counts once.
    if (field && field !== "phone" && used.has(field)) field = null;
    if (field) used.add(field);
    return { index, title, field };
  }).filter((c) => c.title || sheet.rows.slice(best.row + 1, best.row + 20).some((r) => cleanCell(r[c.index])));
  return { name: sheet.name, headerRow: best.row, columns, rows: sheet.rows };
}

export const hasCompanyColumn = (plan: SheetPlan) => plan.columns.some((c) => c.field === "company");

export type ImportCompany = {
  key: string;
  name: string;
  fields: Partial<Pick<Company, "name_en" | "sector" | "city" | "address" | "website" | "phone" | "email" | "national_id" | "economic_code" | "notes">>;
  contacts: Array<{ full_name: string; job_title: string | null; phone: string | null; phone_alt: string | null; email: string | null }>;
};

const SKIP_NAME = /^(?:جمع|مجموع|total|sum|ردیف|\d+)$/i;

/** Every company in the chosen sheets, merged when it appears more than once. */
export function readCompanies(plans: readonly SheetPlan[]): ImportCompany[] {
  const out = new Map<string, ImportCompany>();
  for (const plan of plans) {
    const col = (f: ImportField) => plan.columns.filter((c) => c.field === f).map((c) => c.index);
    const nameCol = col("company")[0];
    if (nameCol === undefined) continue;
    for (const row of plan.rows.slice(plan.headerRow + 1)) {
      const name = cleanCell(row[nameCol]).slice(0, 160);
      const key = companyKey(name);
      if (key.length < 2 || SKIP_NAME.test(name)) continue;
      const one = (f: ImportField, max = 300) => col(f).map((i) => cleanCell(row[i])).find(Boolean)?.slice(0, max) || null;
      const phones = [...new Set(col("phone").flatMap((i) => phonesIn(row[i])))];
      const contactText = one("contact") ?? "";
      const contactPhones = phonesIn(contactText);
      const contactName = contactText.replace(/\+?\d[\d\s-]{6,}\d/g, " ").replace(/\s+/g, " ").replace(/^[\s،,:-]+|[\s،,:-]+$/g, "").slice(0, 120);
      const email = one("email")?.match(/[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+/)?.[0].toLowerCase() ?? null;
      const item: ImportCompany = out.get(key) ?? { key, name, fields: {}, contacts: [] };
      const fill = (k: keyof ImportCompany["fields"], v: string | null) => {
        if (v && !item.fields[k]) item.fields[k] = v;
      };
      fill("name_en", one("name_en", 160));
      fill("sector", one("sector", 160));
      fill("city", one("city", 80));
      fill("address", one("address"));
      fill("website", one("website", 200));
      fill("phone", phones[0] ?? contactPhones[0] ?? null);
      fill("email", email);
      fill("national_id", one("national_id", 40));
      fill("economic_code", one("economic_code", 40));
      fill("notes", one("notes", 2000));
      if (contactName && !item.contacts.some((c) => c.full_name === contactName)) {
        const own = contactPhones.length ? contactPhones : phones;
        item.contacts.push({ full_name: contactName, job_title: one("job_title", 120), phone: own[0] ?? null, phone_alt: own[1] ?? null, email });
      }
      out.set(key, item);
    }
  }
  return [...out.values()];
}

/** Splits a list into companies that are new and ones already on file (archived ones included). */
export function splitKnown(found: readonly ImportCompany[], existing: readonly Pick<Company, "name_fa" | "name_en" | "import_key">[]) {
  const known = new Set<string>();
  for (const c of existing) {
    known.add(companyKey(c.name_fa));
    if (c.name_en) known.add(companyKey(c.name_en));
    if (c.import_key?.startsWith("company:")) known.add(c.import_key.slice(8));
  }
  const fresh = found.filter((f) => !known.has(f.key) && !(f.fields.name_en && known.has(companyKey(f.fields.name_en))));
  return { fresh, known: found.length - fresh.length };
}

export function importRows(items: readonly ImportCompany[], newId: () => string, ownerId: string | null) {
  const companies: Array<Insert<"companies"> & { id: string }> = [];
  const contacts: Array<Insert<"contacts"> & { id: string }> = [];
  for (const item of items) {
    const id = newId();
    companies.push({ id, name_fa: item.name, kind: "exhibitor", owner_id: ownerId, import_key: `company:${item.key}`, ...item.fields });
    item.contacts.forEach((c, i) => contacts.push({ id: newId(), company_id: id, is_primary: i === 0, ...c }));
  }
  return { companies, contacts };
}

/** CSV with commas, semicolons or tabs; quotes and line breaks inside quotes are kept. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^\ufeff/, "");
  const firstLine = body.slice(0, body.search(/\r?\n/) + 1 || undefined);
  const count = (ch: string) => firstLine.split(ch).length;
  const sep = [",", ";", "\t"].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && body[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** Letters that some programs write as numbers (&#1606;), which the workbook reader leaves as they are. */
export function decodeLetters(text: string) {
  return text.replace(/&#(x[0-9a-f]{1,6}|\d{1,7});/gi, (all, n: string) => {
    const code = /^x/i.test(n) ? parseInt(n.slice(1), 16) : Number(n);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

/** Drops empty text cells, which some programs write and the workbook reader refuses. */
export function dropEmptyTexts(sheetXml: string) {
  return (
    sheetXml
      .replace(/<c\b[^>]*\bt="inlineStr"[^>]*?(?:\/>|>(?:<is>)?(?:<t\b[^>]*?(?:\/>|><\/t>))?(?:<\/is>|<is\/>)?<\/c>)/g, "")
      // Google Sheets: a formula, or a plain cell, whose answer is an empty text.
      .replace(/<c\b[^>]*\bt="(?:str|s|n|b)"[^>]*?(?:\/>|>(?:<f\b[^>]*?(?:\/>|>[^<]*<\/f>))?(?:<v\s*\/>|<v><\/v>)?<\/c>)/g, "")
  );
}

/** The names of the sheets, without reading what is in them. Empty for anything that isn't .xlsx. */
export async function sheetNames(file: Blob): Promise<string[]> {
  try {
    const { strFromU8, unzipSync } = await import("fflate");
    const book = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => f.name === "xl/workbook.xml" })["xl/workbook.xml"];
    const letters: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    return [...strFromU8(book).matchAll(/<(?:\w+:)?sheet\b[^>]*?\bname="([^"]*)"/g)].map((m) => decodeLetters(m[1]).replace(/&(\w+);/g, (all, n: string) => letters[n] ?? all));
  } catch {
    return [];
  }
}

async function withoutEmptyTexts(file: File) {
  const { strFromU8, strToU8, unzipSync, zipSync } = await import("fflate");
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()));
  for (const name of Object.keys(parts)) if (/^xl\/worksheets\/[^/]+\.xml$/.test(name)) parts[name] = strToU8(dropEmptyTexts(strFromU8(parts[name])));
  return new Blob([zipSync(parts, { level: 0 }) as BlobPart]);
}

/** Opens a .xlsx or .csv file. Throws "format" for anything else, such as an old .xls. */
export async function openCompanyFile(file: File): Promise<RawSheet[]> {
  const name = file.name.toLowerCase();
  if (/\.(?:csv|tsv|txt)$/.test(name)) return [{ name: file.name, rows: parseCsv(await file.text()) }];
  if (!/\.xlsx$/.test(name)) throw new Error("format");
  const { default: readWorkbook } = await import("read-excel-file/browser");
  const sheets = await readWorkbook(file).catch(async () => readWorkbook(await withoutEmptyTexts(file)));
  return sheets.map((s) => ({ name: s.sheet, rows: (s.data as Cell[][]).map((r) => r.map((c) => (typeof c === "string" ? decodeLetters(c) : c))) }));
}
