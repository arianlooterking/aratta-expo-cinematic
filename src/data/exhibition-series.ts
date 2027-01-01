import type { CalendarLang, ExhibitionDocument, PublicExhibition } from "../lib/public-calendar.ts";

// The exhibitions ahead: the announced one, and KIMEX, which Aratta holds again
// next year (Arian, 31 December 2026). Held ones are in past-editions.ts.
// A date appears only when Aratta has announced it; otherwise startsOn stays
// null and the website shows "dates to be announced", never a guess. A dated
// edition moves to "recently held" by itself once its last day has passed.
// When a manager lists the same edition from the staff portal, the portal's
// entry replaces the one here.

type SeriesText = {
  name: string;
  summary: string;
  city: string;
  venue: string;
  sectors: string[];
  lastEdition?: string;
  /** When the next edition is expected, while it has no dates. */
  expected?: string;
  shortName?: string;
  /** Smallest stand and where stands are, as printed on the edition's form. */
  stand?: PublicExhibition["stand"];
  terms?: PublicExhibition["terms"];
};

type SeriesSpec = {
  key: string;
  color: string;
  image: string;
  /** Site path (without the language prefix) or full URL for the latest official page. */
  sourceHref: string;
  /** Announced dates of the next edition (ISO days). */
  startsOn?: string;
  endsOn?: string;
  registrationOpen?: boolean;
  edition?: number;
  /** Price of a square metre of covered space in rials, as printed on the edition's form. */
  spaceRateRial?: number;
  documents?: Array<Omit<ExhibitionDocument, "label"> & { fa: string; en: string }>;
  poster?: PublicExhibition["poster"];
  /** Numbers on the poster for registration and stands. */
  phones?: string[];
  fa: SeriesText;
  en: SeriesText;
};

const SERIES: SeriesSpec[] = [
  {
    // Name, dates and place: the official poster and registration form (30
    // December 2026). They replace the dates of the first announcement,
    // 5 to 7 Bahman, on arattaexpo.ir.
    key: "jimex-1405",
    color: "#3b9fb5",
    image: "/archive-covers/jimex-1405.webp",
    sourceHref: "/news/jimex-1405",
    startsOn: "2027-02-06",
    endsOn: "2027-02-08",
    registrationOpen: true,
    edition: 2,
    // 4,500,000 toman a square metre, page 2 of the form.
    spaceRateRial: 45_000_000,
    documents: [
      { fa: "فرم ثبت‌نام جیمکس ۱۴۰۵", en: "JIMEX 1405 registration form", href: "/downloads/jimex-1405-registration-form.pdf", fileName: "jimex-1405-registration-form.pdf", type: "PDF", size: "1.3 MB", preview: "/next-exhibition/jimex-1405-form-320.webp", pages: 7, fillHref: "/registration-form" },
      { fa: "پوستر رسمی نمایشگاه", en: "Official poster", href: "/downloads/jimex-1405-poster.jpg", fileName: "jimex-1405-poster.jpg", type: "JPG", size: "230 KB" },
    ],
    poster: { src: "/downloads/jimex-1405-poster.jpg", width: 904, height: 1280, web: "/next-exhibition/jimex-1405-poster" },
    phones: ["09010142781", "09138401621"],
    fa: {
      shortName: "جیمکس ۱۴۰۵",
      stand: { size: "از ۱۵ متر مربع", note: "سالن سرپوشیده و فضای باز" },
      // Page 2 of the form.
      terms: [
        { label: "سالن سرپوشیده، بدون تجهیزات", value: "متری ۴٬۵۰۰٬۰۰۰ تومان" },
        { label: "فضای باز", value: "متری ۲٬۲۰۰٬۰۰۰ تومان" },
        { label: "کوچک‌ترین غرفه", value: "۱۵ متر مربع" },
      ],
      name: "دومین نمایشگاه تخصصی اکتشاف، معدن، صنایع معدنی و ماشین‌آلات راه‌سازی جنوب استان کرمان (جیمکس ۱۴۰۵)",
      summary: "اکتشاف، معدن، صنایع معدنی و ماشین‌آلات راه‌سازی. فرم رسمی ثبت‌نام منتشر شده و جانمایی غرفه‌ها آغاز شده است.",
      city: "جیرفت",
      venue: "شرکت نمایشگاه‌های بین‌المللی بهاران جنوب",
      sectors: ["اکتشاف", "معدن", "راه‌سازی"],
    },
    en: {
      shortName: "JIMEX 1405",
      stand: { size: "From 15 m²", note: "Covered hall and open air" },
      terms: [
        { label: "Covered hall, without equipment", value: "4,500,000 toman per m²" },
        { label: "Open air", value: "2,200,000 toman per m²" },
        { label: "Smallest stand", value: "15 m²" },
      ],
      name: "2nd Specialised Exhibition of Exploration, Mining, Mineral Industries and Road-building Machinery of Southern Kerman (JIMEX 1405)",
      summary: "Exploration, mining, mineral industries and road-building machinery. The official registration form is out and stand placement is under way.",
      city: "Jiroft",
      venue: "Baharan Jonoub International Exhibitions Company",
      sectors: ["Exploration", "Mining", "Road building"],
    },
  },
  {
    key: "kimex",
    color: "#c8a25a",
    image: "/archive-covers/mining-machinery-archive.webp",
    sourceHref: "/news/kimex-10",
    fa: {
      name: "نمایشگاه بین‌المللی معدن، صنایع معدنی و ماشین‌آلات (KIMEX)",
      summary: "رویداد اصلی معدن کرمان: معدن و صنایع معدنی، ماشین‌آلات راه‌سازی و معدنی، تجهیزات و خدمات وابسته.",
      city: "کرمان",
      venue: "",
      sectors: ["معدن", "ماشین‌آلات", "تجهیزات"],
      expected: "سال ۱۴۰۶؛ تاریخ هنوز مشخص نشده است",
      lastEdition: "دهمین دوره، ۲۲ تا ۲۵ مهر ۱۴۰۵ در رفسنجان",
    },
    en: {
      name: "Kerman International Mining, Mineral Industries and Machinery Exhibition (KIMEX)",
      summary: "Kerman's flagship mining event: mining and mineral industries, road and mining machinery, related equipment and services.",
      city: "Kerman",
      venue: "",
      sectors: ["Mining", "Machinery", "Equipment"],
      expected: "Persian year 1406 (from March 2027); dates not set yet",
      lastEdition: "10th edition, October 14–17, 2026 in Rafsanjan",
    },
  },
];

