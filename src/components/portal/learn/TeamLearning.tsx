"use client";

import { Download, HeartHandshake } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { workRecord, type Period } from "@/lib/portal/achievements";
import { toCsv } from "@/lib/portal/finance";
import { num, percent } from "@/lib/portal/format";
import { learningTotals, progressFromRows, rightsOf, sectionStates } from "@/lib/portal/learning";
import type { StaffMember } from "@/lib/portal/types";
import { downloadText } from "../crm/shared";
import { useHomeCollection, useNow, usePortal } from "../PortalProvider";
import { personName, shortName, StaffAvatar } from "../people";
import { Button, Card, IconButton, Progress, Skeleton } from "../ui";
import { NotReady } from "../website/NotReady";
import { PERIOD_LABEL, PeriodPicker } from "./Record";
import { ThankSheet } from "./ThankSheet";
import { useWorkRows } from "./useWork";

/** Every colleague on one page, by name: it is a list of facts, not a ranking. */
export function TeamLearning() {
  const { lang, home } = usePortal();
  const fa = lang === "fa";
  const now = useNow();
  const [period, setPeriod] = useState<Period>("quarter");
  const [thanking, setThanking] = useState<StaffMember | null>(null);
  const staff = useHomeCollection("staff_members");
  const learning = useHomeCollection("learning_progress");
  const thanks = useHomeCollection("recognitions");
  const { rows: work, status } = useWorkRows(null);

  const list = useMemo(
    () =>
      staff.rows
        .filter((s) => s.status !== "suspended")
        .map((person) => {
          const can = rightsOf(person);
          const progress = progressFromRows(learning.rows.filter((r) => r.staff_id === person.id));
          const start = sectionStates(progress, can).find((s) => s.section === "start");
          return { person, totals: learningTotals(progress, can), ready: Boolean(start?.complete), record: workRecord(person.id, work, now, period), thanks: thanks.rows.filter((t) => t.staff_id === person.id).length };
        })
        .sort((a, b) => Number(a.person.status === "invited") - Number(b.person.status === "invited") || personName(a.person, lang).localeCompare(personName(b.person, lang), "fa")),
    [staff.rows, learning.rows, thanks.rows, work, now, period, lang],
  );

  if (status === "loading" || staff.status === "loading" || !now) return <Skeleton className="h-96" />;
  const in_ = list.filter((r) => r.person.status === "active");
  const ready = in_.filter((r) => r.ready).length;
  const exportCsv = () =>
    downloadText(
      `aratta-team-record-${period}.csv`,
      toCsv([
        fa
          ? ["نام", "سمت", "دوره", "درس ها", "کل درس ها", "ستاره", "سر وقت", "دیر", "درصد سر وقت", "الان دیر شده", "کار تمام شده", "تماس", "فروش", "تحویل و جمع آوری", "مشکل حل شده", "مشکل گزارش شده", "قدردانی"]
          : ["Name", "Job title", "Period", "Lessons", "All lessons", "Stars", "On time", "Late", "On-time share", "Late now", "Tasks finished", "Calls", "Sales", "Handovers", "Problems solved", "Problems raised", "Thanks"],
        ...list.map(({ person, totals, record: r, thanks: t }) => [
          personName(person, lang), person.job_title ?? "", PERIOD_LABEL[period][lang], totals.learned, totals.lessons, totals.stars, r.onTime, r.late,
          r.rate === null ? "" : Math.round(r.rate * 100), r.lateNow, r.done, r.calls, r.won, r.delivered + r.collected, r.solved, r.raised, t,
        ]),
      ]),
      "text/csv",
    );

  return (
    <div className="grid gap-4" data-tour="learn-team">
      {/* The work figures come from tables that are always there; lessons and thanks have their own. */}
      {learning.status === "error" ? <NotReady error={learning.error} note={fa ? "کارها و مهلت ها از همین حالا درست اند؛ درس های همکاران و قدردانی بعد از آن دیده می شوند." : "Tasks and deadlines are right already; colleagues' lessons and thank-you notes appear after it."} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <div className="max-w-full overflow-x-auto"><PeriodPicker value={period} onChange={setPeriod} /></div>
        <span className="flex-1" />
        <Button size="sm" icon={<Download className="size-4" />} onClick={exportCsv}>{fa ? "خروجی اکسل" : "Export CSV"}</Button>
      </div>
      <p className="text-sm leading-6 text-p-ink-2">
        {learning.status === "error" ? null : fa ? `${num(lang, ready)} از ${num(lang, in_.length)} همکار فعال درس های «شروع کار» را تمام کرده اند. ` : `${ready} of ${in_.length} active colleagues have finished the first steps. `}
        {fa ? "فهرست به ترتیب نام است، نه رتبه: کار هر نقش فرق دارد." : "The list is by name, not a ranking: each role is different."}
      </p>
      <Card className="overflow-hidden">
        <div aria-hidden className={cn(GRID, "hidden border-b border-p-line bg-p-surface-2 px-4 py-2.5 text-xs font-medium text-p-ink-3 lg:grid")}>
          <span>{fa ? "همکار" : "Colleague"}</span>
          <span>{fa ? "آموزش" : "Lessons"}</span>
          <span>{fa ? "سر وقت" : "On time"}</span>
          <span>{fa ? "کار تمام شده" : "Finished"}</span>
          <span>{fa ? "تماس" : "Calls"}</span>
          <span>{fa ? "تحویل" : "Handovers"}</span>
          <span>{fa ? "مشکل حل شده" : "Solved"}</span>
          <span />
        </div>
        <ul className="divide-y divide-p-line">
          {list.map(({ person, totals, record: r, thanks: t }) => (
            <li key={person.id} className={cn("relative grid gap-3 px-4 py-3 hover:bg-p-surface-2 lg:items-center", GRID)}>
              <Link href={`/${lang}/staff/learn?person=${person.id}`} className="flex min-w-0 items-center gap-3 pe-10 after:absolute after:inset-0 lg:pe-0">
                <StaffAvatar staff={person} size={40} />
                <span className="min-w-0">
                  <bdi className="block text-sm font-semibold leading-6">{personName(person, lang)}</bdi>
                  <span className="block text-xs leading-5 text-p-ink-3">{person.status === "invited" ? (fa ? "هنوز وارد نشده" : "Not signed in yet") : (person.job_title ?? "")}</span>
                </span>
              </Link>
              <div className={cn("flex items-center gap-2 lg:grid lg:gap-1", learning.status === "error" && "invisible max-lg:hidden")}>
                <span className="tabular text-xs text-p-ink-2">{fa ? `${num(lang, totals.learned)} از ${num(lang, totals.lessons)}` : `${totals.learned} of ${totals.lessons}`}<span className="lg:hidden"> {fa ? "درس" : "lessons"}</span></span>
                <Progress value={totals.lessons ? totals.learned / totals.lessons : 0} tone="gold" className="h-1.5 flex-1 lg:w-full" label={fa ? "درس های یاد گرفته" : "Lessons learned"} />
              </div>
              <dl className="grid grid-cols-5 gap-2 text-center lg:contents lg:text-start">
                <Cell label={fa ? "سر وقت" : "On time"} value={r.rate === null ? "—" : percent(lang, r.rate)} note={r.lateNow ? (fa ? `${num(lang, r.lateNow)} دیر شده` : `${r.lateNow} late now`) : undefined} title={r.rate === null ? (fa ? "هنوز برای درصد کم است" : "Too few to give a rate") : undefined} />
                <Cell label={fa ? "کار" : "Tasks"} value={num(lang, r.done)} />
                <Cell label={fa ? "تماس" : "Calls"} value={num(lang, r.calls)} />
                <Cell label={fa ? "تحویل" : "Handover"} value={num(lang, r.delivered + r.collected)} />
                <Cell label={fa ? "مشکل" : "Solved"} value={num(lang, r.solved)} />
              </dl>
              {person.id === home.user.id || thanks.status === "error" ? <span /> : (
                <IconButton label={fa ? `قدردانی از ${shortName(person, lang)}` : `Thank ${shortName(person, lang)}`} tone="quiet" className="absolute end-3 top-3 z-[1] lg:static" onClick={() => setThanking(person)}>
                  <span className="relative">
                    <HeartHandshake className="size-[18px]" />
                    {t ? <span className="tabular absolute -end-3 -top-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-p-gold px-1 text-[10px] font-bold text-white">{num(lang, t)}</span> : null}
                  </span>
                </IconButton>
              )}
            </li>
          ))}
        </ul>
      </Card>
      {thanking ? <ThankSheet open person={thanking} onClose={() => setThanking(null)} /> : null}
    </div>
  );
}

const GRID = "lg:grid-cols-[minmax(0,1.6fr)_7.5rem_6.5rem_5.5rem_4rem_4.5rem_5.5rem_2.75rem] lg:gap-4";

function Cell({ label, value, note, title }: { label: string; value: string; note?: string; title?: string }) {
  return (
    <div className="min-w-0" title={title}>
      <dt className="text-[11px] leading-4 text-p-ink-3 lg:sr-only">{label}</dt>
      <dd className="tabular text-sm font-semibold">{value}</dd>
      {note ? <dd className="text-[11px] leading-4 text-p-danger">{note}</dd> : null}
    </div>
  );
}
