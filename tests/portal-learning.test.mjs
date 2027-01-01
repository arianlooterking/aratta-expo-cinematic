import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

import { goodWeeks, kept, levelOf, LEVELS, monthly, movedOwnDeadlines, points, promised, RATE_NEEDS, WORK_BADGES, workBadges, workRecord } from "../src/lib/portal/achievements.ts";
import { DEMO_STAFF_ID, demoSeed } from "../src/lib/portal/demo-seed.ts";
import { DemoStore } from "../src/lib/portal/demo-store.ts";
import { afterFinish, answerOrder, joinProgress, learningTotals, lessonAt, lessonsFor, nextLesson, parseProgress, progressFromRows, rightsOf, sectionStates, starsOf, starsPossible } from "../src/lib/portal/learning.ts";
import { LESSONS, SECTION_ORDER, SECTIONS } from "../src/lib/portal/lessons.ts";
import { CHECK_TABLES, checkDone, practiceSeed, practiceUser } from "../src/lib/portal/practice.ts";

const MANAGER = { edit: true, manage: true, finance: true };
const MEMBER = { edit: true, manage: false, finance: false };
const SALES = { edit: true, manage: false, finance: true };
const VIEWER = { edit: false, manage: false, finance: false };
const NOW = Date.parse("2027-01-01T12:00:00Z");
const DAY = 86_400_000;
const ago = (days) => new Date(NOW - days * DAY).toISOString();

async function sources(dir) {
  const root = new URL(dir, import.meta.url);
  const files = (await readdir(root, { recursive: true })).filter((f) => f.endsWith(".tsx"));
  return (await Promise.all(files.map((f) => readFile(new URL(f, root), "utf8")))).join("\n");
}

/* -------------------------------------------------------------- Lessons */

test("every lesson is complete in both languages and its questions have one right answer", () => {
  assert.equal(new Set(LESSONS.map((l) => l.key)).size, LESSONS.length);
  const both = (t, where) => {
    assert.ok(t?.fa?.trim(), `${where}: Persian is missing`);
    assert.ok(t?.en?.trim(), `${where}: English is missing`);
    assert.match(t.fa, /[\u0600-\u06ff]/, `${where}: Persian text`);
    assert.doesNotMatch(t.en, /[\u0600-\u06ff]/, `${where}: English text`);
    // The portal writes words apart with a plain space.
    assert.doesNotMatch(t.fa, /\u200c/, `${where}: no half space`);
  };
  for (const l of LESSONS) {
    both(l.title, l.key);
    both(l.gain, l.key);
    assert.ok(SECTION_ORDER.includes(l.section), l.key);
    assert.ok(l.steps.length >= 2 && l.steps.length <= 6, `${l.key}: short enough to finish`);
    for (const s of l.steps) {
      both(s.title, l.key);
      both(s.body, l.key);
    }
    assert.equal(l.quiz.length, 2, l.key);
    for (const q of l.quiz) {
      both(q.ask, l.key);
      both(q.why, l.key);
      for (const o of q.options) both(o, l.key);
      assert.ok(q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, l.key);
      assert.equal(new Set(q.options.map((o) => o.fa)).size, q.options.length, `${l.key}: no answer twice`);
    }
    // The bar above a practice has room for two steps.
    if (l.practice) {
      both(l.practice.title, l.key);
      assert.ok(l.practice.steps.length >= 1 && l.practice.steps.length <= 2, l.key);
      for (const s of l.practice.steps) {
        both(s.text, l.key);
        assert.ok(CHECK_TABLES[s.check], `${l.key}: ${s.check}`);
      }
    }
  }
  for (const s of SECTION_ORDER) {
    both(SECTIONS[s].title, s);
    both(SECTIONS[s].badge, s);
    assert.ok(LESSONS.some((l) => l.section === s), `${s} has lessons`);
  }
});

