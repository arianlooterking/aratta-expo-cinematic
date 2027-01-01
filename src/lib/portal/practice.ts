// Practice: the same portal with sample data, in memory, where nothing can be
// broken. Each practice lists what to do, and these functions look in the
// sample data whether it was done.
import type { DemoSnapshot } from "./demo-store";
import { DEMO_STAFF_ID, demoSeed } from "./demo-seed.ts";
import type { Check } from "./lessons.ts";
import type { AnyRow } from "./store";
import type { PortalTable, StaffMember } from "./types";
import type { PortalUser } from "./user";

/** The person who practises takes the first place in the sample team, with their own name, picture and rights. */
export function practiceUser(user: PortalUser): PortalUser {
  return { ...user, id: DEMO_STAFF_ID };
}

export function practiceSeed(user: PortalUser, me: Pick<StaffMember, "avatar_url" | "job_title"> | null): () => DemoSnapshot {
  return () => {
    const seed = demoSeed();
    return {
      ...seed,
      staff_members: (seed.staff_members ?? []).map((s) =>
        s.id === DEMO_STAFF_ID ? { ...s, display_name: user.name, role: user.role, departments: user.departments, avatar_url: me?.avatar_url ?? s.avatar_url, job_title: me?.job_title ?? null } : s,
      ),
      // Nobody's real lessons or thanks are part of the sample.
      learning_progress: [],
      recognitions: [],
    };
  };
}

/** The tables a practice has to look at. */
export const CHECK_TABLES: Record<Check, PortalTable> = {
  "task-started": "tasks",
  "task-finished": "tasks",
  "task-made": "tasks",
  "own-task-done": "tasks",
  "task-given": "tasks",
  "message-sent": "chat_messages",
  "booth-given": "booths",
  "booth-contracted": "booths",
  "booth-step": "booths",
  "furniture-added": "equipment_orders",
  "item-delivered": "equipment_orders",
  "booth-delivered": "equipment_orders",
  "item-made": "inventory_items",
  "stock-changed": "inventory_items",
  "problem-raised": "problems",
  "problem-solved": "problems",
  "company-made": "companies",
  "call-logged": "activities",
  "follow-up-set": "activities",
  "stage-moved": "deals",
  "contract-signed": "deals",
  "request-answered": "website_inquiries",
  "payment-recorded": "payments",
  "invoice-made": "invoices",
  "invoice-issued": "invoices",
  "cost-added": "expenses",
};

/** Whether a step of a practice is done, from the table before and now. */
export function checkDone(check: Check, before: readonly AnyRow[], now: readonly AnyRow[], me: string = DEMO_STAFF_ID): boolean {
  const old = new Map(before.map((r) => [r.id, r]));
  const fresh = (r: AnyRow) => !old.has(r.id);
  const some = (f: (r: AnyRow, was: AnyRow | undefined) => boolean) => now.some((r) => f(r, old.get(r.id)));
  const changed = (r: AnyRow, was: AnyRow | undefined, column: string) => Boolean(was) && JSON.stringify(was![column] ?? null) !== JSON.stringify(r[column] ?? null);
  switch (check) {
    case "task-started":
      return some((r, was) => r.assignee_id === me && (r.status === "in_progress" || r.status === "done") && r.status !== was?.status);
    case "own-task-done":
      return some((r, was) => r.assignee_id === me && r.status === "done" && was?.status !== "done");
    case "task-made":
      return some(fresh);
    case "task-finished":
      return some((r, was) => r.status === "done" && was?.status !== "done");
    case "task-given":
      return some((r) => fresh(r) && Boolean(r.assignee_id) && r.assignee_id !== me && Boolean(r.due_at));
    case "message-sent":
      return some((r) => fresh(r) && r.author_id === me);
    case "booth-given":
      return some((r, was) => Boolean(r.deal_id) && Boolean(was) && !was!.deal_id);
    case "booth-contracted":
      return some((r, was) => (r.status === "contracted" || r.status === "paid") && changed(r, was, "status"));
    case "booth-step":
      return some((r, was) => changed(r, was, "steps"));
    case "furniture-added":
      return some((r) => fresh(r) && Boolean(r.booth_id));
    case "item-delivered":
      return some((r, was) => Number(r.delivered_qty) > Number(was?.delivered_qty ?? 0));
    case "booth-delivered": {
      const open = (rows: readonly AnyRow[]) => {
        const left = new Map<string, number>();
        for (const r of rows) if (r.booth_id) left.set(String(r.booth_id), (left.get(String(r.booth_id)) ?? 0) + Math.max(0, Number(r.quantity) - Number(r.delivered_qty)));
        return left;
      };
      const then = open(before);
      return [...open(now)].some(([booth, left]) => left === 0 && (then.get(booth) ?? 0) > 0);
    }
    case "item-made":
      return some(fresh);
    case "stock-changed":
      return some((r, was) => changed(r, was, "on_hand"));
    case "problem-raised":
      return some((r) => fresh(r) && r.raised_by === me);
    case "problem-solved":
      return some((r, was) => Boolean(r.resolved_at) && !was?.resolved_at);
    case "company-made":
      return some(fresh);
    case "call-logged":
      return some((r) => fresh(r) && r.kind !== "system");
    case "follow-up-set":
      return some((r) => fresh(r) && Boolean(r.next_follow_up_at));
    case "stage-moved":
      return some((r, was) => changed(r, was, "stage"));
    case "contract-signed":
      return some((r, was) => r.stage === "won" && Boolean(was) && was!.stage !== "won");
    case "request-answered":
      return some((r, was) => was?.state === "new" && r.state !== "new" && r.state !== "spam");
    case "payment-recorded":
    case "invoice-made":
    case "cost-added":
      return some(fresh);
    case "invoice-issued":
      return some((r, was) => (r.status === "issued" || r.status === "registered") && was?.status !== r.status && was?.status !== "issued");
  }
}
