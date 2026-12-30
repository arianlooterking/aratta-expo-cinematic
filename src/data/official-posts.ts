import type { SitePostSource } from "../lib/site-news.ts";

/**
 * Official news kept with the code. Colleagues publish everything newer from
 * the staff portal (Website, News); a portal post with the same slug replaces
 * the one here. Facts come only from Aratta's own announcements.
 */
export const officialPosts: SitePostSource[] = [
  {
    // Aratta's announcement of 22 December 2026 (1 Dey 1405), with the name,
    // dates, place and terms of the official poster and registration form.
    slug: "jimex-1405",
    kind: "news",
    title_fa: "بزرگان معدنی ایران به جیرفت می‌آیند؛ آغاز ثبت‌نام جیمکس ۱۴۰۵",
    title_en: "Iran's mining leaders are coming to Jiroft: JIMEX 1405 registration is open",
    summary_fa: "دومین نمایشگاه تخصصی معدن جنوب استان کرمان، ۱۷ تا ۱۹ بهمن ۱۴۰۵ در جیرفت برگزار می‌شود. فرم رسمی ثبت‌نام منتشر شده و جانمایی غرفه‌ها آغاز شده است.",
    summary_en: "The second specialised mining exhibition of southern Kerman takes place in Jiroft on 6–8 February 2027. The official registration form is out and stand placement is under way.",
    body_fa: [
      "دومین نمایشگاه تخصصی اکتشاف، معدن، صنایع معدنی و ماشین‌آلات راه‌سازی جنوب استان کرمان (جیمکس ۱۴۰۵) از ۱۷ تا ۱۹ بهمن ۱۴۰۵ در شرکت نمایشگاه‌های بین‌المللی بهاران جنوب جیرفت برگزار می‌شود.",
      "ثبت‌نام رسمی این دوره آغاز شده و جانمایی غرفه‌ها در حال انجام است. از تولیدکنندگان، سرمایه‌گذاران، تأمین‌کنندگان تجهیزات و شرکت‌های مهندسی و دانش‌بنیان برای حضور دعوت شده است.",
      "چند نکته از فرم رسمی ثبت‌نام:",
      [
        "- حداقل متراژ غرفه، در سالن سرپوشیده و در فضای باز، ۱۵ متر مربع است؛ نرخ‌ها در فرم آمده است.",
        "- متقاضیان غرفهٔ خودساز، شرکت غرفه‌ساز خود را حداکثر بیست روز پیش از افتتاح کتبی معرفی می‌کنند.",
        "- انصراف در فاصلهٔ کمتر از سی روز تا افتتاح پذیرفته نمی‌شود.",
      ].join("\n"),
      "بردیا امیرتیموری، دبیر نمایشگاه، از حضور مجموعه‌های بزرگ معدنی کشور در این رویداد خبر داده است؛ در اطلاعیه از گهرزمین، شرکت ملی صنایع مس ایران و هلدینگ گسترش صنایع و معادن ماهان نام برده شده است.",
      "نشست تخصصی «اکتشاف، کلید توسعه معدنی جنوب کرمان؛ از شناسایی ذخایر تا جذب سرمایه» نیز در برنامهٔ نمایشگاه است.",
    ].join("\n\n"),
    body_en: [
      "The second specialised exhibition of exploration, mining, mineral industries and road-building machinery of southern Kerman Province (JIMEX 1405) will be held from 6 to 8 February 2027 at the Baharan Jonoub International Exhibitions Company in Jiroft.",
      "Official registration has opened and stand placement is under way. Producers, investors, equipment suppliers, and engineering and knowledge-based companies are invited to take part.",
      "From the official registration form:",
      [
        "- The smallest stand is 15 m², in the covered hall and in the open air; the rates are in the form.",
        "- Exhibitors who build their own stand name their stand builder in writing at least twenty days before opening.",
        "- Withdrawals are not accepted less than thirty days before opening.",
      ].join("\n"),
      "Bardia Amirteymouri, secretary of the exhibition, announced that major Iranian mining groups will attend; the announcement names Gohar Zamin, the National Iranian Copper Industries Company, and the Mahan Industries and Mines Development Holding.",
      "The programme also includes the session “Exploration, the key to mining development in southern Kerman: from identifying reserves to attracting investment”.",
    ].join("\n\n"),
    image: "/archive-covers/jimex-1405.webp",
    pinned: true,
    published_at: "2026-12-22T08:00:00Z",
    updated_at: "2026-12-30T17:00:00Z",
    // Off the pinned spot once the show is over.
    pinned_until: "2027-02-08",
    exhibition: "jimex-1405",
  },
];