test("a lesson points at things that exist: its pages and every spot it lights up", async () => {
  const code = (await sources("../src/components/portal/")) + (await sources("../src/components/native/"));
  for (const l of LESSONS) {
    for (const s of l.steps) {
      if (s.target) assert.ok(code.includes(`data-tour="${s.target}"`) || code.includes(`tour: "${s.target}"`) || code.includes(`"${s.target}"`), `${l.key}: nothing carries "${s.target}"`);
    }
    for (const route of [l.route, l.practice?.route].filter((r) => r !== undefined)) {
      const path = route.split("?")[0] + (route === l.route && l.record && l.record !== "booth" ? "/[id]" : "");
      await assert.doesNotReject(readFile(new URL(`../src/app/[lang]/staff/(portal)${path}/page.tsx`, import.meta.url)), `${l.key}: ${route}`);
    }
  }
});

test("each person gets the lessons of their own work", () => {
  const keys = (can) => lessonsFor(can).map((l) => l.key);
  assert.ok(keys(MEMBER).includes("mywork") && !keys(MEMBER).includes("accounting") && !keys(MEMBER).includes("team"));
  assert.ok(keys(SALES).includes("accounting") && !keys(SALES).includes("record"));
  assert.ok(keys(MANAGER).includes("mywork") && keys(MANAGER).includes("team") && keys(MANAGER).includes("record"));
  assert.deepEqual(rightsOf({ role: "member", departments: ["sales"] }), SALES);
  assert.deepEqual(rightsOf({ role: "member", departments: [] }), MEMBER);
  assert.deepEqual(rightsOf({ role: "viewer", departments: ["finance"] }), VIEWER);
  assert.deepEqual(rightsOf({ role: "admin", departments: [] }), MANAGER);
});

test("the address tells which lesson belongs to the page, and never one the person may not open", () => {
  const at = (path, query = "", can = MANAGER) => lessonAt(path, new URLSearchParams(query), can);
  assert.equal(at("", ""), "mywork");
  assert.equal(at("", "view=overview"), "overview");
  assert.equal(at("", "view=overview", MEMBER), null);
  assert.equal(at("", "", MEMBER), "mywork");
  assert.equal(at("/map", "booth=1"), "booth");
  assert.equal(at("/map/", ""), "map");
  assert.equal(at("/crm/4b0c"), "company");
  assert.equal(at("/crm/pipeline"), "pipeline");
  assert.equal(at("/accounting", "tab=costs"), "books");
  assert.equal(at("/accounting/invoices/1"), "invoice");
  assert.equal(at("/accounting/invoices/new"), null);
  assert.equal(at("/accounting", "", MEMBER), null);
  assert.equal(at("/learn", "tab=team"), "record");
  assert.equal(at("/learn", "tab=team", MEMBER), null);
  assert.equal(at("/settings"), null);
});

/* ------------------------------------------------------- Stars and badges */

test("stars, sections and the next lesson follow what was finished", () => {
  const tasks = LESSONS.find((l) => l.key === "tasks");
  assert.equal(starsPossible(tasks, MEMBER), 3);
  assert.equal(starsPossible(tasks, VIEWER), 2, "someone who only looks has nothing to practise");
  assert.equal(starsOf(tasks, { tours: 4, quizzes: 1, practices: 0 }, MEMBER), 2);
  assert.equal(nextLesson({}, MEMBER).key, "welcome");

  let progress = {};
  const first = lessonsFor(MEMBER).filter((l) => l.section === "start");
  first.forEach((l, i) => {
    const r = afterFinish(progress, l.key, "quizzes", MEMBER);
    progress = r.progress;
    assert.equal(r.newStar, true);
    assert.equal(r.badge, i === first.length - 1 ? "silver" : null, l.key);
  });
  assert.equal(afterFinish(progress, "welcome", "quizzes", MEMBER).newStar, false, "a repeat gives no second star");
  assert.equal(nextLesson(progress, MEMBER).section, "ops");
  assert.equal(nextLesson(progress, MEMBER, "crm").section, "sales", "stays in the section of the last lesson");

  let gold = null;
  for (const l of first) {
    progress = afterFinish(progress, l.key, "tours", MEMBER).progress;
    if (l.practice) progress = afterFinish(progress, l.key, "practices", MEMBER).progress;
  }
  gold = sectionStates(progress, MEMBER).find((s) => s.section === "start");
  assert.equal(gold.gold, true);
  assert.equal(gold.stars, gold.possible);

  const all = Object.fromEntries(lessonsFor(MEMBER).map((l) => [l.key, { tours: 1, quizzes: 3, practices: 1 }]));
  assert.equal(nextLesson(all, MEMBER), null);
  assert.equal(learningTotals(all, MEMBER).repeats, 2 * lessonsFor(MEMBER).length);
});

