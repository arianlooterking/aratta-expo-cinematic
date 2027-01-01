import assert from "node:assert/strict";
import { test } from "node:test";

import { guessItemCategory, itemKey, matchItems, readItemList, stockByItem } from "../src/lib/portal/stock.ts";

const item = (over) => ({ id: "i1", sku: "item-1", item_code: null, name_fa: "صندلی", name_en: null, category: "furniture", on_hand: 10, rental_rate: null, low_stock_threshold: 0, archived_at: null, ...over });
const line = (over) => ({ item_id: "i1", stage: "requested", quantity: 4, delivered_qty: 0, collected_qty: 0, damaged_qty: 0, ...over });

test("stock counts what is promised and what stands in booths, over every exhibition", () => {
  const stock = stockByItem(
    [item(), item({ id: "i2", on_hand: 3, low_stock_threshold: 2 }), item({ id: "i3", on_hand: 1 })],
    [line(), line({ stage: "delivered", quantity: 3, delivered_qty: 3 }), line({ stage: "cancelled", quantity: 9 }), line({ stage: "collected", quantity: 2, delivered_qty: 2, collected_qty: 2 }), line({ item_id: "i2", quantity: 1 }), line({ item_id: "i3", quantity: 5 })],
  );
  assert.deepEqual(stock.get("i1"), { waiting: 4, out: 3, free: 3, state: "ok" });
  assert.deepEqual(stock.get("i2"), { waiting: 1, out: 0, free: 2, state: "low" });
  assert.deepEqual(stock.get("i3"), { waiting: 5, out: 0, free: -4, state: "short" });
});

test("an item list from Excel is read under its title row, totals left out", () => {
  const rows = readItemList([
    { name: "انبار", rows: [["لیست تجهیزات انبار"], ["کد کالا", "نام کالا", "تعداد", "اجاره هر عدد"], ["A-1", "صندلی تاشو", "۲۵", "120,000"], ["A-2", "تلویزیون 55", "4", ""], ["", "جمع", "29", ""]] },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].item_code, "A-1");
  assert.equal(rows[0].on_hand, 25);
  assert.equal(rows[0].rental_rate, 120000);
  assert.equal(rows[0].category, "furniture");
  assert.deepEqual([rows[1].category, rows[1].rental_rate], ["av", null]);
});

test("an item on file is updated instead of added twice", () => {
  const rows = [
    { name_fa: "صندلی  تاشو", name_en: null, item_code: null, category: "furniture", unit_fa: null, on_hand: 30, rental_rate: null, low_stock_threshold: null },
    { name_fa: "میز تازه", name_en: null, item_code: "N-1", category: "furniture", unit_fa: null, on_hand: 2, rental_rate: null, low_stock_threshold: null },
  ];
  const { fresh, known } = matchItems(rows, [item({ name_fa: "صندلی تاشو", on_hand: 25 })]);
  assert.deepEqual(fresh.map((r) => r.name_fa), ["میز تازه"]);
  assert.deepEqual(known.map((k) => k.patch), [{ on_hand: 30 }]);
  // The same count again changes nothing.
  assert.equal(matchItems([{ ...rows[0], on_hand: 25 }], [item({ name_fa: "صندلی تاشو", on_hand: 25 })]).known.length, 0);
  assert.equal(itemKey("صندلی‌ تاشو"), itemKey("صندلی تاشو"));
});

test("a category is guessed from the item's name", () => {
  const cases = { "کولر گازی": "cooling", "یخچال": "appliance", "پریز برق": "electrical", "ویترین ثابت": "furniture", "فرش پنل": "other" };
  for (const [name, category] of Object.entries(cases)) assert.equal(guessItemCategory("", name), category, name);
});
