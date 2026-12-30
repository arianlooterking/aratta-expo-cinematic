import type { CalendarLang } from "../lib/public-calendar.ts";

// Every exhibition Aratta has held, newest first, with its own official poster.
// Dates are the days it was really held: they come from the reports on the old
// website (src/data/legacy-content.json) and, for KIMEX 10, from the press
// named in `source`. Where a poster still prints an earlier schedule, `printed`
// says so. A poster is never redrawn; the only change made to one is removing
// an office number that is no longer in use.

export type EditionFamily = "kimex" | "steel-copper" | "simex" | "caprrex";

type Text = Record<CalendarLang, string>;

type EditionSpec = {
  key: string;
  family: EditionFamily;
  startsOn: string;
  endsOn: string;
  /** Shown instead of the exact days when the sources disagree about them. */
  dateText?: Text;
  short: Text;
  name: Text;
  city: Text;
  venue: Text;
  facts?: Text[];
  /** What the poster prints differently from what happened. */
  printed?: Text;
  poster?: { file: string; width: number; height: number };
  /** Report or announcement on this site, without the language prefix. */
  report: string;
  documents?: Array<{ label: Text; href: string; fileName: string }>;
};

export const PAST_EDITIONS: readonly EditionSpec[] = [
  {
    key: "kimex-10",
    family: "kimex",
    startsOn: "2026-10-14",
    endsOn: "2026-10-17",
    short: { fa: "کیمکس ۱۰", en: "KIMEX 10" },
    name: {
      fa: "دهمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابستهٔ کرمان",
      en: "10th Kerman International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment",
    },
    city: { fa: "رفسنجان", en: "Rafsanjan" },
    venue: { fa: "سایت نمایشگاهی شرکت تعاونی تولیدکنندگان پستهٔ رفسنجان", en: "Exhibition site of the Rafsanjan Pistachio Producers Cooperative" },
    // Middle East Metals quoting Tasnim, 14 October 2026.
    facts: [
      { fa: "۶۶ شرکت", en: "66 companies" },
      { fa: "افتتاح با حضور استاندار کرمان", en: "Opened with the governor of Kerman" },
    ],
    printed: {
      fa: "تاریخ روی پوستر (۲۶ تا ۲۹ مرداد) برنامهٔ نخست است؛ نمایشگاه ۲۲ تا ۲۵ مهر در رفسنجان برگزار شد.",
      en: "The poster shows the first schedule (17–20 August). The exhibition was held in Rafsanjan on 14–17 October.",
    },
    poster: { file: "kimex-10", width: 952, height: 1280 },
    report: "/news/kimex-10",
  },
  {
    key: "kimex-9",
    family: "kimex",
    startsOn: "2025-08-03",
    endsOn: "2025-08-06",
    short: { fa: "کیمکس ۹", en: "KIMEX 9" },
    name: {
      fa: "نهمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابسته",
      en: "9th International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "نمایشگاه بین‌المللی جنوب شرق", en: "South-East International Fairground" },
    facts: [{ fa: "سه سالن و فضای باز", en: "Three halls and open air" }],
    poster: { file: "kimex-9", width: 1200, height: 1614 },
    report: "/archive/5734",
    documents: [
      { label: { fa: "فرم شرکت", en: "Participation form" }, href: "/downloads/kimex-2025-participation-form.pdf", fileName: "kimex-2025-participation-form.pdf" },
      { label: { fa: "فهرست مشارکت‌کنندگان", en: "Participant list" }, href: "/downloads/kimex-2025-participants-list.pdf", fileName: "kimex-2025-participants-list.pdf" },
    ],
  },
  {
    key: "sice-5",
    family: "steel-copper",
    startsOn: "2025-01-27",
    endsOn: "2025-01-30",
    // The old website says 8 to 11 Bahman, the last poster 9 to 12.
    dateText: { fa: "بهمن ۱۴۰۳", en: "January 2025" },
    short: { fa: "SICE-E ۵", en: "SICE-E 5" },
    name: {
      fa: "پنجمین نمایشگاه زنجیرهٔ تأمین فولاد، مس، انرژی، فلزات آهنی و غیرآهنی و تجهیزات وابسته",
      en: "5th Supply Chain Exhibition of Steel, Copper, Energy, Ferrous and Non-ferrous Metals and Related Equipment",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "محل دائمی نمایشگاه‌های بین‌المللی کرمان", en: "Kerman International Fairground" },
    poster: { file: "sice-5", width: 1200, height: 1277 },
    report: "/archive/5700",
  },
  {
    key: "simex-2024",
    family: "simex",
    startsOn: "2024-11-09",
    endsOn: "2024-11-12",
    short: { fa: "سیمکس ۲۰۲۴", en: "SIMEX 2024" },
    name: {
      fa: "دومین نمایشگاه نهضت تولید در معدن، صنایع معدنی و زنجیرهٔ فولاد و مس",
      en: "2nd Production Movement Exhibition in Mining, Mineral Industries and the Steel and Copper Chain",
    },
    city: { fa: "سیرجان", en: "Sirjan" },
    venue: { fa: "گهرپارک", en: "Gohar Park" },
    poster: { file: "simex-2024", width: 1200, height: 1628 },
    report: "/archive/5679",
  },
  {
    key: "kimex-8",
    family: "kimex",
    startsOn: "2024-06-08",
    endsOn: "2024-06-11",
    short: { fa: "کیمکس ۸", en: "KIMEX 8" },
    name: {
      fa: "هشتمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابستهٔ کرمان",
      en: "8th Kerman International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "نمایشگاه بین‌المللی جنوب شرق", en: "South-East International Fairground" },
    poster: { file: "kimex-8", width: 620, height: 877 },
    report: "/archive/5588",
  },
  {
    key: "sice-4",
    family: "steel-copper",
    startsOn: "2023-12-23",
    endsOn: "2023-12-26",
    short: { fa: "SICE ۴", en: "SICE 4" },
    name: {
      fa: "چهارمین نمایشگاه زنجیرهٔ تأمین فولاد، مس، ماشین‌آلات و تجهیزات وابسته",
      en: "4th Supply Chain Exhibition of Steel, Copper, Machinery and Related Equipment",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "محل دائمی نمایشگاه‌های بین‌المللی کرمان", en: "Kerman International Fairground" },
    facts: [{ fa: "۸۰ شرکت", en: "80 companies" }],
    poster: { file: "sice-4", width: 610, height: 1080 },
    report: "/archive/5566",
  },
  {
    key: "kimex-7",
    family: "kimex",
    startsOn: "2023-06-13",
    endsOn: "2023-06-16",
    short: { fa: "کیمکس ۷", en: "KIMEX 7" },
    name: {
      fa: "هفتمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابستهٔ کرمان",
      en: "7th Kerman International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "نمایشگاه بین‌المللی جنوب شرق", en: "South-East International Fairground" },
    poster: { file: "kimex-7", width: 1200, height: 1697 },
    report: "/archive/5521",
  },
  {
    key: "kimex-5",
    family: "kimex",
    startsOn: "2021-10-09",
    endsOn: "2021-10-12",
    short: { fa: "کیمکس ۵", en: "KIMEX 5" },
    name: {
      fa: "پنجمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات و تجهیزات وابستهٔ کرمان",
      en: "5th Kerman International Exhibition of Mining, Mineral Industries, Machinery and Related Equipment",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "نمایشگاه بین‌المللی جنوب شرق", en: "South-East International Fairground" },
    poster: { file: "kimex-5", width: 762, height: 1080 },
    report: "/archive/5509",
  },
  {
    key: "production-movement-1",
    family: "simex",
    startsOn: "2021-03-04",
    endsOn: "2021-03-07",
    short: { fa: "نهضت تولید ۱۳۹۹", en: "Production Movement 2021" },
    name: {
      fa: "نمایشگاه نهضت تولید، بومی‌سازی و صادرات در معدن، صنایع معدنی و زنجیرهٔ فولاد و مس",
      en: "Production Movement Exhibition: local manufacturing and export in mining, steel and copper",
    },
    city: { fa: "سیرجان", en: "Sirjan" },
    venue: { fa: "سیرجان", en: "Sirjan" },
    report: "/archive",
  },
  {
    key: "caprrex-2020",
    family: "caprrex",
    startsOn: "2020-07-04",
    endsOn: "2020-07-06",
    short: { fa: "کپرکس ۲۰۲۰", en: "CAPRREX 2020" },
    name: {
      fa: "نخستین نمایشگاه و نشست‌های تخصصی مدیریت بحران، پدافند غیرعامل، امداد و نجات",
      en: "1st Exhibition and Expert Sessions on Crisis Management, Passive Defence, Relief and Rescue",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "نمایشگاه بین‌المللی جنوب شرق", en: "South-East International Fairground" },
    facts: [
      { fa: "۴۰ شرکت و سازمان", en: "40 companies and bodies" },
      { fa: "۴٬۵۰۰ متر مربع", en: "4,500 m²" },
    ],
    poster: { file: "caprrex-2020", width: 595, height: 842 },
    report: "/archive/5253",
  },
  {
    key: "simex-2020",
    family: "simex",
    startsOn: "2020-01-25",
    endsOn: "2020-01-27",
    short: { fa: "سیمکس ۲۰۲۰", en: "SIMEX 2020" },
    name: {
      fa: "دومین نمایشگاه بین‌المللی معدن، صنایع معدنی و زنجیرهٔ تأمین فولاد",
      en: "2nd International Exhibition of Mining, Mineral Industries and the Steel Supply Chain",
    },
    city: { fa: "سیرجان", en: "Sirjan" },
    venue: { fa: "پردیس دانشگاه آزاد اسلامی سیرجان", en: "Islamic Azad University campus, Sirjan" },
    facts: [
      { fa: "بیش از ۱۰۰ غرفه", en: "Over 100 stands" },
      { fa: "۸٬۰۰۰ متر مربع", en: "8,000 m²" },
    ],
    poster: { file: "simex-2020", width: 1000, height: 1448 },
    report: "/archive/5236",
  },
  {
    key: "simex-2019",
    family: "simex",
    startsOn: "2019-01-15",
    endsOn: "2019-01-18",
    short: { fa: "سیمکس ۲۰۱۹", en: "SIMEX 2019" },
    name: {
      fa: "اولین نمایشگاه بین‌المللی زنجیرهٔ تأمین فولاد، ماشین‌آلات و تجهیزات وابسته",
      en: "1st International Exhibition of the Steel Supply Chain, Machinery and Related Equipment",
    },
    city: { fa: "کرمان", en: "Kerman" },
    venue: { fa: "نمایشگاه بین‌المللی جنوب شرق", en: "South-East International Fairground" },
    poster: { file: "simex-2019", width: 1200, height: 1737 },
    report: "/archive/5207",
  },
];

export const EDITION_FAMILIES: ReadonlyArray<{ key: EditionFamily; label: Text }> = [
  { key: "kimex", label: { fa: "معدن کرمان (کیمکس)", en: "Kerman mining (KIMEX)" } },
  { key: "steel-copper", label: { fa: "فولاد و مس", en: "Steel and copper" } },
  { key: "simex", label: { fa: "سیرجان و سیمکس", en: "Sirjan and SIMEX" } },
  { key: "caprrex", label: { fa: "مدیریت بحران", en: "Crisis management" } },
];

export type HeldEdition = {
  key: string;
  family: EditionFamily;
  short: string;
  name: string;
  dateText: string;
  startsOn: string;
  city: string;
  venue: string;
  facts: string[];
  printed?: string;
  poster?: { small: string; large: string; width: number; height: number };
  report: string;
  documents: Array<{ label: string; href: string; fileName: string }>;
};

/** "۲۲ تا ۲۵ مهر ۱۴۰۵" / "14–17 October 2026". */
function days(lang: CalendarLang, startsOn: string, endsOn: string) {
  const f = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang === "fa" ? "fa-IR-u-ca-persian" : "en-GB", { timeZone: "UTC", ...options });
  const [first, last] = [new Date(`${startsOn}T00:00:00Z`), new Date(`${endsOn}T00:00:00Z`)];
  const day = f({ day: "numeric" }).format(first);
  const full = f({ day: "numeric", month: "long", year: "numeric" }).format(last);
  return lang === "fa" ? `${day} تا ${full}` : `${day}–${full}`;
}

export function heldEditions(lang: CalendarLang): HeldEdition[] {
  return PAST_EDITIONS.map((e) => ({
    key: e.key,
    family: e.family,
    short: e.short[lang],
    name: e.name[lang],
    dateText: e.dateText?.[lang] ?? days(lang, e.startsOn, e.endsOn),
    startsOn: e.startsOn,
    city: e.city[lang],
    venue: e.venue[lang],
    facts: e.facts?.map((fact) => fact[lang]) ?? [],
    printed: e.printed?.[lang],
    poster: e.poster && { small: `/posters/${e.poster.file}-420.webp`, large: `/posters/${e.poster.file}.webp`, width: e.poster.width, height: e.poster.height },
    report: `/${lang}${e.report}`,
    documents: e.documents?.map((d) => ({ ...d, label: d.label[lang] })) ?? [],
  }));
}