test("progress from two devices is joined and broken storage is ignored", () => {
  const a = { tasks: { tours: 2, quizzes: 0, practices: 1 } };
  const b = { tasks: { tours: 1, quizzes: 3, practices: 0 }, map: { tours: 1, quizzes: 0, practices: 0 } };
  assert.deepEqual(joinProgress(a, b), { tasks: { tours: 2, quizzes: 3, practices: 1 }, map: { tours: 1, quizzes: 0, practices: 0 } });
  assert.deepEqual(parseProgress("not json"), {});
  assert.deepEqual(parseProgress("null"), {});
  assert.deepEqual(parseProgress('{"tasks":{"tours":-4,"quizzes":"9","practices":1.5},"gone":{"tours":1}}'), { tasks: { tours: 0, quizzes: 0, practices: 0 } });
  assert.deepEqual(progressFromRows([{ lesson: "gone", tours: 1, quizzes: 1, practices: 1 }]), {});
});

test("answers change places when a lesson is repeated, and none is lost", () => {
  const seen = new Set();
  for (let seed = 0; seed < 6; seed += 1) {
    const order = answerOrder(3, seed);
    assert.deepEqual([...order].sort(), [0, 1, 2]);
    seen.add(order.join());
  }
  assert.ok(seen.size >= 4);
});

/* -------------------------------------------------------------- Practice */

test("nothing is ticked at the start of a practice, and doing each step ticks it", async () => {
  const user = practiceUser({ id: "real", email: "a@example.com", name: "Sara", role: "member", departments: ["sales"] });
  assert.equal(user.id, DEMO_STAFF_ID);
  const seed = practiceSeed(user, { avatar_url: null, job_title: "Sales" })();
  assert.equal(seed.staff_members.find((s) => s.id === DEMO_STAFF_ID).display_name, "Sara");
  assert.equal(seed.recognitions.length + seed.learning_progress.length, 0);

  const before = (check) => seed[CHECK_TABLES[check]];
  for (const check of Object.keys(CHECK_TABLES)) assert.equal(checkDone(check, before(check), before(check)), false, `${check} starts open`);

  const change = (check, test, patch) => {
    const rows = before(check);
    const i = rows.findIndex(test);
    assert.ok(i >= 0, `${check}: the sample has nothing to do it with`);
    return rows.map((r, n) => (n === i ? { ...r, ...patch } : r));
  };
  const at = new Date().toISOString();
  const me = DEMO_STAFF_ID;
  const mine = (t) => t.assignee_id === me && t.status === "todo";
  const done = {
    "task-started": change("task-started", mine, { status: "in_progress" }),
    "own-task-done": change("own-task-done", mine, { status: "done", completed_at: at }),
    "task-made": [...before("task-made"), { id: "n", created_by: me, assignee_id: me, status: "todo" }],
    "task-given": [...before("task-given"), { id: "n", created_by: me, assignee_id: "other", due_at: at, status: "todo" }],
    "message-sent": [...before("message-sent"), { id: "n", author_id: me, body: "hi" }],
    "booth-given": change("booth-given", (b) => b.status === "available", { status: "reserved", deal_id: "d" }),
    "booth-contracted": change("booth-contracted", (b) => b.status === "reserved", { status: "contracted" }),
    "item-delivered": change("item-delivered", (o) => o.delivered_qty < o.quantity, { delivered_qty: 1_000 }),
    "item-made": [...before("item-made"), { id: "n" }],
    "stock-changed": change("stock-changed", () => true, { on_hand: 123_456 }),
    "problem-raised": [...before("problem-raised"), { id: "n", raised_by: me }],
    "problem-solved": change("problem-solved", (p) => !p.resolved_at, { resolved_at: at, resolved_by: me }),
    "company-made": [...before("company-made"), { id: "n" }],
    "invoice-made": [...before("invoice-made"), { id: "n", status: "draft" }],
    "invoice-issued": [...before("invoice-issued"), { id: "n", status: "issued" }],
    "cost-added": [...before("cost-added"), { id: "n" }],
  };
  for (const [check, rows] of Object.entries(done)) assert.equal(checkDone(check, before(check), rows), true, check);
});

