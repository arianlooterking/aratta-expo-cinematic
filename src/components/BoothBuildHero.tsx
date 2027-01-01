"use client";

import Link from "next/link";
import { ArrowDown, Box, FileDown, Images, Pause, UserRoundPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SiteContent } from "@/data/aratta-content";
import type { BoothQuality, BoothScene } from "@/components/booth3d/booth-scene";
import { ExhibitionOpening } from "@/components/ExhibitionOpening";
import { CHAPTER_STARTS, chapterAt } from "@/components/booth3d/timeline";
import { heroMode, isSoftwareRenderer, stillForChapter, stillPath, STILL_COUNT } from "@/lib/hero-mode";
import { heroStaysStill, prefersLessMotion, setHeroStill } from "@/lib/hero-motion";
import type { CalendarCard } from "@/lib/public-calendar";
import { getTheme, subscribeTheme, useTheme } from "@/lib/theme";

type BoothBuildHeroProps = {
  content: SiteContent;
  /** The exhibition that opens the page, in front of the hall. Without one the hall opens it. */
  next?: CalendarCard | null;
  /** The pinned official notice shown on the opening. */
  notice?: { title: string; href: string } | null;
};

const faDigits = (value: string) => value.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

/**
 * Share of the pinned scroll (900svh) that builds the stand; the rest, about 70svh, holds the
 * finished stand before the hero scrolls away.
 */
const BUILD_SHARE = 0.92;
/** While the build catches up with a fast scroll, a chapter's copy stays at least this long (ms). */
const CHAPTER_DWELL = 650;
/** The note about the 3D hall leaves after this long, even if the hall is still loading (ms). */
const NOTE_MS = 12_000;
/** "Watch a stand being built" scrolls through the build in this time (s), a little under the scene's own speed limit. */
const PLAY_SECONDS = 27;
/** The hall comes into focus while the last part of the exhibition opening (as a share of the screen) scrolls away. */
const FOCUS_FROM = 0.62;

/**
 * "loading" and "stills" show rendered pictures of the same scene, "3d" the real-time hall.
 * The page is complete and usable in all three; nothing waits for the 3D.
 */
type HeroView = "loading" | "3d" | "stills";

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

/** What this device can do, read once on the client. */
function readDevice() {
  let webgl = false;
  let softwareGl = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl) {
      webgl = true;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      softwareGl = isSoftwareRenderer(info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : null);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    // No WebGL: the pictures tell the story.
  }
  const hints = navigator as NavigatorHints;
  return {
    webgl,
    softwareGl,
    reducedMotion: heroStaysStill(),
    saveData: hints.connection?.saveData,
    effectiveType: hints.connection?.effectiveType,
    memory: hints.deviceMemory,
    cores: hints.hardwareConcurrency,
  };
}

/**
 * Landing hero: a real 3D exhibition booth is built piece by piece while the
 * visitor scrolls, in the real build order: plot and plan, rigging, raised floor,
 * structure, walls and glass, power and light, brand and media, hosting.
 * GSAP ScrollTrigger owns the scroll; the scene follows it in slow motion (speed
 * limited), and the copy, rail and phone card follow the progress the scene shows.
 *
 * The first thing on screen is a rendered picture of the hall with the headline, in
 * the page itself. The 3D is fetched after that and fades in over the picture. Slow
 * devices and connections keep the pictures, one per chapter.
 *
 * When an exhibition is ahead, its poster, facts, form and booth request come first, standing in
 * front of the same hall out of focus; as they scroll away the hall comes into focus and the build
 * begins.
 */
