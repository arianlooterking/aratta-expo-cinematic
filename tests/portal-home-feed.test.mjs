import assert from "node:assert/strict";
import { test } from "node:test";

import { CARDS, countOpening, homeFeed, MAX_SHORTCUTS, mixAreas, moveCard, ownAreas, readHomePrefs, readUsage, suggest, usualShortcuts, visibleAreas } from "../src/lib/portal/home-feed.ts";

const now = new Date("2027-01-01T09:00:00Z");
const rights = (over = {}) => ({ role: "member", departments: [], finance: false, website: false, manage: false, ...over });
const ALL = ["equipment", "build", "sales", "finance", "website", "team"];
const order = (over) => ({ id: "o1", booth_id: "b1", deal_id: "d1", item_id: "i1", stage: "requested", quantity: 4, delivered_qty: 0, collected_qty: 0, damaged_qty: 0, delivery_due_at: null, pickup_due_at: null, handled_by: null, ...over });
const booth = (over) => ({ id: "b1", code: "A1", status: "contracted", area_m2: 12, deal_id: "d1", manager_ids: [], zone: null, steps: {}, ...over });
const task = (over) => ({ id: "t1", title: "چاپ کارت", status: "todo", priority: "normal", assignee_id: "s2", due_at: null, ...over });
const facts = (over = {}) => ({
  lang: "fa",
  currency: "IRR",
  phase: "planning",
  startsOn: "2027-02-06",
  booths: [],
  deals: [],
  companies: new Map([["c1", { id: "c1", name_fa: "شرکت نمونه", name_en: null, phone: "0211234567" }]]),
  orders: [],
  items: new Map([["i1", { id: "i1", name_fa: "صندلی", name_en: "Chair", returnable: true, on_hand: 3 }]]),
  problems: [],
  tasks: [],
  invoices: [],
  invoiceBalance: () => 0,
  payments: [],
  newRequests: 0,
  accessRequests: 0,
  ...over,
});
const ids = (f, seen = ALL) => homeFeed(facts(f), seen, now).map((i) => i.id);

test("money and the website stay with the people who may open them", () => {
  assert.deepEqual(visibleAreas(rights()), ["equipment", "build", "sales", "team"]);
  assert.deepEqual(visibleAreas(rights({ finance: true, website: true })), ALL);
  const late = { invoices: [{ id: "v1", company_id: "c1", deal_id: "d1", status: "issued", due_on: "2026-12-20" }], invoiceBalance: () => 500, newRequests: 2 };
  assert.deepEqual(ids(late, visibleAreas(rights())), []);
  assert.deepEqual(ids(late).sort(), ["invoice:v1", "requests"]);
});

test("a person's own sections: what they chose, then their departments, then the team for managers", () => {
  assert.deepEqual(ownAreas(rights({ departments: ["logistics"] }), null), ["equipment"]);
  assert.deepEqual(ownAreas(rights({ departments: ["finance"], finance: true }), null), ["finance"]);
  assert.deepEqual(ownAreas(rights({ departments: ["logistics"] }), ["sales"]), ["sales"]);
  assert.deepEqual(ownAreas(rights(), null), [], "nobody guesses for somebody without a department");
  assert.deepEqual(ownAreas(rights({ manage: true, role: "admin" }), null), ["team"]);
  assert.deepEqual(ownAreas(rights(), ["finance", "sales"]), ["sales"], "choosing a section doesn't open it");
});

test("equipment is one line per booth and direction, when its time has come", () => {
  const base = { booths: [booth()], deals: [{ id: "d1", company_id: "c1", stage: "won" }], orders: [order(), order({ id: "o2", quantity: 2 })] };
  assert.deepEqual(ids(base, ["equipment"]), [], "weeks before the opening nothing has to be carried yet");
  const [item] = homeFeed(facts({ ...base, phase: "build" }), ["equipment"], now);
  assert.equal(item.id, "deliver:b1");
  assert.equal(item.state, "attention");
  assert.match(item.title, /A1.*شرکت نمونه/);
  assert.match(item.hint, /۶ قلم/);
  const begun = homeFeed(facts({ ...base, phase: "build", orders: [order({ delivered_qty: 4, stage: "delivered" }), order({ id: "o2", quantity: 2 })] }), ["equipment"], now);
  assert.ok(begun.some((i) => i.state === "progress" && i.id === "deliver:b1"), "a booth that is half done is in progress");
  const back = homeFeed(facts({ ...base, phase: "strike", orders: [order({ stage: "delivered", delivered_qty: 4 })] }), ["equipment"], now);
  assert.deepEqual(back.map((i) => i.id), ["collect:b1"]);
});

test("a problem goes to the section that can solve it, and can be taken until somebody has it", () => {
  const problem = (over) => ({ id: "p1", booth_id: "b1", deal_id: null, step: "delivery", note: "", raised_at: "2027-01-01T08:00:00Z", resolved_at: null, assignee_id: null, ...over });
  const at = (p) => homeFeed(facts({ booths: [booth()], problems: [p] }), ALL, now).find((i) => i.id === "problem:p1");
  assert.equal(at(problem()).area, "equipment");
  assert.equal(at(problem({ step: "payment" })).area, "finance");
  assert.equal(at(problem({ step: "power" })).area, "build");
  assert.deepEqual(at(problem()).take, { table: "problems", id: "p1" });
  assert.equal(at(problem()).state, "attention");
  assert.equal(at(problem({ assignee_id: "s2" })).state, "progress");
  assert.equal(at(problem({ resolved_at: "2027-01-01T08:30:00Z" })), undefined);
});

