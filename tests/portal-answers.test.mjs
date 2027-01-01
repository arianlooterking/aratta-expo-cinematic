import assert from "node:assert/strict";
import { test } from "node:test";

import { answer, QUESTIONS } from "../src/lib/portal/answers.ts";

const now = new Date("2026-12-31T08:00:00Z");
const order = (over) => ({ id: "o", booth_id: "b1", item_id: "i1", stage: "requested", quantity: 4, delivered_qty: 0, collected_qty: 0, damaged_qty: 0, delivery_due_at: null, pickup_due_at: null, ...over });
const facts = (over = {}) => ({
  lang: "fa",
  currency: "IRR",
  halls: [{ id: "h1", name_fa: "سالن الف", name_en: "Hall A" }],
  booths: [
    { id: "b1", hall_id: "h1", code: "A10", status: "paid", area_m2: 30, deal_id: "d1" },
    { id: "b2", hall_id: "h1", code: "A2", status: "reserved", area_m2: 12, deal_id: "d2" },
    { id: "b3", hall_id: "h1", code: "A3", status: "available", area_m2: 9, deal_id: null },
  ],
  deals: [
    { id: "d1", company_id: "c1", stage: "won", next_follow_up_at: null },
    { id: "d2", company_id: "c2", stage: "negotiation", next_follow_up_at: "2026-12-30T09:00:00Z" },
    { id: "d3", company_id: "c2", stage: "lead", next_follow_up_at: "2027-01-09T09:00:00Z" },
  ],
  companies: [
    { id: "c1", name_fa: "شرکت نمونه یک", name_en: "Sample One" },
    { id: "c2", name_fa: "شرکت نمونه دو", name_en: null },
  ],
  orders: [order(), order({ id: "o2", item_id: "i2", quantity: 1, stage: "delivered", delivered_qty: 1 }), order({ id: "o3", quantity: 9, stage: "cancelled" })],
  items: [
    { id: "i1", name_fa: "صندلی", name_en: "Chair", returnable: true, on_hand: 3, archived_at: null },
    { id: "i2", name_fa: "میز", name_en: "Table", returnable: true, on_hand: 5, archived_at: null },
  ],
  problems: [{ id: "p1", booth_id: "b1", deal_id: null, note: "برق ندارد", raised_at: "2026-12-30T08:00:00Z", resolved_at: null }, { id: "p2", booth_id: "b2", deal_id: null, note: "", raised_at: "2026-12-29T08:00:00Z", resolved_at: "2026-12-29T09:00:00Z" }],
  balances: new Map([
    ["d1", { invoiced: 100, paid: 100, balance: 0 }],
    ["d2", { invoiced: 500, paid: 200, balance: 300 }],
  ]),
  stock: new Map([
    ["i1", { waiting: 4, out: 0, free: -1, state: "short" }],
    ["i2", { waiting: 0, out: 1, free: 4, state: "ok" }],
  ]),
  ...over,
});
const ids = (key, over) => answer(key, facts(over), now).rows.map((r) => r.key);

test("each question finds exactly the rows it asks about", () => {
  assert.deepEqual(ids("unpaid"), ["d2"]);
  assert.deepEqual(ids("deliver"), ["b1"]);
  assert.deepEqual(ids("collect"), ["b1"]);
  assert.deepEqual(ids("free"), ["b3"]);
  assert.deepEqual(ids("no_list"), ["b2"]);
  assert.deepEqual(ids("followups"), ["d2"]);
  assert.deepEqual(ids("companies").sort(), ["d1", "d2"]);
  assert.deepEqual(ids("problems"), ["p1"]);
  assert.deepEqual(ids("short"), ["i1"]);
});

test("delivery counts pieces, names them, and puts the soonest booth first", () => {
  const { summary, rows } = answer("deliver", facts({ orders: [order(), order({ id: "o4", booth_id: "b2", quantity: 2, delivery_due_at: "2027-02-05T06:00:00Z" })] }), now);
  assert.match(summary, /^۶ عدد در ۲ غرفه/);
  assert.deepEqual(rows.map((r) => r.key), ["b2", "b1"]);
  assert.match(rows[1].hint, /۴ صندلی/);
  assert.equal(rows[1].value, "");
  assert.ok(rows[0].value);
});

test("every question has an answer in both languages, also when there is nothing", () => {
  const empty = { booths: [], deals: [], companies: [], orders: [], items: [], problems: [], balances: new Map(), stock: new Map() };
  for (const lang of ["fa", "en"]) {
    for (const q of QUESTIONS) {
      assert.ok(q[lang]);
      const full = answer(q.key, facts({ lang }), now);
      assert.ok(full.summary && full.rows.every((r) => r.title && r.path.startsWith("/")), `${q.key} ${lang}`);
      const none = answer(q.key, facts({ ...empty, lang }), now);
      assert.ok(none.summary, q.key);
      assert.equal(none.rows.length, 0, q.key);
    }
  }
});

test("the spaces nobody pays for: our own first, then the gifts, with their area", () => {
  const booths = [
    { id: "b1", hall_id: "h1", code: "A1", status: "blocked", zone: "ngo: خیریه نمونه", area_m2: 9, deal_id: null },
    { id: "b2", hall_id: "h1", code: "A2", status: "blocked", zone: "office", area_m2: 30, deal_id: null },
    { id: "b3", hall_id: "h1", code: "A3", status: "blocked", zone: null, area_m2: 50, deal_id: null },
    { id: "b4", hall_id: "h1", code: "A4", status: "paid", zone: "office", area_m2: 50, deal_id: "d1" },
  ];
  const a = answer("given", facts({ booths }), now);
  assert.match(a.summary, /۱ فضای خودمان و ۱ غرفه رایگان/);
  assert.match(a.summary, /۳۹/);
  assert.equal(JSON.stringify(a).includes("A3"), false, "a booth that is simply closed isn't given to anyone");
  assert.equal(JSON.stringify(a).includes("A4"), false);
  assert.ok(JSON.stringify(a).includes("خیریه نمونه"));
});
