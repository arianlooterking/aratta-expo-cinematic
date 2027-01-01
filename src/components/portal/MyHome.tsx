"use client";

import Link from "next/link";
import { ArrowUpRight, Building2, Check, CircleCheckBig, Hand, LayoutDashboard, Map as MapIcon, MessagesSquare, PackageCheck, Phone, Play, Plus, TriangleAlert } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { countdownText } from "@/lib/portal/countdown";
import { date, num, pick, relativeTime, sep, weekdayDate } from "@/lib/portal/format";
import { boothStatusLabel, dealStageLabel } from "@/lib/portal/i18n";
import { dueGroupLabel, taskPriorityLabel, taskStatusLabel } from "@/lib/portal/labels";
import { dueFollowUps } from "@/lib/portal/metrics";
import { freeTasks, myWork } from "@/lib/portal/my-work";
import { salesTone, spaceGroupLabel, spaceLabel, type SpaceGroup } from "@/lib/portal/space-use";
import type { Task } from "@/lib/portal/types";
import { checklistOf, checklistProgress } from "@/lib/portal/work";
import { AskBox } from "./assistant/AskBox";
import { useExhibition } from "./ExhibitionProvider";
import { LearnCard } from "./learn/LearnCard";
import { ProblemCard } from "./ProblemFlag";
import { useCollection, useNow, usePortal } from "./PortalProvider";
import { DueChip, Links, priorityTone, TaskSheet } from "./tasks/Tasks";
import { TaskForm } from "./tasks/TaskForm";
import { StuckSheet } from "./tasks/TaskNotes";
import { Button, Card, Empty, Pill, SectionTitle, Skeleton, TonePill } from "./ui";

