// The work side of badges: counted only from records the portal already has
// (tasks, calls, sales, handovers, problems), for one person. Nothing here is
// typed in by the person, and nothing decides about pay: it gives a manager
// and an employee the same facts to talk about. Pure functions, tested in Node.

type Task = {
  id: string;
  status: string;
  assignee_id: string | null;
  created_by: string | null;
  due_at: string | null;
  completed_at: string | null;
  created_at: string;
};
type Activity = { author_id: string | null; kind: string; occurred_at: string; import_key: string | null };
type Deal = { owner_id: string | null; stage: string; won_at: string | null; created_at: string; import_key: string | null };
type Order = { delivered_by: readonly string[]; collected_by: readonly string[]; delivered_at: string | null; collected_at: string | null; import_key: string | null };
type Problem = { raised_by: string | null; raised_at: string; resolved_by: string | null; resolved_at: string | null };

export type WorkRows = {
  tasks: readonly Task[];
  activities: readonly Activity[];
  deals: readonly Deal[];
  orders: readonly Order[];
  problems: readonly Problem[];
};

export type Period = "month" | "quarter" | "year" | "all";
export const PERIODS: Period[] = ["month", "quarter", "year", "all"];
const DAYS: Record<Exclude<Period, "all">, number> = { month: 30, quarter: 90, year: 365 };
const DAY = 86_400_000;

/** Below this many tasks with a deadline a rate says nothing, so none is shown. */
export const RATE_NEEDS = 5;

export type WorkRecord = {
  /** Tasks finished, their own included. */
  done: number;
  /** Given by someone else, with a deadline that has come: on time or not. */
  onTime: number;
  late: number;
  /** Share on time, or null while there are too few to say. */
  rate: number | null;
  /** Of those, finished at least a day before the deadline. */
  early: number;
  /** Days from being given to being done, the middle value. */
  daysToFinish: number | null;
  /** Open right now and past the deadline. */
  lateNow: number;
  calls: number;
  won: number;
  delivered: number;
  collected: number;
  raised: number;
  solved: number;
  /** Hours from raised to solved, the middle value. */
  hoursToSolve: number | null;
};

const dayKey = (value: string | number) => {
  const d = new Date(value);
  return d.getFullYear() * 10_000 + (d.getMonth() + 1) * 100 + d.getDate();
};

function middle(values: number[]) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function periodStart(period: Period, now: number) {
  return period === "all" ? 0 : now - DAYS[period] * DAY;
}

/** Given by a colleague and with a deadline: the only tasks that say something about keeping a promise. */
export function promised(t: Task, id: string) {
  return t.assignee_id === id && t.created_by !== null && t.created_by !== id && t.due_at !== null && t.status !== "cancelled";
}

/** On time means finished on the day it was due, or before. Open and past its day is late. Not due yet says nothing. */
export function kept(t: Task, now: number): "on-time" | "late" | null {
  const due = dayKey(t.due_at!);
  if (t.status === "done") return dayKey(t.completed_at ?? now) <= due ? "on-time" : "late";
  return due < dayKey(now) ? "late" : null;
}

export function workRecord(id: string, rows: WorkRows, now: number, period: Period = "all"): WorkRecord {
  const from = periodStart(period, now);
  const inside = (at: string | null | undefined) => Boolean(at) && Date.parse(at!) >= from && Date.parse(at!) <= now;
  let done = 0;
  let onTime = 0;
  let late = 0;
  let early = 0;
  let lateNow = 0;
  const spent: number[] = [];
  for (const t of rows.tasks) {
    if (t.assignee_id !== id) continue;
    if (t.status === "done" && inside(t.completed_at)) done += 1;
    if (!promised(t, id)) continue;
    const result = kept(t, now);
    if (!result) continue;
    if (t.status !== "done") lateNow += 1;
    // A finished task counts when it was finished; one still open, when it was due.
    if (!(t.status === "done" ? inside(t.completed_at) : inside(t.due_at))) continue;
    if (result === "on-time") onTime += 1;
    else late += 1;
    if (t.status === "done" && t.completed_at) {
      spent.push(Math.max(0, Date.parse(t.completed_at) - Date.parse(t.created_at)) / DAY);
      if (dayKey(Date.parse(t.completed_at) + DAY) <= dayKey(t.due_at!)) early += 1;
    }
  }
  const judged = onTime + late;
  // Rows loaded from the old workbook carry an import key: that work wasn't done here.
  const calls = rows.activities.filter((a) => a.author_id === id && a.kind !== "system" && !a.import_key && inside(a.occurred_at)).length;
  const won = rows.deals.filter((d) => d.owner_id === id && d.stage === "won" && inside(d.won_at) && (!d.import_key || Date.parse(d.won_at!) > Date.parse(d.created_at) + 3_600_000)).length;
  const own = rows.orders.filter((o) => !o.import_key);
  const delivered = own.filter((o) => o.delivered_by.includes(id) && inside(o.delivered_at)).length;
  const collected = own.filter((o) => o.collected_by.includes(id) && inside(o.collected_at)).length;
  const fixed = rows.problems.filter((p) => p.resolved_by === id && inside(p.resolved_at));
  return {
    done,
    onTime,
    late,
    rate: judged >= RATE_NEEDS ? onTime / judged : null,
    early,
    daysToFinish: middle(spent),
    lateNow,
    calls,
    won,
    delivered,
    collected,
    raised: rows.problems.filter((p) => p.raised_by === id && inside(p.raised_at)).length,
    solved: fixed.length,
    hoursToSolve: middle(fixed.map((p) => Math.max(0, Date.parse(p.resolved_at!) - Date.parse(p.raised_at)) / 3_600_000)),
  };
}

