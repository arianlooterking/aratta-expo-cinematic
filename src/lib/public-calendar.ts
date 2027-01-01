// Public exhibition calendar: pure helpers shared by the website pages and tests.
//
// Two sources feed the "upcoming" list:
// - live: exhibitions a manager listed on the website from the staff portal
//   (the website_exhibitions view in Supabase), with real dates;
// - series: Aratta's exhibition series kept with the code. An edition has a
//   date only when Aratta announced it; the others are shown as "dates to be
//   announced" and never with an invented date.

export type CalendarLang = "fa" | "en";

export type CalendarStatus = "dates-tba" | "scheduled" | "registration-open" | "live" | "past";

export type ExhibitionDocument = {
  label: string;
  href: string;
  fileName: string;
  type: string;
  size: string;
  /** A small picture of the first page and the page count, for the document card that opens the home page. */
  preview?: string;
  pages?: number;
  /** The page of this site where the form can be filled in. */
  fillHref?: string;
};

export type PublicExhibition = {
  key: string;
  source: "live" | "series";
  name: string;
  summary: string;
  city: string;
  venue: string;
  /** ISO day, e.g. 2027-05-10. Null while dates are not announced. */
  startsOn: string | null;
  endsOn: string | null;
  registrationOpen: boolean;
  sectors: string[];
  color: string;
  image: string;
  /** The last published edition, as text, for series without new dates. */
  lastEdition?: string;
  /** When the next edition is expected, e.g. a year, while it has no dates. */
  expected?: string;
  sourceHref?: string;
  /** Files published for this edition, e.g. its registration form. */
  documents?: ExhibitionDocument[];
  /** `web` is the path of its WebP copies, without "-640.webp" and "-1240.webp". */
  poster?: { src: string; width: number; height: number; web?: string };
  /** The name people use for it, e.g. "JIMEX 1405". */
  shortName?: string;
  /** Smallest stand and where stands are, as printed on the form. */
  stand?: { size: string; note: string };
  /** What a stand costs and how small it can be, word for word from the form. */
  terms?: Array<{ label: string; value: string }>;
  /** Numbers the poster gives for registration and stands. */
  phones?: string[];
  /** Key of the edition kept in the code that a portal listing replaced. */
  seriesKey?: string;
};

/** A row of the public.website_exhibitions view. */
export type WebsiteExhibitionRow = {
  id: string | null;
  slug: string | null;
  name_fa: string | null;
  name_en: string | null;
  edition: number | null;
  year_label: string | null;
  venue_fa: string | null;
  venue_en: string | null;
  city_fa: string | null;
  city_en: string | null;
  starts_on: string | null;
  ends_on: string | null;
  status: string | null;
  color: string | null;
  registration_open: boolean | null;
  website_summary_fa: string | null;
  website_summary_en: string | null;
};

const DAY = 86_400_000;

