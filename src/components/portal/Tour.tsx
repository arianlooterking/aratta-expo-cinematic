"use client";

import { ArrowLeft, ArrowRight, Check, CircleHelp, Dumbbell, GraduationCap, PartyPopper, RotateCcw, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { num } from "@/lib/portal/format";
import { answerOrder, learned, lessonAt, nextLesson, starsOf, starsPossible } from "@/lib/portal/learning";
import { LESSON, SECTIONS, type Lesson, type LessonKey } from "@/lib/portal/lessons";
import { useExhibition } from "./ExhibitionProvider";
import { doneOf, useLearning } from "./learn/LearningProvider";
import { Medal, SECTION_ICON, Stars } from "./learn/Medal";
import { usePersistentState, usePortal } from "./PortalProvider";
import { Button } from "./ui";

/** Tours someone has closed or finished on this device: those are not offered by themselves again. */
const SEEN_KEY = "aratta.portal.tours.v1";

function parseSeen(raw: string): string[] {
  try {
    const list = JSON.parse(raw || "[]") as unknown;
    return Array.isArray(list) ? list.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

type TourState = {
  /** Starts a lesson, opening its page first if needed. */
  start: (key: LessonKey, how?: { only?: boolean; quiz?: boolean }) => void;
  /** The lesson that fits the page you're on. */
  pageLesson: LessonKey | null;
  /** A lesson for this page that the person has neither taken nor put off. */
  offer: LessonKey | null;
  putOff: (key: LessonKey) => void;
};

const TourContext = createContext<TourState | null>(null);

export function useTour() {
  const value = useContext(TourContext);
  if (!value) throw new Error("useTour must be used inside TourProvider");
  return value;
}

type Earned = { newStar: boolean; badge: "silver" | "gold" | null };
type Active = { key: LessonKey; phase: "tour" | "quiz" | "result"; index: number; only?: boolean; earned?: Earned };

export function TourProvider({ children }: { children: ReactNode }) {
  const { lang, can, practice, enterPractice } = usePortal();
  const x = useExhibition();
  const router = useRouter();
  const { progress, kept, finish, asked, ask, practise } = useLearning();
  const [active, setActive] = useState<Active | null>(null);
  const [seenRaw, setSeen] = usePersistentState<string>(SEEN_KEY, "");
  const seen = useMemo(() => new Set(parseSeen(seenRaw)), [seenRaw]);
  const base = `/${lang}/staff`;
  const path = (usePathname() ?? "").slice(base.length);
  const query = useSearchParams();
  const pageLesson = lessonAt(path, query, can);

  const markSeen = useCallback((key: string) => setSeen(JSON.stringify([...new Set([...parseSeen(seenRaw), key])])), [seenRaw, setSeen]);

  // Where a lesson runs. A single record is the first one that exists; null when there is none.
  const addressOf = useCallback(
    (lesson: Lesson): string | null => {
      if (lesson.record === "company") {
        const withDeal = x.deals[0]?.company_id ?? x.companies[0]?.id;
        return withDeal ? `/crm/${withDeal}` : null;
      }
      if (lesson.record === "booth") {
        const booth = x.booths.find((b) => b.deal_id) ?? x.booths[0];
        return booth ? `/map?booth=${booth.id}` : null;
      }
      if (lesson.record === "invoice") return x.invoices[0] ? `/accounting/invoices/${x.invoices[0].id}` : null;
      return lesson.route;
    },
    [x.deals, x.companies, x.booths, x.invoices],
  );

  // A lesson asked for: open its page, wait until the first thing it points at is there, then start.
  const sent = useRef<LessonKey | null>(null);
  useEffect(() => {
    if (!asked) {
      sent.current = null;
      return;
    }
    const lesson = LESSON[asked.key];
    if (asked.key !== "welcome" && pageLesson !== asked.key) {
      if (!x.ready || sent.current === asked.key) return;
      const to = addressOf(lesson);
      if (to !== null) {
        sent.current = asked.key;
        router.push(`${base}${to}`);
      } else if (practice) ask(null);
      // Nothing to show yet in the real portal: the sample data has one.
      else enterPractice(asked.key);
      return;
    }
    const first = lesson.steps.find((s) => s.target)?.target;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (first && tries < 25 && !findTarget(first)) return;
      clearInterval(timer);
      setActive({ key: asked.key, phase: "tour", index: 0, only: asked.only });
      ask(null);
    }, 200);
    return () => clearInterval(timer);
  }, [asked, pageLesson, x.ready, addressOf, practice, enterPractice, router, base, ask]);

  // The welcome tour runs by itself the first time someone opens the portal.
  // Not over the assistant: whoever comes by its own link wants to write, and gets the tour next time.
  const newcomer = kept !== "loading" && !seen.has("welcome") && !doneOf(progress, "welcome").tours && !practice && path !== "/assistant";
  useEffect(() => {
    if (!newcomer) return;
    const timer = setTimeout(() => setActive((a) => a ?? { key: "welcome", phase: "tour", index: 0 }), 900);
    return () => clearTimeout(timer);
  }, [newcomer]);

  const start = useCallback<TourState["start"]>(
    (key, how) => {
      if (how?.quiz) return setActive({ key, phase: "quiz", index: 0 });
      setActive(null);
      ask({ key, only: how?.only });
    },
    [ask],
  );

  const close = useCallback(() => {
    if (active) markSeen(active.key);
    setActive(null);
  }, [active, markSeen]);

  const offer = pageLesson && !practice && !active && !asked && kept !== "loading" && (seen.has("welcome") || learned(progress.welcome)) && !doneOf(progress, pageLesson).tours && !seen.has(pageLesson) ? pageLesson : null;

  const value = useMemo<TourState>(() => ({ start, pageLesson, offer, putOff: markSeen }), [start, pageLesson, offer, markSeen]);

  const lesson = active ? LESSON[active.key] : null;
  return (
    <TourContext.Provider value={value}>
      {children}
      {active && lesson ? (
        active.phase === "tour" ? (
          <TourOverlay
            key={active.key}
            lesson={lesson}
            index={active.index}
            only={active.only}
            onIndex={(index) => setActive({ ...active, index })}
            onSkip={close}
            onEnd={() => {
              markSeen(active.key);
              if (active.only) return setActive(null);
              finish(active.key, "tours");
              setActive({ ...active, phase: "quiz", index: 0 });
            }}
          />
        ) : active.phase === "quiz" ? (
          <Quiz
            key={active.key}
            lesson={lesson}
            round={doneOf(progress, active.key).quizzes}
            onClose={close}
            onPassed={() => setActive({ ...active, phase: "result", earned: finish(active.key, "quizzes") })}
          />
        ) : (
          <Result
            lesson={lesson}
            earned={active.earned}
            onClose={close}
            onAgain={() => start(active.key)}
            onPractise={() => {
              close();
              practise(active.key);
            }}
            onNext={(key) => {
              markSeen(active.key);
              start(key);
            }}
          />
        )
      ) : null}
    </TourContext.Provider>
  );
}

function findTarget(name: string | undefined) {
  if (!name) return null;
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && el.getClientRects().length) return el;
  }
  return null;
}

