"use client";

import { ArrowLeft, ArrowRight, HeartHandshake, Info, Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { isoToJalali, jalaliMonths } from "@/lib/jalali";
import { monthly, movedOwnDeadlines, periodStart, RATE_NEEDS, workRecord, type Period } from "@/lib/portal/achievements";
import { date, localDayKey, num, percent, sep } from "@/lib/portal/format";
import { SECTIONS } from "@/lib/portal/lessons";
import type { AuditEntry, StaffMember } from "@/lib/portal/types";
import { useHomeCollection, usePortal } from "../PortalProvider";
import { personName, StaffAvatar } from "../people";
import { Button, Card, Empty, SectionTitle, Segmented, Skeleton } from "../ui";
import { badgeList, Thanks } from "./Badges";
import { LEVEL_LABEL, Medal } from "./Medal";
import { ThankSheet } from "./ThankSheet";
import { useAchievements, type Achievements } from "./useWork";

export const PERIOD_LABEL: Record<Period, { fa: string; en: string }> = {
  month: { fa: "۳۰ روز", en: "30 days" },
  quarter: { fa: "۳ ماه", en: "3 months" },
  year: { fa: "یک سال", en: "1 year" },
  all: { fa: "همه", en: "All time" },
};

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const { lang } = usePortal();
  return <Segmented<Period> size="sm" value={value} onChange={onChange} options={(["month", "quarter", "year", "all"] as const).map((p) => ({ value: p, label: PERIOD_LABEL[p][lang] }))} />;
}

/** A manager's view of one colleague, and the paper to take into the talk. */
export function PersonRecord({ id }: { id: string }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const staff = useHomeCollection("staff_members");
  const person = staff.rows.find((s) => s.id === id);
  const Back = fa ? ArrowRight : ArrowLeft;
  return (
    <div className="grid gap-4 print:block">
      <Link href={`/${lang}/staff/learn?tab=team`} className="inline-flex w-fit items-center gap-1.5 text-sm text-p-ink-3 hover:text-p-ink print:hidden">
        <Back className="size-4" />
        {fa ? "کارنامه همه همکاران" : "Everyone's record"}
      </Link>
      {person ? <OneRecord person={person} /> : staff.status === "loading" ? <Skeleton className="h-64" /> : <Card><Empty title={fa ? "این همکار پیدا نشد" : "Colleague not found"} /></Card>}
    </div>
  );
}

function OneRecord({ person }: { person: StaffMember }) {
  const a = useAchievements(person);
  return <Record person={person} a={a} />;
}

