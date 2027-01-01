// What one colleague sees first: their own jobs in the order to do them, and
// the ones nobody has yet. Pure functions so they can be tested in Node.
import { groupByDue, DUE_GROUPS, type DueGroup } from "./work.ts";

type TaskLike = {
  id: string;
  status: "todo" | "in_progress" | "blocked" | "done" | "cancelled";
  priority: "low" | "normal" | "high" | "urgent";
  assignee_id: string | null;
  due_at: string | null;
  completed_at: string | null;
  updated_at: string;
};

const DAY = 86_400_000;
const PRIORITY: Record<TaskLike["priority"], number> = { urgent: 0, high: 1, normal: 2, low: 3 };

export const isOpen = (t: Pick<TaskLike, "status">) => t.status !== "done" && t.status !== "cancelled";

export type MyWork<T> = {
  open: number;
  overdue: number;
  groups: Array<{ group: DueGroup; tasks: T[] }>;
  /** Finished in the last seven days, newest first. */
  done: T[];
};

export function myWork<T extends TaskLike>(tasks: readonly T[], staffId: string, now: Date): MyWork<T> {
  const mine = tasks.filter((t) => t.assignee_id === staffId);
  const open = mine.filter(isOpen);
  const byDue = groupByDue(open, (t) => t.due_at, now);
  const finished = (t: T) => t.completed_at ?? t.updated_at;
  return {
    open: open.length,
    overdue: byDue.overdue.length,
    groups: DUE_GROUPS.filter((g) => byDue[g].length).map((group) => ({
      group,
      // The same day: the urgent one first.
      tasks: [...byDue[group]].sort((a, b) => (a.due_at ?? "").slice(0, 10).localeCompare((b.due_at ?? "").slice(0, 10)) || PRIORITY[a.priority] - PRIORITY[b.priority]),
    })),
    done: mine.filter((t) => t.status === "done" && now.getTime() - new Date(finished(t)).getTime() < 7 * DAY).sort((a, b) => finished(b).localeCompare(finished(a))),
  };
}

/** Open jobs nobody has taken, the most pressing first. */
export function freeTasks<T extends TaskLike>(tasks: readonly T[]): T[] {
  return tasks
    .filter((t) => !t.assignee_id && isOpen(t))
    .sort((a, b) => PRIORITY[a.priority] - PRIORITY[b.priority] || (a.due_at ?? "9").localeCompare(b.due_at ?? "9"));
}

type PersonLike = { id: string; status: "invited" | "active" | "suspended"; departments: readonly string[] };

/** Colleagues for "who has what": those without work first, then the ones running late. */
export function byNeed<P extends PersonLike>(people: readonly P[], load: (id: string) => { openTasks: number; overdueTasks: number }) {
  return people
    .filter((p) => p.status !== "suspended")
    .map((person) => ({ person, ...load(person.id) }))
    .sort((a, b) => Number(a.openTasks > 0) - Number(b.openTasks > 0) || b.overdueTasks - a.overdueTasks || a.openTasks - b.openTasks);
}
