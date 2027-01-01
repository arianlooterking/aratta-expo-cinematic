// What someone has learned: stars per lesson, badges per section, and how two
// devices' progress is joined. Pure functions so they can be tested in Node.
import { LESSONS, SECTION_ORDER, type Lesson, type LessonKey, type Section } from "./lessons.ts";

/** Times finished, per lesson. */
export type Done = { tours: number; quizzes: number; practices: number };
export type Progress = Partial<Record<LessonKey, Done>>;
export type Part = keyof Done;
export const NOTHING: Done = { tours: 0, quizzes: 0, practices: 0 };

type Can = { edit: boolean; manage: boolean; finance: boolean };

/** The lessons that fit someone's work and rights. */
export function lessonsFor(can: Can): Lesson[] {
  return LESSONS.filter((l) => (l.need === "finance" ? can.finance : l.need === "manage" ? can.manage : true) && !(l.employees && can.manage));
}

/** Who may do what, from a staff row, for looking at a colleague's lessons. */
export function rightsOf(p: { role: "owner" | "admin" | "manager" | "member" | "viewer"; departments: readonly string[] }): Can {
  const manage = p.role === "owner" || p.role === "admin" || p.role === "manager";
  const edit = manage || p.role === "member";
  return { edit, manage, finance: manage || (edit && p.departments.some((d) => d === "sales" || d === "finance")) };
}

/** Three stars with a practice, two without. */
export function starsPossible(lesson: Lesson, can: Pick<Can, "edit">) {
  return lesson.practice && can.edit ? 3 : 2;
}

export function starsOf(lesson: Lesson, done: Done | undefined, can: Pick<Can, "edit">) {
  if (!done) return 0;
  return Number(done.tours > 0) + Number(done.quizzes > 0) + Number(starsPossible(lesson, can) === 3 && done.practices > 0);
}

/** A lesson is learned once its questions are answered. The practice is the extra star. */
export const learned = (done: Done | undefined) => Boolean(done && done.quizzes > 0);

export type SectionState = { section: Section; lessons: Lesson[]; learned: number; stars: number; possible: number; complete: boolean; gold: boolean };

export function sectionStates(progress: Progress, can: Can): SectionState[] {
  const mine = lessonsFor(can);
  return SECTION_ORDER.map((section) => {
    const lessons = mine.filter((l) => l.section === section);
    const count = lessons.filter((l) => learned(progress[l.key])).length;
    const stars = lessons.reduce((n, l) => n + starsOf(l, progress[l.key], can), 0);
    const possible = lessons.reduce((n, l) => n + starsPossible(l, can), 0);
    return { section, lessons, learned: count, stars, possible, complete: lessons.length > 0 && count === lessons.length, gold: possible > 0 && stars === possible };
  }).filter((s) => s.lessons.length);
}

export function learningTotals(progress: Progress, can: Can) {
  const states = sectionStates(progress, can);
  const sum = (f: (s: SectionState) => number) => states.reduce((n, s) => n + f(s), 0);
  const mine = lessonsFor(can);
  return {
    learned: sum((s) => s.learned),
    lessons: mine.length,
    stars: sum((s) => s.stars),
    possible: sum((s) => s.possible),
    practices: mine.filter((l) => (progress[l.key]?.practices ?? 0) > 0).length,
    /** Lessons done again after the first time. */
    repeats: mine.reduce((n, l) => n + Math.max(0, Math.max(progress[l.key]?.quizzes ?? 0, progress[l.key]?.practices ?? 0) - 1), 0),
  };
}

/** The next lesson to take: the first unlearned one, staying in the section of the last one if it isn't finished. */
export function nextLesson(progress: Progress, can: Can, after?: LessonKey | null): Lesson | null {
  const mine = lessonsFor(can);
  const open = mine.filter((l) => !learned(progress[l.key]));
  if (!open.length) return null;
  const section = after ? mine.find((l) => l.key === after)?.section : null;
  // The first steps come before anything else.
  return open.find((l) => l.section === "start") ?? open.find((l) => l.section === section) ?? open[0];
}

