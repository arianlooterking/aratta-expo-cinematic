import assert from "node:assert/strict";
import { test } from "node:test";
import { roomInShape, shapePoints } from "../src/lib/portal/geometry.ts";
import { parseHallPlan, planRows, planTotals, polygonArea, savePlanHall } from "../src/lib/portal/hall-plan.ts";

const L = [[0, 0], [8, 0], [8, 3], [3, 3], [3, 6], [0, 6]];
const plan = (over = {}, hall = {}) => ({
  format: "aratta-hall-plan",
  version: 1,
  note: "from the drawing",
  halls: [
    {
      name_fa: " سالن  نمونه ",
      name_en: "Sample hall",
      width_m: 20,
      depth_m: 12,
      booths: [
        { code: "1", x: 0, y: 0, width: 8, depth: 6, outline: L, area_m2: 33.5, open_sides: 2, status: "held", notes: "note" },
        { code: "2", x: 10, y: 0, width: 5, depth: 3 },
      ],
      features: [{ kind: "column", x: 9, y: 9, width: 1, depth: 1 }],
      ...hall,
    },
  ],
  ...over,
});
const read = (p) => parseHallPlan(JSON.stringify(p));
const ids = () => {
  let n = 0;
  return () => `id-${++n}`;
};
const to = { hallId: "h", exhibitionId: "x", order: 0 };

test("a plan file becomes a hall with its booths and columns", () => {
  const r = read(plan());
  assert.ok(r.ok);
  const [hall] = r.plan.halls;
  assert.equal(hall.name_fa, "سالن نمونه");
  assert.deepEqual(planTotals(r.plan.halls), { halls: 1, booths: 2, area: 48.5 });
  const rows = planRows(hall, to, ids());
  const [corner, plain] = rows.booths;
  // The area written on the drawing wins over the drawn one.
  assert.equal(corner.area_m2, 33.5);
  assert.equal(corner.area_is_manual, true);
  assert.equal(corner.status, "held");
  assert.equal(plain.area_m2, 15);
  assert.equal(plain.area_is_manual, false);
  assert.equal(plain.polygon, null);
  assert.equal(plain.status, "available");
  assert.equal(rows.features[0].kind, "column");
  assert.ok([...rows.booths, ...rows.features].every((row) => row.hall_id === "h" && row.exhibition_id === "x"));
  // A bulk insert needs the same columns in every row.
  assert.deepEqual(Object.keys(corner), Object.keys(plain));
});

test("a plan that doesn't fit is refused whole", () => {
  const problem = (p) => {
    const r = read(p);
    return r.ok ? "ok" : r.problem;
  };
  assert.equal(parseHallPlan("{").problem, "not-a-plan");
  assert.equal(parseHallPlan("null").problem, "not-a-plan");
  assert.equal(problem(plan({ format: "x" })), "not-a-plan");
  assert.equal(problem(plan({ halls: [] })), "empty");
  assert.equal(problem(plan({}, { width_m: 0 })), "broken");
  assert.equal(problem(plan({}, { booths: [{ code: "1", x: 18, y: 0, width: 5, depth: 3 }] })), "broken", "outside the hall");
  assert.equal(problem(plan({}, { booths: [{ code: "1", x: 0, y: 0, width: 5, depth: 3 }, { code: "1", x: 6, y: 0, width: 5, depth: 3 }] })), "broken", "same code twice");
  assert.equal(problem(plan({}, { booths: [{ code: "1", x: 0, y: 0, width: 5, depth: 3, outline: [[0, 0], [9, 0], [9, 3], [0, 3]] }] })), "broken", "shape outside its box");
  assert.equal(problem(plan({}, { features: [{ kind: "<script>", x: 0, y: 0, width: 1, depth: 1 }] })), "broken");
  assert.equal(problem(plan({}, { booths: Array.from({ length: 1001 }, (_, i) => ({ code: `${i}`, x: 0, y: 0, width: 1, depth: 1 })) })), "too-many");
});

test("a shape follows its booth when it moves or grows", () => {
  const [hall] = read(plan()).plan.halls;
  const { polygon } = planRows(hall, to, ids()).booths[0];
  assert.deepEqual(shapePoints(polygon, { x: 0, y: 0, width: 8, depth: 6 }).map((p) => p.map((n) => Math.round(n * 100) / 100)), L);
  assert.deepEqual(shapePoints(polygon, { x: 2, y: 1, width: 16, depth: 6 })[1], [18, 1]);
  assert.equal(shapePoints(null, { x: 0, y: 0, width: 1, depth: 1 }), null);
  assert.equal(shapePoints([[0, 0], [2, 0], [1, 1], [0, 1]], { x: 0, y: 0, width: 1, depth: 1 }), null);
});

test("the name of an L-shaped booth goes into its widest part", () => {
  assert.deepEqual(roomInShape(L, { x: 0, y: 0, width: 8, depth: 6 }), { x: 0, y: 0, width: 8, depth: 3 });
  assert.equal(polygonArea(L), 33);
});

test("a hall whose booths don't arrive is taken away again", async () => {
  const [hall] = read(plan()).plan.halls;
  const calls = [];
  const store = (fail) => ({
    insert: async (t, row) => (calls.push(["insert", t]), { ok: true, row }),
    insertMany: async (t, rows) => (calls.push(["many", t, rows.length]), { ok: t !== fail, saved: 0 }),
    remove: async (t, id) => (calls.push(["remove", t, id]), { ok: true }),
  });
  assert.equal(await savePlanHall(store(null), hall, to, ids()), true);
  assert.deepEqual(calls.splice(0), [["insert", "halls"], ["many", "booths", 2], ["many", "hall_features", 1]]);
  assert.equal(await savePlanHall(store("booths"), hall, to, ids()), false);
  assert.deepEqual(calls, [["insert", "halls"], ["many", "booths", 2], ["remove", "halls", "h"]]);
});
