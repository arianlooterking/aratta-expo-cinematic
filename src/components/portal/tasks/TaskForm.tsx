"use client";

import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { num, pick, sep } from "@/lib/portal/format";
import { taskPriorityLabel, taskStatusLabel } from "@/lib/portal/labels";
import { newId } from "@/lib/portal/store";
import { spaceLabel } from "@/lib/portal/space-use";
import { REQUESTS, taskIdeas } from "@/lib/portal/task-ideas";
import type { Booth, Company, Task } from "@/lib/portal/types";
import { checklistOf, type ChecklistItem } from "@/lib/portal/work";
import { useExhibition } from "../ExhibitionProvider";
import { DateQuick, PickerField, dayToIso, isoToDay } from "../fields";
import { PeopleChips, shortName } from "../people";
import { usePortal } from "../PortalProvider";
import { Button, Field, IconButton, Input, Segmented, Select, Sheet, Textarea } from "../ui";

const PRIORITIES = Object.keys(taskPriorityLabel) as Array<keyof typeof taskPriorityLabel>;
const STATUSES = Object.keys(taskStatusLabel) as Array<keyof typeof taskStatusLabel>;

export type TaskPreset = {
  company?: Company | null;
  booth?: Booth | null;
  title?: string;
  /** Who gets it: opens with these colleagues chosen. */
  people?: readonly string[];
  /** Asked for in the team chat: the ready texts are what colleagues ask each other. */
  request?: boolean;
};

/**
 * Create or edit a team task. A new one asks only what, who and when, with the
 * rest folded away; given to several people it becomes one task for each.
 */
export function TaskForm({
  open,
  onClose,
  task,
  preset,
  onMade,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  preset?: TaskPreset;
  /** The new tasks, one for each person, once they are saved. */
  onMade?: (tasks: Array<Pick<Task, "id" | "title" | "assignee_id">>) => void;
}) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={open} onClose={onClose} closeLabel={fa ? "بستن" : "Close"} title={task ? (fa ? "ویرایش کار" : "Edit task") : preset?.request ? (fa ? "درخواست از همکار" : "Ask a colleague") : preset?.people ? (fa ? "سپردن کار" : "Give work") : fa ? "کار جدید" : "New task"}>
      {open ? <Body task={task ?? null} preset={preset} onClose={onClose} onMade={onMade} /> : null}
    </Sheet>
  );
}