/** Keeps the higher count of each part, so nothing learned on another device is lost. */
export function joinProgress(a: Progress, b: Progress): Progress {
  const out: Progress = { ...a };
  for (const [key, d] of Object.entries(b) as Array<[LessonKey, Done]>) {
    const mine = out[key] ?? NOTHING;
    out[key] = { tours: Math.max(mine.tours, d.tours), quizzes: Math.max(mine.quizzes, d.quizzes), practices: Math.max(mine.practices, d.practices) };
  }
  return out;
}

export const sameDone = (a: Done | undefined, b: Done | undefined) => (a ?? NOTHING).tours === (b ?? NOTHING).tours && (a ?? NOTHING).quizzes === (b ?? NOTHING).quizzes && (a ?? NOTHING).practices === (b ?? NOTHING).practices;

const KEYS = new Set<string>(LESSONS.map((l) => l.key));

export function progressFromRows(rows: ReadonlyArray<{ lesson: string } & Done>): Progress {
  const out: Progress = {};
  for (const r of rows) if (KEYS.has(r.lesson)) out[r.lesson as LessonKey] = { tours: r.tours, quizzes: r.quizzes, practices: r.practices };
  return out;
}

/** Reads what this device remembers. Anything odd is ignored. */
export function parseProgress(raw: string | null | undefined): Progress {
  try {
    const data = JSON.parse(raw || "{}") as Record<string, Partial<Done>>;
    const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? Math.min(v, 10_000) : 0);
    return progressFromRows(Object.entries(data ?? {}).map(([lesson, d]) => ({ lesson, tours: count(d?.tours), quizzes: count(d?.quizzes), practices: count(d?.practices) })));
  } catch {
    return {};
  }
}

/** The lesson that fits an address, from the part after /staff. */
export function lessonAt(path: string, query: { get(name: string): string | null }, can: Can): LessonKey | null {
  const p = path.replace(/\/+$/, "");
  let key: LessonKey | null = null;
  if (p === "") key = can.manage || query.get("view") === "overview" ? "overview" : "mywork";
  else if (p === "/map") key = query.get("booth") ? "booth" : "map";
  else if (p === "/accounting") key = ["cheques", "costs", "report"].includes(query.get("tab") ?? "") ? "books" : "accounting";
  else if (p === "/learn") key = query.get("tab") === "team" ? "record" : null;
  else if (/^\/crm\/(?!pipeline$)[^/]+$/.test(p)) key = "company";
  else if (/^\/accounting\/invoices\/(?!new$)[^/]+$/.test(p)) key = "invoice";
  else key = LESSONS.find((l) => !l.record && l.route === p)?.key ?? null;
  return key && lessonsFor(can).some((l) => l.key === key) ? key : null;
}

/** Answers change places each time, so doing it again is not just remembering where to tap. */
export function answerOrder(count: number, seed: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  const turn = ((seed % count) + count) % count;
  const turned = [...order.slice(turn), ...order.slice(0, turn)];
  return Math.floor(seed / count) % 2 ? turned.reverse() : turned;
}

/** What one more finished part changes: a new star, a finished section, or a section with every star. */
export function afterFinish(before: Progress, key: LessonKey, part: Part, can: Can) {
  const was = before[key] ?? NOTHING;
  const progress: Progress = { ...before, [key]: { ...was, [part]: was[part] + 1 } };
  const lesson = LESSONS.find((l) => l.key === key)!;
  const then = sectionStates(before, can).find((s) => s.section === lesson.section);
  const now = sectionStates(progress, can).find((s) => s.section === lesson.section);
  return {
    progress,
    newStar: starsOf(lesson, progress[key], can) > starsOf(lesson, was, can),
    badge: now?.gold && !then?.gold ? ("gold" as const) : now?.complete && !then?.complete ? ("silver" as const) : null,
  };
}
