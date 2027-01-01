import assert from "node:assert/strict";
import { test } from "node:test";

import { sortByName } from "../src/lib/portal/name-order.ts";

const sort = (names) => sortByName(names, (n) => n);

test("Persian names come first, Latin ones after them", () => {
  assert.deepEqual(sort(["Henan", "پارس", "3m", "آب نیرو", "گل گهر"]), ["آب نیرو", "پارس", "گل گهر", "3m", "Henan"]);
});

test("brackets and quotation marks do not lift a name to the top", () => {
  assert.deepEqual(sort(["(Wuzhou) Transformer", "«کرمان» صنعت", "Henan", "آبان"]), ["آبان", "«کرمان» صنعت", "Henan", "(Wuzhou) Transformer"]);
});

test("a Persian name that begins with a number stays with the Persian ones, in number order", () => {
  assert.deepEqual(sort(["Alfa", "۱۰ ستاره", "۲ ستاره", "بهار"]), ["۲ ستاره", "۱۰ ستاره", "بهار", "Alfa"]);
});

test("names are filed word by word, with a half space counting as a space", () => {
  assert.deepEqual(sort(["آبتین", "آباد گران", "آب نیرو", "آب\u200cثمین"]), ["آب\u200cثمین", "آب نیرو", "آباد گران", "آبتین"]);
});

test("the list itself is left as it was", () => {
  const names = ["ب", "الف"];
  sort(names);
  assert.deepEqual(names, ["ب", "الف"]);
});