/** Weeks in a row, ending now, in which something was due and nothing was late. Weeks without a deadline are skipped. */
export function goodWeeks(id: string, tasks: readonly Task[], now: number) {
  const weeks = new Map<number, boolean>();
  for (const t of tasks) {
    if (!promised(t, id)) continue;
    const result = kept(t, now);
    if (!result) continue;
    const ago = Math.floor(Math.max(0, now - Date.parse(t.due_at!)) / (7 * DAY));
    weeks.set(ago, (weeks.get(ago) ?? true) && result === "on-time");
  }
  let run = 0;
  for (const ago of [...weeks.keys()].sort((a, b) => a - b)) {
    if (!weeks.get(ago)) break;
    run += 1;
  }
  return run;
}

/** On time and late per month, oldest first, for the small chart. `monthOf` decides the calendar. */
export function monthly<K extends string>(id: string, tasks: readonly Task[], now: number, months: readonly K[], monthOf: (at: number) => K) {
  const out = new Map(months.map((m) => [m, { month: m, onTime: 0, late: 0 }]));
  for (const t of tasks) {
    if (!promised(t, id)) continue;
    const result = kept(t, now);
    if (!result) continue;
    const row = out.get(monthOf(Date.parse(t.status === "done" && t.completed_at ? t.completed_at : t.due_at!)));
    if (!row) continue;
    if (result === "on-time") row.onTime += 1;
    else row.late += 1;
  }
  return [...out.values()];
}

/* --------------------------------------------------------------- Badges */

export type WorkBadgeKey = "reliable" | "early" | "steady" | "finisher" | "talker" | "seller" | "carrier" | "solver" | "watchful";
export const TIERS = ["bronze", "silver", "gold"] as const;
export type Tier = (typeof TIERS)[number];

export const WORK_BADGES: Array<{ key: WorkBadgeKey; steps: [number, number, number]; count: (r: WorkRecord, weeks: number) => number }> = [
  { key: "reliable", steps: [5, 25, 100], count: (r) => r.onTime },
  { key: "steady", steps: [2, 6, 16], count: (_, weeks) => weeks },
  { key: "early", steps: [3, 15, 50], count: (r) => r.early },
  { key: "finisher", steps: [10, 50, 200], count: (r) => r.done },
  { key: "talker", steps: [10, 75, 300], count: (r) => r.calls },
  { key: "seller", steps: [1, 5, 20], count: (r) => r.won },
  { key: "carrier", steps: [10, 75, 300], count: (r) => r.delivered + r.collected },
  { key: "solver", steps: [1, 10, 40], count: (r) => r.solved },
  { key: "watchful", steps: [1, 10, 40], count: (r) => r.raised },
];

export type BadgeState<K extends string = string> = { key: K; count: number; tier: Tier | null; /** The next step, or null at gold. */ next: number | null };

function tierOf<K extends string>(key: K, count: number, steps: readonly [number, number, number]): BadgeState<K> {
  const reached = steps.filter((s) => count >= s).length;
  return { key, count, tier: reached ? TIERS[reached - 1] : null, next: steps[reached] ?? null };
}

export function workBadges(all: WorkRecord, weeks: number): Array<BadgeState<WorkBadgeKey>> {
  return WORK_BADGES.map((b) => tierOf(b.key, b.count(all, weeks), b.steps));
}

export type LearnBadgeKey = "explorer" | "hands-on" | "returning";

/** Badges for learning as such, next to one per section. */
export function learnBadges(totals: { learned: number; lessons: number; practices: number; repeats: number }): Array<BadgeState<LearnBadgeKey>> {
  const half = Math.ceil(totals.lessons / 2);
  return [
    tierOf("explorer", totals.learned, [3, Math.max(4, half), Math.max(5, totals.lessons)]),
    tierOf("hands-on", totals.practices, [1, 5, 10]),
    tierOf("returning", totals.repeats, [2, 8, 20]),
  ];
}

/* --------------------------------------------------------------- Levels */

/** Points only move the level along, for the fun of it. They are never shown next to pay. */
export function points(stars: number, all: WorkRecord, thanks: number) {
  return stars * 10 + all.onTime * 5 + all.done * 2 + all.calls + all.won * 20 + (all.delivered + all.collected) + all.solved * 5 + all.raised * 2 + thanks * 15;
}

export const LEVELS = [0, 60, 180, 400, 900, 2000] as const;

export function levelOf(total: number) {
  let level = 0;
  while (level + 1 < LEVELS.length && total >= LEVELS[level + 1]) level += 1;
  const next = LEVELS[level + 1] ?? null;
  return { level, next, share: next === null ? 1 : (total - LEVELS[level]) / (next - LEVELS[level]) };
}

/** How often someone moved the deadline of their own task later, from the change history (managers only). */
export function movedOwnDeadlines(
  id: string,
  entries: ReadonlyArray<{ actor_id: string | null; row_id: string | null; action: string; occurred_at: string; changes: Record<string, unknown> }>,
  tasks: ReadonlyMap<string, Task>,
  since: number,
) {
  return entries.filter((e) => {
    if (e.action !== "update" || e.actor_id !== id || Date.parse(e.occurred_at) < since) return false;
    const t = e.row_id ? tasks.get(e.row_id) : undefined;
    if (!t || t.assignee_id !== id || t.created_by === id) return false;
    const due = e.changes.due_at as { from?: unknown; to?: unknown } | undefined;
    if (!due || typeof due !== "object" || typeof due.from !== "string") return false;
    return due.to === null || (typeof due.to === "string" && Date.parse(due.to) > Date.parse(due.from));
  }).length;
}