function dayStart(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

/** Today in Iran (UTC+3:30, no summer time), as a UTC midnight to count days with. */
function todayUtc(now: Date) {
  const local = new Date(now.getTime() + 210 * 60_000);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
}

export function calendarStatus(e: Pick<PublicExhibition, "startsOn" | "endsOn" | "registrationOpen">, now = new Date()): CalendarStatus {
  if (!e.startsOn) return "dates-tba";
  const today = todayUtc(now);
  const start = dayStart(e.startsOn);
  const end = dayStart(e.endsOn ?? e.startsOn);
  if (today > end) return "past";
  if (today >= start) return "live";
  return e.registrationOpen ? "registration-open" : "scheduled";
}

/** Whole days until the first show day; 0 on the day, negative after. */
export function daysToOpen(startsOn: string, now = new Date()) {
  return Math.round((dayStart(startsOn) - todayUtc(now)) / DAY);
}

const pick = (lang: CalendarLang, fa: string | null | undefined, en: string | null | undefined) =>
  (lang === "fa" ? fa || en : en || fa) ?? "";

/** Turns website_exhibitions rows into calendar entries; drops broken rows, and past ones unless asked for. */
export function fromWebsiteRows(rows: readonly WebsiteExhibitionRow[], lang: CalendarLang, now = new Date(), keepPast = false): PublicExhibition[] {
  const out: PublicExhibition[] = [];
  for (const r of rows) {
    if (!r.slug || !r.name_fa) continue;
    if (r.status === "archived") continue;
    const base = pick(lang, r.name_fa, r.name_en);
    const year = r.year_label ? ` ${r.year_label}` : "";
    const entry: PublicExhibition = {
      key: r.slug,
      source: "live",
      name: `${base}${year}`.trim(),
      summary: pick(lang, r.website_summary_fa, r.website_summary_en),
      city: pick(lang, r.city_fa, r.city_en),
      venue: pick(lang, r.venue_fa, r.venue_en),
      startsOn: r.starts_on,
      endsOn: r.ends_on ?? r.starts_on,
      registrationOpen: Boolean(r.registration_open),
      sectors: [],
      color: r.color || "#c8a25a",
      image: "/official-archive/kimex-2025-web-scaled.jpg",
    };
    // A closed show is only ever listed as "recently held".
    const past = calendarStatus(entry, now) === "past";
    if (past ? !keepPast : r.status === "closed") continue;
    out.push(entry);
  }
  return out;
}

/** The coming edition of a series whose last one is over, while its dates are not set. */
export const nextEdition = <T extends Pick<PublicExhibition, "key" | "seriesKey" | "startsOn">>(latest: { series: string }, items: readonly T[]) =>
  items.find((i) => !i.startsOn && (i.seriesKey ?? i.key) === latest.series);

/** The same edition listed twice: the same key, or overlapping days in the same city. */
function sameEdition(a: PublicExhibition, b: PublicExhibition) {
  if (a.key === b.key) return true;
  if (!a.startsOn || !b.startsOn || a.city.trim() !== b.city.trim()) return false;
  return a.startsOn <= (b.endsOn ?? b.startsOn) && b.startsOn <= (a.endsOn ?? a.startsOn);
}

/**
 * Dated editions first, by opening day; then listings and series without
 * announced dates. A portal listing replaces the same edition kept in the code.
 */
export function mergeCalendar(live: readonly PublicExhibition[], series: readonly PublicExhibition[]) {
  const listed = live.map((l) => {
    const known = series.find((s) => sameEdition(l, s));
    // The portal has no picture, sectors, files or announcement link; keep the known ones.
    return known
      ? {
          ...l,
          image: known.image,
          sectors: l.sectors.length ? l.sectors : known.sectors,
          sourceHref: l.sourceHref ?? known.sourceHref,
          documents: known.documents,
          poster: known.poster,
          shortName: known.shortName,
          stand: known.stand,
          terms: known.terms,
          phones: known.phones,
          seriesKey: known.key,
        }
      : l;
  });
  const all = [...listed, ...series.filter((s) => !live.some((l) => sameEdition(l, s)))];
  const byDay = (a: PublicExhibition, b: PublicExhibition) => (a.startsOn ?? "9999").localeCompare(b.startsOn ?? "9999");
  return [...all].sort(byDay);
}

/** Editions that ended in the last `days` days, newest first: "recently held". */
export function recentlyHeld(items: readonly PublicExhibition[], now = new Date(), days = 400) {
  return items
    .filter((e) => calendarStatus(e, now) === "past" && daysToOpen(e.endsOn ?? e.startsOn!, now) >= -days)
    .sort((a, b) => b.startsOn!.localeCompare(a.startsOn!));
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(lang: CalendarLang, opts: Intl.DateTimeFormatOptions) {
  const key = lang + JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(lang === "fa" ? "fa-IR-u-ca-persian" : "en-GB", { timeZone: "UTC", ...opts });
    fmtCache.set(key, f);
  }
  return f;
}

/** "۱۸ تا ۲۱ اردیبهشت ۱۴۰۶" / "8–11 May 2027". */
export function dateRange(lang: CalendarLang, startsOn: string, endsOn: string | null) {
  const s = new Date(dayStart(startsOn));
  const e = new Date(dayStart(endsOn ?? startsOn));
  const full = fmt(lang, { day: "numeric", month: "long", year: "numeric" });
  if (s.getTime() === e.getTime()) return full.format(s);
  const sameMonth = fmt(lang, { month: "long", year: "numeric" }).format(s) === fmt(lang, { month: "long", year: "numeric" }).format(e);
  if (sameMonth) {
    const d = fmt(lang, { day: "numeric" });
    return lang === "fa" ? `${d.format(s)} تا ${full.format(e)}` : `${d.format(s)}–${full.format(e)}`;
  }
  const dm = fmt(lang, { day: "numeric", month: "long" });
  return lang === "fa" ? `${dm.format(s)} تا ${full.format(e)}` : `${dm.format(s)} – ${full.format(e)}`;
}

const compactDay = (iso: string) => iso.slice(0, 10).replaceAll("-", "");
const nextDay = (iso: string) => new Date(dayStart(iso) + DAY).toISOString().slice(0, 10);

function icsEscape(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

/** One all-day VEVENT calendar file for a dated exhibition. */
export function toIcs(e: PublicExhibition, url: string, stamp = new Date()) {
  if (!e.startsOn) return null;
  const end = e.endsOn ?? e.startsOn;
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const location = [e.venue, e.city].filter(Boolean).join(", ");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aratta Expo//Exhibition calendar//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${e.key}@arattaexpo.ir`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;VALUE=DATE:${compactDay(e.startsOn)}`,
    `DTEND;VALUE=DATE:${compactDay(nextDay(end))}`,
    `SUMMARY:${icsEscape(e.name)}`,
    location ? `LOCATION:${icsEscape(location)}` : null,
    e.summary ? `DESCRIPTION:${icsEscape(e.summary)}` : null,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}

export function icsHref(e: PublicExhibition, url: string, stamp = new Date()) {
  const ics = toIcs(e, url, stamp);
  return ics ? `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}` : null;
}

export function googleCalendarHref(e: PublicExhibition) {
  if (!e.startsOn) return null;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.name,
    dates: `${compactDay(e.startsOn)}/${compactDay(nextDay(e.endsOn ?? e.startsOn))}`,
    location: [e.venue, e.city].filter(Boolean).join(", "),
    details: e.summary,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Email draft to the office: booth inquiry when open, otherwise "tell me when dates are out". */
export function interestMailto(lang: CalendarLang, e: PublicExhibition, now = new Date()) {
  const status = calendarStatus(e, now);
  const fa = lang === "fa";
  const subject =
    status === "registration-open"
      ? fa ? `درخواست غرفه - ${e.name}` : `Booth inquiry - ${e.name}`
      : fa ? `اطلاع از زمان برگزاری - ${e.name}` : `Notify me about dates - ${e.name}`;
  const body = fa
    ? [`نمایشگاه: ${e.name}`, "نام و نام خانوادگی:", "نام شرکت:", "شماره تماس:", "متراژ تقریبی غرفه (متر مربع):", "توضیحات:"]
    : [`Exhibition: ${e.name}`, "Full name:", "Company:", "Phone:", "Approximate booth area (m²):", "Notes:"];
  return `mailto:info@arattaexpo.ir?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.join("\n"))}`;
}

export type CalendarCard = PublicExhibition & {
  status: CalendarStatus;
  dateText: string | null;
  daysToOpen: number | null;
  icsHref: string | null;
  googleHref: string | null;
  mailto: string;
};

/** Everything a card needs, worked out once on the server. */
export function toCards(items: readonly PublicExhibition[], lang: CalendarLang, pageUrl: string, now = new Date(), keepPast = false): CalendarCard[] {
  return items
    .map((e) => {
      const status = calendarStatus(e, now);
      return {
        ...e,
        status,
        dateText: e.startsOn ? dateRange(lang, e.startsOn, e.endsOn) : null,
        daysToOpen: e.startsOn ? daysToOpen(e.startsOn, now) : null,
        icsHref: icsHref(e, pageUrl, now),
        googleHref: googleCalendarHref(e),
        mailto: interestMailto(lang, e, now),
      };
    })
    .filter((c) => keepPast || c.status !== "past");
}

/**
 * The exhibition that opens the home page: the first one that is on or ahead, has its dates and has
 * an official poster. When it ends, the next one takes its place, and without one the page opens
 * with the hall.
 */
export function openingExhibition(cards: readonly CalendarCard[]) {
  return cards.find((c) => c.poster && c.startsOn && (c.status === "live" || c.status === "registration-open" || c.status === "scheduled")) ?? null;
}

/** "Saturday to Monday" for the days of an exhibition. */
export function weekdayRange(lang: CalendarLang, startsOn: string, endsOn: string | null) {
  const f = fmt(lang, { weekday: "long" });
  const first = f.format(new Date(dayStart(startsOn)));
  if (!endsOn || endsOn === startsOn) return first;
  return `${first} ${lang === "fa" ? "تا" : "to"} ${f.format(new Date(dayStart(endsOn)))}`;
}
