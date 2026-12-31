"use client";

import Link from "next/link";
import { ArrowUpLeft, ArrowUpRight, CalendarCheck2, ChevronLeft, ChevronRight, Download, Expand, Info, MapPin, Newspaper, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import "@/app/held-editions.css";
import { Films } from "@/components/Films";
import { EDITION_FAMILIES, heldEditions, type EditionFamily, type HeldEdition } from "@/data/past-editions";

const digits = (value: number, fa: boolean) => (fa ? value.toLocaleString("fa-IR") : String(value));

/**
 * Every exhibition Aratta has held, each with its own official poster: the latest one large,
 * the others as a wall that opens to full size. `limit` keeps the home page to a few.
 */
export function HeldEditions({ lang, limit }: { lang: "fa" | "en"; limit?: number }) {
  const fa = lang === "fa";
  const all = useMemo(() => heldEditions(lang), [lang]);
  const [family, setFamily] = useState<EditionFamily | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const [latest] = all;
  const shown = family ? all.filter((e) => e.family === family) : all;
  // On the exhibitions page the latest edition has the large card, unless the visitor asked for one kind.
  const large = !limit && !family;
  const wall = shown.filter((e) => e.poster && !(large && e === latest)).slice(0, limit);
  const openings = all.filter((e) => e.cover?.photo).slice(0, 5);
  const unposted = limit ? [] : shown.filter((e) => !e.poster);
  const pages = shown.filter((e) => e.poster);
  const cities = new Set(all.map((e) => e.city)).size;
  const Arrow = fa ? ArrowUpLeft : ArrowUpRight;

  return (
    <div className="held">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl">
          <div className="section-kicker">{fa ? "نمایشگاه‌های برگزارشده" : "Exhibitions we have held"}</div>
          <h2 className="held__title mt-4 text-balance font-black text-ink">
            {fa ? (
              <>
                <span className="text-[var(--gold)]">{digits(all.length, true)} نمایشگاه</span> برگزار کرده‌ایم
              </>
            ) : (
              <>
                We have held <span className="text-[var(--gold)]">{all.length} exhibitions</span>
              </>
            )}
          </h2>
          <p className="site-copy mt-4 text-ink-62">
            {fa
              ? `از سیمکس ۲۰۱۹ تا کیمکس ۱۰: معدن، فولاد، مس و ماشین‌آلات، در ${digits(cities, true)} شهر استان کرمان. خبر، عکس و فیلم آن‌ها را ببینید یا روی هر پوستر رسمی بزنید تا بزرگ شود.`
              : `From SIMEX 2019 to KIMEX 10: mining, steel, copper and machinery, in ${cities} cities of Kerman Province. See their news, photos and films, or tap an official poster to enlarge it.`}
          </p>
        </div>
        {limit ? (
          <Link href={`/${lang}/exhibitions#held`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink/20 px-5 py-2 text-[var(--gold)] hover:bg-ink/10">
            {fa ? "همهٔ دوره‌ها" : "All editions"}
            <Arrow size={17} />
          </Link>
        ) : null}
      </div>

      {!limit ? (
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label={fa ? "انتخاب موضوع نمایشگاه" : "Choose a kind of exhibition"}>
          <Chip active={!family} onClick={() => setFamily(null)}>
            {fa ? "همه" : "All"}
          </Chip>
          {EDITION_FAMILIES.map((f) => (
            <Chip key={f.key} active={family === f.key} onClick={() => setFamily(f.key)}>
              {f.label[lang]}
            </Chip>
          ))}
        </div>
      ) : null}

      {!family ? <Openings items={openings} lang={lang} /> : null}
      {!family && latest.films.length ? (
        <section className="films-row" aria-labelledby="films">
          <div>
            <h3 id="films" className="text-2xl font-black leading-[1.6] text-ink sm:text-3xl sm:leading-[1.55]">
              {fa ? `${latest.short} را ببینید` : `Watch ${latest.short}`}
            </h3>
            <p className="site-copy mt-3 text-ink-66">
              {fa ? "از بریدن روبان تا آیین اختتامیه، در سه فیلم کوتاه از رفسنجان." : "From cutting the ribbon to the closing ceremony, in three short films from Rafsanjan."}
            </p>
            <Link href={latest.report} className="mt-4 inline-flex min-h-11 items-center gap-2 font-bold text-[var(--gold)] hover:text-ink">
              <Newspaper size={17} aria-hidden="true" />
              {fa ? "خبر و عکس‌ها" : "News and photos"}
            </Link>
          </div>
          <Films films={latest.films} lang={lang} />
        </section>
      ) : null}
      {large ? <LatestCard item={latest} lang={lang} onOpen={() => setOpen(latest.key)} /> : null}

      <ul className={`held__wall ${limit ? "held__wall--strip" : ""}`}>
        {wall.map((item) => (
          <li key={item.key} className="min-w-0">
            <button type="button" className="held__item" onClick={() => setOpen(item.key)} aria-label={fa ? `بزرگ‌نمایی پوستر ${item.short}` : `Enlarge the ${item.short} poster`}>
              <Poster item={item} lang={lang} />
              <span className="mt-3 block text-base font-black text-ink">{item.short}</span>
              <span className="mt-0.5 block text-xs leading-6 text-ink-60">{item.dateText}</span>
              <span className="block text-xs leading-6 text-ink-60">{item.city}</span>
            </button>
          </li>
        ))}
      </ul>

      {unposted.length ? (
        <ul className="mt-6 grid gap-2">
          {unposted.map((item) => (
            <li key={item.key} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-2xl border border-ink/10 bg-ink/[0.03] px-4 py-3 text-sm leading-7">
              <strong className="text-ink">{item.name}</strong>
              <span className="text-ink-60">
                {item.dateText} · {item.city}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <PosterViewer pages={pages} open={open} onOpen={setOpen} lang={lang} />
    </div>
  );
}

/** Photos of the opening ceremonies, the latest one large; each leads to that edition's news. */
function Openings({ items, lang }: { items: HeldEdition[]; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  return (
    <ul className="held__openings" aria-label={fa ? "عکس‌های نمایشگاه‌های برگزارشده" : "Photos of the exhibitions held"}>
      {items.map((item, i) => (
        <li key={item.key} className="min-w-0">
          <Link href={item.report} className="held__opening on-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.cover!.src} alt="" loading="lazy" decoding="async" />
            <span className="held__caption">
              <strong>{item.short}</strong>
              <span>
                {item.dateText} · {item.city}
              </span>
              {i === 0 ? (
                <span className="held__more">
                  <Newspaper size={16} aria-hidden="true" />
                  {item.films.length ? (fa ? "خبر، عکس و فیلم" : "News, photos and films") : fa ? "خبر و عکس افتتاحیه" : "News and photos of the opening"}
                </span>
              ) : null}
            </span>
            {item.cover!.credit ? <span className="held__credit">{item.cover!.credit}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function posterAlt(item: HeldEdition, fa: boolean) {
  return fa ? `پوستر رسمی ${item.name}` : `Official poster of the ${item.name} (in Persian)`;
}

/** The poster, whole, on its own colours: no poster is cropped to fit the wall. */
function Poster({ item, lang, eager = false }: { item: HeldEdition; lang: "fa" | "en"; eager?: boolean }) {
  const poster = item.poster!;
  return (
    <span className="held__poster on-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="held__glow" src={poster.small} alt="" aria-hidden="true" width={420} height={Math.round((poster.height / poster.width) * 420)} loading="lazy" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="held__print"
        src={poster.small}
        srcSet={eager ? `${poster.small} 420w, ${poster.large} ${poster.width}w` : undefined}
        sizes={eager ? "(min-width: 1024px) 26rem, 80vw" : undefined}
        alt={posterAlt(item, lang === "fa")}
        width={poster.width}
        height={poster.height}
        loading="lazy"
        decoding="async"
      />
      <span className="held__zoom" aria-hidden="true">
        <Expand size={15} />
      </span>
    </span>
  );
}

function LatestCard({ item, lang, onOpen }: { item: HeldEdition; lang: "fa" | "en"; onOpen: () => void }) {
  const fa = lang === "fa";
  return (
    <article className="held__latest industrial-card" id={item.key}>
      <button type="button" className="held__item" onClick={onOpen} aria-label={fa ? `بزرگ‌نمایی پوستر ${item.short}` : `Enlarge the ${item.short} poster`}>
        <Poster item={item} lang={lang} eager />
      </button>
      <div className="flex min-w-0 flex-col justify-center">
        <p className="inline-flex w-fit items-center gap-2 rounded-full border border-jade-200/35 bg-shade/20 px-3 py-1 text-xs font-black text-[var(--success)]">
          <CalendarCheck2 size={14} aria-hidden="true" />
          {fa ? "تازه‌ترین نمایشگاه برگزارشده" : "Most recently held"}
        </p>
        <h3 className="mt-4 text-2xl font-black leading-[1.6] text-ink sm:text-3xl sm:leading-[1.55]">
          {fa ? `${item.short}، این بار در ${item.city}` : `${item.short}, this time in ${item.city}`}
        </h3>
        <p className="mt-2 leading-8 text-ink-66">{item.name}</p>
        <Facts item={item} lang={lang} />
        {item.printed ? <Printed text={item.printed} /> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={item.report} className="liquid-button inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 font-black text-ink">
            <Newspaper size={17} aria-hidden="true" />
            {fa ? "گزارش این دوره" : "Read about it"}
          </Link>
          <button type="button" onClick={onOpen} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-ink/14 bg-ink/[0.05] px-5 font-black text-ink transition hover:border-ink/28">
            <Expand size={17} aria-hidden="true" />
            {fa ? "پوستر در اندازهٔ کامل" : "Full-size poster"}
          </button>
        </div>
      </div>
    </article>
  );
}

function Facts({ item, lang }: { item: HeldEdition; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  return (
    <dl className="mt-5 grid gap-3 text-sm leading-7">
      <div className="flex gap-3">
        <dt>
          <CalendarCheck2 size={18} className="mt-1 text-[var(--gold)]" aria-hidden="true" />
          <span className="sr-only">{fa ? "زمان" : "Dates"}</span>
        </dt>
        <dd className="font-bold text-ink-85">{item.dateText}</dd>
      </div>
      <div className="flex gap-3">
        <dt>
          <MapPin size={18} className="mt-1 text-[var(--gold)]" aria-hidden="true" />
          <span className="sr-only">{fa ? "مکان" : "Place"}</span>
        </dt>
        <dd className="text-ink-75">{item.venue.includes(item.city) ? item.venue : `${item.venue}${fa ? "، " : ", "}${item.city}`}</dd>
      </div>
      {item.facts.length ? (
        <div>
          <dt className="sr-only">{fa ? "چند نکته" : "Facts"}</dt>
          <dd className="flex flex-wrap gap-2">
            {item.facts.map((fact) => (
              <span key={fact} className="rounded-full border border-aqua-200/18 bg-aqua-200/7 px-3 py-1 text-xs font-bold leading-6 text-aqua-100/82">
                {fact}
              </span>
            ))}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function Printed({ text }: { text: string }) {
  return (
    <p className="mt-4 flex items-start gap-2 rounded-xl border border-ink/10 bg-ink/[0.03] px-3 py-2 text-xs leading-6 text-ink-60">
      <Info size={14} className="mt-1 shrink-0 text-[var(--gold)]" aria-hidden="true" />
      {text}
    </p>
  );
}

function PosterViewer({ pages, open, onOpen, lang }: { pages: HeldEdition[]; open: string | null; onOpen: (key: string | null) => void; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const dialog = useRef<HTMLDialogElement | null>(null);
  const index = pages.findIndex((p) => p.key === open);
  const item = pages[index];
  const isOpen = Boolean(item);

  useEffect(() => {
    if (!isOpen) return;
    const box = dialog.current;
    const back = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box?.showModal();
    return () => {
      box?.close();
      document.body.style.overflow = overflow;
      back?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  const move = (step: number) => onOpen(pages[(index + step + pages.length) % pages.length].key);

  return (
    <dialog
      ref={dialog}
      className="held__viewer"
      dir={fa ? "rtl" : "ltr"}
      aria-label={item ? posterAlt(item, fa) : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onOpen(null);
      }}
      onClick={(event) => event.target === event.currentTarget && onOpen(null)}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") move(fa ? 1 : -1);
        if (event.key === "ArrowRight") move(fa ? -1 : 1);
      }}
    >
      {item ? (
        <div className="held__sheet">
          <div className="held__stage on-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={item.key} src={item.poster!.large} alt={posterAlt(item, fa)} width={item.poster!.width} height={item.poster!.height} />
          </div>
          <div className="held__side">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-ink-55">
                {fa ? `${digits(index + 1, true)} از ${digits(pages.length, true)}` : `${index + 1} of ${pages.length}`}
              </span>
              <button type="button" autoFocus onClick={() => onOpen(null)} className="held__key" aria-label={fa ? "بستن" : "Close"}>
                <X size={19} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-5 text-3xl font-black text-[var(--gold)]">{item.short}</p>
            <h3 className="mt-3 text-lg font-black leading-9 text-ink">{item.name}</h3>
            <Facts item={item} lang={lang} />
            {item.printed ? <Printed text={item.printed} /> : null}
            <div className="mt-6 grid gap-2">
              <Link href={item.report} className="held__link">
                <Newspaper size={16} aria-hidden="true" />
                {fa ? "گزارش و خبر این دوره" : "Report and news"}
              </Link>
              {item.documents.map((doc) => (
                <a key={doc.href} href={doc.href} download={doc.fileName} className="held__link">
                  <Download size={16} aria-hidden="true" />
                  {doc.label} (PDF)
                </a>
              ))}
              <a href={item.poster!.large} download={`${item.key}-poster.webp`} className="held__link">
                <Download size={16} aria-hidden="true" />
                {fa ? "دانلود پوستر" : "Download the poster"}
              </a>
            </div>
            <div className="mt-6 flex gap-2">
              <button type="button" onClick={() => move(-1)} className="held__key" aria-label={fa ? "پوستر قبلی" : "Previous poster"}>
                {fa ? <ChevronRight size={20} aria-hidden="true" /> : <ChevronLeft size={20} aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => move(1)} className="held__key" aria-label={fa ? "پوستر بعدی" : "Next poster"}>
                {fa ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-11 rounded-full border px-4 text-sm font-bold transition ${
        active ? "border-gilt-200/45 bg-gilt-200/14 text-[var(--gold)]" : "border-ink/14 bg-ink/[0.04] text-ink-70 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