type Box = { x: number; y: number; w: number; h: number };

const cardClass = "animate-sheet z-[71] grid gap-3 border border-p-line bg-p-surface p-5 text-p-ink shadow-[var(--p-shadow-lg)] rounded-3xl";

function TourOverlay({ lesson, index, only, onIndex, onSkip, onEnd }: { lesson: Lesson; index: number; only?: boolean; onIndex: (i: number) => void; onSkip: () => void; onEnd: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const step = lesson.steps[index];
  const last = index === lesson.steps.length - 1;
  const [box, setBox] = useState<Box | null>(null);
  const [viewport, setViewport] = useState({ w: 1024, h: 768 });
  const card = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(280);

  useLayoutEffect(() => {
    const el = findTarget(step.target);
    if (el) {
      // A small target goes to the middle, a tall one starts under the top bar.
      const tall = el.getBoundingClientRect().height > window.innerHeight * 0.45;
      el.style.scrollMarginTop = "76px";
      el.scrollIntoView({ block: tall ? "start" : "center", inline: "nearest" });
    }
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (card.current) setCardH(card.current.offsetHeight);
      const target = findTarget(step.target);
      if (!target) return setBox(null);
      const r = target.getBoundingClientRect();
      const pad = 6;
      setBox({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    const timer = setInterval(measure, 400);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      clearInterval(timer);
    };
  }, [step.target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSkip();
      const forward = fa ? "ArrowLeft" : "ArrowRight";
      const back = fa ? "ArrowRight" : "ArrowLeft";
      if (e.key === forward || e.key === "Enter") {
        e.preventDefault();
        if (last) onEnd();
        else onIndex(index + 1);
      }
      if (e.key === back && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fa, index, last, onSkip, onEnd, onIndex]);

  // Next to the target on wide screens (below, above, then beside it). On phones at the
  // bottom, or at the top when that would cover what it talks about.
  const phone = viewport.w < 640;
  const cardW = Math.min(360, viewport.w - 24);
  let cardStyle: React.CSSProperties | undefined;
  if (!phone && box) {
    const clampX = (x: number) => Math.max(12, Math.min(viewport.w - cardW - 12, x));
    const clampY = (y: number) => Math.max(12, Math.min(viewport.h - cardH - 12, y));
    const centreX = clampX(box.x + box.w / 2 - cardW / 2);
    if (box.y + box.h + 12 + cardH < viewport.h) cardStyle = { top: box.y + box.h + 12, left: centreX };
    else if (box.y - 12 - cardH > 0) cardStyle = { top: box.y - 12 - cardH, left: centreX };
    else if (box.x - 16 - cardW > 0) cardStyle = { top: clampY(box.y + 24), left: box.x - 16 - cardW };
    else if (box.x + box.w + 16 + cardW < viewport.w) cardStyle = { top: clampY(box.y + 24), left: box.x + box.w + 16 };
    // Nothing but the target on the screen: low down, over its edge instead of its middle.
    else cardStyle = { top: clampY(viewport.h), left: centreX };
    cardStyle = { ...cardStyle, position: "fixed", width: cardW };
  }
  const low = phone && box !== null && box.y + Math.min(box.h, viewport.h) / 2 > viewport.h * 0.5 && box.y > viewport.h * 0.3;

  return (
    <div className="portal-tour fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={lesson.title[lang]}>
      {box ? (
        <div
          className="pointer-events-none fixed rounded-2xl ring-2 ring-[#e3bd77] transition-all duration-300 ease-out"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h, boxShadow: "0 0 0 9999px rgba(6, 18, 15, 0.62)" }}
        />
      ) : (
        <div className="animate-fade fixed inset-0 bg-[rgba(6,18,15,0.62)]" />
      )}
      {/* Clicks outside the card do nothing, so the tour isn't lost by accident. */}
      <div className="fixed inset-0" aria-hidden />
      <div
        ref={card}
        className={cn(
          cardClass,
          cardStyle
            ? ""
            : phone
              ? low
                ? "fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))]"
                : "fixed inset-x-3 bottom-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              : "fixed left-1/2 top-1/2 w-[min(420px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2",
        )}
        style={cardStyle}
      >
        <CardTop lesson={lesson} count={`${num(lang, index + 1)} / ${num(lang, lesson.steps.length)}`} onClose={onSkip} />
        <h2 className="text-lg font-bold leading-snug">{step.title[lang]}</h2>
        <p className="text-[15px] leading-7 text-p-ink-2">{step.body[lang]}</p>
        <div className="flex items-center gap-1" aria-hidden>
          {lesson.steps.map((_, i) => (
            <span key={i} className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-p-brand" : i < index ? "w-1.5 bg-p-brand/50" : "w-1.5 bg-p-line-strong")} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button tone="ghost" size="sm" onClick={onSkip}>
            {fa ? "فعلا نه" : "Not now"}
          </Button>
          <span className="flex-1" />
          {index > 0 ? (
            <Button icon={fa ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />} onClick={() => onIndex(index - 1)}>
              {fa ? "قبلی" : "Back"}
            </Button>
          ) : null}
          <Button tone="primary" autoFocus onClick={() => (last ? onEnd() : onIndex(index + 1))}>
            {last ? (only ? (fa ? "متوجه شدم" : "Got it") : fa ? "دو سوال کوتاه" : "Two quick questions") : fa ? "بعدی" : "Next"}
            {last && only ? null : fa ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CardTop({ lesson, count, onClose }: { lesson: Lesson; count?: string; onClose: () => void }) {
  const { lang } = usePortal();
  return (
    <div className="flex items-center gap-2 text-xs font-semibold text-p-gold">
      <GraduationCap className="size-4 shrink-0" />
      <span className="flex-1">{lesson.title[lang]}</span>
      {count ? <span className="tabular text-p-ink-3">{count}</span> : null}
      <button type="button" onClick={onClose} aria-label={lang === "fa" ? "بستن آموزش" : "Close the lesson"} className="-me-1.5 grid size-9 place-items-center rounded-lg text-p-ink-3 hover:bg-p-sunken">
        <X className="size-4" />
      </button>
    </div>
  );
}

/** The card in the middle of the screen, over everything. */
function Stage({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="portal-tour fixed inset-0 z-[70] grid items-end justify-items-center overflow-y-auto p-3 sm:place-items-center" role="dialog" aria-modal="true" aria-label={label}>
      <div className="animate-fade fixed inset-0 bg-[rgba(6,18,15,0.62)]" aria-hidden />
      <div className={cn(cardClass, "relative w-full max-w-md gap-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]")}>{children}</div>
    </div>
  );
}

/** A few simple questions. A wrong answer only asks to look again: nobody fails here. */
function Quiz({ lesson, round, onPassed, onClose }: { lesson: Lesson; round: number; onPassed: () => void; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [at, setAt] = useState(0);
  const [wrong, setWrong] = useState<readonly number[]>([]);
  const [right, setRight] = useState(false);
  const q = lesson.quiz[at];
  const [first] = useState(round);
  const order = answerOrder(q.options.length, first + at);
  const last = at === lesson.quiz.length - 1;
  return (
    <Stage label={lesson.title[lang]} onClose={onClose}>
      <CardTop lesson={lesson} count={`${num(lang, at + 1)} / ${num(lang, lesson.quiz.length)}`} onClose={onClose} />
      <h2 className="text-lg font-bold leading-8">{q.ask[lang]}</h2>
      <div className="grid gap-2" key={at}>
        {order.map((i) => {
          const good = right && i === q.answer;
          const bad = wrong.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={right || bad}
              onClick={() => (i === q.answer ? setRight(true) : setWrong([...wrong, i]))}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-2xl border px-4 py-2.5 text-start text-[15px] font-medium leading-6 transition-colors",
                good ? "border-p-ok bg-p-ok-soft text-p-ok" : bad ? "border-p-line bg-p-sunken text-p-ink-3 line-through" : "border-p-line-strong hover:border-p-brand hover:bg-p-brand-soft disabled:opacity-60",
              )}
            >
              <span className="flex-1">{q.options[i][lang]}</span>
              {good ? <Check className="size-5 shrink-0" /> : bad ? <X className="size-4 shrink-0" /> : null}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={cn("min-h-12 text-sm leading-6", right ? "text-p-ink-2" : "text-p-ink-3")}>
        {right ? (
          <>
            <b className="text-p-ok">{fa ? "آفرین! " : "That's right. "}</b>
            {q.why[lang]}
          </>
        ) : wrong.length ? (
          fa ? "این نبود. یک بار دیگر نگاه کنید." : "Not that one. Have another look."
        ) : null}
      </p>
      <Button
        tone="primary"
        size="lg"
        disabled={!right}
        onClick={() => {
          if (last) return onPassed();
          setAt(at + 1);
          setWrong([]);
          setRight(false);
        }}
      >
        {last ? (fa ? "تمام" : "Finish") : fa ? "سوال بعدی" : "Next question"}
      </Button>
    </Stage>
  );
}

/** What was earned, and the one next step. */
function Result({ lesson, earned, onClose, onAgain, onPractise, onNext }: { lesson: Lesson; earned?: Earned; onClose: () => void; onAgain: () => void; onPractise: () => void; onNext: (key: LessonKey) => void }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { progress } = useLearning();
  const done = doneOf(progress, lesson.key);
  const next = nextLesson(progress, can, lesson.key);
  const practise = lesson.practice && can.edit && !done.practices;
  return (
    <Stage label={lesson.title[lang]} onClose={onClose}>
      <Confetti />
      <Prize lesson={lesson} earned={earned} again={done.quizzes > 1} />
      <div className="grid gap-2">
        {practise ? (
          <Button tone="primary" size="lg" autoFocus icon={<Dumbbell className="size-4" />} onClick={onPractise}>
            {fa ? "حالا خودم امتحان کنم" : "Let me try it myself"}
          </Button>
        ) : null}
        {practise ? <p className="text-center text-xs leading-5 text-p-ink-3">{fa ? "با داده نمونه است. هیچ چیز خراب نمی شود." : "It uses sample data. Nothing can break."}</p> : null}
        {next ? (
          <Button tone={practise ? "secondary" : "primary"} size="lg" onClick={() => onNext(next.key)} className="whitespace-normal leading-5">
            {fa ? `درس بعدی: ${next.title.fa}` : `Next: ${next.title.en}`}
          </Button>
        ) : null}
        <div className="flex justify-between">
          <Button tone="ghost" size="sm" icon={<RotateCcw className="size-3.5" />} onClick={onAgain}>
            {fa ? "یک بار دیگر" : "Once more"}
          </Button>
          <Button tone="ghost" size="sm" onClick={onClose}>
            {fa ? "فعلا بس است" : "That's enough for now"}
          </Button>
        </div>
      </div>
    </Stage>
  );
}

export function Prize({ lesson, earned, again }: { lesson: Lesson; earned?: Earned; again?: boolean }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { progress } = useLearning();
  const stars = starsOf(lesson, progress[lesson.key], can);
  const section = SECTIONS[lesson.section];
  return (
    <div className="grid justify-items-center gap-2 pt-2 text-center">
      {earned?.badge ? (
        <Medal icon={SECTION_ICON[lesson.section]} tier={earned.badge} size={104} className="learn-medal" />
      ) : (
        <span className="learn-medal grid size-16 place-items-center rounded-full bg-p-gold-soft text-p-gold">
          <PartyPopper className="size-8" />
        </span>
      )}
      <Stars value={stars} of={starsPossible(lesson, can)} size={28} fresh={earned?.newStar} />
      <h2 className="text-xl font-bold leading-8">
        {earned?.badge ? (fa ? `نشان «${section.badge.fa}» را گرفتید` : `You earned “${section.badge.en}”`) : again && !earned?.newStar ? (fa ? "تمرین، کار را روان می کند" : "Practice makes it easy") : fa ? "آفرین! یاد گرفتید" : "Well done, you've got it"}
      </h2>
      <p className="text-sm leading-6 text-p-ink-2">
        {earned?.badge === "gold" ? (fa ? `همه ستاره های «${section.title.fa}» را دارید.` : `You have every star in ${section.title.en}.`) : lesson.gain[lang]}
      </p>
    </div>
  );
}

/** A short burst of paper, drawn with CSS only. Still when someone prefers less motion. */
export function Confetti() {
  const colours = ["#e0ac3f", "#3dbb96", "#7cb6f2", "#f17fa1", "#b9a0f5"];
  return (
    <span className="pointer-events-none absolute inset-x-0 top-16 h-0 overflow-visible" aria-hidden>
      {Array.from({ length: 22 }, (_, i) => (
        <i
          key={i}
          className="learn-confetti"
          style={
            {
              background: colours[i % colours.length],
              "--dx": `${Math.round(Math.cos((i / 22) * Math.PI * 2) * (90 + (i % 4) * 28))}px`,
              "--dy": `${Math.round(Math.sin((i / 22) * Math.PI * 2) * 70 - 60 + (i % 3) * 14)}px`,
              "--turn": `${(i % 2 ? 1 : -1) * (180 + i * 24)}deg`,
              animationDelay: `${(i % 5) * 28}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

/** Offers the lesson of a page the first time someone is there. A line under the top bar, so it covers nothing. */
export function TourOffer() {
  const { lang } = usePortal();
  const { offer, start, putOff } = useTour();
  const fa = lang === "fa";
  if (!offer) return null;
  return (
    <div className="animate-fade flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-p-line bg-p-gold-soft px-4 py-2 text-[13px] sm:justify-center">
      <span className="flex min-w-0 items-center gap-2 font-medium max-sm:flex-1">
        <CircleHelp className="size-4 shrink-0 text-p-gold" />
        <span>{fa ? `«${LESSON[offer].title.fa}» برایتان تازه است؟` : `New to “${LESSON[offer].title.en}”?`}</span>
      </span>
      <span className="flex gap-1.5">
        <Button size="sm" tone="primary" onClick={() => start(offer)}>
          {fa ? "نشانم بده" : "Show me"}
        </Button>
        <Button size="sm" tone="ghost" onClick={() => putOff(offer)}>
          {fa ? "بعدا" : "Later"}
        </Button>
      </span>
    </div>
  );
}
