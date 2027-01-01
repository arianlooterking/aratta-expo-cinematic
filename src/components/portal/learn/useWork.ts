"use client";

import { useMemo } from "react";
import { goodWeeks, learnBadges, levelOf, points, workBadges, workRecord, type WorkRows } from "@/lib/portal/achievements";
import { learningTotals, progressFromRows, rightsOf, sectionStates, type Progress } from "@/lib/portal/learning";
import type { CollectionStatus, StaffMember } from "@/lib/portal/types";
import { useHomeCollection, useNow, usePortal } from "../PortalProvider";

function together(...all: CollectionStatus[]): "loading" | "ready" {
  return all.includes("loading") ? "loading" : "ready";
}

/** Everything one person did, over every exhibition. Without an id: everyone's, for the team table. */
export function useWorkRows(id: string | null): { rows: WorkRows; status: "loading" | "ready" } {
  const tasks = useHomeCollection("tasks", id ? { column: "assignee_id", value: id } : null);
  const activities = useHomeCollection("activities", id ? { column: "author_id", value: id } : null);
  const deals = useHomeCollection("deals", id ? { column: "owner_id", value: id } : null);
  const orders = useHomeCollection("equipment_orders");
  const problems = useHomeCollection("problems");
  const rows = useMemo<WorkRows>(
    () => ({ tasks: tasks.rows, activities: activities.rows, deals: deals.rows, orders: orders.rows, problems: problems.rows }),
    [tasks.rows, activities.rows, deals.rows, orders.rows, problems.rows],
  );
  return { rows, status: together(tasks.status, activities.status, deals.status, orders.status, problems.status) };
}

/** Lessons, badges and level of one person. `mine` is what this device knows about the person themselves. */
export function useAchievements(person: Pick<StaffMember, "id" | "role" | "departments">, mine?: Progress) {
  const { home } = usePortal();
  const now = useNow();
  const { rows, status } = useWorkRows(person.id);
  const saved = useHomeCollection("learning_progress", { column: "staff_id", value: person.id }, !mine);
  const thanks = useHomeCollection("recognitions", { column: "staff_id", value: person.id });
  const progress = useMemo(() => mine ?? progressFromRows(saved.rows), [mine, saved.rows]);
  return useMemo(() => {
    const can = rightsOf(person);
    const all = workRecord(person.id, rows, now, "all");
    const totals = learningTotals(progress, can);
    const notes = [...thanks.rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return {
      status,
      rows,
      now,
      can,
      progress,
      totals,
      all,
      notes,
      /** Thanks are only readable for the person and managers. */
      notesReady: thanks.status === "live",
      sections: sectionStates(progress, can),
      learning: learnBadges(totals),
      work: workBadges(all, goodWeeks(person.id, rows.tasks, now)),
      level: levelOf(points(totals.stars, all, notes.length)),
      isMe: person.id === home.user.id,
    };
  }, [person, rows, now, progress, thanks.rows, thanks.status, status, home.user.id]);
}

export type Achievements = ReturnType<typeof useAchievements>;