test("a practice leaves nothing behind", async () => {
  const kept = new Map();
  globalThis.window = { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) }, addEventListener() {}, removeEventListener() {} };
  globalThis.localStorage = globalThis.window.localStorage;
  try {
    const store = new DemoStore(demoSeed, { keep: false });
    const res = await store.insert("companies", { id: "practice-company", name_fa: "نمونه", name_en: null });
    assert.equal(res.ok, true);
    assert.equal(kept.size, 0);
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});

/* ----------------------------------------------------------- Work record */

const task = (extra) => ({ id: Math.random().toString(36), status: "done", assignee_id: "me", created_by: "boss", due_at: ago(5), completed_at: ago(6), created_at: ago(9), ...extra });
const NONE = { tasks: [], activities: [], deals: [], orders: [], problems: [] };

test("keeping a promise counts only tasks given by someone else, with a deadline that has come", () => {
  assert.equal(promised(task({}), "me"), true);
  assert.equal(promised(task({ created_by: "me" }), "me"), false, "their own list is theirs");
  assert.equal(promised(task({ due_at: null }), "me"), false);
  assert.equal(promised(task({ status: "cancelled" }), "me"), false);
  assert.equal(kept(task({ due_at: ago(5), completed_at: new Date(Date.parse(ago(5)) + 60_000).toISOString() }), NOW), "on-time", "any hour of the day it was due");
  assert.equal(kept(task({ completed_at: ago(3) }), NOW), "late");
  assert.equal(kept(task({ status: "todo", completed_at: null }), NOW), "late");
  assert.equal(kept(task({ status: "todo", completed_at: null, due_at: new Date(NOW + 3 * DAY).toISOString() }), NOW), null);
});

test("no percentage from a handful of tasks", () => {
  const four = { ...NONE, tasks: Array.from({ length: RATE_NEEDS - 1 }, () => task({})) };
  assert.equal(workRecord("me", four, NOW).rate, null);
  const five = { ...NONE, tasks: [...four.tasks, task({ completed_at: ago(2) })] };
  const r = workRecord("me", five, NOW);
  assert.deepEqual([r.onTime, r.late, r.rate, r.early], [4, 1, 0.8, 4]);
  assert.equal(workRecord("someone", five, NOW).done, 0);
});

test("work loaded from the old workbook is nobody's achievement", () => {
  const rows = {
    ...NONE,
    activities: [
      { author_id: "me", kind: "call", occurred_at: ago(1), import_key: null },
      { author_id: "me", kind: "call", occurred_at: ago(1), import_key: "xlsx-1" },
      { author_id: "me", kind: "system", occurred_at: ago(1), import_key: null },
    ],
    deals: [
      { owner_id: "me", stage: "won", won_at: ago(1), created_at: ago(1), import_key: "xlsx-1" },
      { owner_id: "me", stage: "won", won_at: ago(1), created_at: ago(20), import_key: "xlsx-2" },
      { owner_id: "me", stage: "won", won_at: ago(1), created_at: ago(1), import_key: null },
    ],
    orders: [
      { delivered_by: ["me", "x"], collected_by: [], delivered_at: ago(1), collected_at: null, import_key: null },
      { delivered_by: ["me"], collected_by: ["me"], delivered_at: ago(1), collected_at: ago(1), import_key: "xlsx-1" },
    ],
  };
  const r = workRecord("me", rows, NOW);
  // A company loaded from the workbook and won later in the portal does count.
  assert.deepEqual([r.calls, r.won, r.delivered, r.collected], [1, 2, 1, 0]);
});

