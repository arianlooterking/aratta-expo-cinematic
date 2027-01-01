"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { afterFinish, joinProgress, NOTHING, parseProgress, progressFromRows, sameDone, type Part, type Progress } from "@/lib/portal/learning";
import { LESSON, type LessonKey } from "@/lib/portal/lessons";
import { useHomeCollection, usePersistentState, usePortal } from "../PortalProvider";

export type Asked = { key: LessonKey; /** Only the tour, without the questions: "show me" during a practice. */ only?: boolean };

type LearningValue = {
  progress: Progress;
  /** Where progress is kept: with the person's account, or only on this device until the database has the table. */
  kept: "loading" | "account" | "device";
  finish: (key: LessonKey, part: Part) => { newStar: boolean; badge: "silver" | "gold" | null };
  /** A lesson asked for that starts once its page is open. */
  asked: Asked | null;
  ask: (asked: Asked | null) => void;
  practise: (key: LessonKey) => void;
  stopPractice: (to?: string) => void;
};

const LearningContext = createContext<LearningValue | null>(null);

export function useLearning() {
  const value = useContext(LearningContext);
  if (!value) throw new Error("useLearning must be used inside LearningProvider");
  return value;
}

/** Keeps what someone has learned, above the practice switch, so a practice counts for the real person. */
export function LearningProvider({ children }: { children: ReactNode }) {
  const { lang, home, can, enterPractice, leavePractice } = usePortal();
  const router = useRouter();
  const { user, store } = home;
  const [raw, setRaw] = usePersistentState<string>(`aratta.portal.learning.v1.${user.id}`, "");
  const saved = useHomeCollection("learning_progress", { column: "staff_id", value: user.id });
  const [asked, ask] = useState<Asked | null>(null);

  const local = useMemo(() => parseProgress(raw), [raw]);
  const remote = useMemo(() => progressFromRows(saved.rows), [saved.rows]);
  const progress = useMemo(() => joinProgress(local, remote), [local, remote]);
  const kept = saved.status === "loading" ? "loading" : saved.status === "error" ? "device" : "account";

  // Whatever this device knows and the account doesn't is saved, once per change.
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (saved.status !== "live") return;
    for (const [key, done] of Object.entries(progress) as Array<[LessonKey, NonNullable<Progress[LessonKey]>]>) {
      if (sameDone(done, remote[key])) continue;
      const mark = `${key}:${done.tours}:${done.quizzes}:${done.practices}`;
      if (tried.current.has(mark)) continue;
      tried.current.add(mark);
      const row = saved.rows.find((r) => r.lesson === key);
      if (row) void store.update("learning_progress", row.id, { ...done });
      else void store.insert("learning_progress", { id: crypto.randomUUID(), staff_id: user.id, lesson: key, ...done });
    }
  }, [saved.status, saved.rows, progress, remote, store, user.id]);

  const finish = useCallback<LearningValue["finish"]>(
    (key, part) => {
      const after = afterFinish(progress, key, part, can);
      setRaw(JSON.stringify(after.progress));
      return { newStar: after.newStar, badge: after.badge };
    },
    [progress, can, setRaw],
  );

  const base = `/${lang}/staff`;
  const practise = useCallback(
    (key: LessonKey) => {
      const practice = LESSON[key].practice;
      if (!practice) return;
      ask(null);
      enterPractice(key);
      router.push(`${base}${practice.route}`);
    },
    [enterPractice, router, base],
  );
  const stopPractice = useCallback(
    (to = "/learn") => {
      ask(null);
      leavePractice();
      router.push(`${base}${to}`);
    },
    [leavePractice, router, base],
  );

  const value = useMemo<LearningValue>(
    () => ({ progress, kept, finish, asked, ask, practise, stopPractice }),
    [progress, kept, finish, asked, practise, stopPractice],
  );
  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
}

export const doneOf = (progress: Progress, key: LessonKey) => progress[key] ?? NOTHING;
