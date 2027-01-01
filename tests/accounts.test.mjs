import assert from "node:assert/strict";
import { test } from "node:test";

import { chequeGroup, chequeSummary, costsByCategory, isBounced, lastPersianMonths, monthlyReceipts, persianMonthKey, profitSummary, statement } from "../src/lib/portal/accounts.ts";
import { BACKUP_TABLES, collectBackup } from "../src/lib/portal/backup.ts";

const pay = (over) => ({ id: over.id ?? Math.random().toString(36), company_id: "c1", invoice_id: null, deal_id: null, amount: 100, paid_on: "2026-12-31", method: "bank_transfer", reference: null, voided_at: null, void_reason: null, ...over });

test("Persian months: 31 December 2026 is Dey 1405, and the last six go back to Mordad", () => {
  assert.equal(persianMonthKey("2026-12-31"), "1405-10");
  assert.equal(persianMonthKey("2027-03-21"), "1406-01");
  assert.deepEqual(lastPersianMonths("2026-12-31", 6), ["1405-05", "1405-06", "1405-07", "1405-08", "1405-09", "1405-10"]);
});

test("a cheque is grouped by its due day; a voided one only counts when it bounced", () => {
  const today = "2026-12-31";
  assert.equal(chequeGroup(pay({ paid_on: "2026-12-20" }), today), "overdue");
  assert.equal(chequeGroup(pay({ paid_on: "2026-12-01" }), today), "cleared");
  assert.equal(chequeGroup(pay({ paid_on: "2027-01-05" }), today), "week");
  assert.equal(chequeGroup(pay({ paid_on: "2027-01-25" }), today), "month");
  assert.equal(chequeGroup(pay({ paid_on: "2027-03-01" }), today), "later");
  assert.equal(chequeGroup(pay({ voided_at: "x", void_reason: "چک برگشتی" }), today), "bounced");
  assert.equal(chequeGroup(pay({ voided_at: "x", void_reason: "تکراری" }), today), null);
  assert.equal(isBounced({ voided_at: "x", void_reason: "Cheque bounced" }), true);
  const s = chequeSummary([pay({ method: "cheque", paid_on: "2027-01-02", amount: 5 }), pay({ method: "cheque", paid_on: "2027-02-20", amount: 7 }), pay({ paid_on: "2027-01-02", amount: 99 })], today);
  assert.equal(s.ahead, 12);
  assert.equal(s.week, 5);
});

test("monthly receipts leave out voided payments and cheques not yet due", () => {
  const rows = monthlyReceipts([pay({ paid_on: "2026-12-25", amount: 10 }), pay({ paid_on: "2026-11-25", amount: 3 }), pay({ paid_on: "2027-01-10", amount: 50 }), pay({ paid_on: "2026-12-26", amount: 9, voided_at: "x", void_reason: "y" })], "2026-12-31", 3);
  assert.deepEqual(rows.map((r) => [r.key, r.amount]), [["1405-08", 0], ["1405-09", 3], ["1405-10", 10]]);
});

test("a statement runs oldest first, invoice before a payment on the same day", () => {
  const invoices = [
    { id: "i1", company_id: "c1", status: "issued", number: "1", kind: "proforma", issued_on: "2026-12-01", created_at: "2026-12-01" },
    { id: "i2", company_id: "c1", status: "draft", number: null, kind: "proforma", issued_on: null, created_at: "2026-12-02" },
    { id: "i3", company_id: "c2", status: "issued", number: "3", kind: "proforma", issued_on: "2026-12-01", created_at: "2026-12-01" },
  ];
  const totals = new Map([["i1", { subtotal: 1000, vat: 100, total: 1100, balance: 0 }], ["i3", { subtotal: 1, vat: 0, total: 1, balance: 1 }]]);
  const s = statement("c1", invoices, totals, [pay({ paid_on: "2026-12-01", amount: 600 }), pay({ paid_on: "2026-12-10", amount: 200 }), pay({ company_id: "c2", amount: 1 })]);
  assert.deepEqual(s.rows.map((r) => [r.kind, r.balance]), [["invoice", 1100], ["payment", 500], ["payment", 300]]);
  assert.equal(s.balance, 300);
});

test("profit counts sales without VAT and keeps cash apart from profit", () => {
  const totals = new Map([["a", { subtotal: 1000, vat: 100, total: 1100, balance: 0 }], ["b", { subtotal: 500, vat: 50, total: 550, balance: 550 }]]);
  const p = profitSummary([{ id: "a", status: "registered" }, { id: "b", status: "draft" }], totals, [pay({ amount: 800 })], [{ category: "venue", amount: 300, paid: true }, { category: "build", amount: 200, paid: false }], "2026-12-31");
  assert.equal(p.sales, 1000);
  assert.equal(p.vat, 100);
  assert.equal(p.profit, 500);
  assert.equal(p.cash, 500);
  assert.equal(p.unpaidCosts, 200);
  assert.deepEqual(costsByCategory([{ category: "venue", amount: 300, paid: true }, { category: "build", amount: 100, paid: true }]).map((c) => [c.category, c.share]), [["venue", 0.75], ["build", 0.25]]);
});

test("a backup is still whole while the database has no costs table yet", async () => {
  assert.ok(BACKUP_TABLES.includes("expenses"));
  const report = await collectBackup(async (t) => {
    if (t === "expenses") throw new Error("could not find the table");
    return [];
  });
  assert.deepEqual(report.missing, []);
  const broken = await collectBackup(async (t) => {
    if (t === "payments") throw new Error("boom");
    return [];
  });
  assert.deepEqual(broken.missing, ["payments"]);
});
