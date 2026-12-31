import assert from "node:assert/strict";
import { test } from "node:test";

import { summariseExhibitions, yearOf } from "../src/lib/portal/exhibition-list.ts";

const now = new Date("2026-12-31T08:00:00Z");
const show = (id, over) => ({ id, name_fa: id, name_en: null, starts_on: null, ends_on: null, build_starts_on: null, strike_ends_on: null, status: "planning", year_label: null, currency: "IRR", ...over });

test("the Persian year comes from the dates, else from the label", () => {
  assert.equal(yearOf({ starts_on: "2027-02-06", year_label: null }), 1405);
  assert.equal(yearOf({ starts_on: "2027-03-20", year_label: null }), 1405);
  assert.equal(yearOf({ starts_on: "2027-03-21", year_label: null }), 1406);
  assert.equal(yearOf({ starts_on: null, year_label: "سال ۱۴۰۲" }), 1402);
  assert.equal(yearOf({ starts_on: null, year_label: null }), null);
});

test("each exhibition gets its own halls, booths, companies and money, newest first", () => {
  const list = summariseExhibitions(
    {
      exhibitions: [show("old", { starts_on: "2024-06-08", ends_on: "2024-06-11", status: "closed" }), show("next", { starts_on: "2027-02-06", ends_on: "2027-02-08" }), show("idea", {}), show("file", { status: "archived" })],
      halls: [
        { id: "h2", exhibition_id: "old", name_fa: "ب", sort_order: 2 },
        { id: "h1", exhibition_id: "old", name_fa: "الف", sort_order: 1 },
      ],
      booths: [
        { id: "b1", hall_id: "h1", exhibition_id: "old", status: "paid", area_m2: 30, deal_id: "d1" },
        { id: "b2", hall_id: "h1", exhibition_id: "old", status: "available", area_m2: 10, deal_id: null },
        { id: "b3", hall_id: "h2", exhibition_id: "old", status: "blocked", area_m2: 50, deal_id: null },
      ],
      deals: [
        { id: "d1", exhibition_id: "old", company_id: "c1", stage: "won" },
        { id: "d2", exhibition_id: "old", company_id: "c1", stage: "lead" },
        { id: "d3", exhibition_id: "old", company_id: "c2", stage: "lost" },
        { id: "d4", exhibition_id: "next", company_id: "c2", stage: "lead" },
      ],
      invoices: [{ id: "i1", exhibition_id: "old", deal_id: "d1", company_id: "c1", status: "issued", vat_rate: 0.1 }],
      lines: [{ invoice_id: "i1", quantity: 2, unit_price: 500, discount: 0 }],
      payments: [
        { invoice_id: "i1", deal_id: null, amount: 600, voided_at: null },
        { invoice_id: null, deal_id: "d1", amount: 100, voided_at: null },
        { invoice_id: null, deal_id: "d1", amount: 999, voided_at: "2024-01-01" },
      ],
    },
    now,
  );
  assert.deepEqual(list.map((s) => [s.exhibition.id, s.year, s.phase]), [["idea", null, "planning"], ["next", 1405, "planning"], ["old", 1403, "after"], ["file", null, "after"]]);
  const old = list[2];
  assert.deepEqual(old.halls.map((h) => [h.hall.id, h.booths.length]), [["h1", 2], ["h2", 1]]);
  assert.deepEqual([old.booths, old.soldBooths, old.area, old.soldArea], [3, 1, 40, 30]);
  assert.equal(old.companies, 1);
  assert.deepEqual([old.invoiced, old.paid], [1100, 700]);
  assert.equal(list[1].companies, 1);
});
