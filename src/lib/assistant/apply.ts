// Saves the assistant's steps through the portal's store, one after the other,
// with the signed-in person's own rights. Also takes them back.
import type { AnyRow, PortalStore } from "../portal/store.ts";
import type { PortalTable } from "../portal/types";
import { DIRECT_MARK, FILE_MARK, type Op, type Step } from "./planner.ts";

type Store = Pick<PortalStore, "insert" | "insertMany" | "update" | "remove"> & Partial<Pick<PortalStore, "openDirect">>;

export type ApplyTools = {
  store: Store;
  /** The table as it is now. */
  rows: (table: PortalTable) => Promise<readonly AnyRow[]>;
  /** Uploads an attached picture for the website and returns its path. */
  upload: (name: string) => Promise<string | null>;
  onStep: (step: Step) => void;
};

const same = (a: unknown, b: unknown) => {
  if (JSON.stringify(a ?? null) === JSON.stringify(b ?? null)) return true;
  // "2027-01-05T06:30:00+00:00" and "2027-01-05T06:30:00.000Z" are one moment.
  if (typeof a !== "string" || typeof b !== "string" || !/^\d{4}-\d\d-\d\dT/.test(a) || !/^\d{4}-\d\d-\d\dT/.test(b)) return false;
  return new Date(a).getTime() === new Date(b).getTime();
};

/** `wanted` is what the step is about to write. A column that holds it already is no surprise: logging a call moves the sales file's follow-up by itself. */
async function unchanged(tools: ApplyTools, table: PortalTable, id: string, expected: Record<string, unknown>, wanted: Record<string, unknown> = {}) {
  const row = (await tools.rows(table)).find((r) => r.id === id);
  if (!row) return "gone";
  return Object.entries(expected).every(([k, v]) => same(row[k], v) || (k in wanted && same(row[k], wanted[k]))) ? null : "changed";
}

/** What would be orphaned or deleted along with a new row, if others have built on it since. */
const USED_BY: Partial<Record<PortalTable, Array<[PortalTable, string]>>> = {
  companies: [["deals", "company_id"], ["contacts", "company_id"], ["activities", "company_id"], ["tasks", "company_id"]],
  deals: [["booths", "deal_id"], ["equipment_orders", "deal_id"], ["activities", "deal_id"], ["invoices", "deal_id"], ["tasks", "deal_id"]],
  exhibitions: [["halls", "exhibition_id"], ["deals", "exhibition_id"], ["tasks", "exhibition_id"]],
};

async function inUse(tools: ApplyTools, table: PortalTable, id: string, mine: ReadonlySet<string>) {
  for (const [other, column] of USED_BY[table] ?? []) if ((await tools.rows(other)).some((r) => r[column] === id && !mine.has(r.id))) return true;
  return false;
}

async function revert(tools: ApplyTools, done: readonly Op[], check: boolean): Promise<string | null> {
  const mine = new Set(done.flatMap((op) => (op.kind === "insert" ? [op.row.id] : [])));
  if (check) for (const op of done) if (op.kind === "insert" && (await inUse(tools, op.table, op.row.id, mine))) return "in-use";
  for (const op of [...done].reverse()) {
    if (op.kind === "insert" && op.table === "chat_messages") {
      // A message is never deleted, only taken back: colleagues see that one was there.
      const res = await tools.store.update("chat_messages", op.row.id, { deleted_at: new Date().toISOString() });
      if (!res.ok) return res.error;
    } else if (op.kind === "insert") {
      if (check && !(await tools.rows(op.table)).some((r) => r.id === op.row.id)) continue;
      const res = await tools.store.remove(op.table, op.row.id);
      if (!res.ok) return res.error;
    } else {
      if (check) {
        const problem = await unchanged(tools, op.table, op.id, op.patch);
        if (problem) return problem;
      }
      const res = await tools.store.update(op.table, op.id, op.before as never);
      if (!res.ok) return res.error;
    }
  }
  return null;
}

