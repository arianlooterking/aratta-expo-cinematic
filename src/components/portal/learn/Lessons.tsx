"use client";

import { Check, Dumbbell, Play, RotateCcw, Smartphone } from "lucide-react";
import { num } from "@/lib/portal/format";
import { learned, nextLesson, sectionStates, starsOf, starsPossible } from "@/lib/portal/learning";
import { SECTIONS, type Lesson } from "@/lib/portal/lessons";
import { usePortal } from "../PortalProvider";
import { useTour } from "../Tour";
import { Button, Card } from "../ui";
import { doneOf, useLearning } from "./LearningProvider";
import { Medal, SECTION_HUE, SECTION_ICON, Stars } from "./Medal";

/** About a minute for the tour and the questions; the practice comes on top. */
const minutes = (lesson: Lesson) => Math.max(1, Math.round((lesson.steps.length * 14 + lesson.quiz.length * 15) / 60));

export function Lessons() {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { progress, kept } = useLearning();
  const { start } = useTour();
  const sections = sectionStates(progress, can);
  const next = nextLesson(progress, can);

  return (
    <div className="grid gap-5">
      {next ? (
        <Card className="flex flex-col gap-4 border-p-gold/50 bg-p-gold-soft p-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-p-gold">{Object.keys(progress).length ? (fa ? "درس بعدی شما" : "Your next lesson") : fa ? "از این جا شروع کنید" : "Start here"}</p>
            <h2 className="mt-1 text-lg font-bold">{next.title[lang]}</h2>
            <p className="mt-0.5 text-sm leading-6 text-p-ink-2">{next.gain[lang]}</p>
          </div>
          <Button tone="primary" size="lg" icon={<Play className="size-4 rtl:-scale-x-100" />} onClick={() => start(next.key)}>
            {fa ? `شروع، حدود ${num(lang, minutes(next))} دقیقه` : `Start, about ${minutes(next)} min`}
          </Button>
        </Card>
      ) : (
        <Card className="p-5 text-sm leading-7">
          {fa ? "همه درس ها را یاد گرفته اید. هر کدام را هر وقت خواستید دوباره انجام دهید؛ سوال ها هر بار جابجا می شوند." : "You've learned every lesson. Do any of them again whenever you like; the answers move around each time."}
        </Card>
      )}

      {sections.map((s) => {
        const text = SECTIONS[s.section];
        const hue = SECTION_HUE[s.section];
        return (
          <section key={s.section} aria-labelledby={`lessons-${s.section}`} className="grid gap-3">
            <div className="flex items-center gap-3">
              <Medal icon={SECTION_ICON[s.section]} tier={s.gold ? "gold" : s.complete ? "silver" : null} size={52} />
              <div className="min-w-0 flex-1">
                <h2 id={`lessons-${s.section}`} className="text-base font-bold">{text.title[lang]}</h2>
                <p className="text-[13px] leading-5 text-p-ink-3">
                  {s.complete
                    ? fa
                      ? `نشان «${text.badge.fa}» مال شماست${s.gold ? "، طلایی" : "؛ با تمرین ها طلایی می شود"}.`
                      : `“${text.badge.en}” is yours${s.gold ? ", in gold" : "; the practices turn it gold"}.`
                    : text.hint[lang]}
                </p>
              </div>
              <span className="tabular shrink-0 text-sm font-semibold text-p-ink-2">{fa ? `${num(lang, s.learned)} از ${num(lang, s.lessons.length)}` : `${s.learned} of ${s.lessons.length}`}</span>
            </div>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {s.lessons.map((l) => (
                <LessonCard key={l.key} lesson={l} hue={hue} isNext={next?.key === l.key} />
              ))}
            </ul>
          </section>
        );
      })}

      {kept === "device" ? (
        <p className="flex items-start gap-2 text-[13px] leading-6 text-p-ink-3">
          <Smartphone className="mt-1 size-4 shrink-0" />
          {fa ? "پیشرفت شما فعلا روی همین دستگاه نگه داشته می شود. وقتی بخش آموزش در پایگاه داده روشن شود، خودش به حساب شما می رود." : "Your progress is kept on this device for now. Once learning is switched on in the database, it moves to your account by itself."}
        </p>
      ) : null}
    </div>
  );
}

function LessonCard({ lesson, hue, isNext }: { lesson: Lesson; hue: string; isNext: boolean }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { progress, practise } = useLearning();
  const { start } = useTour();
  const done = doneOf(progress, lesson.key);
  const known = learned(progress[lesson.key]);
  const practice = lesson.practice && can.edit;
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-p-line bg-p-surface p-4 shadow-[var(--p-shadow)]" style={isNext ? { borderColor: "var(--p-gold)" } : undefined}>
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: `var(--p-${hue}-soft)`, color: `var(--p-${hue})` }}>
          {known ? <Check className="size-5" /> : <Play className="size-4 rtl:-scale-x-100" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold leading-6">{lesson.title[lang]}</h3>
          <p className="text-[13px] leading-6 text-p-ink-3">{lesson.gain[lang]}</p>
        </div>
        <Stars value={starsOf(lesson, done, can)} of={starsPossible(lesson, can)} />
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <Button size="sm" tone={known ? "secondary" : "primary"} icon={known ? <RotateCcw className="size-3.5" /> : <Play className="size-3.5 rtl:-scale-x-100" />} onClick={() => start(lesson.key)}>
          {known ? (fa ? "دوباره" : "Again") : fa ? "شروع" : "Start"}
        </Button>
        {practice ? (
          <Button size="sm" icon={<Dumbbell className="size-3.5" />} onClick={() => practise(lesson.key)}>
            {done.practices ? (fa ? "تمرین دوباره" : "Practise again") : fa ? "تمرین" : "Practise"}
          </Button>
        ) : null}
        <span className="ms-auto text-xs text-p-ink-3">
          {done.quizzes > 1 ? (fa ? `${num(lang, done.quizzes)} بار` : `${done.quizzes} times`) : fa ? `${num(lang, minutes(lesson))} دقیقه` : `${minutes(lesson)} min`}
        </span>
      </div>
    </li>
  );
}