test("a period counts only what happened in it", () => {
  const rows = { ...NONE, tasks: [task({}), task({ due_at: ago(60), completed_at: ago(61), created_at: ago(70) })], problems: [{ raised_by: "me", raised_at: ago(50), resolved_by: "me", resolved_at: ago(49) }] };
  assert.equal(workRecord("me", rows, NOW, "month").done, 1);
  assert.equal(workRecord("me", rows, NOW, "quarter").done, 2);
  assert.equal(workRecord("me", rows, NOW, "month").solved, 0);
  assert.equal(workRecord("me", rows, NOW, "quarter").hoursToSolve, 24);
});

test("weeks without delay end at the first late one and skip weeks without a deadline", () => {
  const tasks = [task({ due_at: ago(2), completed_at: ago(2) }), task({ due_at: ago(16), completed_at: ago(17) }), task({ due_at: ago(30), completed_at: ago(20) }), task({ due_at: ago(37), completed_at: ago(38) })];
  assert.equal(goodWeeks("me", tasks, NOW), 2);
  assert.equal(goodWeeks("me", [], NOW), 0);
  const months = monthly("me", tasks, NOW, ["2026-11", "2026-12"], (at) => new Date(at).toISOString().slice(0, 7));
  assert.deepEqual(months, [
    { month: "2026-11", onTime: 1, late: 0 },
    { month: "2026-12", onTime: 2, late: 1 },
  ]);
});

test("badges climb from bronze to gold and levels never fall back", () => {
  for (const b of WORK_BADGES) assert.ok(b.steps[0] < b.steps[1] && b.steps[1] < b.steps[2], b.key);
  const r = { ...workRecord("me", NONE, NOW), onTime: 25, done: 9, solved: 40 };
  const of = (key) => workBadges(r, 0).find((b) => b.key === key);
  assert.deepEqual([of("reliable").tier, of("reliable").next], ["silver", 100]);
  assert.deepEqual([of("finisher").tier, of("finisher").next], [null, 10]);
  assert.deepEqual([of("solver").tier, of("solver").next], ["gold", null]);
  assert.equal(levelOf(0).level, 0);
  assert.equal(levelOf(LEVELS[2]).level, 2);
  assert.deepEqual([levelOf(99_999).level, levelOf(99_999).next, levelOf(99_999).share], [LEVELS.length - 1, null, 1]);
  assert.ok(points(3, r, 1) > points(3, r, 0));
});

test("moving the deadline of a task someone else gave is noticed", () => {
  const given = task({ id: "a" });
  const own = task({ id: "b", created_by: "me" });
  const tasks = new Map([given, own].map((t) => [t.id, t]));
  const entry = (row_id, from, to, extra = {}) => ({ actor_id: "me", row_id, action: "update", occurred_at: ago(3), changes: { due_at: { from, to } }, ...extra });
  const count = (...entries) => movedOwnDeadlines("me", entries, tasks, NOW - 30 * DAY);
  assert.equal(count(entry("a", ago(4), ago(1))), 1);
  assert.equal(count(entry("a", ago(4), null)), 1, "taking it away counts too");
  assert.equal(count(entry("a", ago(1), ago(4))), 0, "earlier is fine");
  assert.equal(count(entry("a", null, ago(4))), 0, "setting a first deadline is fine");
  assert.equal(count(entry("b", ago(4), ago(1))), 0, "their own task is theirs");
  assert.equal(count(entry("a", ago(4), ago(1), { actor_id: "boss" })), 0);
  assert.equal(count(entry("a", ago(4), ago(1), { occurred_at: ago(90) })), 0);
});