test("sales shows calls that are due, not the ones for later or closed deals", () => {
  const deal = (id, over) => ({ id, company_id: "c1", stage: "negotiation", owner_id: null, next_follow_up_at: "2026-12-30T09:00:00Z", ...over });
  const list = homeFeed(facts({ deals: [deal("d1"), deal("d2", { next_follow_up_at: "2027-01-09T09:00:00Z" }), deal("d3", { stage: "lost" })] }), ["sales"], now);
  assert.deepEqual(list.map((i) => i.id), ["follow:d1"]);
  assert.equal(list[0].phone, "0211234567");
  assert.equal(list[0].late, true);
});

test("the team's tasks show what is late, stuck or being done, late first", () => {
  const tasks = [task(), task({ id: "t2", status: "in_progress" }), task({ id: "t3", status: "blocked" }), task({ id: "t4", due_at: "2026-12-30T09:00:00Z" }), task({ id: "t5", status: "done", due_at: "2026-12-30T09:00:00Z" }), task({ id: "t6", assignee_id: null, due_at: "2026-12-30T09:00:00Z" })];
  const list = homeFeed(facts({ tasks }), ["team"], now);
  assert.deepEqual(list.map((i) => i.id), ["task:t4", "task:t3", "task:t2"], "a task nobody has stands under its own heading");
  assert.equal(list.at(-1).state, "progress");
});

test("other sections are shown in turn, each keeping its own order", () => {
  const list = [["finance", 1], ["finance", 2], ["finance", 3], ["sales", 4], ["build", 5], ["sales", 6]].map(([area, id]) => ({ area, id }));
  assert.deepEqual(mixAreas(list).map((i) => i.id), [1, 4, 5, 2, 6, 3]);
  assert.deepEqual(mixAreas([]), []);
});

test("the order, the hidden cards and the shortcuts survive damage and never lose the own tasks", () => {
  const usual = readHomePrefs("");
  assert.deepEqual(usual.order, [...CARDS]);
  assert.deepEqual(readHomePrefs("{broken").order, [...CARDS]);
  const odd = readHomePrefs(JSON.stringify({ order: ["booths", "nothing", "booths"], hidden: ["tasks", "numbers"], areas: ["sales", "x"], shortcuts: ["/map", "https://example.com", "/map", 4] }));
  assert.equal(odd.order[0], "booths");
  assert.equal(odd.order.length, CARDS.length);
  assert.deepEqual(odd.hidden, ["numbers"], "the own tasks can't be hidden");
  assert.deepEqual(odd.areas, ["sales"]);
  assert.deepEqual(odd.shortcuts, ["/map"]);
  const moved = moveCard({ ...usual, hidden: ["section"] }, "others", -1);
  assert.ok(moved.order.indexOf("others") < moved.order.indexOf("tasks"), "a move passes the visible neighbour");
  assert.equal(moveCard(usual, "tasks", -1), usual);
});

test("the first shortcuts fit the work", () => {
  assert.deepEqual(usualShortcuts(["equipment"], rights()).slice(0, 2), ["/handover", "/equipment"]);
  assert.ok(!usualShortcuts(["finance"], rights()).includes("/accounting"), "no link to a page somebody can't open");
  assert.ok(usualShortcuts(["finance"], rights({ finance: true })).includes("/accounting"));
  for (const a of [[], ["sales"], ["build", "equipment"], ["team"]]) {
    const list = usualShortcuts(a, rights());
    assert.equal(list.length, 4, a.join());
    assert.equal(new Set(list).size, 4);
    assert.ok(list.includes("/chat"));
  }
});

test("openings are counted for two weeks and suggest one thing at a time", () => {
  let usage = {};
  for (const day of ["2026-12-10", "2026-12-29", "2026-12-30", "2026-12-31"]) usage = countOpening(usage, "/upcoming", day);
  assert.ok(!usage["2026-12-10"], "older days are forgotten");
  const base = { usage, shortcuts: ["/map"], pages: ["/map", "/upcoming", "/handover"], areas: [], seen: ["equipment", "sales"], declined: {}, today: "2027-01-01" };
  assert.deepEqual(suggest(base), { key: "shortcut:/upcoming", kind: "shortcut", path: "/upcoming", times: 3, replaces: null });
  assert.equal(suggest({ ...base, shortcuts: ["/upcoming"] }), null);
  assert.equal(suggest({ ...base, declined: { "shortcut:/upcoming": "2026-12-31" } }), null, "a no is kept");
  assert.ok(suggest({ ...base, declined: { "shortcut:/upcoming": "2026-11-01" } }), "but not for ever");
  assert.equal(suggest({ ...base, pages: ["/map"] }), null, "never a page somebody may not open");
  for (let i = 0; i < 8; i += 1) usage = countOpening(usage, "/handover", "2027-01-01");
  assert.deepEqual(suggest({ ...base, usage }), { key: "area:equipment", kind: "area", area: "equipment", times: 8 });
  const full = Array.from({ length: MAX_SHORTCUTS }, (_, i) => `/p${i}`);
  assert.equal(suggest({ ...base, shortcuts: full }).replaces, "/p0", "a full row makes room");
  assert.deepEqual(readUsage('{"2027-01-01":{"/map":2,"/x":"no"},"bad":{"/map":1}}'), { "2027-01-01": { "/map": 2 } });
  assert.deepEqual(readUsage("[1]"), {});
});
