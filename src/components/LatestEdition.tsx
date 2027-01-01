"use client";

import Link from "next/link";
import { CalendarCheck2, ChevronLeft, ChevronRight, Clapperboard, Download, Info, MapPin, Newspaper } from "lucide-react";
import { useRef } from "react";
import "@/app/latest-edition.css";
import { Films } from "@/components/Films";
import { PhotoGallery } from "@/components/PhotoGallery";
import { NotifyButton } from "@/components/NotifyButton";
import { PosterStage } from "@/components/Poster";
import { ShareButton } from "@/components/ShareButton";
import type { LatestEdition as Edition } from "@/data/past-editions";
import { prefersLessMotion } from "@/lib/hero-motion";
import type { CalendarCard } from "@/lib/public-calendar";
import type { SitePhoto } from "@/lib/site-news";

/**
 * The exhibition Aratta held most recently, in the same card as the next one and right under it:
 * its own official poster, dates, figures and report, when its next edition is, and its films and photos.
 */
export function LatestEdition({ item, summary, photos, next, lang }: { item: Edition; summary?: string; photos: readonly SitePhoto[]; next?: CalendarCard; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const n = (value: number) => (fa ? value.toLocaleString("fa-IR") : String(value));
  const figures = [
    { hue: "gold", value: item.companies, label: fa ? "شرکت حاضر" : "companies" },
    { hue: "turquoise", value: item.days, label: fa ? "روز نمایشگاه" : "show days" },
    { hue: "ruby", value: item.films.length, label: fa ? "فیلم" : "films" },
    { hue: "pistachio", value: photos.length, label: fa ? "عکس" : "photos" },
  ].filter((f) => f.value);
  const media = item.films.length + photos.length > 0;

  return (
    <div id="latest" className="relative z-[1] mt-6 scroll-mt-28 sm:mt-7">
      <article className="featured-event grid overflow-hidden rounded-[1.8rem] border border-gilt-200/30 lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1fr)]" aria-labelledby="latest-title">
        {item.poster ? <PosterStage poster={{ src: item.poster.large, small: item.poster.small, width: item.poster.width, height: item.poster.height }} name={item.name} lang={lang} /> : null}
        <div className="flex min-w-0 flex-col p-5 sm:p-7 lg:justify-center lg:p-9">
          <p className="mb-5 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-jade-200/35 px-3 py-1.5 text-sm font-black text-[var(--success)]">{fa ? "آخرین نمایشگاه برگزارشده" : "Most recently held"}</span>
            <span className="rounded-full border border-ink/16 px-3 py-1.5 text-sm font-black text-ink">{item.short}</span>
          </p>
          <p className="flex items-center gap-2 font-bold text-[var(--cyan)]">
            <CalendarCheck2 size={18} className="shrink-0" aria-hidden="true" />
            {item.dateText}
          </p>
          <h3 id="latest-title" className="mt-3 text-xl font-black leading-9 text-ink sm:text-2xl sm:leading-10">
            {item.name}
          </h3>
          {summary ? <p className="mt-3 leading-8 text-ink-66">{summary}</p> : null}
          <p className="mt-3 flex items-start gap-2 leading-8 text-ink-66">
            <MapPin size={17} className="mt-1.5 shrink-0 text-[var(--gold)]" aria-hidden="true" />
            {item.venue.includes(item.city) ? item.venue : `${item.venue}${fa ? "، " : ", "}${item.city}`}
          </p>
          {figures.length ? (
            <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={fa ? `${item.short} در یک نگاه` : `${item.short} at a glance`}>
              {figures.map(({ hue, value, label }) => (
                <div key={label} data-hue={hue} className="hue-term flex flex-col rounded-2xl px-4 py-2.5 sm:py-3">
                  <dt className="order-last text-xs font-bold leading-6 text-ink-70">{label}</dt>
                  <dd className="text-2xl font-black leading-9 text-[var(--hue)]">{n(value!)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Link href={item.report} className="liquid-button liquid-button--gold inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl px-5 py-3.5 font-black">
              <Newspaper size={18} aria-hidden="true" />
              {fa ? `گزارش ${item.short}` : `${item.short} report`}
            </Link>
            {media ? (
              <a href="#latest-media" className="inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-ink/14 bg-ink/[0.05] px-5 py-3.5 font-black text-ink transition hover:border-ink/28">
                <Clapperboard size={18} aria-hidden="true" />
                {fa ? "فیلم‌ها و عکس‌ها" : "Films and photos"}
              </a>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6">
            {item.documents.map((doc) => (
              <a key={doc.href} href={doc.href} download={doc.fileName} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
                <Download size={16} aria-hidden="true" />
                {doc.label}
              </a>
            ))}
            {item.poster ? (
              <a href={item.poster.large} download className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
                <Download size={16} aria-hidden="true" />
                {fa ? "پوستر رسمی نمایشگاه" : "Official poster"}
              </a>
            ) : null}
            <ShareButton path={item.report} title={item.short} lang={lang} className="text-[var(--gold)] hover:text-ink" />
          </div>
          {item.printed ? (
            <p className="mt-3 flex items-start gap-2 text-xs leading-6 text-ink-60">
              <Info size={14} className="mt-1 shrink-0 text-[var(--gold)]" aria-hidden="true" />
              {item.printed}
            </p>
          ) : null}
          {next ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-ink/12 pt-5">
              <p className="min-w-0 flex-1 basis-56 leading-7 text-ink-66">
                <span className="block font-black text-ink">{fa ? "دورهٔ بعدی" : "Next edition"}</span>
                {next.expected ?? (fa ? "تاریخ هنوز اعلام نشده است" : "Dates not announced yet")}
              </p>
              <NotifyButton item={next} lang={lang} className="liquid-button inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-black text-ink max-sm:w-full" />
            </div>
          ) : null}
        </div>
      </article>

      {media ? <Media item={item} photos={photos} lang={lang} /> : null}
    </div>
  );
}

/** Films first, then the photos, in one row to swipe or step through. */
function Media({ item, photos, lang }: { item: Edition; photos: readonly SitePhoto[]; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const rail = useRef<HTMLDivElement>(null);
  const step = (direction: 1 | -1) => {
    const el = rail.current;
    el?.scrollBy({ left: direction * (fa ? -1 : 1) * el.clientWidth * 0.8, behavior: prefersLessMotion() ? "auto" : "smooth" });
  };
  const [Back, On] = fa ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  return (
    <section className="mt-7 [--gutter:1.25rem] sm:[--gutter:1.75rem]" aria-labelledby="latest-media">
      <div className="flex items-center justify-between gap-4">
        <h3 id="latest-media" className="scroll-mt-32 text-xl font-black text-ink sm:text-2xl">
          {fa ? `${item.short} را ببینید` : `See ${item.short}`}
        </h3>
        <div className="flex gap-2 max-sm:hidden">
          <button type="button" onClick={() => step(-1)} className="held__key" aria-label={fa ? "عکس‌های قبلی" : "Previous pictures"}>
            <Back size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => step(1)} className="held__key" aria-label={fa ? "عکس‌های بعدی" : "Next pictures"}>
            <On size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div ref={rail} className="media-rail">
        {item.films.length ? <Films films={item.films} lang={lang} /> : null}
        {photos.length ? <PhotoGallery photos={photos} lang={lang} rail /> : null}
      </div>
    </section>
  );
}
