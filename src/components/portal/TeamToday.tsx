"use client";

import Link from "next/link";
import { ListPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { num, sep } from "@/lib/portal/format";
import { byNeed } from "@/lib/portal/my-work";
import { workloadFor } from "@/lib/portal/team";
import { useExhibition } from "./ExhibitionProvider";
import { shortName, StaffAvatar } from "./people";
import { useNow, usePortal } from "./PortalProvider";
import { TaskForm } from "./tasks/TaskForm";
import { Button, Card, IconButton, SectionTitle } from "./ui";

const SHOWN = 9;

/** Who has what, for managers: tap a colleague to give them work. */
export function TeamToday() {
  const { lang, user, can } = usePortal();
  const x = useExhibition();
  const now = useNow();
  const fa = lang === "fa";
  const base = `/${lang}/staff`;
  const [giving, setGiving] = useState<string[] | null>(null);
  const rows = useMemo(() => byNeed(x.staff.filter((s) => s.id !== user.id), (id) => workloadFor(id, x, now)), [x, user.id, now]);
  if (!can.manage || !rows.length) return null;
  const idle = rows.filter((r) => !r.openTasks).length;

  return (
    <Card className="p-4 sm:p-5" data-tour="team-today">
      <SectionTitle
        title={fa ? "چه کسی چه کاری دارد" : "Who has what"}
        hint={
          idle
            ? fa
              ? `${num(lang, idle)} نفر هنوز کاری ندارند. روی هر نفر بزنید و کار بسپارید.`
              : `${idle} ${idle === 1 ? "person has" : "people have"} no work yet. Tap someone to give them a task.`
            : fa
              ? "روی هر نفر بزنید تا کار تازه بسپارید."
              : "Tap someone to give them another task."
        }
        action={
          <Button size="sm" tone="primary" icon={<ListPlus className="size-4" />} onClick={() => setGiving([])} className="shrink-0">
            {fa ? "سپردن کار" : "Give work"}
          </Button>
        }
      />
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rows.slice(0, SHOWN).map(({ person, openTasks, overdueTasks }) => (
          <li key={person.id} className="flex items-center gap-1 rounded-xl border border-p-line pe-1.5">
            <Link href={`${base}/team/${person.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2 hover:bg-p-surface-2">
              <StaffAvatar staff={person} size={36} />
              <span className="min-w-0">
                <bdi className="block truncate text-sm font-semibold">{shortName(person, lang)}</bdi>
                <span className="block text-xs leading-5 text-p-ink-3">
                  {openTasks ? (fa ? `${num(lang, openTasks)} کار باز` : `${openTasks} open`) : fa ? "بدون کار" : "No work yet"}
                  {overdueTasks ? <span className="font-semibold text-p-danger">{sep(lang)}{fa ? `${num(lang, overdueTasks)} دیر شده` : `${overdueTasks} overdue`}</span> : null}
                  {person.status === "invited" ? `${sep(lang)}${fa ? "هنوز وارد نشده" : "not signed in yet"}` : ""}
                </span>
              </span>
            </Link>
            <IconButton label={fa ? `سپردن کار به ${shortName(person, lang)}` : `Give work to ${shortName(person, lang)}`} tone="quiet" onClick={() => setGiving([person.id])}>
              <ListPlus className="size-[18px]" />
            </IconButton>
          </li>
        ))}
      </ul>
      {rows.length > SHOWN ? (
        <Link href={`${base}/team`} className="mt-3 inline-block text-[13px] font-medium text-p-brand hover:underline">
          {fa ? `همه ${num(lang, rows.length)} همکار` : `All ${rows.length} colleagues`}
        </Link>
      ) : null}
      <TaskForm open={giving !== null} onClose={() => setGiving(null)} preset={{ people: giving ?? [] }} />
    </Card>
  );
}