function Body({ task, preset, onClose, onMade }: { task: Task | null; preset?: TaskPreset; onClose: () => void; onMade?: (tasks: Array<Pick<Task, "id" | "title" | "assignee_id">>) => void }) {
  const { lang, store, toast, user, can } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const staff = x.staff.filter((s) => s.status !== "suspended");
  const [title, setTitle] = useState(task?.title ?? preset?.title ?? "");
  // A manager usually gives work away; everyone else writes their own list.
  const [people, setPeople] = useState<string[]>(preset?.people ? [...preset.people] : can.manage && staff.length > 1 ? [] : [user.id]);
  const [more, setMore] = useState(Boolean(task || preset?.company || preset?.booth));
  const [priority, setPriority] = useState<Task["priority"]>(task?.priority ?? "normal");
  const [due, setDue] = useState<string | null>(isoToDay(task?.due_at) ?? null);
  const [company, setCompany] = useState<Company | null>(task?.company_id ? (x.companyById.get(task.company_id) ?? null) : (preset?.company ?? null));
  const [booth, setBooth] = useState<Booth | null>(task?.booth_id ? (x.booths.find((b) => b.id === task.booth_id) ?? null) : (preset?.booth ?? null));
  const [items, setItems] = useState<ChecklistItem[]>(checklistOf(task?.checklist));
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const addItem = () => {
    const text = draft.trim();
    if (!text) return;
    setItems((list) => [...list, { id: newId(), text, done: false }]);
    setDraft("");
  };

  // What the form says once the work is handed out.
  const given = () => {
    const others = people.filter((id) => id !== user.id);
    if (!others.length) return fa ? "کار ثبت شد" : "Task added";
    if (people.length > 1) return fa ? `به ${num(lang, people.length)} نفر سپرده شد و خبردار شدند` : `Given to ${people.length} people, who have been notified`;
    const name = shortName(x.staffById.get(others[0]), lang);
    return fa ? `به ${name} سپرده شد و خبردار شد` : `Given to ${name}, who has been notified`;
  };

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const name = title.trim();
        if (!name) return;
        setBusy(true);
        const fields = {
          title: name,
          description: String(f.get("description") ?? "").trim() || null,
          status: String(f.get("status") ?? "todo") as Task["status"],
          priority,
          due_at: dayToIso(due, 17),
          company_id: company?.id ?? null,
          booth_id: booth?.id ?? null,
          deal_id: booth?.deal_id ?? (company ? (x.deals.find((d) => d.company_id === company.id)?.id ?? null) : null),
          checklist: items,
        };
        let ok: boolean;
        if (task) {
          ok = (await store.update("tasks", task.id, { ...fields, assignee_id: String(f.get("assignee_id") || "") || null })).ok;
        } else {
          const row = (assignee_id: string | null) => ({ id: newId(), exhibition_id: x.exhibition?.id ?? null, created_by: user.id, assignee_id, ...fields });
          const rows = (people.length ? people : [null]).map(row);
          ok = rows.length > 1 ? (await store.insertMany("tasks", rows)).ok : (await store.insert("tasks", rows[0])).ok;
          if (ok) onMade?.(rows);
        }
        setBusy(false);
        if (!ok) return;
        // In the chat the request itself appears, which says the same.
        if (task || !onMade) toast(task ? (fa ? "ذخیره شد" : "Saved") : given());
        onClose();
      }}
    >
      <Field label={fa ? "چه کاری؟ *" : "What needs doing? *"}>
        <Input name="title" required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      {!task && !title.trim() ? (
        <div className="-mt-2 flex flex-wrap gap-1.5" role="group" aria-label={fa ? "کارهای آماده" : "Ready-made tasks"}>
          {(preset?.request ? REQUESTS : taskIdeas(x.phase)).map((idea) => (
            <button key={idea.key} type="button" onClick={() => setTitle(idea[lang])} className="min-h-8 rounded-lg bg-p-sunken px-2.5 py-1 text-start text-xs font-medium text-p-ink-2 transition-colors hover:bg-p-line">
              {idea[lang]}
            </button>
          ))}
        </div>
      ) : null}
      {task ? (
        <Field label={fa ? "مسئول" : "Who"}>
          <Select name="assignee_id" defaultValue={task.assignee_id ?? ""}>
            <option value="">{fa ? "بدون مسئول" : "Nobody yet"}</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id === user.id ? (fa ? "خودم" : "Me") : (s.display_name ?? s.email)}
                {s.job_title ? `${sep(lang)}${s.job_title}` : ""}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <div className="grid gap-1.5">
          <span className="text-[13px] font-medium text-p-ink-2">{fa ? "به چه کسی؟" : "Who does it?"}</span>
          <PeopleChips people={staff} value={people} onChange={setPeople} />
          <span className="text-xs text-p-ink-3">
            {people.length > 1
              ? fa
                ? `برای هر نفر یک کار جدا ساخته می شود (${num(lang, people.length)} کار)`
                : `Each person gets their own task (${people.length} tasks)`
              : people.length
                ? fa
                  ? "می توانید چند نفر را انتخاب کنید"
                  : "You can pick several people"
                : fa
                  ? "کسی انتخاب نشده؛ کار در فهرست «بدون مسئول» می ماند تا یکی آن را بردارد"
                  : "Nobody picked: it waits under “unassigned” until somebody takes it"}
          </span>
        </div>
      )}
      <DateQuick label={fa ? "تا کی؟" : "By when?"} value={due} onChange={setDue} />
      <div className="grid gap-1.5">
        <span className="text-[13px] font-medium text-p-ink-2">{fa ? "اولویت" : "Priority"}</span>
        <Segmented size="sm" value={priority} onChange={setPriority} options={PRIORITIES.map((p) => ({ value: p, label: taskPriorityLabel[p][lang] }))} />
      </div>
      {more ? (
        <>
          <Field label={fa ? "توضیح" : "Details"}>
            <Textarea name="description" defaultValue={task?.description ?? ""} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={fa ? "مربوط به شرکت" : "About a company"}>
              <PickerField
                value={company}
                items={x.companies}
                getKey={(c) => c.id}
                getLabel={(c) => pick(lang, c.name_fa, c.name_en)}
                onChange={setCompany}
                clearable
                placeholder={fa ? "اختیاری" : "Optional"}
                emptyText={fa ? "شرکتی پیدا نشد" : "No company found"}
              />
            </Field>
            <Field label={fa ? "مربوط به غرفه" : "About a booth"}>
              <PickerField
                value={booth}
                items={x.booths}
                getKey={(b) => b.id}
                getLabel={(b) => b.code}
                getHint={(b) => {
                  const d = b.deal_id ? x.dealById.get(b.deal_id) : null;
                  const c = d ? x.companyById.get(d.company_id) : null;
                  return c ? pick(lang, c.name_fa, c.name_en) : spaceLabel(b, lang) || null;
                }}
                onChange={setBooth}
                clearable
                placeholder={fa ? "اختیاری" : "Optional"}
                emptyText={fa ? "غرفه ای پیدا نشد" : "No booth found"}
              />
            </Field>
          </div>
          <div className="grid gap-2">
            <span className="text-[13px] font-medium text-p-ink-2">{fa ? "چک لیست" : "Checklist"}</span>
            {items.length ? (
              <ul className="grid gap-1">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 rounded-xl bg-p-surface-2 px-2 py-1">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={(e) => setItems((list) => list.map((i) => (i.id === item.id ? { ...i, done: e.target.checked } : i)))}
                      className="size-4 accent-[var(--p-brand)]"
                      aria-label={item.text}
                    />
                    <span className={item.done ? "flex-1 text-sm text-p-ink-3 line-through" : "flex-1 text-sm"}>{item.text}</span>
                    <IconButton size="sm" label={fa ? "حذف" : "Remove"} onClick={() => setItems((list) => list.filter((i) => i.id !== item.id))}>
                      <Trash2 className="size-3.5" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addItem();
                  }
                }}
                placeholder={fa ? "مرحله تازه و Enter" : "Add a step and press Enter"}
              />
              <IconButton label={fa ? "افزودن مرحله" : "Add step"} tone="quiet" onClick={addItem}>
                <Plus className="size-4" />
              </IconButton>
            </div>
          </div>
          {task ? (
            <Field label={fa ? "وضعیت" : "Status"}>
              <Select name="status" defaultValue={task.status}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {taskStatusLabel[s][lang]}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
        </>
      ) : (
        <button type="button" onClick={() => setMore(true)} className="flex h-9 items-center gap-1.5 justify-self-start rounded-lg px-1 text-[13px] font-medium text-p-brand hover:underline">
          <ChevronDown className="size-4" />
          {fa ? "توضیح، شرکت، غرفه یا چک لیست" : "Details, company, booth or checklist"}
        </button>
      )}
      <div className="flex justify-end gap-2">
        <Button tone="ghost" onClick={onClose}>
          {fa ? "انصراف" : "Cancel"}
        </Button>
        <Button tone="primary" type="submit" disabled={busy}>
          {task ? (fa ? "ذخیره" : "Save") : people.some((id) => id !== user.id) ? (fa ? "سپردن کار" : "Give the task") : fa ? "ثبت کار" : "Add task"}
        </Button>
      </div>
    </form>
  );
}