async function save(tools: ApplyTools, step: Step): Promise<{ ops: Op[]; error: string | null }> {
  const done: Op[] = [];
  const ops: Op[] = [];
  for (const op of step.ops) {
    if (op.kind === "insert" && typeof op.row.channel_id === "string" && op.row.channel_id.startsWith(DIRECT_MARK)) {
      // The conversation of two people is opened by the database, once per pair.
      const room = await tools.store.openDirect?.(op.row.channel_id.slice(DIRECT_MARK.length));
      if (!room?.ok) return { ops: step.ops, error: room?.error ?? "missing" };
      ops.push({ ...op, row: { ...op.row, channel_id: room.id } });
      continue;
    }
    const values = op.kind === "insert" ? op.row : op.patch;
    const path = values.image_path;
    if (typeof path === "string" && path.startsWith(FILE_MARK)) {
      const uploaded = await tools.upload(path.slice(FILE_MARK.length));
      if (!uploaded) return { ops: step.ops, error: "upload" };
      ops.push(op.kind === "insert" ? { ...op, row: { ...op.row, image_path: uploaded } } : { ...op, patch: { ...op.patch, image_path: uploaded } });
    } else ops.push(op);
  }
  for (let i = 0; i < ops.length; i += 1) {
    const op = ops[i];
    let error: string | null = null;
    if (op.kind === "update") {
      error = await unchanged(tools, op.table, op.id, op.before, op.patch);
      if (!error) {
        const res = await tools.store.update(op.table, op.id, op.patch as never);
        if (!res.ok) error = res.error;
        else done.push(op);
      }
    } else {
      // A run of new rows for one table goes in together: a long company list is one save.
      const run = [op];
      while (run.length < 200 && ops[i + 1]?.kind === "insert" && ops[i + 1].table === op.table) run.push(ops[++i] as typeof op);
      if (run.length === 1) {
        const res = await tools.store.insert(op.table, op.row as never);
        if (!res.ok) error = res.error;
        else done.push(op);
      } else {
        const res = await tools.store.insertMany(op.table, run.map((r) => r.row) as never);
        done.push(...run.slice(0, res.saved));
        if (!res.ok) error = "import";
      }
    }
    if (error) {
      // Half a step is worse than none.
      await revert(tools, done, false);
      return { ops: step.ops, error };
    }
  }
  return { ops, error: null };
}

/** A message is opened in its own conversation, which is known only once it is sent. */
const opened = (step: Step, ops: readonly Op[]): Partial<Step> => {
  const op = step.thing === "message" ? ops[0] : undefined;
  return op?.kind === "insert" ? { path: `/chat?c=${op.row.channel_id}` } : {};
};

/** Saves the chosen steps in order. A step whose basis wasn't saved is left out, so pass the saved ones along. */
export async function applySteps(tools: ApplyTools, steps: readonly Step[], chosen: ReadonlySet<string>): Promise<Step[]> {
  const out = new Map(steps.map((s) => [s.id, s]));
  const put = (s: Step) => {
    out.set(s.id, s);
    tools.onStep(s);
  };
  for (const s of steps) {
    if (s.state !== "waiting") continue;
    if (!chosen.has(s.id)) {
      put({ ...s, state: "skipped" });
      continue;
    }
    if (s.needs.some((n) => out.get(n)?.state !== "done")) {
      put({ ...s, state: "failed", error: "needs" });
      continue;
    }
    put({ ...s, state: "saving" });
    let result: { ops: Op[]; error: string | null };
    try {
      result = await save(tools, s);
    } catch (error) {
      result = { ops: s.ops, error: error instanceof Error ? error.message : "unknown" };
    }
    put(result.error ? { ...s, state: "failed", error: result.error } : { ...s, ops: result.ops, state: "done", ...opened(s, result.ops) });
  }
  return [...out.values()];
}

/** Takes one saved step back, unless someone has changed the same thing since. */
export async function undoStep(tools: ApplyTools, step: Step): Promise<Step> {
  if (step.state !== "done") return step;
  let error: string | null;
  try {
    error = await revert(tools, step.ops, true);
  } catch (e) {
    error = e instanceof Error ? e.message : "unknown";
  }
  const next: Step = error ? { ...step, error } : { ...step, state: "undone", error: undefined };
  tools.onStep(next);
  return next;
}
