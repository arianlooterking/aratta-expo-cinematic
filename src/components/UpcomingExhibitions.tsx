"use client";

import Image from "next/image";
import { BellRing, CalendarCheck2, CalendarClock, CalendarPlus, Clock3, Download, Images, MapPin, Newspaper, PenLine, Send, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { PosterStage } from "@/components/Poster";
import { ShareButton } from "@/components/ShareButton";
import { QuickRequest } from "@/components/requests/QuickRequest";
import { heldEditions, type HeldEdition } from "@/data/past-editions";
import type { CalendarCard as UpcomingCard, CalendarStatus } from "@/lib/public-calendar";

const statusCopy: Record<CalendarStatus, { fa: string; en: string; tone: string }> = {
  "dates-tba": { fa: "تاریخ هنوز مشخص نیست", en: "Dates not set yet", tone: "border-gilt-200/30 text-[var(--gold)]" },
  scheduled: { fa: "زمان‌بندی شده", en: "Scheduled", tone: "border-aqua-200/30 text-[var(--cyan)]" },
  "registration-open": { fa: "پذیرش درخواست غرفه باز است", en: "Booth inquiries open", tone: "border-jade-200/35 text-[var(--success)]" },
  live: { fa: "در حال برگزاری", en: "Happening now", tone: "border-jade-200/35 text-[var(--success)]" },
  past: { fa: "برگزار شده", en: "Held", tone: "border-ink/20 text-ink-60" },
};

export function UpcomingExhibitions({
  lang,
  items,
  held = [],
  live,
  backdrop,
}: {
  lang: "fa" | "en";
  items: UpcomingCard[];
  /** Editions that ended recently; shown as a short list under the cards. */
  held?: UpcomingCard[];
  live: boolean;
  /** Optional decorative drawing behind the panel header. */
  backdrop?: React.ReactNode;
}) {
  const fa = lang === "fa";
  const cities = useMemo(() => Array.from(new Set(items.map((i) => i.city).filter(Boolean))), [items]);
  const [city, setCity] = useState<string>("");
  const [datedOnly, setDatedOnly] = useState(false);
  const visible = items.filter((i) => (!city || i.city === city) && (!datedOnly || i.startsOn));
  const datedCount = items.filter((i) => i.startsOn).length;
  // The next show with open requests, or the one running now, gets the wide card.
  const featured = visible.find((i) => i.status === "live" || i.status === "registration-open");
  const rest = visible.filter((i) => i !== featured);
  // Beside the exhibitions ahead: the latest steel and copper show and the latest one in Sirjan.
  const past = useMemo(() => {
    const all = heldEditions(lang);
    return (["steel-copper", "simex"] as const).flatMap((family) => all.find((e) => e.family === family) ?? []);
  }, [lang]);
  const filtered = Boolean(city) || datedOnly;

  return (
    <section className="industrial-card relative isolate overflow-hidden rounded-[2rem] p-5 sm:p-7" aria-labelledby="upcoming-title">
      {backdrop}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="section-kicker">{fa ? "تقویم پیش رو" : "Upcoming calendar"}</div>
            {live ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-jade-200/30 px-3 py-1 text-xs font-bold text-[var(--success)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
                {fa ? "به روز از دفتر اَرَتَ" : "Live from the Aratta office"}
              </span>
            ) : null}
          </div>
          <h2 id="upcoming-title" className="card-display-title mt-3 font-black text-ink">
            {fa ? "نمایشگاه‌های پیش روی اَرَتَ" : "Upcoming Aratta exhibitions"}
          </h2>
          <p className="site-copy mt-3 max-w-2xl text-ink-62">
            {datedCount
              ? fa
                ? "نمایشگاهی که تاریخ رسمی دارد اول آمده است. برای نمایشگاه سال آینده «خبرم کنید» را بزنید تا به محض مشخص شدن تاریخ، همکاران اَرَتَ خبرتان کنند."
                : "The exhibition with official dates comes first. For next year's, choose “Notify me” and the Aratta team will tell you as soon as the dates are set."
              : fa
                ? "تاریخ دوره‌های بعدی هنوز رسما اعلام نشده است. هر رویداد را دنبال کنید تا به محض اعلام، تیم اَرَتَ با شما تماس بگیرد."
                : "Dates for the next editions are not officially announced yet. Follow any event and the Aratta team will contact you as soon as they are."}
          </p>
        </div>
        {items.length > 3 ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label={fa ? "فیلتر شهر" : "Filter by city"}>
            <Chip active={!city} onClick={() => setCity("")}>
              {fa ? "همه شهرها" : "All cities"}
            </Chip>
            {cities.map((c) => (
              <Chip key={c} active={city === c} onClick={() => setCity(c)}>
                {c}
              </Chip>
            ))}
            {datedCount ? (
              <Chip active={datedOnly} onClick={() => setDatedOnly((v) => !v)}>
                {fa ? "فقط با تاریخ" : "Dated only"}
              </Chip>
            ) : null}
          </div>
        ) : null}
      </div>

      {featured ? <FeaturedCard item={featured} lang={lang} /> : null}

      {/* Phones and tablets swipe through the cards; desktops see them side by side. */}
      <div className="card-rail -mx-5 mt-5 flex snap-x empty:hidden snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:-mx-7 sm:px-7 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))] lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0">
        {rest.map((item) => (
          <UpcomingCardView key={item.key} item={item} lang={lang} />
        ))}
        {filtered ? null : past.map((item) => <HeldCardView key={item.key} item={item} lang={lang} />)}
      </div>
      {rest.length + (filtered ? 0 : past.length) > 1 ? (
        <p className="mt-2 text-center text-xs text-ink-40 lg:hidden">{fa ? "برای دیدن رویدادهای دیگر بکشید" : "Swipe for more events"}</p>
      ) : null}
      {!visible.length ? (
        <p className="mt-7 rounded-2xl border border-ink/10 bg-ink/[0.03] p-5 text-center text-ink-60">
          {fa ? "رویدادی با این فیلتر نیست." : "No events match this filter."}
        </p>
      ) : null}

      {held.length ? (
        <div className="mt-7 border-t border-ink/10 pt-6">
          <h3 className="flex items-center gap-2 text-lg font-black text-ink">
            <CalendarCheck2 size={19} className="text-[var(--gold)]" />
            {fa ? "تازه برگزار شده" : "Recently held"}
          </h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {held.map((item) => (
              <li key={item.key} className="rounded-2xl border border-ink/10 bg-ink/[0.03] px-4 py-3">
                <p className="font-bold leading-7 text-ink-85">{item.name}</p>
                <p className="mt-1 text-sm leading-7 text-ink-58">{[item.dateText, item.city].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mt-6 flex items-start gap-2 text-sm leading-7 text-ink-55">
        <ShieldCheck className="mt-1 shrink-0 text-[var(--success)]" size={16} />
        {fa
          ? "درخواست شما به دفتر فروش می‌رسد. رزرو غرفه و پرداخت فقط با قرارداد و پس از هماهنگی با کارشناس فروش انجام می‌شود."
          : "Your request goes to the sales office. Booths are booked and paid for only by contract, arranged with a sales specialist."}
      </p>
    </section>
  );
}

function CalendarLinks({ item, fa, className = "" }: { item: UpcomingCard; fa: boolean; className?: string }) {
  if (!item.icsHref) return null;
  const style = "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-ink/14 bg-ink/[0.05] px-3 py-2.5 text-xs font-black text-ink transition hover:border-ink/28";
  return (
    <div className={`grid grid-cols-2 gap-2 ${className}`}>
      <a href={item.icsHref} download={`${item.key}.ics`} className={style}>
        <Download size={15} />
        {fa ? "فایل تقویم" : "Calendar file"}
      </a>
      {item.googleHref ? (
        <a href={item.googleHref} target="_blank" rel="noreferrer" className={style}>
          <CalendarPlus size={15} />
          Google Calendar
        </a>
      ) : null}
    </div>
  );
}

const termHues = ["gold", "pistachio", "copper"] as const;

const countdownText = (item: UpcomingCard, fa: boolean) =>
  item.daysToOpen != null && item.daysToOpen > 0
    ? fa
      ? `${item.daysToOpen.toLocaleString("fa-IR")} روز تا افتتاح`
      : `${item.daysToOpen} day${item.daysToOpen === 1 ? "" : "s"} to opening`
    : null;

/** The next exhibition people can act on: dates, place and the booth request, larger than the rest. */
function FeaturedCard({ item, lang }: { item: UpcomingCard; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const status = statusCopy[item.status];
  const countdown = countdownText(item, fa);
  return (
    <article className="featured-event mt-7 grid overflow-hidden rounded-[1.8rem] border border-gilt-200/30 lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1fr)]">
      {item.poster ? (
        <PosterStage poster={item.poster} name={item.name} lang={lang} />
      ) : (
        <div className="on-photo relative min-h-52 sm:min-h-64">
          <Image src={item.image} alt="" fill unoptimized sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
        </div>
      )}
      <div className="flex flex-col p-5 sm:p-7 lg:justify-center lg:p-9">
        <p className="mb-5 flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-3 py-1.5 text-sm font-black ${status.tone}`}>{status[lang]}</span>
          {countdown ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/16 px-3 py-1.5 text-sm font-black text-ink">
              <Clock3 size={15} aria-hidden="true" />
              {countdown}
            </span>
          ) : null}
        </p>
        <p className="flex items-center gap-2 font-bold text-[var(--cyan)]">
          <CalendarClock size={18} className="shrink-0" />
          {item.dateText}
        </p>
        <h3 className="mt-3 text-xl font-black leading-9 text-ink sm:text-2xl sm:leading-10">{item.name}</h3>
        {item.summary ? <p className="mt-3 leading-8 text-ink-66">{item.summary}</p> : null}
        <p className="mt-3 flex items-center gap-2 text-ink-66">
          <MapPin size={17} className="shrink-0 text-[var(--gold)]" />
          {[item.venue, item.city].filter(Boolean).join(fa ? "، " : ", ")}
        </p>
        {item.terms?.length ? (
          <dl className="mt-5 grid gap-2 sm:grid-cols-3" aria-label={fa ? "شرایط غرفه در فرم رسمی" : "Stand terms on the official form"}>
            {item.terms.map((term, i) => (
              <div key={term.label} data-hue={termHues[i % termHues.length]} className="hue-term rounded-2xl px-4 py-2.5 max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 sm:py-3">
                <dt className="text-xs font-bold leading-6 text-ink-70">{term.label}</dt>
                <dd className="whitespace-nowrap font-black leading-8 text-[var(--hue)]">{term.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Link href={`/${lang}/registration?for=${encodeURIComponent(item.key)}#booth-request`} className="liquid-button liquid-button--gold inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl px-5 py-3.5 font-black">
            <Send size={18} />
            {fa ? "درخواست غرفه" : "Request a booth"}
          </Link>
          <CalendarLinks item={item} fa={fa} className="[&>a]:min-h-13" />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6">
          {item.sourceHref ? (
            <Link href={item.sourceHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
              <Newspaper size={16} />
              {fa ? "خبر کامل نمایشگاه" : "Read the announcement"}
            </Link>
          ) : null}
          {item.documents?.map((doc) =>
            doc.fillHref ? (
              <Link key={doc.fillHref} href={doc.fillHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
                <PenLine size={16} />
                {fa ? "پر کردن فرم ثبت‌نام در سایت" : "Fill in the registration form online"}
              </Link>
            ) : null,
          )}
          {item.documents?.map((doc) => (
            <a key={doc.href} href={doc.href} download={doc.fileName} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
              <Download size={16} />
              {doc.label}
            </a>
          ))}
          {item.sourceHref?.startsWith("/") ? <ShareButton path={item.sourceHref} title={item.shortName ?? item.name} lang={lang} className="text-[var(--gold)] hover:text-ink" /> : null}
        </div>
      </div>
    </article>
  );
}

function UpcomingCardView({ item, lang }: { item: UpcomingCard; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const place = [item.venue, item.city].filter(Boolean).join(fa ? "، " : ", ");
  const status = statusCopy[item.status];
  const countdown = countdownText(item, fa);
  return (
    <article className="group flex w-[84%] max-w-[24rem] shrink-0 snap-start flex-col overflow-hidden rounded-[1.8rem] border border-ink/12 bg-shade/24 sm:w-[46%] lg:w-auto lg:max-w-none">
      <div className="on-photo relative aspect-[16/10]">
        <Image src={item.image} alt="" fill unoptimized sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/20 to-transparent" />
        <span className="absolute inset-x-0 top-0 h-1" style={{ background: item.color }} />
        <span className={`absolute start-4 top-4 rounded-full border bg-shade/50 px-3 py-1 text-xs font-black backdrop-blur-xl ${status.tone}`}>
          {fa ? status.fa : status.en}
        </span>
        {countdown ? (
          <span className="absolute bottom-4 start-4 inline-flex items-center gap-1.5 rounded-full border border-ink/16 bg-shade/50 px-3 py-1 text-xs font-black text-ink backdrop-blur-xl">
            <Clock3 size={13} />
            {countdown}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-[var(--cyan)]">
          <CalendarClock size={16} className="shrink-0" />
          {item.dateText ?? item.expected ?? (fa ? "تاریخ دوره بعد: اعلام نشده" : "Next edition: not announced")}
        </p>
        <h3 className="mt-3 text-lg font-black leading-8 sm:text-xl text-ink">{item.name}</h3>
        {item.summary ? <p className="mt-2 text-sm leading-7 text-ink-62">{item.summary}</p> : null}
        <p className="mt-3 flex items-center gap-2 text-sm text-ink-60">
          <MapPin size={15} className="shrink-0 text-[var(--gold)]" />
          {place}
        </p>
        {item.sectors.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {item.sectors.map((s) => (
              <span key={s} className="rounded-full border border-aqua-200/18 bg-aqua-200/7 px-3 py-1 text-xs font-bold text-aqua-100/82">
                {s}
              </span>
            ))}
          </div>
        ) : null}
        {item.lastEdition ? (
          <p className="mt-4 rounded-xl border border-ink/10 bg-ink/[0.03] px-3 py-2 text-xs leading-6 text-ink-55">
            {fa ? "آخرین دوره: " : "Last edition: "}
            <span className="text-ink-75">{item.lastEdition}</span>
          </p>
        ) : null}
        <div className="mt-auto grid gap-2 pt-5">
          {item.status === "registration-open" ? (
            <Link href={`/${lang}/registration?for=${encodeURIComponent(item.key)}#booth-request`} className="liquid-button inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black text-ink">
              <Send size={17} />
              {fa ? "درخواست غرفه" : "Request a booth"}
            </Link>
          ) : (
            <NotifyButton item={item} lang={lang} className="liquid-button inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black text-ink" />
          )}
          <CalendarLinks item={item} fa={fa} />
          {item.sourceHref ? (
            <Link href={item.sourceHref} className="inline-flex items-center justify-center gap-2 py-1 text-sm font-bold text-[var(--gold)] hover:text-ink">
              <Newspaper size={16} />
              {item.startsOn ? (fa ? "خبر کامل نمایشگاه" : "Read the announcement") : fa ? "خبر آخرین دوره" : "News of the last edition"}
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** An exhibition Aratta has held, beside the ones ahead: when, where and its report. */
function HeldCardView({ item, lang }: { item: HeldEdition; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  return (
    <article className="group flex w-[84%] max-w-[24rem] shrink-0 snap-start flex-col overflow-hidden rounded-[1.8rem] border border-ink/12 bg-shade/24 sm:w-[46%] lg:w-auto lg:max-w-none">
      <div className="on-photo relative aspect-[16/10]">
        {item.cover ? <Image src={item.cover.src} alt="" fill unoptimized sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" /> : null}
        <span className="absolute start-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-jade-200/35 bg-shade/70 px-3 py-1 text-xs font-black text-[var(--success)] backdrop-blur-xl">
          <CalendarCheck2 size={13} aria-hidden="true" />
          {statusCopy.past[lang]}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-[var(--cyan)]">
          <CalendarClock size={16} className="shrink-0" />
          {item.dateText}
        </p>
        <h3 className="mt-3 text-lg font-black leading-8 text-ink sm:text-xl">{item.name}</h3>
        <p className="mt-3 flex items-center gap-2 text-sm text-ink-60">
          <MapPin size={15} className="shrink-0 text-[var(--gold)]" />
          {[item.venue, item.city].filter((part, i, all) => i === 0 || !all[0].includes(part)).join(fa ? "، " : ", ")}
        </p>
        <div className="mt-auto grid gap-2 pt-5">
          <Link href={item.report} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-ink/16 bg-ink/[0.05] px-4 py-3 text-sm font-black text-ink transition hover:border-ink/30">
            <Newspaper size={17} />
            {fa ? "خبر این نمایشگاه" : "News of this exhibition"}
          </Link>
          <Link href={`/${lang}/exhibitions#held`} className="inline-flex items-center justify-center gap-2 py-1 text-sm font-bold text-[var(--gold)] hover:text-ink">
            <Images size={16} />
            {fa ? "همهٔ نمایشگاه‌های برگزارشده" : "All exhibitions held"}
          </Link>
        </div>
      </div>
    </article>
  );
}

/** "Tell me when the dates are out", for one exhibition. */
export function NotifyButton({ item, lang, className }: { item: Pick<UpcomingCard, "name" | "mailto">; lang: "fa" | "en"; className: string }) {
  const fa = lang === "fa";
  return (
    <QuickRequest
      lang={lang}
      kind="notify"
      exhibition={item.name}
      title={fa ? "از این نمایشگاه باخبر شوید" : "Hear about this exhibition"}
      intro={fa ? "تاریخ، ثبت نام و خبرهای این نمایشگاه را همکاران اَرَتَ به شما اطلاع می‌دهند." : "The Aratta team will tell you about its dates, registration and news."}
      message={fa ? "لطفا تاریخ و خبرهای این نمایشگاه را به من اطلاع دهید." : "Please tell me about the dates and news of this exhibition."}
      mailto={item.mailto}
      className={className}
    >
      <BellRing size={17} />
      {fa ? "خبرم کنید" : "Notify me"}
    </QuickRequest>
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
