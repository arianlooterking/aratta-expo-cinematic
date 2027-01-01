import assert from "node:assert/strict";
import { test } from "node:test";

import { ARTICLE_KEYS, articleClauses, badgeCount, checkPlan, contractLines, contractNumber, contractTotals, splitPlan, termsAreOwn } from "../src/lib/portal/contract.ts";
import { linesTotal } from "../src/lib/portal/finance.ts";

const booth = (over) => ({ id: "b1", code: "12", area_m2: 36, price_override: null, ...over });
const facts = (over) => ({ lang: "fa", basis: "local", startsOn: "2027-02-06", area: 36, day: (d) => d, num: String, ...over });

test("a booth costs its area times the rate, or the sum agreed for it", () => {
  const lines = contractLines([booth(), booth({ id: "b2", code: "13", price_override: 900_000_000 })], 45_000_000, "local");
  assert.deepEqual(lines.map((l) => [l.code, l.rate, l.amount]), [["12", 45_000_000, 1_620_000_000], ["13", null, 900_000_000]]);
  // The agreed sum is in rial, so a euro contract goes by area.
  assert.equal(contractLines([booth({ price_override: 900_000_000 })], 150, "foreign")[0].amount, 5400);
});

test("the contract and the invoice for the same booth come to the same amount", () => {
  const t = contractTotals(contractLines([booth({ area_m2: 18.35 })], 45_000_000, "local"), 1_000_000, 0.1);
  assert.deepEqual(t, linesTotal([{ quantity: 18.35, unit_price: 45_000_000, discount: 1_000_000 }], 0.1));
  // A discount never takes the price below zero.
  assert.equal(contractTotals(contractLines([booth()], 10, "local"), 1e12, 0.1).total, 0);
});

test("the contract number follows the exhibition and its booths", () => {
  assert.equal(contractNumber("jimex-1405", ["12"]), "JIMEX-1405-12");
  assert.equal(contractNumber("jimex-1405", ["1", "2", "3", "4", "5"]), "JIMEX-1405-1-2-3+2");
});

test("instalments have to add up, each with a day", () => {
  const plan = splitPlan(1_000, 3, "2027-01-05");
  assert.deepEqual(plan.map((p) => [p.amount, p.due]), [[333, "2027-01-05"], [333, "2027-02-04"], [334, "2027-03-06"]]);
  assert.equal(checkPlan(plan, 1_000).ok, true);
  // Jiroft opens in 36 days: three parts are all due by then.
  assert.deepEqual(splitPlan(900, 3, "2027-01-01", "2027-02-06").map((p) => p.due), ["2027-01-01", "2027-01-19", "2027-02-06"]);
  // After the opening there is nothing to squeeze into.
  assert.equal(splitPlan(900, 2, "2027-03-01", "2027-02-06")[1].due, "2027-03-31");
  assert.deepEqual([checkPlan(plan, 1_200).ok, checkPlan(plan, 1_200).left], [false, 200]);
  assert.equal(checkPlan([{ ...plan[0], amount: 1_000, due: null }], 1_000).ok, false);
  assert.equal(checkPlan([], 0).ok, false);
});

test("the days in the articles are counted back from the opening", () => {
  assert.match(articleClauses("withdrawal", facts())[0], /2027-01-07/);
  assert.match(articleClauses("build", facts())[0], /2027-01-17/);
  assert.doesNotMatch(articleClauses("build", facts({ startsOn: null }))[0], /undefined|null|Invalid/);
});

test("two badges for every full 15 square metres", () => {
  assert.deepEqual([14, 15, 36, 60].map(badgeCount), [0, 2, 4, 8]);
});

test("every article says as much in English as in Persian", () => {
  for (const basis of ["local", "foreign"])
    for (const key of ARTICLE_KEYS) assert.equal(articleClauses(key, facts({ basis })).length, articleClauses(key, facts({ basis, lang: "en" })).length, key);
});

test("only Jiroft 1405 is covered by the form the articles come from", () => {
  assert.equal(termsAreOwn("jimex-1405"), true);
  assert.equal(termsAreOwn("kimex-11"), false);
});
