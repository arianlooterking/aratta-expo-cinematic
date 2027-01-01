import assert from "node:assert/strict";
import { test } from "node:test";

import { MAX_SPACE_NAME, parseSpaceUse, salesTone, SPACE_USE_KEYS, SPACE_USES, spaceLabel, spaceText, spaceUse, writeSpaceUse } from "../src/lib/portal/space-use.ts";
import { summariseSpace } from "../src/lib/portal/metrics.ts";

test("a space nobody pays for is written and read back the same, in words too", () => {
  for (const key of SPACE_USE_KEYS) {
    assert.deepEqual(parseSpaceUse(writeSpaceUse(key)), { key, group: SPACE_USES[key].group, name: "" });
    assert.deepEqual(parseSpaceUse(writeSpaceUse(key, "  نام   نمونه ")), { key, group: SPACE_USES[key].group, name: "نام نمونه" });
    assert.equal(parseSpaceUse(SPACE_USES[key].fa).key, key);
  }
  assert.equal(parseSpaceUse("ngo: a: b").name, "a: b");
  assert.equal(parseSpaceUse(writeSpaceUse("ngo", "x".repeat(200))).name.length, MAX_SPACE_NAME);
  for (const other of ["", null, undefined, "Zone B", "ردیف اول"]) assert.equal(parseSpaceUse(other), null);
});

test("only a closed booth counts as such a space, so a sold booth never looks free of charge", () => {
  const ngo = { status: "blocked", zone: "ngo: خیریه نمونه" };
  assert.equal(spaceUse(ngo).group, "gift");
  assert.equal(salesTone(ngo), "gift");
  assert.equal(spaceLabel(ngo, "fa"), "خیریه نمونه");
  assert.equal(spaceText(ngo.status && spaceUse(ngo), "en"), "Charity or NGO: خیریه نمونه");
  assert.equal(salesTone({ status: "blocked", zone: "office" }), "own");
  assert.equal(spaceLabel({ status: "blocked", zone: "office" }, "fa"), "ستاد برگزاری نمایشگاه");
  assert.equal(spaceUse({ status: "paid", zone: "ngo" }), null);
  assert.equal(salesTone({ status: "blocked", zone: null }), "blocked");
});

test("such spaces stay out of what is for sale and are counted on their own", () => {
  const s = summariseSpace([
    { id: "1", status: "paid", area_m2: 12, deal_id: "d" },
    { id: "2", status: "available", area_m2: 12, deal_id: null },
    { id: "3", status: "blocked", area_m2: 30, deal_id: null, zone: "office" },
    { id: "4", status: "blocked", area_m2: 9, deal_id: null, zone: "ngo: x" },
    { id: "5", status: "blocked", area_m2: 6, deal_id: null, zone: null },
  ]);
  assert.equal(s.areaTotal, 24);
  assert.equal(s.soldShare, 0.5);
  assert.equal(s.areaFree, 39);
  assert.equal(s.byTone.own, 1);
  assert.equal(s.byTone.gift, 1);
  assert.equal(s.byTone.blocked, 1);
});