export function BoothBuildHero({ content, next = null, notice = null }: BoothBuildHeroProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const veilRef = useRef<HTMLDivElement | null>(null);
  const playRef = useRef<gsap.core.Timeline | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const finaleRef = useRef<HTMLDivElement | null>(null);
  const copyRef = useRef<HTMLDivElement | null>(null);
  const chapterRef = useRef(-1);
  const [chapter, setChapter] = useState(-1);
  const [view, setView] = useState<HeroView>("loading");
  const [note, setNote] = useState(true);
  // Whether the visitor can switch from the pictures to the 3D hall.
  const [offer3d, setOffer3d] = useState(false);
  // Whether to offer the still picture: to visitors whose system asks for less motion.
  const [offerStill, setOfferStill] = useState(false);
  const startRef = useRef<() => void>(() => {});
  // Changes when the visitor switches between the build and the still picture.
  const [run, setRun] = useState<{ count: number; build: boolean }>({ count: 0, build: false });
  // The exhibition opening still covers the hall: the hall's own copy and buttons wait.
  const hasOpening = next !== null;
  const [covered, setCovered] = useState(hasOpening);
  const theme = useTheme();
  // Pictures by "theme-number": the one on screen, the one it fades in over, and those that have been downloaded.
  const [shown, setShown] = useState("dark-0");
  const [under, setUnder] = useState("dark-0");
  const [arrived, setArrived] = useState<string[]>([]);

  const fa = content.lang === "fa";
  const stages = content.hero.stages.slice(0, CHAPTER_STARTS.length);
  const total = stages.length;
  const number = (n: number) => {
    const text = String(n).padStart(2, "0");
    return fa ? faDigits(text) : text;
  };
  const mobileCtas = fa
    ? { registration: "درخواست غرفه", exhibitions: "نمایشگاه‌ها", forms: "فرم‌ها", continue: "ادامه" }
    : { registration: "Book a booth", exhibitions: "Exhibitions", forms: "Forms", continue: "Continue" };
  const loaderLabel = fa ? "سالن سه‌بعدی در حال آماده‌سازی است" : "Preparing the 3D hall";
  const start3dLabel = fa ? "نمایش سه‌بعدی" : "Show in 3D";
  const stillLabel = fa ? "تصویر ثابت" : "Still picture";

  // The scene is built once per language; it reads the reel text from the latest content.
  const contentRef = useRef(content);
  useEffect(() => {
    contentRef.current = content;
  });

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!root || !canvas || !track) return;
    gsap.registerPlugin(ScrollTrigger);

    let scene: BoothScene | null = null;
    let disposed = false;
    let progress = 0;
    const device = readDevice();
    const reduced = device.reducedMotion;
    const switched = run.count > 0;
    // The styles give a still hero one screen instead of the build's whole scroll length.
    root.toggleAttribute("data-still", reduced);
    if (switched) {
      ScrollTrigger.refresh();
      window.scrollTo(0, track.getBoundingClientRect().top + window.scrollY);
    }
    const compact = window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-width: 1100px)").matches;
    // ?booth=high|low pins a rendering tier (for reviews and captures); default is automatic.
    const requested = new URLSearchParams(window.location.search).get("booth");
    const quality: BoothQuality = requested === "high" || requested === "low" ? requested : "auto";

    // While the build catches up with a fast scroll, the copy changes chapter at most every
    // CHAPTER_DWELL ms (no flashing text); the closing copy comes in at once.
    let chapterSince = 0;
    const paint = (p: number, catchingUp = false) => {
      for (const bar of barRefs.current) if (bar) bar.style.transform = `scaleX(${Math.max(0.02, p)})`;
      const next = chapterAt(p);
      if (next !== chapterRef.current) {
        const now = performance.now();
        if (catchingUp && next < CHAPTER_STARTS.length && now - chapterSince < CHAPTER_DWELL) return;
        chapterSince = now;
        chapterRef.current = next;
        setChapter(next);
      }
    };

    const trigger = reduced
      ? null
      : ScrollTrigger.create({
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            // The last stretch of the pin holds the finished stand.
            progress = Math.min(1, self.progress / BUILD_SHARE);
            if (scene) scene.setTarget(progress);
            else paint(progress);
          },
        });
    if (reduced) progress = 1;
    else if (trigger) progress = Math.min(1, trigger.progress / BUILD_SHARE);
    if (reduced || switched) paint(progress);

    // The hall behind the opening comes into focus while the opening's last part leaves the screen.
    const veil = veilRef.current;
    const focus = (share: number) => {
      if (veil) {
        veil.style.opacity = String(1 - share);
        veil.style.transform = `scale(${1.06 - share * 0.06})`;
        veil.style.visibility = share >= 1 ? "hidden" : "visible";
      }
      setCovered(share < 0.72);
    };
    const focusTrigger = veil
      ? ScrollTrigger.create({
          trigger: track,
          start: () => `top ${Math.round(FOCUS_FROM * 100)}%`,
          end: "top 6%",
          onUpdate: (self) => focus(self.progress),
          onRefresh: (self) => focus(self.progress),
        })
      : null;

    let started = false;
    let noteTimer = 0;
    const toStills = () => {
      scene?.dispose();
      scene = null;
      setView("stills");
      setNote(false);
    };

    const start = (asked: boolean) => {
      if (started || disposed) return;
      started = true;
      setView("loading");
      setNote(true);
      setOffer3d(false);
      noteTimer = window.setTimeout(() => setNote(false), NOTE_MS);
      import("@/components/booth3d/booth-scene")
        .then(({ createBoothScene }) =>
          createBoothScene(canvas, {
            lang: content.lang,
            compact,
            quality,
            theme: getTheme(),
            fontFamily: getComputedStyle(document.body).fontFamily || "sans-serif",
            onFrame: paint,
            isCancelled: () => disposed,
            // Too slow even at the lightest setting: back to the pictures, unless the visitor asked for 3D.
            onTooSlow: asked ? undefined : toStills,
            // The LED wall's reel shows only the site's own text: event names and hero copy.
            reel: {
              heading: contentRef.current.exhibitions.title,
              events: contentRef.current.exhibitions.items.map((item) => item.title),
              title: contentRef.current.hero.title,
              line: contentRef.current.hero.finale.title,
            },
            // Phones: the stand is centred between the header and the copy card.
            freeBand: () => {
              const frame = canvas.getBoundingClientRect();
              const card = document.querySelector("[data-mobile-hero-card]")?.getBoundingClientRect();
              if (!card || card.height < 1 || frame.height < 1) return null;
              const header = document.querySelector("header")?.getBoundingClientRect();
              const top = header ? (header.bottom - frame.top) / frame.height + 0.015 : 0.08;
              return { top, bottom: (card.top - frame.top) / frame.height - 0.015 };
            },
            // Landscape screens: the stand is centred between the header and the chapter copy under it.
            chapterBand: () => {
              const frame = canvas.getBoundingClientRect();
              const copy = copyRef.current;
              const holder = copy?.offsetParent;
              if (!copy || !holder || copy.offsetHeight < 1 || frame.height < 1 || frame.width < frame.height) return null;
              // Layout position (offsetTop), not the box: the copy's entrance transform must not move the band.
              const copyTop = holder.getBoundingClientRect().top + copy.offsetTop;
              const header = document.querySelector("header")?.getBoundingClientRect();
              const top = header ? (header.bottom - frame.top) / frame.height + 0.02 : 0.1;
              return { top: Math.max(0.06, top), bottom: (copyTop - frame.top) / frame.height - 0.025 };
            },
            // The closing elevation sits between the fixed site header and the closing copy.
            safeBand: () => {
              const frame = canvas.getBoundingClientRect();
              const closing = finaleRef.current?.getBoundingClientRect();
              if (!closing || frame.height < 1) return null;
              const header = document.querySelector("header")?.getBoundingClientRect();
              const shift = finaleRef.current?.classList.contains("is-on") ? 0 : 20;
              const top = header ? (header.bottom - frame.top) / frame.height + 0.025 : 0.1;
              const bottom = (closing.top - shift - frame.top) / frame.height - 0.025;
              return { top: Math.max(0.07, top), bottom };
            },
          }),
        )
        .then((created) => {
          if (disposed) {
            created.dispose();
            return;
          }
          scene = created;
          scene.setTheme(getTheme());
          scene.resize();
          scene.setTarget(progress, true);
          setView("3d");
          setNote(false);
          setOfferStill(prefersLessMotion());
          // Behind the opening the hall draws its first frames, then rests until it is about to be seen.
          if (!visible) restTimer = window.setTimeout(() => scene?.setActive(visible), 3000);
        })
        .catch(() => {
          if (!disposed) toStills();
        });
    };
    startRef.current = () => {
      if (!reduced) return start(true);
      setHeroStill(false);
      setOffer3d(false);
      setRun((last) => ({ count: last.count + 1, build: true }));
    };

    // The pictures and the page's own scripts come first; the 3D follows when the browser is free.
    let idle = 0;
    let idleTimer = 0;
    if ((quality !== "auto" && !reduced) || run.build || heroMode(device) === "3d") {
      const begin = () => start(quality !== "auto" || run.build);
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(begin, { timeout: 1500 });
      else idleTimer = window.setTimeout(begin, 300);
    } else {
      idleTimer = window.setTimeout(() => {
        setView("stills");
        setNote(false);
        setOffer3d(device.webgl && (!device.softwareGl || quality !== "auto"));
      }, 0);
    }

    let visible = !hasOpening;
    let restTimer = 0;
    const visibility = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        window.clearTimeout(restTimer);
        scene?.setActive(visible);
      },
      { rootMargin: hasOpening ? "120px 0px -8% 0px" : "120px" },
    );
    visibility.observe(track);
    // The hall follows the site theme: red carpet and daylight in the light theme.
    const unsubscribeTheme = subscribeTheme((theme) => scene?.setTheme(theme));

    const onResize = () => scene?.resize();
    window.addEventListener("resize", onResize);
    // The free bands follow the copy and the header when their height changes (fonts, wrapping).
    const relayout = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => scene?.relayout());
    if (relayout) {
      if (copyRef.current) relayout.observe(copyRef.current);
      const header = document.querySelector("header");
      if (header) relayout.observe(header);
    }
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const onPointer = (event: PointerEvent) => {
      scene?.setPointer((event.clientX / window.innerWidth - 0.5) * 2, (event.clientY / window.innerHeight - 0.5) * -2);
    };
    if (finePointer && !prefersLessMotion()) window.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      disposed = true;
      window.clearTimeout(noteTimer);
      window.clearTimeout(idleTimer);
      window.clearTimeout(restTimer);
      if (idle) window.cancelIdleCallback(idle);
      trigger?.kill();
      focusTrigger?.kill();
      playRef.current?.kill();
      visibility.disconnect();
      relayout?.disconnect();
      unsubscribeTheme();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      scene?.dispose();
    };
  }, [content.lang, run, hasOpening]);

  const showStill = () => {
    setHeroStill(true);
    setOfferStill(false);
    setRun((last) => ({ count: last.count + 1, build: false }));
  };

  /** Takes the visitor to the hall and scrolls slowly through the whole build; any touch, wheel or key stops it. */
  const playBuild = () => {
    const track = trackRef.current;
    if (!track) return;
    playRef.current?.kill();
    const from = window.scrollY;
    const top = Math.round(track.getBoundingClientRect().top + from);
    const length = (track.offsetHeight - window.innerHeight) * BUILD_SHARE;
    const at = { y: from };
    const move = () => window.scrollTo(0, at.y);
    const stops = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const stop = () => {
      playRef.current?.kill();
      playRef.current = null;
      for (const name of stops) window.removeEventListener(name, stop);
    };
    for (const name of stops) window.addEventListener(name, stop, { passive: true });
    const show = gsap.timeline({ onUpdate: move, onComplete: stop });
    show.to(at, { y: top, duration: prefersLessMotion() ? 0.01 : 1.6, ease: "power2.inOut" });
    if (length > 1) show.to(at, { y: top + length, duration: PLAY_SECONDS, ease: "sine.inOut" }, "+=1.2");
    playRef.current = show;
  };

  const inChapter = chapter >= 0 && chapter < total;
  const finale = chapter >= total;
  // The picture for this chapter, and the next one so it is there in time. The picture on
  // screen stays until the wanted one has arrived: a fast jump never shows an empty hall.
  const still = stillForChapter(chapter);
  const wanted = `${theme}-${still}`;
  if (shown !== wanted && (still === 0 || arrived.includes(wanted))) {
    setUnder(shown);
    setShown(wanted);
  }
  const stills = view === "3d" ? [] : [...new Set([under, shown, wanted, `${theme}-${Math.min(STILL_COUNT - 1, still + 1)}`])].filter((key) => !key.endsWith("-0"));

  return (
    <section id="home" ref={rootRef} data-view={view} className="booth3d relative bg-[var(--booth-bg)]" aria-label={content.lang === "fa" ? "ساخت یک غرفه، از زمین خالی تا روز افتتاح" : "A booth being built, from bare floor to opening day"}>
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-[var(--booth-bg)]">
        {/* Rendered pictures of the same scene: on screen from the first moment, and all there is on slow
            devices. The opening picture is in the page itself; the light one loads only in the light theme. */}
        <div className="booth3d__stills absolute inset-0" aria-hidden="true">
          {(["dark", "light"] as const).map((tone) => (
            <HeroStill key={tone} lang={content.lang} theme={tone} index={0} on={shown.endsWith("-0")} under={under.endsWith("-0")} opening lead={!next} />
          ))}
          {stills.map((key) => (
            <HeroStill
              key={key}
              lang={content.lang}
              theme={key.startsWith("light") ? "light" : "dark"}
              index={Number(key.split("-")[1])}
              on={shown === key}
              under={under === key}
              onArrive={() => setArrived((list) => (list.includes(key) ? list : [...list, key]))}
            />
          ))}
        </div>
        <canvas ref={canvasRef} className={`booth3d__canvas absolute inset-0 h-full w-full ${view === "3d" ? "is-on" : ""}`} aria-hidden="true" />
        <div className={`booth3d__vignette pointer-events-none absolute inset-0 ${finale ? "is-on" : ""}`} aria-hidden="true" />
        <div className="hero-copy-scrim booth3d__scrim pointer-events-none absolute inset-0" aria-hidden="true" />
        {/* The finished hall out of focus: the backdrop of the exhibition opening. */}
        {next ? (
          <div ref={veilRef} className="booth3d__veil pointer-events-none absolute inset-0 z-[5]" aria-hidden="true">
            {(["dark", "light"] as const).map((tone) => (
              <picture key={tone} className={`booth3d__veil-${tone}`}>
                <source media="(max-aspect-ratio: 1/1)" srcSet={`/next-exhibition/hall-${tone}-mobile.webp`} />
                <img src={`/next-exhibition/hall-${tone}-desktop.webp`} alt="" decoding="async" />
              </picture>
            ))}
          </div>
        ) : null}

        {/* The hall's own copy and buttons wait until the opening has scrolled away. */}
        <div className={`booth3d__copy ${covered ? "is-covered" : ""}`}>
        {/* Intro: the promise, before anything is built. */}
        <div dir={content.dir} className={`booth3d__intro pointer-events-none absolute inset-x-0 z-10 ${chapter === -1 ? "is-on" : ""}`}>
          <div className="section-shell text-center text-ink">
            <p className="font-latin text-[0.68rem] font-black uppercase tracking-[0.42em] text-[var(--gold)]">Aratta Expo · Kerman</p>
            <h1 className="hero-display-title booth3d__title mx-auto mt-5 text-balance">{content.hero.title}</h1>
            <p className="hero-subtitle mx-auto mt-5 text-ink-78">{content.hero.subtitle}</p>
            <p className="booth3d__hint mt-9 hidden flex-col md:inline-flex items-center gap-3 text-xs font-bold text-ink-62">
              <span>{content.hero.scrollHint}</span>
              <span className="booth3d__hint-line" aria-hidden="true" />
            </p>
          </div>
        </div>

        <div dir={content.dir} className={`booth3d__side-scrim pointer-events-none absolute inset-0 hidden md:block ${inChapter ? "is-on" : ""}`} aria-hidden="true" />
        <div className={`booth3d__low-scrim pointer-events-none absolute inset-0 ${finale ? "is-on" : ""}`} aria-hidden="true" />
        {/* Landscape screens: a lower veil under the centred chapter copy (it cross-fades with the finale's). */}
        <div className={`booth3d__low-scrim booth3d__low-scrim--chapter pointer-events-none absolute inset-0 hidden ${inChapter ? "is-on" : ""}`} aria-hidden="true" />

        {/* Chapter copy on wide screens: centred under the stand on landscape screens (reading-start
            side on upright tablets and without WebGL), large and calm. */}
        <div dir={content.dir} className="pointer-events-none absolute inset-0 z-10 hidden md:block">
          <div className="booth3d__chapter-wrap section-shell flex h-full items-center">
            <div ref={copyRef} className={`booth3d__chapter booth3d__stack ${inChapter ? "is-on" : ""}`}>
              {/* Every chapter is laid out in the same cell: the copy cross-fades without a layout shift. */}
              {stages.map((item, index) => (
                <div key={`chapter-${item.label}`} aria-hidden={index !== chapter} className={`hero-stage-copy ${index === chapter ? "is-on" : ""}`}>
                  <div className="booth3d__chapter-meta flex items-center gap-3">
                    <span className={`text-[0.72rem] font-black text-[var(--gold)] ${fa ? "" : "font-latin tracking-[0.3em]"}`}>
                      {fa ? (
                        <>
                          {faDigits(String(index + 1))} <span className="text-ink-40">از {faDigits(String(total))}</span>
                        </>
                      ) : (
                        <>
                          {number(index + 1)} <span className="text-ink-36">/ {number(total)}</span>
                        </>
                      )}
                    </span>
                    <span className="h-px w-10 bg-[var(--gold)]/50" aria-hidden="true" />
                    <span className="text-xs font-bold text-ink-66">{item.label}</span>
                  </div>
                  <h2 className="booth3d__chapter-title mt-5 text-balance text-ink">{item.title}</h2>
                  <p className={`booth3d__chapter-body mt-5 max-w-[30rem] leading-8 text-ink-78 ${fa ? "text-[1.06rem]" : "text-[0.98rem]"}`}>{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Step rail on wide screens. */}
        <div dir={content.dir} className={`booth3d__rail absolute inset-x-0 bottom-0 z-10 hidden pb-7 md:block ${chapter === -1 ? "" : "is-on"}`}>
          <div className="section-shell">
            <div className="relative">
              <div className="h-px overflow-hidden bg-ink/14">
                <span ref={(el) => void (barRefs.current[0] = el)} className="booth3d__bar block h-full bg-gradient-to-r from-[var(--gold)] to-[#f2d28c]" />
              </div>
              <ol className="mt-3 grid grid-cols-8 gap-2">
                {stages.map((item, index) => (
                  <li key={item.label} className={`booth3d__step text-[0.7rem] font-bold ${index === chapter ? "is-current" : index < chapter || finale ? "is-done" : ""}`}>
                    <span className="font-latin me-1.5">{number(index + 1)}</span>
                    {item.label}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* Finale: the call to action once the booth stands complete. */}
        <div ref={finaleRef} dir={content.dir} className={`booth3d__finale absolute inset-x-0 z-20 ${finale ? "is-on" : ""}`}>
          <div className="section-shell text-center text-ink">
            <p className={`text-xs font-black text-[var(--gold)] ${fa ? "" : "tracking-[0.2em] uppercase"}`}>{content.hero.finale.kicker}</p>
            <h2 className="booth3d__chapter-title mx-auto mt-4 max-w-[22ch] text-balance">{content.hero.finale.title}</h2>
            <p className="mx-auto mt-4 max-w-[38rem] text-sm leading-7 text-ink-74 md:text-base md:leading-8">{content.hero.finale.body}</p>
            <div className="mt-7 hidden flex-wrap justify-center gap-2.5 md:flex">
              <Link tabIndex={finale ? 0 : -1} href={`/${content.lang}/registration`} className="booth3d__cta booth3d__cta--gold">
                <UserRoundPlus size={17} aria-hidden="true" />
                {content.hero.primary}
              </Link>
              <Link tabIndex={finale ? 0 : -1} href={`/${content.lang}/exhibitions`} className="booth3d__cta">
                <Images size={17} aria-hidden="true" />
                {content.hero.secondary}
              </Link>
              <Link tabIndex={finale ? 0 : -1} href={`/${content.lang}/forms`} className="booth3d__cta">
                <FileDown size={17} aria-hidden="true" />
                {mobileCtas.forms}
              </Link>
              <a tabIndex={finale ? 0 : -1} href="#about" className="booth3d__cta">
                {mobileCtas.continue}
                <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Phone card: chapter copy, progress and the main actions. */}
        <div dir={content.dir} className="booth3d__card-wrap absolute inset-x-3 z-20 md:hidden">
          <div data-mobile-hero-card className="booth3d__card rounded-[1.25rem] px-4 pb-3.5 pt-4 text-ink">
            {/* Chapters share one cell, so the card keeps its height; it folds away for the closing copy. */}
            <div className={`booth3d__card-copy ${finale ? "is-folded" : ""}`} aria-hidden={finale}>
              <div className="booth3d__card-inner">
                <div className="booth3d__stack pb-3">
                  <p aria-hidden={chapter !== -1} className={`hero-stage-copy self-center text-center text-[0.875rem] font-bold leading-[1.7] text-ink-72 ${chapter === -1 ? "is-on" : ""}`}>
                    {content.hero.scrollHint}
                  </p>
                  {stages.map((item, index) => (
                    <div key={`m-chapter-${item.label}`} aria-hidden={index !== chapter} className={`hero-stage-copy ${index === chapter ? "is-on" : ""}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[0.75rem] font-black leading-5 text-[var(--gold)]">{item.label}</span>
                        <span className="text-[0.75rem] font-black leading-5 text-ink-56">
                          {fa ? `${faDigits(String(index + 1))} از ${faDigits(String(total))}` : `${number(index + 1)}/${number(total)}`}
                        </span>
                      </div>
                      <h2 className={`booth3d__card-title mt-1.5 text-balance font-black ${fa ? "leading-[1.45]" : "leading-[1.25]"}`}>{item.title}</h2>
                      <p className="mt-1.5 text-[0.9375rem] leading-[1.8] text-ink-76">{item.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="h-[2px] overflow-hidden rounded-full bg-ink/14">
              <span ref={(el) => void (barRefs.current[1] = el)} className="booth3d__bar block h-full rounded-full bg-gradient-to-r from-[var(--gold)] to-[#f2d28c]" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href={`/${content.lang}/registration`} className="booth3d__cta booth3d__cta--gold min-h-11 justify-center px-3 text-[0.8125rem]">
                <UserRoundPlus size={15} aria-hidden="true" />
                {mobileCtas.registration}
              </Link>
              {finale ? (
                <Link href={`/${content.lang}/exhibitions`} className="booth3d__cta min-h-11 justify-center px-3 text-[0.8125rem]">
                  <Images size={15} aria-hidden="true" />
                  {mobileCtas.exhibitions}
                </Link>
              ) : (
                <a href="#about" className="booth3d__cta min-h-11 justify-center px-3 text-[0.8125rem]">
                  {mobileCtas.continue}
                  <ArrowDown size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>

        </div>

        {/* Every chapter in plain text for screen readers and search engines. */}
        <ol className="sr-only">
          {stages.map((item) => (
            <li key={`sr-${item.label}`}>
              {item.title}: {item.body}
            </li>
          ))}
        </ol>

        {/* A small note while the 3D hall loads. It covers nothing and blocks nothing. */}
        <div data-hero-loader role="status" dir={content.dir} className={`hero-note absolute z-20 ${note && !covered && view === "loading" ? "is-on" : ""}`}>
          {note && !covered && view === "loading" ? (
            <>
              <span className="hero-note__track" aria-hidden="true">
                <span className="hero-note__bar" />
              </span>
              {loaderLabel}
            </>
          ) : null}
        </div>
        {offer3d && !covered && view === "stills" ? (
          <button type="button" dir={content.dir} onClick={() => startRef.current()} className="hero-note hero-note--button is-on absolute z-20">
            <Box size={15} aria-hidden="true" />
            {start3dLabel}
          </button>
        ) : null}
        {offerStill && !covered && view === "3d" ? (
          <button type="button" dir={content.dir} onClick={showStill} className="hero-note hero-note--button is-on absolute z-20">
            <Pause size={14} aria-hidden="true" />
            {stillLabel}
          </button>
        ) : null}
      </div>
      {/* In the page's own flow, over the pinned hall: the exhibition first, then the build's scroll length. */}
      <div className="pointer-events-none relative z-10 -mt-[100svh]">
        {next ? <ExhibitionOpening item={next} lang={content.lang} notice={notice} onContinue={playBuild} /> : null}
        <div ref={trackRef} className="booth3d__track h-[1000svh]" />
      </div>
    </section>
  );
}

/** One rendered picture of the scene, upright for phones and wide for landscape screens. */
function HeroStill({ lang, theme, index, on, under, opening = false, lead = true, onArrive }: { lang: "fa" | "en"; theme: "dark" | "light"; index: number; on: boolean; under: boolean; opening?: boolean; lead?: boolean; onArrive?: () => void }) {
  // The opening picture is the first thing visitors see (unless an exhibition's poster is): fetched at once in the default theme.
  const first = opening && lead && theme === "dark";
  return (
    <picture className={`booth3d__still ${opening ? `booth3d__still--${theme}` : ""} ${on ? "is-on" : under ? "is-under" : ""}`}>
      <source media="(max-aspect-ratio: 1/1)" srcSet={stillPath(lang, theme, "mobile", index)} width={624} height={1350} />
      <img src={stillPath(lang, theme, "desktop", index)} alt="" width={1920} height={1080} decoding="async" loading={opening && theme !== "dark" ? "lazy" : "eager"} fetchPriority={first ? "high" : "auto"} onLoad={onArrive} />
    </picture>
  );
}
