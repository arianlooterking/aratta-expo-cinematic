// The store room: how many pieces of each item exist, how many are promised to
// booths or standing in them, and what is short. Also reads an item list from Excel.
import { cleanCell, type RawSheet } from "./company-import.ts";
import type { EquipmentOrder, InventoryItem } from "./types";

type Line = Pick<EquipmentOrder, "item_id" | "stage" | "quantity" | "delivered_qty" | "collected_qty" | "damaged_qty">;

export type Stock = {
  /** Asked for, but still in the store room. */
  waiting: number;
  /** Standing in booths now. */
  out: number;
  /** What could still be promised. Below zero when more was promised than there is. */
  free: number;
  state: "ok" | "low" | "short";
};

const OPEN = new Set<EquipmentOrder["stage"]>(["requested", "reserved", "prepared", "delivered", "issue"]);

/** Where every item stands, over all exhibitions: the store room is one and the same. */
export function stockByItem(items: readonly InventoryItem[], lines: Iterable<Line>): Map<string, Stock> {
  const sums = new Map<string, { waiting: number; out: number }>();
  for (const l of lines) {
    if (!OPEN.has(l.stage)) continue;
    const s = sums.get(l.item_id) ?? { waiting: 0, out: 0 };
    s.waiting += Math.max(0, l.quantity - l.delivered_qty);
    s.out += Math.max(0, l.delivered_qty - l.collected_qty - l.damaged_qty);
    sums.set(l.item_id, s);
  }
  return new Map(
    items.map((i) => {
      const { waiting, out } = sums.get(i.id) ?? { waiting: 0, out: 0 };
      const free = i.on_hand - waiting - out;
      const state = free < 0 ? "short" : i.low_stock_threshold > 0 && free <= i.low_stock_threshold ? "low" : "ok";
      return [i.id, { waiting, out, free, state }];
    }),
  );
}

export type ItemRow = {
  name_fa: string;
  name_en: string | null;
  item_code: string | null;
  category: InventoryItem["category"];
  unit_fa: string | null;
  on_hand: number | null;
  rental_rate: number | null;
  low_stock_threshold: number | null;
};

const CATEGORY_WORDS: Array<[InventoryItem["category"], RegExp]> = [
  ["furniture", /^(?:میز|صندلی|مبل|کانتر|ویترین|قفسه|استند|سطل)|مبلمان|furniture|chair|table|sofa/i],
  ["av", /تلویزیون|صوت|تصویر|نمایشگر|ویدئو|led|lcd|tv|screen|audio|speaker/i],
  ["cooling", /کولر|پنکه|اسپلیت|سرمایش|cool|fan/i],
  ["appliance", /یخچال|کتری|آبسرد|چای|قهوه|لوازم|fridge|kettle|appliance/i],
  ["lighting", /نور|چراغ|لامپ|پروژکتور|light|lamp/i],
  ["electrical", /برق|پریز|کابل|سیم|electric|power|cable/i],
  ["connectivity", /اینترنت|شبکه|وای ?فای|internet|network|wi-?fi/i],
  ["signage", /تابلو|بنر|sign|banner/i],
];

export function guessItemCategory(...texts: Array<string | null | undefined>): InventoryItem["category"] {
  for (const text of texts) for (const [category, words] of CATEGORY_WORDS) if (text && words.test(text)) return category;
  return "other";
}

type Field = "name_fa" | "name_en" | "item_code" | "category" | "unit_fa" | "on_hand" | "rental_rate" | "low_stock_threshold";
/** Checked in order; the first match wins. */
const TITLES: Array<[Field, RegExp]> = [
  ["name_en", /انگلیسی|لاتین|english/i],
  ["low_stock_threshold", /هشدار|حداقل|threshold|minimum/i],
  ["on_hand", /موجودی|تعداد|stock|quantity|qty|count/i],
  ["rental_rate", /اجاره|قیمت|تعرفه|نرخ|مبلغ|rate|price|rent/i],
  ["category", /دسته|گروه|category|group/i],
  ["unit_fa", /^واحد|unit/i],
  ["item_code", /کد|code|sku/i],
  ["name_fa", /نام|شرح|کالا|تجهیز|قلم|item|name|description/i],
];

const whole = (text: string) => {
  const digits = text.replace(/[,٬،\s]/g, "").match(/^-?\d+(?:\.\d+)?/);
  return digits ? Math.max(0, Math.round(Number(digits[0]))) : null;
};

/** Item rows of the first sheet that has a name column and a title row. */
export function readItemList(sheets: readonly RawSheet[]): ItemRow[] {
  for (const sheet of sheets) {
    for (let top = 0; top < Math.min(sheet.rows.length, 8); top++) {
      const columns = new Map<Field, number>();
      sheet.rows[top].forEach((cell, i) => {
        const title = cleanCell(cell);
        const field = title.length <= 40 ? TITLES.find(([f, re]) => !columns.has(f) && re.test(title))?.[0] : undefined;
        if (field) columns.set(field, i);
      });
      if (!columns.has("name_fa") || columns.size < 2) continue;
      const out = new Map<string, ItemRow>();
      for (const row of sheet.rows.slice(top + 1)) {
        const at = (f: Field) => (columns.has(f) ? cleanCell(row[columns.get(f)!]) : "");
        const name = at("name_fa");
        if (!name || /^(?:جمع|مجموع|کل|مانده|total)/i.test(name)) continue;
        out.set(itemKey(name), {
          name_fa: name,
          name_en: at("name_en") || null,
          item_code: at("item_code") || null,
          category: guessItemCategory(at("category"), name, at("name_en")),
          unit_fa: at("unit_fa") || null,
          on_hand: whole(at("on_hand")),
          rental_rate: whole(at("rental_rate")),
          low_stock_threshold: whole(at("low_stock_threshold")),
        });
      }
      if (out.size) return [...out.values()];
    }
  }
  return [];
}

export const itemKey = (name: string) =>
  cleanCell(name)
    .replace(/[\u200c\s()[\]«»"'.,،:_\-–/]/g, "")
    .toLowerCase();

/** Splits a list into items that are new and items on file (same code, else same name). */
export function matchItems(rows: readonly ItemRow[], items: readonly InventoryItem[]) {
  const byCode = new Map(items.filter((i) => i.item_code).map((i) => [i.item_code as string, i]));
  const byName = new Map(items.map((i) => [itemKey(i.name_fa), i]));
  const fresh: ItemRow[] = [];
  const known: Array<{ row: ItemRow; item: InventoryItem; patch: Partial<Pick<InventoryItem, "on_hand" | "rental_rate" | "low_stock_threshold">> }> = [];
  for (const row of rows) {
    const item = (row.item_code ? byCode.get(row.item_code) : undefined) ?? byName.get(itemKey(row.name_fa));
    if (!item) {
      fresh.push(row);
      continue;
    }
    const patch: (typeof known)[number]["patch"] = {};
    for (const f of ["on_hand", "rental_rate", "low_stock_threshold"] as const) {
      const value = row[f];
      if (value !== null && value !== Number(item[f] ?? -1)) patch[f] = value;
    }
    if (Object.keys(patch).length) known.push({ row, item, patch });
  }
  return { fresh, known };
}