/** The first page of an employee: what is mine to do, in order, with one button for the next step. */
export function MyHome() {
  const { lang, user, can, store, toast } = usePortal();
  const x = useExhibition();
  const now = useNow();
  const fa = lang === "fa";
  const base = `/${lang}/staff`;
  // Every task of mine, also from another exhibition or none.
  const tasks = useCollection("tasks", { column: "assignee_id", value: user.id });
  const me = x.staffById.get(user.id);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);
  const [stuck, setStuck] = useState<Task | null>(null);

  const work = useMemo(() => myWork(tasks.rows as Task[], user.id, new Date(now)), [tasks.rows, user.id, now]);
  const free = useMemo(() => freeTasks(x.tasks), [x.tasks]);
  const booths = useMemo(
    () => x.booths.filter((b) => b.manager_ids.includes(user.id)).sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })),
    [x.booths, user.id],
  );
  const followUps = useMemo(() => dueFollowUps(x.deals.filter((d) => d.owner_id === user.id), new Date(now)), [x.deals, user.id, now]);
  const problems = x.openProblems.filter((p) => p.assignee_id === user.id);

  if (!x.ready || tasks.status === "loading") return <MyHomeSkeleton />;

  const open = [...(tasks.rows as Task[]), ...x.tasks].find((t) => t.id === openId) ?? null;
  const step = async (t: Task, status: Task["status"], said: string) => {
    if ((await store.update("tasks", t.id, { status })).ok) toast(said);
  };
  let toHandle = 0;
  for (const s of x.equipmentByBooth.values()) toHandle += x.phase === "strike" || x.phase === "after" ? s.toCollect : s.toDeliver;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 lg:py-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-p-gold">{weekdayDate(lang, new Date(now))}</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[28px]">
            {fa ? "سلام، " : "Hello, "}
            <bdi>{me?.display_name ?? user.name}</bdi>
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-p-ink-3">
            {work.open
              ? fa
                ? `${num(lang, work.open)} کار با شماست${work.overdue ? `، ${num(lang, work.overdue)} تا دیر شده` : ""}.`
                : `You have ${work.open} ${work.open === 1 ? "task" : "tasks"}${work.overdue ? `, ${work.overdue} overdue` : ""}.`
              : fa
                ? "الان کاری روی دست شما نیست."
                : "Nothing on your list right now."}
          </p>
        </div>
        {x.exhibition ? (
          <div className="min-w-0 rounded-2xl border border-p-line bg-p-surface px-4 py-3 shadow-[var(--p-shadow)] sm:max-w-sm">
            <p className="text-sm font-semibold leading-6">{pick(lang, x.exhibition.name_fa, x.exhibition.name_en)}</p>
            <p className="mt-0.5 text-xs leading-5 text-p-ink-3">
              <span className="font-semibold text-p-gold">{countdownText(lang, x.exhibition)}</span>
              {x.exhibition.starts_on ? `${sep(lang)}${date(lang, x.exhibition.starts_on)}` : ""}
            </p>
          </div>
        ) : null}
      </div>

      <LearnCard />
      <AskBox />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-5">
          {problems.length ? (
            <Card className="grid gap-3 border-p-danger/40 p-4 sm:p-5">
              <SectionTitle
                title={
                  <span className="flex items-center gap-2 text-p-danger">
                    <TriangleAlert className="size-4" />
                    {fa ? "مشکلی که باید حل کنید" : "Problems for you to solve"}
                  </span>
                }
              />
              <ul className="grid gap-2">
                {problems.map((p) => (
                  <ProblemCard key={p.id} problem={p} />
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="overflow-hidden" data-tour="my-tasks">
            <div className="p-4 sm:px-5">
              <SectionTitle
                title={fa ? "کارهای من" : "My tasks"}
                hint={work.open ? (fa ? "به ترتیب مهلت. روی هر کار بزنید تا جزئیاتش باز شود." : "In the order they are due. Tap one for its details.") : undefined}
                action={
                  can.edit ? (
                    <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
                      {fa ? "کار جدید" : "New task"}
                    </Button>
                  ) : null
                }
              />
            </div>
            {work.open ? (
              work.groups.map(({ group, tasks: list }) => (
                <section key={group} className="border-t border-p-line">
                  <h3 className={cn("bg-p-surface-2 px-4 py-1.5 text-xs font-semibold sm:px-5", group === "overdue" ? "text-p-danger" : "text-p-ink-3")}>{dueGroupLabel[group][lang]}</h3>
                  <ul className="divide-y divide-p-line">
                    {list.map((t) => (
                      <TaskRow
                        key={t.id}
                        task={t}
                        now={now}
                        onOpen={() => setOpenId(t.id)}
                        onStart={() => step(t, "in_progress", fa ? "شروع شد" : "Started")}
                        onDone={() => step(t, "done", fa ? "انجام شد. خسته نباشید!" : "Done. Well done!")}
                        onStuck={() => setStuck(t)}
                      />
                    ))}
                  </ul>
                </section>
              ))
            ) : (
              <div className="border-t border-p-line">
                <Empty
                  icon={<CircleCheckBig className="size-6" />}
                  title={fa ? "کاری نمانده" : "All clear"}
                  hint={
                    free.length && can.edit
                      ? fa
                        ? "وقتی کاری به شما سپرده شود این جا می آید. تا آن موقع می توانید یکی از کارهای بدون مسئول را بردارید."
                        : "New work given to you appears here. Until then you can take one of the unassigned tasks."
                      : fa
                        ? "وقتی کاری به شما سپرده شود این جا و در اعلان ها می بینید."
                        : "When somebody gives you work, you see it here and in your notifications."
                  }
                />
              </div>
            )}
            {work.done.length ? <DoneList tasks={work.done} onOpen={setOpenId} /> : null}
          </Card>

          {free.length ? (
            <Card className="p-4 sm:p-5">
              <SectionTitle
                title={fa ? "کارهای بدون مسئول" : "Nobody has these yet"}
                hint={fa ? "هر کدام را که می توانید انجام دهید بردارید." : "Take any you can do."}
              />
              <ul className="mt-2 divide-y divide-p-line">
                {free.slice(0, 5).map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2.5">
                    <button type="button" onClick={() => setOpenId(t.id)} className="grid min-w-0 flex-1 gap-1 text-start">
                      <span className="text-sm font-medium leading-6">{t.title}</span>
                      <Marks task={t} now={now} />
                    </button>
                    {can.edit ? (
                      <Button
                        size="sm"
                        icon={<Hand className="size-4" />}
                        onClick={async () => {
                          if ((await store.update("tasks", t.id, { assignee_id: user.id })).ok) toast(fa ? "این کار با شماست" : "It's yours now");
                        }}
                      >
                        {fa ? "برمی دارم" : "I'll do it"}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <div className="grid min-w-0 content-start gap-5">
          <nav className="grid grid-cols-2 gap-3" data-tour="my-shortcuts" aria-label={fa ? "میانبرها" : "Shortcuts"}>
            <Shortcut href={`${base}/map`} icon={<MapIcon className="size-5" />} label={fa ? "نقشه سالن" : "Hall map"} hint={fa ? `${num(lang, x.booths.length)} غرفه` : `${x.booths.length} booths`} />
            <Shortcut href={`${base}/crm`} icon={<Building2 className="size-5" />} label={fa ? "شرکت ها" : "Companies"} hint={fa ? "تماس و پرونده" : "Calls and files"} />
            <Shortcut
              href={`${base}/handover`}
              icon={<PackageCheck className="size-5" />}
              label={fa ? "تحویل تجهیزات" : "Handover"}
              hint={toHandle ? (fa ? `${num(lang, toHandle)} قلم مانده` : `${toHandle} pieces to go`) : fa ? "تحویل و جمع آوری" : "Deliver and collect"}
            />
            <Shortcut href={`${base}/chat`} icon={<MessagesSquare className="size-5" />} label={fa ? "گفتگو" : "Chat"} hint={fa ? "پیام به همکاران" : "Message colleagues"} />
          </nav>

          {followUps.length ? (
            <Card className="p-4 sm:p-5">
              <SectionTitle title={fa ? "امروز پیگیری کنید" : "Follow up today"} />
              <ul className="mt-2 divide-y divide-p-line">
                {followUps.slice(0, 6).map((d) => {
                  const company = x.companyById.get(d.company_id);
                  return (
                    <li key={d.id} className="flex items-center gap-3 py-2.5">
                      <Link href={`${base}/crm/${d.company_id}`} className="min-w-0 flex-1">
                        <span dir="auto" className="company-name block text-sm font-medium">{company ? pick(lang, company.name_fa, company.name_en) : "—"}</span>
                        <span className="block text-xs text-p-ink-3">
                          {dealStageLabel[d.stage][lang]}
                          {sep(lang)}
                          {relativeTime(lang, d.next_follow_up_at!, new Date(now))}
                        </span>
                      </Link>
                      {company?.phone ? (
                        <a href={`tel:${company.phone}`} className="grid size-10 shrink-0 place-items-center rounded-xl bg-p-brand-soft text-p-brand" aria-label={fa ? "تماس" : "Call"}>
                          <Phone className="size-4" />
                        </a>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}

          {booths.length ? (
            <Card className="p-4 sm:p-5">
              <SectionTitle title={fa ? "غرفه های من" : "My booths"} hint={fa ? `${num(lang, booths.length)} غرفه زیر نظر شماست` : `You look after ${booths.length}`} />
              <ul className="mt-2 divide-y divide-p-line">
                {booths.slice(0, 8).map((b) => {
                  const deal = b.deal_id ? x.dealById.get(b.deal_id) : null;
                  const company = deal ? x.companyById.get(deal.company_id) : null;
                  const left = x.equipmentByBooth.get(b.id);
                  const pieces = left ? left.toDeliver + left.toCollect : 0;
                  return (
                    <li key={b.id}>
                      <Link href={`${base}/map?booth=${b.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-p-sunken">
                        <bdi dir="ltr" className="tabular grid h-9 min-w-11 shrink-0 place-items-center rounded-lg bg-p-sunken px-2 text-[13px] font-bold">{b.code}</bdi>
                        <span className="min-w-0 flex-1">
                          <span dir="auto" className="company-name block text-sm font-medium">{company ? pick(lang, company.name_fa, company.name_en) : spaceLabel(b, lang) || (fa ? "بدون شرکت" : "No company")}</span>
                          {pieces ? <span className="block text-xs text-p-ink-3">{fa ? `${num(lang, pieces)} قلم تجهیزات مانده` : `${pieces} pieces to handle`}</span> : null}
                        </span>
                        <TonePill tone={salesTone(b)}>{(spaceGroupLabel[salesTone(b) as SpaceGroup] ?? boothStatusLabel[b.status])[lang]}</TonePill>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}

          {x.exhibition ? (
            <Link href={`${base}?view=overview`} className="flex items-center gap-2 rounded-xl px-1 text-[13px] font-medium text-p-ink-3 hover:text-p-brand">
              <LayoutDashboard className="size-4" />
              {fa ? "نمای کلی نمایشگاه" : "Exhibition overview"}
              <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
            </Link>
          ) : null}
        </div>
      </div>

      <TaskSheet
        task={open}
        missing={false}
        onClose={() => setOpenId(null)}
        onEdit={(t) => {
          setOpenId(null);
          setEditing(t);
        }}
      />
      <TaskForm open={creating} onClose={() => setCreating(false)} />
      <TaskForm open={Boolean(editing)} task={editing} onClose={() => setEditing(null)} />
      <StuckSheet task={stuck} onClose={() => setStuck(null)} />
    </div>
  );
}

function Marks({ task, now }: { task: Task; now: number }) {
  const { lang } = usePortal();
  const steps = checklistProgress(checklistOf(task.checklist));
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {task.status === "in_progress" ? <Pill tone="info" className="h-5 px-1.5 text-[11px]">{taskStatusLabel.in_progress[lang]}</Pill> : null}
      {task.status === "blocked" ? <Pill tone="danger" className="h-5 px-1.5 text-[11px]">{taskStatusLabel.blocked[lang]}</Pill> : null}
      {task.priority !== "normal" ? <span className={cn("inline-flex h-5 items-center rounded-full px-1.5 text-[11px] font-semibold", priorityTone[task.priority])}>{taskPriorityLabel[task.priority][lang]}</span> : null}
      <DueChip due={task.due_at} now={now} />
      {steps.total ? (
        <span className="text-[11px] text-p-ink-3">
          {num(lang, steps.done)}/{num(lang, steps.total)}
        </span>
      ) : null}
      <Links task={task} />
    </span>
  );
}

/** One job with the next step as a button that a thumb can't miss. */
function TaskRow({ task, now, onOpen, onStart, onDone, onStuck }: { task: Task; now: number; onOpen: () => void; onStart: () => void; onDone: () => void; onStuck: () => void }) {
  const { lang, can, user } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const giver = task.created_by && task.created_by !== user.id ? x.staffById.get(task.created_by) : null;
  const running = task.status === "in_progress";
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
      <button type="button" onClick={onOpen} className="grid min-w-0 flex-1 gap-1.5 text-start">
        <span className="text-[15px] font-semibold leading-6">{task.title}</span>
        <Marks task={task} now={now} />
        {giver ? <span className="text-xs text-p-ink-3">{fa ? `از ${giver.display_name ?? giver.email}` : `From ${giver.display_name ?? giver.email}`}</span> : null}
      </button>
      {can.edit ? (
        <div className="flex shrink-0 gap-2">
          {running ? (
            <Button tone="primary" icon={<Check className="size-4" />} onClick={onDone} className="flex-1 sm:flex-none">
              {fa ? "انجام شد" : "Done"}
            </Button>
          ) : (
            <Button tone="primary" icon={<Play className="size-4 rtl:-scale-x-100" />} onClick={onStart} className="flex-1 sm:flex-none">
              {task.status === "blocked" ? (fa ? "ادامه" : "Continue") : fa ? "شروع" : "Start"}
            </Button>
          )}
          {running ? (
            <Button onClick={onStuck} className="flex-1 sm:flex-none">
              {fa ? "گیر کرده ام" : "I'm stuck"}
            </Button>
          ) : (
            <Button icon={<Check className="size-4" />} onClick={onDone} className="flex-1 sm:flex-none">
              {fa ? "انجام شد" : "Done"}
            </Button>
          )}
        </div>
      ) : null}
    </li>
  );
}

function DoneList({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const { lang, store, can } = usePortal();
  const fa = lang === "fa";
  const [shown, setShown] = useState(false);
  return (
    <div className="border-t border-p-line">
      <button type="button" aria-expanded={shown} onClick={() => setShown((v) => !v)} className="flex h-11 w-full items-center gap-2 px-4 text-[13px] font-medium text-p-ink-2 hover:bg-p-surface-2 sm:px-5">
        <Check className="size-4 text-p-ok" />
        <span className="flex-1 text-start">{fa ? `${num(lang, tasks.length)} کار انجام شده در هفت روز اخیر` : `${tasks.length} done in the last seven days`}</span>
        <span className="text-xs font-normal text-p-ink-3">{shown ? (fa ? "بستن" : "Hide") : fa ? "نمایش" : "Show"}</span>
      </button>
      {shown ? (
        <ul className="divide-y divide-p-line border-t border-p-line">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-2 sm:px-5">
              <button type="button" onClick={() => onOpen(t.id)} className="min-w-0 flex-1 text-start text-sm text-p-ink-3 line-through">
                {t.title}
              </button>
              {can.edit ? (
                <Button size="sm" tone="ghost" onClick={() => store.update("tasks", t.id, { status: "in_progress" })}>
                  {fa ? "هنوز تمام نشده" : "Not done yet"}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Shortcut({ href, icon, label, hint }: { href: string; icon: ReactNode; label: string; hint: string }) {
  return (
    <Link href={href} className="grid min-h-24 content-between gap-2 rounded-2xl border border-p-line bg-p-surface p-3.5 shadow-[var(--p-shadow)] transition-colors hover:border-p-brand">
      <span className="grid size-9 place-items-center rounded-xl bg-p-brand-soft text-p-brand">{icon}</span>
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs leading-5 text-p-ink-3">{hint}</span>
      </span>
    </Link>
  );
}

function MyHomeSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <Skeleton className="h-16 w-2/3" />
      <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
        <Skeleton className="h-80" />
        <Skeleton className="h-52" />
      </div>
    </div>
  );
}