export function Record({ person, a }: { person: StaffMember; a: Achievements }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const [period, setPeriod] = useState<Period>("quarter");
  const [thanking, setThanking] = useState(false);
  const r = useMemo(() => workRecord(person.id, a.rows, a.now, period), [person.id, a.rows, a.now, period]);
  const from = periodStart(period, a.now);
  // The same length of time just before, to compare someone with themselves.
  const before = useMemo(() => (period === "all" ? null : workRecord(person.id, a.rows, periodStart(period, a.now), period)), [person.id, a.rows, a.now, period]);
  const moved = useMoved(person.id, a, from);
  const lead = can.manage && !a.isMe;
  const earned = badgeList(a).filter((b) => b.tier);

  if (a.status === "loading" || !a.now) return <Skeleton className="h-96" />;
  const judged = r.onTime + r.late;
  const was = (now: number, then: number | undefined) => (then === undefined ? undefined : then === now ? (fa ? "مثل دوره قبل" : "same as before") : fa ? `دوره قبل ${num(lang, then)}` : `${then} the period before`);

  return (
    <div className="grid gap-4 print:block print:text-black print:[&>*+*]:mt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <StaffAvatar staff={person} size={56} />
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-7">
              {fa ? "کارنامه " : "Record of "}
              <bdi>{personName(person, lang)}</bdi>
            </h2>
            <p className="text-[13px] leading-5 text-p-ink-3 print:text-black">
              {[person.job_title, LEVEL_LABEL[a.level.level][lang]].filter(Boolean).join(sep(lang))}
            </p>
            <p className="hidden text-[13px] print:block">
              {PERIOD_LABEL[period][lang]}
              {from ? `${sep(lang)}${date(lang, new Date(from))} ${fa ? "تا" : "to"} ${date(lang, new Date(a.now))}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {lead && a.notesReady ? (
            <Button tone="primary" icon={<HeartHandshake className="size-4" />} onClick={() => setThanking(true)}>
              {fa ? "قدردانی" : "Say thanks"}
            </Button>
          ) : null}
          <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
            {fa ? "چاپ" : "Print"}
          </Button>
        </div>
      </div>

      <div className="w-fit max-w-full overflow-x-auto print:hidden">
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] print:grid-cols-2">
        <Card className="p-5 print:break-inside-avoid print:border-black/40 print:shadow-none">
          <SectionTitle title={fa ? "خوش قولی" : "Keeping deadlines"} hint={fa ? "فقط کارهایی که دیگران با مهلت به او سپرده اند." : "Only tasks given by someone else, with a deadline."} />
          {r.rate === null ? (
            <div className="mt-4">
              <p className="text-lg font-bold">{fa ? "هنوز زود است" : "Too early to say"}</p>
              <p className="mt-1 text-sm leading-6 text-p-ink-3">
                {fa
                  ? `در این مدت ${num(lang, judged)} کار مهلت دار سررسیده. با کمتر از ${num(lang, RATE_NEEDS)} کار، درصد گمراه کننده است.`
                  : `${judged} ${judged === 1 ? "task" : "tasks"} with a deadline came due. Below ${RATE_NEEDS}, a percentage would mislead.`}
              </p>
            </div>
          ) : (
            <div className="mt-4">
              <p className="flex items-baseline gap-2">
                <span className="tabular text-4xl font-bold">{percent(lang, r.rate)}</span>
                <span className="text-sm text-p-ink-2">{fa ? `سر وقت، ${num(lang, r.onTime)} از ${num(lang, judged)} کار` : `on time, ${r.onTime} of ${judged}`}</span>
              </p>
              {before?.rate != null ? <p className="mt-1 text-[13px] text-p-ink-3">{fa ? `دوره قبل ${percent(lang, before.rate)}` : `${percent(lang, before.rate)} the period before`}</p> : null}
            </div>
          )}
          <Months id={person.id} a={a} />
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-p-line pt-4 text-sm">
            <Line label={fa ? "یک روز زودتر یا بیشتر" : "A day early or more"} value={num(lang, r.early)} />
            <Line label={fa ? "الان دیر شده" : "Late right now"} value={num(lang, r.lateNow)} bad={r.lateNow > 0} />
            <Line label={fa ? "از سپردن تا پایان" : "From given to done"} value={r.daysToFinish === null ? "—" : fa ? `${num(lang, r.daysToFinish, 1)} روز` : `${num(lang, r.daysToFinish, 1)} days`} />
            {moved === null ? null : <Line label={fa ? "مهلت را خودش عقب برد" : "Moved own deadline back"} value={fa ? `${num(lang, moved)} بار` : `${moved} times`} />}
          </dl>
        </Card>

        <Card className="p-5 print:break-inside-avoid print:border-black/40 print:shadow-none">
          <SectionTitle title={fa ? "کار ثبت شده" : "Recorded work"} hint={fa ? "هر نقش کار خودش را دارد؛ صفر یعنی کار او نیست یا ثبت نشده." : "Each role has its own work; zero means it isn't theirs or wasn't recorded."} />
          <dl className="mt-3 divide-y divide-p-line text-sm">
            <Row label={fa ? "کار تمام شده" : "Tasks finished"} value={num(lang, r.done)} note={was(r.done, before?.done)} />
            <Row label={fa ? "تماس و گفتگوی ثبت شده" : "Calls and talks logged"} value={num(lang, r.calls)} note={was(r.calls, before?.calls)} />
            <Row label={fa ? "فروش به نتیجه رسیده" : "Sales closed"} value={num(lang, r.won)} note={was(r.won, before?.won)} />
            <Row label={fa ? "قلم تحویل یا جمع شده" : "Items delivered or collected"} value={num(lang, r.delivered + r.collected)} note={was(r.delivered + r.collected, before ? before.delivered + before.collected : undefined)} />
            <Row
              label={fa ? "مشکل حل شده" : "Problems solved"}
              value={num(lang, r.solved)}
              note={r.hoursToSolve === null ? was(r.solved, before?.solved) : fa ? `معمولا در ${num(lang, Math.max(1, Math.round(r.hoursToSolve)))} ساعت` : `usually within ${Math.max(1, Math.round(r.hoursToSolve))} h`}
            />
            <Row label={fa ? "مشکل گزارش شده" : "Problems raised"} value={num(lang, r.raised)} note={was(r.raised, before?.raised)} />
          </dl>
        </Card>
      </div>

      <Card className="p-5 print:break-inside-avoid print:border-black/40 print:shadow-none">
        <SectionTitle
          title={fa ? "آموزش و نشان ها" : "Lessons and badges"}
          hint={fa ? `${num(lang, a.totals.learned)} درس از ${num(lang, a.totals.lessons)}، ${num(lang, a.totals.stars)} ستاره` : `${a.totals.learned} of ${a.totals.lessons} lessons, ${a.totals.stars} stars`}
        />
        <ul className="mt-3 flex flex-wrap gap-2">
          {a.sections.map((s) => (
            <li key={s.section} className={cn("rounded-full px-3 py-1 text-xs font-medium", s.complete ? "bg-p-ok-soft text-p-ok" : "bg-p-sunken text-p-ink-2")}>
              {SECTIONS[s.section].title[lang]} <span className="tabular">{fa ? `${num(lang, s.learned)} از ${num(lang, s.lessons.length)}` : `${s.learned}/${s.lessons.length}`}</span>
            </li>
          ))}
        </ul>
        {earned.length ? (
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-3">
            {earned.map((b) => (
              <li key={b.key} className="flex items-center gap-2 text-[13px] font-medium">
                <Medal icon={b.icon} tier={b.tier} size={36} />
                {b.title[lang]}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <Thanks notes={a.notes} className="print:break-inside-avoid print:border-black/40 print:shadow-none" />

      <p className="flex items-start gap-2 text-[13px] leading-6 text-p-ink-3 print:text-black">
        <Info className="mt-1 size-4 shrink-0 print:hidden" />
        {a.isMe
          ? fa
            ? "این همان کارنامه ای است که مدیر شما می بیند؛ او فقط یک عدد بیشتر دارد: چند بار مهلت کار خودتان را عقب برده اید. فقط از کار ثبت شده در پورتال ساخته می شود. اگر عددی درست نیست، با مدیرتان حرف بزنید. درباره حقوق آدم ها تصمیم می گیرند، نه این صفحه."
            : "This is the same record your manager sees, with one number more on their side: how often you moved your own deadlines back. It only counts work recorded in the portal. If a number looks wrong, talk to your manager. People decide about pay, not this page."
          : fa
            ? "فقط کار ثبت شده در پورتال را نشان می دهد و نقش ها با هم فرق دارند. خود همکار هم همین را می بیند، جز عدد عقب بردن مهلت. برای تصمیم درباره حقوق، آن را کنار گفتگو و شناخت خودتان بگذارید."
            : "It only shows work recorded in the portal, and roles differ. Your colleague sees the same page, except the number of moved deadlines. For a decision about pay, put it next to a talk and what you know yourself."}
      </p>
      <div className="hidden grid-cols-2 gap-10 pt-8 text-sm print:grid print:break-inside-avoid">
        <p className="border-t border-black pt-2">{fa ? "امضای همکار" : "Colleague's signature"}</p>
        <p className="border-t border-black pt-2">{fa ? "امضای مدیر" : "Manager's signature"}</p>
      </div>
      {lead ? <ThankSheet open={thanking} person={person} onClose={() => setThanking(false)} /> : null}
    </div>
  );
}

function Line({ label, value, bad }: { label: string; value: ReactNode; bad?: boolean }) {
  return (
    <div>
      <dt className="text-xs leading-5 text-p-ink-3 print:text-black">{label}</dt>
      <dd className={cn("tabular font-semibold", bad && "text-p-danger")}>{value}</dd>
    </div>
  );
}

function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline gap-3 py-2.5">
      <dt className="flex-1 text-p-ink-2 print:text-black">{label}</dt>
      {note ? <dd className="text-xs text-p-ink-3 print:text-black">{note}</dd> : null}
      <dd className="tabular min-w-8 text-end text-base font-bold">{value}</dd>
    </div>
  );
}

/** Six months of deadlines: kept and missed, each with its number. */
function Months({ id, a }: { id: string; a: Achievements }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const rows = useMemo(() => {
    const keyOf = (at: number) => {
      const iso = localDayKey(new Date(at));
      if (!fa) return iso.slice(0, 7);
      const j = isoToJalali(iso)!;
      return `${j.y}-${String(j.m).padStart(2, "0")}`;
    };
    const keys: string[] = [];
    for (let back = 0; keys.length < 6 && back < 200; back += 5) {
      const key = keyOf(a.now - back * 86_400_000);
      if (!keys.includes(key)) keys.unshift(key);
    }
    return monthly(id, a.rows.tasks, a.now, keys, keyOf);
  }, [id, a.rows.tasks, a.now, fa]);
  const most = Math.max(1, ...rows.map((m) => m.onTime + m.late));
  if (!rows.some((m) => m.onTime + m.late)) return null;
  const name = (key: string) => {
    const [y, m] = key.split("-").map(Number);
    return fa ? jalaliMonths.fa[m - 1] : new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(y, m - 1, 1));
  };
  return (
    <figure className="mt-5">
      <ol className="grid grid-cols-6 items-end gap-2">
        {rows.map((m) => {
          const text = fa ? `${name(m.month)}: ${num(lang, m.onTime)} سر وقت، ${num(lang, m.late)} دیر` : `${name(m.month)}: ${m.onTime} on time, ${m.late} late`;
          return (
            <li key={m.month} className="grid gap-1 text-center" title={text}>
              <span className="sr-only">{text}</span>
              <span aria-hidden className="tabular text-[11px] leading-4 text-p-ink-2">{m.onTime + m.late ? num(lang, m.onTime + m.late) : ""}</span>
              <span aria-hidden className="mx-auto flex h-20 w-full max-w-7 flex-col justify-end gap-0.5">
                {m.late ? <span className="w-full rounded-t-[4px] bg-p-danger" style={{ height: `${(m.late / most) * 100}%` }} /> : null}
                {m.onTime ? <span className={cn("w-full bg-p-ok", !m.late && "rounded-t-[4px]")} style={{ height: `${(m.onTime / most) * 100}%` }} /> : null}
                {m.onTime + m.late ? null : <span className="h-0.5 w-full bg-p-line-strong" />}
              </span>
              <span aria-hidden className="truncate text-[11px] leading-4 text-p-ink-3">{name(m.month)}</span>
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-2 flex gap-4 text-xs text-p-ink-3">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-p-ok" />{fa ? "سر وقت" : "On time"}</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-p-danger" />{fa ? "دیر" : "Late"}</span>
      </figcaption>
    </figure>
  );
}

/** From the change history, which only managers can read. Null when it isn't known. */
function useMoved(id: string, a: Achievements, since: number) {
  const { can, home } = usePortal();
  const [log, setLog] = useState<AuditEntry[] | null>(null);
  const on = can.manage && !a.isMe;
  useEffect(() => {
    if (!on) return;
    let gone = false;
    void home.store
      .history({ tables: ["tasks"], limit: 1000 })
      .then((answer) => {
        if (!gone && answer.ok) setLog(answer.entries);
      });
    return () => {
      gone = true;
    };
  }, [on, home.store]);
  return useMemo(() => (on && log ? movedOwnDeadlines(id, log as never, new Map(a.rows.tasks.map((t) => [t.id, t])), since) : null), [on, log, id, a.rows.tasks, since]);
}
