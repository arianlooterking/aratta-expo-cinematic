"use client";

import Link from "next/link";
import { CalendarCheck2, CalendarDays, Camera, Clapperboard, ChevronLeft, ChevronRight, Download, HardHat, Info, MapPin, Newspaper } from "lucide-react";
import { useRef } from "react";
import "@/app/latest-edition.css";
import { Films } from "@/components/Films";
import { PhotoGallery } from "@/components/PhotoGallery";
import { PosterStage } from "@/components/Poster";
import { ShareButton } from "@/components/ShareButton";
import type { LatestEdition as Edition } from "@/data/past-editions";
import { prefersLessMotion } from "@/lib/hero-motion";
import type { SitePhoto } from "@/lib/site-news";

/**
 * The exhibition Aratta held most recently, with its own official poster, its figures, its report,
 * and every film and photo of it in one row.
 */
export function LatestEdition({ item, summary, photos, lang }: { item: Edition; summary?: string; photos: readonly SitePhoto[]; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const n = (value: number) => (fa ? value.toLocaleString("fa-IR") : String(value));
  const figures = [
    { icon: HardHat, hue: "gold", value: item.companies, label: fa ? "شرکت حاضر" : "companies took part" },
    { icon: CalendarDays, hue: "turquoise", value: item.days, label: fa ? "روز نمایشگاه" : "show days" },
    { icon: Clapperboard, hue: "ruby", value: item.films.length, label: fa ? "فیلم" : "films" },
    { icon: Camera, hue: "lapis", value: photos.length, label: fa ? "عکس" : "photos" },
  ].filter((f) => f.value);

  return (
    <div className="latest">
      <header className="max-w-4xl">
        <div className="section-kicker">{fa ? "تازه‌ترین نمایشگاه برگزارشده" : "Our most recent exhibition"}</div>
        <h2 id="latest-title" className="held__title mt-4 text-balance font-black text-ink">
          <span className="text-[var(--hue)]">{item.short}</span> {fa ? `در ${item.city}` : `in ${item.city}`}
        </h2>
      </header>

      <article className="latest__card">
        {item.poster ? <PosterStage poster={{ src: item.poster.large, small: item.poster.small, width: item.poster.width, height: item.poster.height }} name={item.name} lang={lang} /> : null}
        <div className="latest__copy">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-jade-200/35 px-3 py-1.5 text-sm font-black text-[var(--success)]">
            <CalendarCheck2 size={15} aria-hidden="true" />
            {fa ? "برگزار شد" : "Held"}
          </p>
          <h3 className="mt-4 text-xl font-black leading-9 text-ink sm:text-2xl sm:leading-10">{item.name}</h3>
          <dl className="mt-4 grid gap-2 leading-8">
            <div className="flex gap-3">
              <dt>
                <CalendarDays size={18} className="mt-1.5 text-[var(--hue)]" aria-hidden="true" />
                <span className="sr-only">{fa ? "زمان" : "Dates"}</span>
              </dt>
              <dd className="font-bold text-ink">{item.dateText}</dd>
            </div>
            <div className="flex gap-3">
              <dt>
                <MapPin size={18} className="mt-1.5 text-[var(--hue)]" aria-hidden="true" />
                <span className="sr-only">{fa ? "مکان" : "Place"}</span>
              </dt>
              <dd className="text-ink-75">{item.venue.includes(item.city) ? item.venue : `${item.venue}${fa ? "، " : ", "}${item.city}`}</dd>
            </div>
          </dl>
          {summary ? <p className="site-copy mt-4 text-ink-66">{summary}</p> : null}

          {figures.length ? (
            <dl className="latest__figures">
              {figures.map(({ icon: Icon, hue, value, label }) => (
                <div key={label} data-hue={hue} className="hue-term latest__figure">
                  <dt className="order-last text-xs font-bold leading-6 text-ink-70">{label}</dt>
                  <dd className="flex items-center gap-2 text-3xl font-black leading-tight text-[var(--hue)]">
                    {n(value!)}
                    <Icon size={18} className="ms-auto opacity-70" aria-hidden="true" />
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href={item.report} className="liquid-button liquid-button--gold inline-flex min-h-13 items-center gap-2 rounded-2xl px-6 font-black">
              <Newspaper size={18} aria-hidden="true" />
              {fa ? "گزارش کامل این نمایشگاه" : "Read the full report"}
            </Link>
            {item.documents.map((doc) => (
              <a key={doc.href} href={doc.href} download={doc.fileName} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
                <Download size={16} aria-hidden="true" />
                {doc.label}
              </a>
            ))}
            <ShareButton path={item.report} title={item.short} lang={lang} className="text-[var(--gold)] hover:text-ink" />
          </div>
          {item.printed ? (
            <p className="mt-5 flex items-start gap-2 text-xs leading-6 text-ink-60">
              <Info size={14} className="mt-1 shrink-0 text-[var(--hue)]" aria-hidden="true" />
              {item.printed}
            </p>
          ) : null}
        </div>
      </article>

      {item.films.length || photos.length ? <Media item={item} photos={photos} lang={lang} /> : null}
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
    <section className="mt-10" aria-labelledby="latest-media">
      <div className="flex items-center justify-between gap-4">
        <h3 id="latest-media" className="text-xl font-black text-ink sm:text-2xl">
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
