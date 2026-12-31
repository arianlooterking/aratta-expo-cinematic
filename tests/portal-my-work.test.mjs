import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { needsWelcome } from "../src/lib/platform/welcome.ts";
import { DEMO_STAFF_ID, demoSeed } from "../src/lib/portal/demo-seed.ts";
import { DemoStore } from "../src/lib/portal/demo-store.ts";
import { byNeed, freeTasks, myWork } from "../src/lib/portal/my-work.ts";
import { collectionKey } from "../src/lib/portal/store.ts";
import { taskIdeas } from "../src/lib/portal/task-ideas.ts";
import { isGoogleMail } from "../src/lib/portal/team.ts";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const NOW = new Date("2026-12-31T09:00:00Z");
const task = (id, extra = {}) => ({ id, status: "todo", priority: "normal", assignee_id: "me", due_at: null, completed_at: null, updated_at: "2026-12-30T09:00:00Z", ...extra });

test("only a colleague let in beforehand introduces themselves, once", () => {
  const sara = { role: "member", display_name: "Sara", phone: "09120000000" };
  assert.equal(needsWelcome(sara), false);
  assert.equal(needsWelcome({ ...sara, phone: null }), true, "Google gives a name but no number");
  assert.equal(needsWelcome({ ...sara, display_name: "  " }), true);
  assert.equal(needsWelcome({ role: "viewer", display_name: null, phone: null }), true);
  // Whoever can repair the portal is never kept out by a form.
  assert.equal(needsWelcome({ role: "owner", display_name: null, phone: null }), false);
  assert.equal(needsWelcome({ role: "admin", display_name: null, phone: null }), false);
});

test("the first visit comes after the password and before the portal, and never loops", async () => {
  const layout = await read("../src/app/[lang]/staff/(portal)/layout.tsx");
  const at = (text) => {
    const i = layout.indexOf(text);
    assert.ok(i > 0, text);
    return i;
  };
  assert.ok(at("/staff/request`") < at("/staff/password`"));
  assert.ok(at("/staff/password`") < at("/staff/welcome`"));
  const page = await read("../src/app/[lang]/staff/welcome/page.tsx");
  assert.match(page, /if \(!needsWelcome\(session\.staff\)\) redirect\(`\/\$\{lang\}\/staff`\)/);
  // The page sits outside the portal's layout, or the redirect would never end.
  await assert.rejects(read("../src/app/[lang]/staff/(portal)/welcome/page.tsx"));
  const panel = await read("../src/components/platform/WelcomePanel.tsx");
  assert.match(panel, /update_my_profile/);
  assert.match(panel, /cleanPhone\(/);
});

test("my work: due first, urgent first on the same day, only mine, a week of finished jobs", () => {
  const w = myWork(
    [
      task("later", { due_at: "2027-02-20T12:00:00Z" }),
      task("late", { due_at: "2026-12-28T12:00:00Z" }),
      task("calm", { due_at: "2026-12-31T11:00:00Z" }),
      task("urgent", { due_at: "2026-12-31T15:00:00Z", priority: "urgent" }),
      task("stuck", { status: "blocked" }),
      task("gone", { status: "cancelled" }),
      task("other", { assignee_id: "you" }),
      task("done", { status: "done", completed_at: "2026-12-30T09:00:00Z" }),
      task("done-first", { status: "done", completed_at: "2026-12-29T09:00:00Z" }),
      task("done-long-ago", { status: "done", completed_at: "2026-12-01T09:00:00Z" }),
    ],
    "me",
    NOW,
  );
  assert.equal(w.open, 5);
  assert.equal(w.overdue, 1);
  assert.deepEqual(w.groups[0], { group: "overdue", tasks: [task("late", { due_at: "2026-12-28T12:00:00Z" })] });
  const order = w.groups.flatMap((g) => g.tasks.map((t) => t.id));
  assert.equal(order.length, 5);
  assert.ok(order.indexOf("urgent") < order.indexOf("calm"));
  assert.ok(order.indexOf("calm") < order.indexOf("later"));
  assert.ok(order.includes("stuck"), "a blocked job is still mine to finish");
  assert.deepEqual(w.done.map((t) => t.id), ["done", "done-first"]);
  assert.deepEqual(myWork([], "me", NOW), { open: 0, overdue: 0, groups: [], done: [] });
});

test("free jobs and who needs work", () => {
  const free = freeTasks([task("a", { assignee_id: null, priority: "low" }), task("b", { assignee_id: null, priority: "urgent" }), task("c"), task("d", { assignee_id: null, status: "done" })]);
  assert.deepEqual(free.map((t) => t.id), ["b", "a"]);
  const people = ["busy", "late", "idle", "out"].map((id) => ({ id, status: id === "out" ? "suspended" : id === "idle" ? "invited" : "active", departments: [] }));
  const load = { busy: { openTasks: 3, overdueTasks: 0 }, late: { openTasks: 2, overdueTasks: 1 }, idle: { openTasks: 0, overdueTasks: 0 }, out: { openTasks: 0, overdueTasks: 0 } };
  assert.deepEqual(byNeed(people, (id) => load[id]).map((r) => r.person.id), ["idle", "late", "busy"]);
});

test("every phase offers a few ready-made jobs in both languages", () => {
  for (const phase of ["planning", "build", "show", "strike", "after"]) {
    const ideas = taskIdeas(phase);
    assert.ok(ideas.length >= 3 && ideas.length <= 4, phase);
    assert.equal(new Set(ideas.map((i) => i.key)).size, ideas.length);
    for (const i of ideas) assert.ok(/[آ-ی]/.test(i.fa) && /^[A-Z]/.test(i.en), i.key);
  }
});

test("Gmail addresses need no starting password", () => {
  for (const yes of ["sara.example@gmail.com", " Sara@GMAIL.com ", "a@googlemail.com"]) assert.equal(isGoogleMail(yes), true, yes);
  for (const no of ["sara@example.com", "gmail.com@example.com", "a@gmail.com.example", "", null, undefined]) assert.equal(isGoogleMail(no), false, String(no));
});

test("one job for each of several people, and notes stay with their task", async () => {
  const store = new DemoStore(demoSeed);
  const rows = async (table) => {
    store.subscribe(table, null, () => {});
    await new Promise((resolve) => setTimeout(resolve, 5));
    return store.getSnapshot(collectionKey(table, null)).rows;
  };
  const [first, second] = (await rows("staff_members")).filter((s) => s.id !== DEMO_STAFF_ID);
  const before = (await rows("tasks")).length;
  const made = await store.insertMany("tasks", [first, second].map((s, i) => ({ id: `t-${i}`, title: "Check the stand build", assignee_id: s.id, created_by: DEMO_STAFF_ID })));
  assert.ok(made.ok);
  const tasks = await rows("tasks");
  assert.equal(tasks.length, before + 2);
  assert.equal(tasks.find((t) => t.id === "t-1").assignee_id, second.id);
  assert.ok((await store.insert("task_comments", { id: "n-1", task_id: "t-1", author_id: second.id, body: "No paper left" })).ok);
  const notes = await rows("task_comments");
  assert.deepEqual(notes.map((n) => [n.task_id, n.body]), [["t-1", "No paper left"]]);
  assert.ok(notes[0].created_at);
});
