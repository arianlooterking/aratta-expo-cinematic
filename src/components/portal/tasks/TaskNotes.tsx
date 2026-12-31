"use client";

import { MessageSquareText, Trash2 } from "lucide-react";
import { useState } from "react";
import { relativeTime } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import type { Task } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { personName, StaffAvatar } from "../people";
import { useCollection, useNow, usePortal } from "../PortalProvider";
import { Button, IconButton, Sheet, Textarea } from "../ui";

/** What people wrote about a task. The one who gave it and the one doing it are told about a new note. */
export function TaskNotes({ task }: { task: Task }) {
  const { lang, store, user, can } = usePortal();
  const x = useExhibition();
  const now = useNow();
  const fa = lang === "fa";
  const { rows } = useCollection("task_comments", { column: "task_id", value: task.id });
  const notes = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  if (!notes.length && !can.edit) return null;

  return (
    <div className="grid gap-2">
      <span className="flex items-center gap-2 text-[13px] font-medium text-p-ink-2">
        <MessageSquareText className="size-4" />
        {fa ? "یادداشت ها" : "Notes"}
      </span>
      {notes.length ? (
        <ul className="grid gap-2">
          {notes.map((n) => {
            const author = n.author_id ? x.staffById.get(n.author_id) : null;
            return (
              <li key={n.id} className="flex items-start gap-2.5 rounded-xl bg-p-surface-2 px-3 py-2">
                <StaffAvatar staff={author} size={26} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-p-ink-3">
                    <span className="font-semibold text-p-ink-2">{personName(author, lang)}</span> · {relativeTime(lang, n.created_at, new Date(now))}
                  </p>
                  <p dir="auto" className="mt-0.5 whitespace-pre-line break-words text-sm leading-6">{n.body}</p>
                </div>
                {n.author_id === user.id ? (
                  <IconButton size="sm" label={fa ? "حذف یادداشت" : "Delete the note"} onClick={() => store.remove("task_comments", n.id)}>
                    <Trash2 className="size-3.5" />
                  </IconButton>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {can.edit ? (
        <form
          className="grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const body = text.trim();
            if (!body) return;
            setBusy(true);
            const res = await store.insert("task_comments", { id: newId(), task_id: task.id, author_id: user.id, body });
            setBusy(false);
            if (res.ok) setText("");
          }}
        >
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} className="min-h-16" placeholder={fa ? "چه شد؟ چه چیزی کم است؟" : "What happened? What is missing?"} aria-label={fa ? "یادداشت تازه" : "New note"} />
          {text.trim() ? (
            <Button type="submit" size="sm" tone="primary" disabled={busy} className="justify-self-end">
              {fa ? "ثبت یادداشت" : "Add the note"}
            </Button>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

/** "I'm stuck": says what is in the way and marks the task, so the one who gave it hears about it. */
export function StuckSheet({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={Boolean(task)} onClose={onClose} closeLabel={fa ? "بستن" : "Close"} title={fa ? "گیر کرده ام" : "I'm stuck"}>
      {task ? <StuckForm key={task.id} task={task} onClose={onClose} /> : null}
    </Sheet>
  );
}

function StuckForm({ task, onClose }: { task: Task; onClose: () => void }) {
  const { lang, store, user, toast } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const giver = task.created_by && task.created_by !== user.id ? x.staffById.get(task.created_by) : null;
  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const body = text.trim();
        const noted = body ? (await store.insert("task_comments", { id: newId(), task_id: task.id, author_id: user.id, body })).ok : true;
        const res = noted ? await store.update("tasks", task.id, { status: "blocked" }) : null;
        setBusy(false);
        if (!res?.ok) return;
        toast(giver ? (fa ? `${personName(giver, lang)} خبردار شد` : `${personName(giver, lang)} has been told`) : fa ? "ثبت شد" : "Saved");
        onClose();
      }}
    >
      <p className="text-sm font-semibold">{task.title}</p>
      <label className="grid gap-1.5">
        <span className="text-[13px] font-medium text-p-ink-2">{fa ? "چه چیزی جلوی کار را گرفته؟" : "What is in the way?"}</span>
        <Textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
      </label>
      <div className="flex justify-end gap-2">
        <Button tone="ghost" onClick={onClose}>
          {fa ? "انصراف" : "Cancel"}
        </Button>
        <Button tone="primary" type="submit" disabled={busy}>
          {giver ? (fa ? `خبر به ${personName(giver, lang)}` : `Tell ${personName(giver, lang)}`) : fa ? "ثبت" : "Save"}
        </Button>
      </div>
    </form>
  );
}
