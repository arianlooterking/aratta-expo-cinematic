"use client";

import { Check, ListTodo, Play } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { taskStatusLabel } from "@/lib/portal/labels";
import type { ChatMessage, Task } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { shortName, StaffAvatar } from "../people";
import { useCollection, useNow, usePortal } from "../PortalProvider";
import { DueChip } from "../tasks/Tasks";
import { Button, Pill } from "../ui";

const TONE = { todo: "neutral", in_progress: "info", blocked: "danger", done: "ok", cancelled: "neutral" } as const;

/** A request in the chat: the task as it stands now, with the next step for whoever has it. */
export function RequestCard({ message }: { message: ChatMessage }) {
  const { lang, user, store, can, toast } = usePortal();
  const x = useExhibition();
  const now = useNow();
  const fa = lang === "fa";
  const here = x.tasks.find((t) => t.id === message.entity_id);
  // Of another exhibition, or of none: read on its own.
  const other = useCollection("tasks", { column: "id", value: message.entity_id ?? "" }, !here && Boolean(message.entity_id));
  const task = here ?? (other.rows[0] as Task | undefined);
  if (!task) return <p className="text-[15px] leading-7">{message.body}</p>;
  const who = task.assignee_id ? (x.staffById.get(task.assignee_id) ?? null) : null;
  const over = task.status === "done" || task.status === "cancelled";
  const mine = task.assignee_id === user.id;
  const step = async (patch: Partial<Task>, said: string) => {
    if ((await store.update("tasks", task.id, patch)).ok) toast(said);
  };
  return (
    <div data-request-card className="my-1 grid w-full max-w-md gap-2.5 rounded-2xl border border-p-line bg-p-surface p-3 shadow-[var(--p-shadow)]" onClick={(e) => e.stopPropagation()}>
      <Link href={`/${lang}/staff/tasks/${task.id}`} className="flex items-start gap-2.5">
        <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl", over ? "bg-p-ok-soft text-p-ok" : "bg-p-brand-soft text-p-brand")}>{over ? <Check className="size-4" /> : <ListTodo className="size-4" />}</span>
        <span className="min-w-0 flex-1">
          <span dir="auto" className={cn("block text-[15px] font-semibold leading-6", over && "text-p-ink-2")}>{task.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <Pill tone={TONE[task.status]} className="h-5 px-1.5 text-[11px]">{taskStatusLabel[task.status][lang]}</Pill>
            {over ? null : <DueChip due={task.due_at} now={now} />}
            <span className="inline-flex min-w-0 items-center gap-1 text-xs text-p-ink-2">
              {who ? <StaffAvatar staff={who} size={18} /> : null}
              <bdi className="truncate">{mine ? (fa ? "با شما" : "Yours") : who ? (fa ? `با ${shortName(who, lang)}` : shortName(who, lang)) : fa ? "هنوز کسی برنداشته" : "Nobody yet"}</bdi>
            </span>
          </span>
        </span>
      </Link>
      {can.edit && !over && (mine || !task.assignee_id) ? (
        <div className="flex gap-2">
          {!task.assignee_id ? (
            <Button size="sm" tone="primary" className="flex-1" onClick={() => void step({ assignee_id: user.id, status: "in_progress" }, fa ? "کار با شماست" : "It's yours now")}>
              {fa ? "من انجام می دهم" : "I'll do it"}
            </Button>
          ) : task.status === "in_progress" ? null : (
            <Button size="sm" tone="primary" icon={<Play className="size-3.5 rtl:-scale-x-100" />} className="flex-1" onClick={() => void step({ status: "in_progress" }, fa ? "شروع شد" : "Started")}>
              {fa ? "شروع" : "Start"}
            </Button>
          )}
          {task.assignee_id ? (
            <Button size="sm" tone={task.status === "in_progress" ? "primary" : undefined} icon={<Check className="size-3.5" />} className="flex-1" onClick={() => void step({ status: "done" }, fa ? "انجام شد. آفرین!" : "Done. Well done!")}>
              {fa ? "انجام شد" : "Done"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