export function getExhibitionSeries(lang: CalendarLang): PublicExhibition[] {
  return SERIES.map((s) => {
    const t = s[lang];
    return {
      key: s.key,
      source: "series",
      name: t.name,
      summary: t.summary,
      city: t.city,
      venue: t.venue,
      startsOn: s.startsOn ?? null,
      endsOn: s.endsOn ?? s.startsOn ?? null,
      registrationOpen: Boolean(s.registrationOpen),
      sectors: t.sectors,
      color: s.color,
      image: s.image,
      lastEdition: t.lastEdition,
      expected: t.expected,
      sourceHref: s.sourceHref.startsWith("/") ? `/${lang}${s.sourceHref}` : s.sourceHref,
      documents: s.documents?.map(({ fa, en, ...file }) => ({ ...file, ...(file.fillHref ? { fillHref: `/${lang}${file.fillHref}` } : null), label: lang === "fa" ? fa : en })),
      poster: s.poster,
      shortName: s[lang].shortName,
      stand: s[lang].stand,
      terms: s[lang].terms,
      phones: s.phones,
    };
  });
}

export type AnnouncedEdition = {
  key: string;
  color: string;
  starts_on: string;
  ends_on: string;
  registration_open: boolean;
  edition: number | undefined;
  space_rate_rial: number | null;
} & Record<`${"name" | "summary" | "city" | "venue"}_${"fa" | "en"}`, string>;

/** Announced editions that are not over, to start the same exhibition in the portal with one tap. */
export function announcedEditions(now = new Date()): AnnouncedEdition[] {
  const today = now.toISOString().slice(0, 10);
  return SERIES.filter((s) => s.startsOn && (s.endsOn ?? s.startsOn) >= today).map((s) => ({
    key: s.key,
    color: s.color,
    starts_on: s.startsOn!,
    ends_on: s.endsOn ?? s.startsOn!,
    registration_open: Boolean(s.registrationOpen),
    edition: s.edition,
    space_rate_rial: s.spaceRateRial ?? null,
    name_fa: s.fa.name,
    name_en: s.en.name,
    summary_fa: s.fa.summary,
    summary_en: s.en.summary,
    city_fa: s.fa.city,
    city_en: s.en.city,
    venue_fa: s.fa.venue,
    venue_en: s.en.venue,
  }));
}
