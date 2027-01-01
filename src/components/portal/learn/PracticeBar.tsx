"use client";

import { Check, Dumbbell, Eye, LogOut } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { num } from "@/lib/portal/format";
import { LESSON, type Practice } from "@/lib/portal/lessons";
import { CHECK_TABLES, checkDone } from "@/lib/portal/practice";
import type { AnyRow } from "@/lib/portal/store";
import { useCollection, usePortal } from "../PortalProvider";
import { Confetti, Prize, useTour } from "../Tour";
import { Button, Sheet } from "../ui";
import { useLearning } from "./LearningProvider";

/** True once a step of the practice was done, and stays so. */
function useStep(step: Practice["steps"][number] | undefined) {
  const { rows, status } = useCollection(step ? CHECK_TABLES[step.check] : "tasks", null, Boolean(step));
  const [before, setBefore] = useState<readonly AnyRow[] | null>(null);
  const [done, setDone] = useState(false);
  const now = rows as unknown as readonly AnyRow[];
  if (step && before === null && status === "live") setBefore(now);
  if (step && before !== null && !done && checkDone(step.check, before, now)) setDone(true);
  return done;
}

/** Under the top bar while someone practises: what to do, what is done, and the way out. */
export function PracticeBar() {
  const { lang, practice, toasts, dismissToast } = usePortal();
  const { finish, stopPractice } = useLearning();
  const { start } = useTour();
  const fa = lang === "fa";
  const lesson = practice ? LESSON[practice] : null;
  // Never more than two steps: a test holds the lessons to that.
  const steps = lesson?.practice?.steps ?? [];
  const first = useStep(steps[0]);
  const second = useStep(steps[1]);
  const ticks = [first, second].slice(0, steps.length);
  const [earned, setEarned] = useState<ReturnType<typeof finish> | null>(null);
  const [open, setOpen] = useState(false);
  const all = steps.length > 0 && ticks.every(Boolean);
  if (!lesson) return null;

  return (
    <div className="border-t-2 border-p-violet bg-p-violet-soft px-3 py-2 sm:px-5" role="region" aria-label={fa ? "تمرین" : "Practice"}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex min-w-0 flex-1 items-center gap-2 text-[13px] font-semibold text-p-violet">
          <Dumbbell className="size-4 shrink-0" />
          <span>
            {fa ? "تمرین" : "Practice"}
            {steps.length > 1 && !all ? <span className="sm:hidden">{fa ? ` ${num(lang, ticks.indexOf(false) + 1)} از ${num(lang, steps.length)}` : ` ${ticks.indexOf(false) + 1} of ${steps.length}`}</span> : null}
            <span className="font-normal text-p-ink-2">{fa ? "، داده نمونه" : ", sample data"}</span>
          </span>
        </p>
        <div className="flex gap-1.5">
          <Button size="sm" tone="secondary" icon={<Eye className="size-3.5" />} onClick={() => start(lesson.key, { only: true })}>
            {fa ? "نشانم بده" : "Show me"}
          </Button>
          <Button size="sm" tone="secondary" icon={<LogOut className="size-3.5 rtl:-scale-x-100" />} onClick={() => stopPractice()}>
            {fa ? "پایان" : "Leave"}
          </Button>
        </div>
        {steps.length ? (
          // Phones show only the step that is on now: the page below needs the room.
          <ol className={cn("grid w-full gap-1.5 sm:flex sm:flex-wrap sm:gap-x-6", all && "max-sm:hidden")}>
            {steps.map((s, i) => (
              <li key={s.check} className={cn("flex items-start gap-2 text-[13px] leading-6", i !== ticks.indexOf(false) && "max-sm:hidden", ticks[i] ? "text-p-ink-3 line-through" : i === ticks.indexOf(false) ? "font-semibold text-p-ink" : "text-p-ink-2")}>
                <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold no-underline", ticks[i] ? "bg-p-ok text-white" : "bg-p-surface text-p-violet ring-1 ring-p-violet/40")}>
                  {ticks[i] ? <Check className="size-3.5" /> : num(lang, i + 1)}
                </span>
                {s.text[lang]}
              </li>
            ))}
          </ol>
        ) : null}
        {all ? (
          <Button
            tone="primary"
            className="w-full animate-sheet sm:w-auto"
            autoFocus
            onClick={() => {
              if (!earned) setEarned(finish(lesson.key, "practices"));
              // The last "saved" note would lie over the button of the sheet that opens now.
              for (const t of toasts) dismissToast(t.id);
              setOpen(true);
            }}
          >
            {fa ? "انجام شد! ستاره ام را بگیرم" : "Done! Collect my star"}
          </Button>
        ) : null}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={lesson.practice?.title[lang] ?? lesson.title[lang]} closeLabel={fa ? "بستن" : "Close"}>
        <div className="relative grid gap-4 pb-2">
          <Confetti />
          <Prize lesson={lesson} earned={earned ?? undefined} />
          <p className="text-center text-sm leading-6 text-p-ink-3">{fa ? "همین کار را در پورتال واقعی هم می توانید انجام دهید." : "You can now do the same in the real portal."}</p>
          <Button tone="primary" size="lg" onClick={() => stopPractice()}>
            {fa ? "برگشت به پورتال واقعی" : "Back to the real portal"}
          </Button>
          <Button tone="ghost" onClick={() => setOpen(false)}>
            {fa ? "باز هم تمرین می کنم" : "Keep practising"}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
