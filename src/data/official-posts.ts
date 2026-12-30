import type { SitePostSource } from "../lib/site-news.ts";

/**
 * Official news kept with the code. Colleagues publish everything newer from
 * the staff portal (Website, News); a portal post with the same slug replaces
 * the one here. Facts come only from Aratta's own announcements.
 */
export const officialPosts: SitePostSource[] = [
  {
    // Aratta's announcement of 22 December 2026 (1 Dey 1405).
    slug: "jimex-1405",
    kind: "news",
    title_fa: "بزرگان معدنی ایران به جیرفت می‌آیند؛ آغاز ثبت‌نام جیمکس ۱۴۰۵",
    title_en: "Iran's mining leaders are coming to Jiroft: JIMEX 1405 registration is open",
    summary_fa: "دومین نمایشگاه تخصصی معدن جنوب استان کرمان، ۵ تا ۷ بهمن ۱۴۰۵ در جیرفت برگزار می‌شود و ثبت‌نام و جانمایی غرفه‌ها آغاز شده است.",
    summary_en: "The second specialised mining exhibition of southern Kerman takes place in Jiroft on 25–27 January 2027. Registration and stand placement are under way.",
    body_fa: [
      "دومین نمایشگاه تخصصی معدن، صنایع معدنی، ماشین‌آلات و تجهیزات وابسته و ماشین‌آلات مهندسی و راهسازی جنوب استان کرمان (جیمکس ۱۴۰۵) از ۵ تا ۷ بهمن ۱۴۰۵ در محل نمایشگاه‌های سبزواران جنوب شهرستان جیرفت برگزار می‌شود.",
      "ثبت‌نام رسمی این دوره آغاز شده و جانمایی غرفه‌ها در حال انجام است. از تولیدکنندگان، سرمایه‌گذاران، تأمین‌کنندگان تجهیزات و شرکت‌های مهندسی و دانش‌بنیان برای حضور دعوت شده است.",
      "بردیا امیرتیموری، دبیر نمایشگاه، از حضور مجموعه‌های بزرگ معدنی کشور در این رویداد خبر داده است؛ در اطلاعیه از گهرزمین، شرکت ملی صنایع مس ایران و هلدینگ گسترش صنایع و معادن ماهان نام برده شده است.",
      "نشست تخصصی «اکتشاف، کلید توسعه معدنی جنوب کرمان؛ از شناسایی ذخایر تا جذب سرمایه» نیز در برنامهٔ نمایشگاه است.",
    ].join("\n\n"),
    body_en: [
      "The second specialised exhibition of mining, mineral industries, machinery and related equipment, and engineering and road-building machinery of southern Kerman Province (JIMEX 1405) will be held from 25 to 27 January 2027 at the Sabzevaran exhibition grounds in Jiroft.",
      "Official registration has opened and stand placement is under way. Producers, investors, equipment suppliers, and engineering and knowledge-based companies are invited to take part.",
      "Bardia Amirteymouri, secretary of the exhibition, announced that major Iranian mining groups will attend; the announcement names Gohar Zamin, the National Iranian Copper Industries Company, and the Mahan Industries and Mines Development Holding.",
      "The programme also includes the session “Exploration, the key to mining development in southern Kerman: from identifying reserves to attracting investment”.",
    ].join("\n\n"),
    image: "/archive-covers/mining-machinery-archive.webp",
    pinned: true,
    published_at: "2026-12-22T08:00:00Z",
    // Off the pinned spot once the show is over.
    pinned_until: "2027-01-27",
    exhibition: "jimex-1405",
  },
];
