"use client";

import { ChevronLeft, ChevronRight, GraduationCap, Play } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { num, sep } from "@/lib/portal/format";
import { learned, learningTotals, nextLesson, progressFromRows, rightsOf, sectionStates } from "@/lib/portal/learning";
import { SECTIONS } from "@/lib/portal/lessons";
import { useHomeCollection, usePortal } from "../PortalProvider";
import { useTour } from "../Tour";
import { Button, Card } from "../ui";
import { useLearning } from "./LearningProvider";
import { Medal, SECTION_ICON, Stars } from "./Medal";

/** On the first page of an employee: the next lesson in sight until the first steps are done, one line afterwards. */
export function LearnCard() {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { progress, kept } = useLearning();
  const { start } = useTour();
  const first = sectionStates(progress, can).find((s) => s.section === "start");
  const next = nextLesson(progress, can);
  if (kept === "loading" || !first) return null;
  const href = `/${lang}/staff/learn`;

  if (!first.complete && next) {
    return (
      <Card className="grid gap-4 border-p-gold/50 bg-p-gold-soft p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5">
        <Medal icon={SECTION_ICON.start} tier={null} size={60} className="max-sm:hidden" />
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-p-gold">
            {first.learned ? (fa ? `${num(lang, first.learned)} از ${num(lang, first.lessons.length)} قدم اول` : `${first.learned} of ${first.lessons.length} first steps`) : fa ? "تازه شروع کرده اید؟" : "Just getting started?"}
          </p>
          <h2 className="mt-0.5 text-base font-bold leading-7">{fa ? `درس بعدی: ${next.title.fa}` : `Next lesson: ${next.title.en}`}</h2>
          <p className="text-[13px] leading-6 text-p-ink-2">{next.gain[lang]}</p>
          <ol className="mt-2.5 flex max-w-xs gap-1.5" aria-hidden>
            {first.lessons.map((l) => (
              <li key={l.key} className={`h-1.5 flex-1 rounded-full ${learned(progress[l.key]) ? "bg-p-gold" : "bg-p-gold/25"}`} />
            ))}
          </ol>
        </div>
        <div className="flex flex-wrap gap-2 sm:grid">
          <Button tone="primary" icon={<Play className="size-4 rtl:-scale-x-100" />} onClick={() => start(next.key)} className="max-sm:flex-1">
            {fa ? "یادم بده" : "Teach me"}
          </Button>
          <Link href={href} className="grid h-10 place-items-center rounded-xl px-3 text-[13px] font-medium text-p-ink-2 hover:bg-p-sunken">
            {fa ? "همه درس ها" : "All lessons"}
          </Link>
        </div>
      </Card>
    );
  }
  const totals = learningTotals(progress, can);
  const Chevron = fa ? ChevronLeft : ChevronRight;
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl border border-p-line bg-p-surface px-4 py-3 shadow-[var(--p-shadow)] hover:border-p-line-strong">
      <Medal icon={SECTION_ICON.start} tier={first.gold ? "gold" : "silver"} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-6">{fa ? "آموزش و نشان های من" : "My lessons and badges"}</span>
        <span className="block text-xs leading-5 text-p-ink-3">
          {fa ? `${num(lang, totals.stars)} ستاره` : `${totals.stars} stars`}
          {next ? `${sep(lang)}${fa ? `بعدی: ${next.title.fa}` : `next: ${next.title.en}`}` : ""}
        </span>
      </span>
      <Chevron className="size-4 text-p-ink-3" />
    </Link>
  );
}

/** For managers on the overview: how far the team is with its first lessons. */
export function TeamLearnCard() {
  const { lang, can, home } = usePortal();
  const fa = lang === "fa";
  const staff = useHomeCollection("staff_members").rows;
  const rows = useHomeCollection("learning_progress");
  const data = useMemo(() => {
    const people = staff.filter((s) => s.status === "active" && s.id !== home.user.id);
    const done = people.filter((p) => sectionStates(progressFromRows(rows.rows.filter((r) => r.staff_id === p.id)), rightsOf(p)).find((s) => s.section === "start")?.complete).length;
    return { people: people.length, done, invited: staff.filter((s) => s.status === "invited").length };
  }, [staff, rows.rows, home.user.id]);
  if (!can.manage || rows.status !== "live" || (!data.people && !data.invited)) return null;
  const Chevron = fa ? ChevronLeft : ChevronRight;
  return (
    <Link href={`/${lang}/staff/learn?tab=team`} className="flex items-center gap-3 rounded-2xl border border-p-line bg-p-surface px-4 py-3 shadow-[var(--p-shadow)] hover:border-p-line-strong">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-p-gold-soft text-p-gold"><GraduationCap className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-6">{fa ? "آموزش و کارنامه همکاران" : "The team's lessons and records"}</span>
        <span className="block text-xs leading-5 text-p-ink-3">
          {fa ? `${num(lang, data.done)} از ${num(lang, data.people)} نفر قدم های اول را تمام کرده اند` : `${data.done} of ${data.people} have finished the first steps`}
          {data.invited ? `${sep(lang)}${fa ? `${num(lang, data.invited)} نفر هنوز وارد نشده اند` : `${data.invited} not signed in yet`}` : ""}
        </span>
      </span>
      <Chevron className="size-4 text-p-ink-3" />
    </Link>
  );
}

/** On a colleague's page: what they have learned, for everyone; the work record only for managers and the person. */
export function ProfileLearning({ id }: { id: string }) {
  const { lang, can, user, practice } = usePortal();
  const fa = lang === "fa";
  const person = useHomeCollection("staff_members").rows.find((s) => s.id === id);
  const rows = useHomeCollection("learning_progress", { column: "staff_id", value: id });
  const mine = useLearning().progress;
  // Without an answer nothing is known about a colleague, which is not the same as "no lessons".
  if (!person || practice || (id !== user.id && rows.status !== "live")) return null;
  const isMe = id === user.id;
  const rights = rightsOf(person);
  const progress = isMe ? mine : progressFromRows(rows.rows);
  const sections = sectionStates(progress, rights);
  const totals = learningTotals(progress, rights);
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{fa ? "آموزش و نشان ها" : "Lessons and badges"}</h2>
        {can.manage || isMe ? (
          <Link href={isMe ? `/${lang}/staff/learn?tab=record` : `/${lang}/staff/learn?person=${id}`} className="text-[13px] font-medium text-p-brand hover:underline">
            {fa ? "کارنامه" : "Work record"}
          </Link>
        ) : null}
      </div>
      <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-p-ink-3">
        {fa ? `${num(lang, totals.learned)} درس از ${num(lang, totals.lessons)}` : `${totals.learned} of ${totals.lessons} lessons`}
        {sep(lang)}
        {num(lang, totals.stars)} <Stars value={1} of={1} size={13} />
      </p>
      <ul className="mt-4 flex flex-wrap gap-4">
        {sections.map((s) => (
          <li key={s.section} className="grid w-20 justify-items-center gap-1 text-center text-xs leading-5" title={SECTIONS[s.section].title[lang]}>
            <Medal icon={SECTION_ICON[s.section]} tier={s.gold ? "gold" : s.complete ? "silver" : null} size={52} />
            <span className={s.complete ? "font-semibold" : "text-p-ink-3"}>{SECTIONS[s.section].badge[lang]}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
