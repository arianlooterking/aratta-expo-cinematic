import type { SitePhotoSource, SitePostSource } from "../lib/site-news.ts";

// The openings and reports of every exhibition Aratta has held, newest first;
// the first post of an edition is its main report. Written from the reports on Aratta's old website and
// the press named in each post's `sources`; `event_on` is the day it happened.
// Pictures are Aratta's own, from the old website, unless `credit` names
// another owner: those are used under the licence it states.

const PUBLISHED = "2026-12-31T01:30:00Z";

const photo = (file: string, width: number, height: number, alt_fa: string, alt_en: string, credit?: SitePhotoSource["credit"]): SitePhotoSource => ({
  src: `/news/${file}.webp`,
  width,
  height,
  alt_fa,
  alt_en,
  credit,
});

/** A still from Aratta's own films of the exhibition. */
const still = (file: string, alt_fa: string, alt_en: string) => photo(file, 960, 1440, alt_fa, alt_en);

type HeldPost = Omit<SitePostSource, "kind" | "pinned" | "published_at">;

const POSTS: HeldPost[] = [
  {
    slug: "kimex-10",
    edition: "kimex-10",
    event_on: "2026-10-14",
    title_fa: "کیمکس ۱۰ در رفسنجان افتتاح شد؛ ۶۶ شرکت در دهمین نمایشگاه معدن کرمان",
    title_en: "KIMEX 10 opened in Rafsanjan: 66 companies at the 10th Kerman mining exhibition",
    summary_fa: "دهمین نمایشگاه بین‌المللی معدن کرمان با حضور استاندار و معاون وزیر صنعت، معدن و تجارت گشایش یافت و از ۲۲ تا ۲۵ مهر ۱۴۰۵ برپا بود.",
    summary_en: "The governor of Kerman and the deputy minister of industry, mine and trade opened the exhibition, which ran from 14 to 17 October 2026.",
    body_fa: [
      "دهمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابستهٔ کرمان (کیمکس ۱۰) چهارشنبه ۲۲ مهر ۱۴۰۵ در رفسنجان افتتاح شد. محمدعلی طالبی، استاندار کرمان، و وجیه‌الله جعفری، معاون امور معادن و صنایع معدنی وزارت صنعت، معدن و تجارت، در این آیین حضور داشتند.",
      ["- ۶۶ شرکت در نمایشگاه حاضر بودند.", "- سایت نمایشگاهی شرکت تعاونی تولیدکنندگان پستهٔ رفسنجان میزبان این دوره بود.", "- نمایشگاه تا شنبه ۲۵ مهر، هر روز از ساعت ۱۰ تا ۱۶:۳۰، پذیرای بازدیدکنندگان بود."].join("\n"),
      "معاون وزیر در آیین افتتاح از برنامه‌ریزی برای اکتشافات عمیق، نوسازی ماشین‌آلات معدنی و تکمیل زنجیرهٔ ارزش سخن گفت.",
    ].join("\n\n"),
    body_en: [
      "The 10th Kerman International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment (KIMEX 10) opened in Rafsanjan on Wednesday 14 October 2026. Mohammad Ali Talebi, governor of Kerman, and Vajihollah Jafari, deputy minister of industry, mine and trade for mines, attended the opening.",
      ["- 66 companies took part.", "- The exhibition site of the Rafsanjan Pistachio Producers Cooperative was its venue.", "- It was open until Saturday 17 October, every day from 10:00 to 16:30."].join("\n"),
      "At the opening the deputy minister spoke about plans for deep exploration, the renewal of mining machinery and completing the value chain.",
    ].join("\n\n"),
    image: "/news/kimex-10-opening.webp",
    films: ["kimex-10-opening", "kimex-10-days", "kimex-10-closing"],
    photos: [
      still("kimex-10-opening-1", "بریدن روبان در آیین افتتاح کیمکس ۱۰، رفسنجان", "Cutting the ribbon at the opening of KIMEX 10, Rafsanjan"),
      still("kimex-10-opening-2", "سالن‌ها و فضای باز نمایشگاه از بالا", "The halls and the open-air area from above"),
      still("kimex-10-opening-3", "ورود مهمانان به سالن پس از آیین افتتاح", "Guests on their way into the hall after the ceremony"),
      still("kimex-10-opening-4", "راهروی اصلی سالن و غرفهٔ ملی مس در انتهای آن", "The main aisle, with the National Copper stand at its end"),
      still("kimex-10-opening-5", "ردیف غرفه‌های خودساز در سالن B", "Custom-built stands along hall B"),
      still("kimex-10-opening-6", "غرفهٔ خودساز یک شرکت معدنی و صنعتی", "The custom-built stand of a mining company"),
      still("kimex-10-opening-7", "گفت‌وگو و پذیرایی در غرفه", "Meeting visitors on a stand"),
      still("kimex-10-opening-8", "ماشین‌آلات و قطعات معدنی در فضای باز", "Mining machinery and parts in the open air"),
      still("kimex-10-opening-9", "چیدمان فضای باز از نگاه پهپاد", "The open-air area seen from a drone"),
      still("kimex-10-opening-10", "یکی از نشست‌های کنار نمایشگاه", "One of the talks held beside the exhibition"),
      still("kimex-10-opening-11", "پاسخ به بازدیدکنندگان در پیشخان یک غرفه", "Answering visitors at the counter of a stand"),
      still("kimex-10-opening-12", "تجهیزات صنعتی در فضای باز نمایشگاه", "Industrial equipment in the open-air area"),
    ],
    sources: [
      { fa: "تسنیم، ۲۲ مهر ۱۴۰۵", en: "Tasnim, 14 October 2026 (Persian)", href: "https://www.tasnimnews.ir/fa/news/1405/07/22/3723186/" },
      { fa: "مهر، ۲۲ مهر ۱۴۰۵", en: "Mehr, 14 October 2026 (Persian)", href: "https://www.mehrnews.com/news/6978311/" },
      { fa: "فلزات خاورمیانه، ۲۲ مهر ۱۴۰۵", en: "Middle East Metals, 14 October 2026 (Persian)", href: "https://felezatkhavarmianeh.ir/fa/news/406048/" },
    ],
  },
  {
    // Told from Aratta's own film of the closing ceremony.
    slug: "kimex-10-closing",
    edition: "kimex-10",
    event_on: "2026-10-17",
    title_fa: "کیمکس ۱۰ با آیین اختتامیه در رفسنجان به پایان رسید",
    title_en: "KIMEX 10 closes in Rafsanjan",
    summary_fa: "در پایان دهمین نمایشگاه معدن کرمان، برگزارکنندگان غرفه به غرفه از شرکت‌ها قدردانی کردند. فیلم و عکس‌های این آیین را ببینید.",
    summary_en: "At the end of the 10th Kerman mining exhibition the organisers went from stand to stand to thank the companies. See the film and photos.",
    body_fa: [
      "دهمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابستهٔ کرمان (کیمکس ۱۰) شنبه ۲۵ مهر ۱۴۰۵ پس از چهار روز در رفسنجان به پایان رسید.",
      "در آیین اختتامیه، برگزارکنندگان به غرفه‌ها رفتند، از شرکت‌های حاضر قدردانی کردند و یادبود این دوره را به نمایندگان آن‌ها دادند.",
      "از همهٔ مشارکت‌کنندگان، حامیان، بازدیدکنندگان و میزبانان این دوره سپاسگزاریم. نمایشگاه بعدی اَرَتَ، جیمکس ۱۴۰۵، از ۱۷ تا ۱۹ بهمن در جیرفت برگزار می‌شود.",
    ].join("\n\n"),
    body_en: [
      "The 10th Kerman International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment (KIMEX 10) ended in Rafsanjan on Saturday 17 October 2026, after four days.",
      "For the closing the organisers visited the stands, thanked the companies that took part and gave their representatives a memento of this edition.",
      "Our thanks go to every exhibitor, sponsor, visitor and host. Aratta's next exhibition, JIMEX 1405, takes place in Jiroft on 6–8 February 2027.",
    ].join("\n\n"),
    image: "/news/kimex-10-closing.webp",
    films: ["kimex-10-closing", "kimex-10-days", "kimex-10-opening"],
    photos: [
      still("kimex-10-closing-1", "تابلوی آیین اختتامیهٔ کیمکس ۱۰ در رفسنجان", "The banner of the KIMEX 10 closing ceremony in Rafsanjan"),
      still("kimex-10-closing-2", "سخنرانی در روزهای نمایشگاه", "A speech during the exhibition"),
      still("kimex-10-closing-3", "قدردانی از یک شرکت سازندهٔ پمپ در غرفهٔ خود", "Thanking a pump manufacturer on its stand"),
      still("kimex-10-closing-4", "اهدای یادبود نمایشگاه در غرفه", "Handing over the exhibition's memento"),
      still("kimex-10-closing-5", "راهروی اصلی سالن", "The main aisle of the hall"),
      still("kimex-10-closing-6", "نمایندگان یک شرکت با یادبود نمایشگاه", "Representatives of a company with the memento"),
    ],
  },
  {
    slug: "kimex-9",
    edition: "kimex-9",
    event_on: "2025-08-03",
    title_fa: "گشایش کیمکس ۹؛ نهمین نمایشگاه بین‌المللی معدن در کرمان",
    title_en: "KIMEX 9 opens: the 9th international mining exhibition in Kerman",
    summary_fa: "نهمین دوره از ۱۲ تا ۱۵ مرداد ۱۴۰۴ در سه سالن و فضای باز نمایشگاه بین‌المللی جنوب شرق برگزار شد.",
    summary_en: "The 9th edition took place from 3 to 6 August 2025 in three halls and the open-air area of the South-East International Fairground.",
    body_fa: [
      "نهمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابسته (کیمکس ۹) عصر یکشنبه ۱۲ مرداد ۱۴۰۴ در نمایشگاه بین‌المللی جنوب شرق کرمان گشایش یافت.",
      "غلامرضا سالاری از استانداری کرمان، مدیران استان و نمایندگان شرکت‌های معدنی در آیین گشایش حاضر بودند. در این آیین گفته شد که ۴۲ نوع مادهٔ معدنی در استان کرمان تولید می‌شود.",
      "شرکت‌ها در سالن‌های خواجوی کرمانی، باستانی پاریزی و شهدای مس و در فضای باز مستقر بودند. فهرست رسمی مشارکت‌کنندگان این دوره در همین سایت در دسترس است.",
    ].join("\n\n"),
    body_en: [
      "The 9th International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment (KIMEX 9) opened on the evening of Sunday 3 August 2025 at the South-East International Fairground in Kerman.",
      "Gholamreza Salari of the governor's office, provincial directors and mining companies attended the opening, where speakers said that 42 kinds of minerals are produced in Kerman Province.",
      "Companies had their stands in the Khajoo-ye Kermani, Bastani Parizi and Shohada-ye Mes halls and in the open air. The official list of participants is available on this website.",
    ].join("\n\n"),
    image: "/news/kimex-9.webp",
    sources: [
      { fa: "تارنمای ahtk.ir، ۱۳ مرداد ۱۴۰۴", en: "ahtk.ir, 4 August 2025 (Persian)", href: "https://ahtk.ir/%DA%AF%D8%B4%D8%A7%DB%8C%D8%B4-%D9%86%D9%87%D9%85%DB%8C%D9%86-%D9%86%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87-%D8%A8%DB%8C%D9%86%D8%A7%D9%84%D9%85%D9%84%D9%84%DB%8C-%D9%85%D8%B9%D8%AF%D9%86/" },
      { fa: "فهرست مشارکت‌کنندگان (PDF)", en: "List of participants (PDF, Persian)", href: "/downloads/kimex-2025-participants-list.pdf" },
    ],
  },
  {
    slug: "sice-5",
    edition: "sice-5",
    event_on: "2025-01-27",
    title_fa: "افتتاح پنجمین نمایشگاه زنجیرهٔ فولاد، مس و انرژی در کرمان",
    title_en: "The 5th steel, copper and energy supply chain exhibition opens in Kerman",
    summary_fa: "در آیین افتتاح SICE-E ۵ در بهمن ۱۴۰۳، همکاری شرکت‌های بزرگ معدنی با واحدهای کوچک‌تر و ظرفیت‌های جنوب کرمان محور گفت‌وگو بود.",
    summary_en: "At the opening of SICE-E 5 in January 2025, cooperation between large mining companies and smaller firms and the potential of southern Kerman were the main topics.",
    body_fa: [
      "پنجمین نمایشگاه زنجیرهٔ تأمین فولاد، مس، انرژی، فلزات آهنی و غیرآهنی و تجهیزات وابسته (SICE-E ۵) در بهمن ۱۴۰۳ در محل دائمی نمایشگاه‌های بین‌المللی کرمان افتتاح شد.",
      "امیر حسن‌زاده، معاون هماهنگی امور اقتصادی استاندار کرمان، در این آیین بر همکاری شرکت‌های بزرگ معدنی با واحدهای کوچک تأکید کرد و از هفت کارخانهٔ فعال در جنوب کرمان، از جمله طلا، کنسانترهٔ مس و تیتانیوم، نام برد.",
    ].join("\n\n"),
    body_en: [
      "The 5th Supply Chain Exhibition of Steel, Copper, Energy, Ferrous and Non-ferrous Metals and Related Equipment (SICE-E 5) opened at the Kerman International Fairground in January 2025.",
      "Amir Hassanzadeh, the governor's deputy for economic affairs, called for large mining companies to work with smaller firms, and spoke of seven plants in southern Kerman, among them gold, copper concentrate and titanium.",
    ].join("\n\n"),
    image: "/news/sice-5.webp",
    sources: [
      { fa: "جهاد دانشگاهی استان کرمان، ۸ بهمن ۱۴۰۳", en: "ACECR Kerman, 27 January 2025 (Persian)", href: "https://jdker.ac.ir/%D8%AF%D8%B1-%D9%85%D8%B1%D8%A7%D8%B3%D9%85-%D8%A7%D9%81%D8%AA%D8%AA%D8%A7%D8%AD%DB%8C%D9%87-%D9%86%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87-%D8%B2%D9%86%D8%AC%DB%8C%D8%B1%D9%87-%D9%81%D9%88%D9%84/" },
      { fa: "صفحهٔ این دوره در سایت اَرَتَ", en: "This edition on Aratta's website (Persian)", href: "/archive/5700" },
    ],
  },
  {
    slug: "simex-2024",
    edition: "simex-2024",
    event_on: "2024-11-09",
    title_fa: "دومین نمایشگاه نهضت تولید در معدن در گهرپارک سیرجان آغاز به کار کرد",
    title_en: "The 2nd Production Movement mining exhibition starts at Gohar Park, Sirjan",
    summary_fa: "استاندار کرمان این نمایشگاه را ۱۹ آبان ۱۴۰۳ در سیرجان گشود؛ برنامه تا ۲۲ آبان ادامه داشت.",
    summary_en: "The governor of Kerman opened the exhibition in Sirjan on 9 November 2024; it ran until 12 November.",
    body_fa: [
      "دومین نمایشگاه نهضت تولید در معدن، صنایع معدنی و زنجیرهٔ فولاد و مس (سیمکس ۲۰۲۴) شنبه ۱۹ آبان ۱۴۰۳ با حضور محمدمهدی فداکار، استاندار کرمان، در گهرپارک سیرجان آغاز به کار کرد و تا ۲۲ آبان برپا بود.",
      "گل‌گهر، گهرزمین، جهان فولاد سیرجان و توسعهٔ آهن و فولاد گل‌گهر از این دوره حمایت کردند. به گفتهٔ استاندار، ۴۰ درصد فعالیت معدنی کشور در استان کرمان انجام می‌شود.",
    ].join("\n\n"),
    body_en: [
      "The 2nd Production Movement Exhibition in Mining, Mineral Industries and the Steel and Copper Chain (SIMEX 2024) started on Saturday 9 November 2024 at Gohar Park, Sirjan, with the governor of Kerman, Mohammad Mehdi Fadakar, and ran until 12 November.",
      "Golgohar, Gohar Zamin, Jahan Foolad Sirjan and Golgohar Iron and Steel Development supported this edition. According to the governor, 40 per cent of the country's mining activity takes place in Kerman Province.",
    ].join("\n\n"),
    image: "/news/simex-2024.webp",
    sources: [
      { fa: "باشگاه خبرنگاران جوان، ۱۹ آبان ۱۴۰۳", en: "Young Journalists Club, 9 November 2024 (Persian)", href: "https://www.yjc.ir/fa/news/8863044/" },
      { fa: "صفحهٔ این دوره در سایت اَرَتَ", en: "This edition on Aratta's website (Persian)", href: "/archive/5679" },
    ],
  },
  {
    slug: "kimex-8",
    edition: "kimex-8",
    event_on: "2024-06-08",
    title_fa: "کیمکس ۸ با حدود ۱۰۰ شرکت در کرمان گشایش یافت",
    title_en: "KIMEX 8 opens in Kerman with about 100 companies",
    summary_fa: "هشتمین نمایشگاه بین‌المللی معدن کرمان از ۱۹ تا ۲۲ خرداد ۱۴۰۳ برگزار شد؛ شرکت‌های بورسی و دانش‌بنیان قطعه‌های بومی‌سازی‌شدهٔ خود را به نمایش گذاشتند.",
    summary_en: "The 8th Kerman mining exhibition ran from 8 to 11 June 2024, with listed and knowledge-based companies showing parts now made in Iran.",
    body_fa: [
      "هشتمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابستهٔ کرمان (کیمکس ۸) از ۱۹ تا ۲۲ خرداد ۱۴۰۳ در نمایشگاه بین‌المللی جنوب شرق برگزار شد.",
      ["- حدود ۱۰۰ شرکت داخلی و نمایندهٔ رسمی شرکت‌های خارجی حاضر بودند.", "- ۱۰ شرکت بزرگ بورسی در این دوره شرکت کردند.", "- شماری از شرکت‌های دانش‌بنیان قطعه‌های بومی‌سازی‌شده را برای نخستین بار نشان دادند."].join("\n"),
      "بردیا امیرتیموری، دبیر نمایشگاه، این دوره را بزرگ‌ترین نمایشگاه معدنی دانست که تا آن زمان در استان برگزار شده بود. شهباز حسن‌پور، نمایندهٔ کرمان و راور در مجلس، نیز خواستار توسعهٔ نمایشگاه جنوب شرق شد.",
    ].join("\n\n"),
    body_en: [
      "The 8th Kerman International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment (KIMEX 8) took place at the South-East International Fairground from 8 to 11 June 2024.",
      ["- About 100 Iranian companies and official representatives of foreign ones took part.", "- Ten large listed companies were among them.", "- A number of knowledge-based companies showed locally made parts for the first time."].join("\n"),
      "Bardia Amirteymouri, secretary of the exhibition, called it the largest mining exhibition held in the province up to then. Shahbaz Hassanpour, member of parliament for Kerman and Ravar, asked for the South-East fairground to be expanded.",
    ].join("\n\n"),
    image: "/news/kimex-8.webp",
    sources: [{ fa: "خبرگزاری برنا، ۲۰ خرداد ۱۴۰۳", en: "Borna, 9 June 2024 (Persian)", href: "https://borna.news/fa/news/2103822/" }],
  },
  {
    slug: "sice-4",
    edition: "sice-4",
    event_on: "2023-12-26",
    title_fa: "چهارمین نمایشگاه فولاد و مس کرمان با ۸۰ شرکت به کار خود پایان داد",
    title_en: "The 4th Kerman steel and copper exhibition closes with 80 companies",
    summary_fa: "SICE ۴ سه‌شنبه ۵ دی ۱۴۰۲ پایان یافت؛ ایریتک لوح غرفهٔ برتر و خلاق و اسمیران لوح غرفهٔ هوشمند گرفتند.",
    summary_en: "SICE 4 closed on Tuesday 26 December 2023. IRITEC received the award for the best and most creative stand, Esmiran for the smart stand.",
    body_fa: [
      "چهارمین نمایشگاه زنجیرهٔ تأمین فولاد، مس، ماشین‌آلات و تجهیزات وابسته با حضور ۸۰ شرکت از سراسر کشور، سه‌شنبه ۵ دی ۱۴۰۲ در کرمان به پایان رسید.",
      "ملی مس، گل‌گهر، گهرزمین، میدکو، جهان فولاد سیرجان، ایریتک، فولاد مازندران، لاستیک بارز و اسمیران از شرکت‌های حاضر بودند.",
      ["- لوح غرفهٔ برتر و خلاق: شرکت بین‌المللی مهندسی ایران (ایریتک)", "- لوح غرفهٔ هوشمند و آینده‌نگر: شرکت بین‌المللی اسمیران"].join("\n"),
    ].join("\n\n"),
    body_en: [
      "The 4th Supply Chain Exhibition of Steel, Copper, Machinery and Related Equipment closed in Kerman on Tuesday 26 December 2023, with 80 companies from across the country.",
      "National Iranian Copper Industries, Golgohar, Gohar Zamin, Midhco, Jahan Foolad Sirjan, IRITEC, Mazandaran Steel, Barez Tires and Esmiran were among them.",
      ["- Best and most creative stand: Iran International Engineering Company (IRITEC)", "- Smart, forward-looking stand: Esmiran International"].join("\n"),
    ].join("\n\n"),
    image: "/news/sice-4-1.webp",
    photos: [
      photo("sice-4-1", 1280, 853, "برگزارکنندگان و مهمانان چهارمین نمایشگاه فولاد و مس", "Organisers and guests of the 4th steel and copper exhibition"),
      photo("sice-4-2", 897, 596, "بازدید مسئولان از غرفه‌ها", "Officials visiting the stands"),
      photo("sice-4-3", 897, 596, "معرفی یاتاقان صنعتی در یکی از غرفه‌ها", "An industrial bearing presented on a stand"),
    ],
    sources: [{ fa: "گزارش پایان نمایشگاه در سایت اَرَتَ", en: "Closing report on Aratta's website (Persian)", href: "/archive/5566" }],
  },
  {
    slug: "kimex-7",
    edition: "kimex-7",
    event_on: "2023-06-13",
    title_fa: "آغاز به کار کیمکس ۷ با ۹۸ شرکت، ۷۰ شرکت از بیرون استان",
    title_en: "KIMEX 7 opens with 98 companies, 70 of them from outside the province",
    summary_fa: "هفتمین نمایشگاه بین‌المللی معدن کرمان خرداد ۱۴۰۲ گشایش یافت؛ ۱۵ شرکت، نمایندهٔ شرکت‌های خارجی بودند.",
    summary_en: "The 7th Kerman mining exhibition opened in June 2023; 15 of the companies represented foreign firms.",
    body_fa: [
      "هفتمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابستهٔ کرمان (کیمکس ۷) در ۲۳ خرداد ۱۴۰۲ در نمایشگاه بین‌المللی جنوب شرق گشایش یافت.",
      ["- ۹۸ شرکت حاضر بودند که ۷۰ شرکت از بیرون استان آمده بودند.", "- ۱۵ شرکت، شرکت‌های خارجی را نمایندگی می‌کردند.", "- گروه فولاد مبارکه برای نخستین بار در این نمایشگاه شرکت کرد."].join("\n"),
      "این ارقام را بهزاد فیروزی، مدیر نمایشگاه بین‌المللی جنوب شرق، در آیین افتتاح اعلام کرد.",
    ].join("\n\n"),
    body_en: [
      "The 7th Kerman International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment (KIMEX 7) opened at the South-East International Fairground on 13 June 2023.",
      ["- 98 companies took part, 70 of them from outside the province.", "- 15 companies represented foreign firms.", "- Mobarakeh Steel Group took part for the first time."].join("\n"),
      "Behzad Firouzi, director of the South-East International Fairground, gave these figures at the opening.",
    ].join("\n\n"),
    image: "/news/kimex-7.webp",
    sources: [
      { fa: "آوای سیرجان، ۲۳ خرداد ۱۴۰۲", en: "Avaye Sirjan, 13 June 2023 (Persian)", href: "https://avayesirjan.ir/%D8%A2%D8%BA%D8%A7%D8%B2-%D8%A8%D9%87-%DA%A9%D8%A7%D8%B1-%D9%87%D9%81%D8%AA%D9%85%DB%8C%D9%86-%D9%86%D9%85%D8%A7%DB%8C%D8%B4%DA%AF%D8%A7%D9%87-%D8%A8%DB%8C%D9%86%D8%A7%D9%84%D9%85%D9%84%D9%84/" },
    ],
  },
  {
    slug: "kimex-5",
    edition: "kimex-5",
    event_on: "2021-10-09",
    title_fa: "افتتاح پنجمین نمایشگاه معدن کرمان با حضور استاندار و ۸۵ شرکت",
    title_en: "The governor opens the 5th Kerman mining exhibition with 85 companies",
    summary_fa: "کیمکس ۵ از ۱۷ تا ۲۰ مهر ۱۴۰۰ در بیش از ۷ هزار متر مربع از نمایشگاه بین‌المللی جنوب شرق برپا بود.",
    summary_en: "KIMEX 5 covered more than 7,000 m² of the South-East International Fairground from 9 to 12 October 2021.",
    body_fa: [
      "پنجمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات و تجهیزات وابستهٔ کرمان (کیمکس ۵) شامگاه شنبه ۱۷ مهر ۱۴۰۰ با حضور علی زینی‌وند، استاندار کرمان، افتتاح شد و تا ۲۰ مهر ادامه داشت.",
      "۸۵ شرکت از سراسر کشور در فضایی بیش از ۷ هزار متر مربع حاضر بودند؛ از جمله گل‌گهر، ملی صنایع مس ایران، ذوب‌آهن اصفهان، گهرزمین، آلومینای ایران، میدکو و MMTE. استاندار در روز نخست از غرفه‌ها بازدید کرد.",
    ].join("\n\n"),
    body_en: [
      "The 5th Kerman International Exhibition of Mining, Mineral Industries, Machinery and Related Equipment (KIMEX 5) opened on the evening of Saturday 9 October 2021 with the governor of Kerman, Ali Zeinivand, and ran until 12 October.",
      "85 companies from across the country filled more than 7,000 m², among them Golgohar, National Iranian Copper Industries, Esfahan Steel, Gohar Zamin, Iran Alumina, Midhco and MMTE. The governor visited the stands on the first day.",
    ].join("\n\n"),
    image: "/news/kimex-5-1.webp",
    photos: [
      photo("kimex-5-1", 700, 525, "سالن نمایشگاه کیمکس ۵ از بالا", "The KIMEX 5 hall from above"),
      photo("kimex-5-2", 1100, 700, "بازدید مسئولان استان در روز نخست", "Provincial officials visiting on the first day"),
      photo("kimex-5-3", 600, 408, "گفت‌وگو با خبرنگاران در نمایشگاه", "Talking to the press at the exhibition"),
      photo("kimex-5-4", 600, 379, "گفت‌وگو در یکی از غرفه‌ها", "A conversation on one of the stands"),
    ],
    sources: [
      { fa: "گزارش روز پایانی در سایت اَرَتَ", en: "Closing-day report on Aratta's website (Persian)", href: "/archive/5517" },
      { fa: "بازدید استاندار", en: "The governor's visit (Persian)", href: "/archive/5506" },
      { fa: "گزارش روز دوم", en: "Second-day report (Persian)", href: "/archive/5514" },
    ],
  },
  {
    slug: "caprrex-2020",
    edition: "caprrex-2020",
    event_on: "2020-07-04",
    title_fa: "گشایش کپرکس ۲۰۲۰؛ نخستین نمایشگاه مدیریت بحران و امداد و نجات کرمان",
    title_en: "CAPRREX 2020 opens: Kerman's first crisis management and rescue exhibition",
    summary_fa: "۴۰ شرکت و سازمان، در کنار هفت نشست تخصصی و کارگاه، از ۱۴ تا ۱۶ تیر ۱۳۹۹ در کرمان گرد آمدند.",
    summary_en: "40 companies and bodies met in Kerman from 4 to 6 July 2020, with seven expert sessions and workshops.",
    body_fa: [
      "نخستین نمایشگاه و نشست‌های تخصصی مدیریت بحران، پدافند غیرعامل، امداد و نجات (کپرکس ۲۰۲۰) در ۱۴ تیر ۱۳۹۹ در نمایشگاه بین‌المللی جنوب شرق کرمان افتتاح شد.",
      ["- ۴۰ شرکت و سازمان در ۴٬۵۰۰ متر مربع", "- هفت نشست تخصصی و کارگاه آموزشی", "- معرفی واحدهای ایمنی و بهداشت شرکت‌های معدنی و توان آن‌ها در بحران"].join("\n"),
      "اردشیر سعدمحمدی، مدیرعامل وقت شرکت ملی صنایع مس ایران، حمیدرضا رشیدی، رئیس دانشگاه علوم پزشکی کرمان، و رضا فلاح، مدیرعامل هلال‌احمر استان، از سخنرانان آیین افتتاح بودند.",
    ].join("\n\n"),
    body_en: [
      "The 1st Exhibition and Expert Sessions on Crisis Management, Passive Defence, Relief and Rescue (CAPRREX 2020) opened on 4 July 2020 at the South-East International Fairground in Kerman.",
      ["- 40 companies and bodies on 4,500 m²", "- Seven expert sessions and workshops", "- Safety and health units of mining companies showing how they respond to a crisis"].join("\n"),
      "Ardeshir Saadmohammadi, then chief executive of National Iranian Copper Industries, Hamidreza Rashidi, head of Kerman University of Medical Sciences, and Reza Fallah, head of the provincial Red Crescent, spoke at the opening.",
    ].join("\n\n"),
    image: "/news/caprrex-2020-1.webp",
    photos: [
      photo("caprrex-2020-1", 1400, 933, "سخنرانی در آیین افتتاح کپرکس ۲۰۲۰", "A speech at the opening of CAPRREX 2020"),
      photo("caprrex-2020-2", 897, 501, "آیین افتتاح در فضای باز نمایشگاه، از بالا", "The open-air opening ceremony from above"),
      photo("caprrex-2020-3", 1400, 933, "پرده‌برداری در آیین افتتاح", "An unveiling at the opening"),
      photo("caprrex-2020-4", 1400, 933, "مهمانان در غرفهٔ شرکت ملی صنایع مس ایران", "Guests on the National Iranian Copper Industries stand"),
      photo("caprrex-2020-5", 1400, 933, "بازدید از تجهیزات امداد هلال‌احمر", "Looking at Red Crescent rescue equipment"),
      photo("caprrex-2020-6", 1400, 933, "مهمانان آیین افتتاح", "Guests at the opening ceremony"),
    ],
    sources: [
      { fa: "خبر افتتاح در سایت اَرَتَ", en: "Opening news on Aratta's website (Persian)", href: "/archive/5080" },
      { fa: "صفحهٔ این دوره", en: "This edition's page (Persian)", href: "/archive/5253" },
    ],
  },
  {
    slug: "simex-2020",
    edition: "simex-2020",
    event_on: "2020-01-25",
    title_fa: "سیمکس ۲۰۲۰ در سیرجان افتتاح شد؛ بیش از ۱۰۰ غرفه در ۸ هزار متر مربع",
    title_en: "SIMEX 2020 opens in Sirjan: over 100 stands on 8,000 m²",
    summary_fa: "دومین نمایشگاه بین‌المللی معدن، صنایع معدنی و زنجیرهٔ تأمین فولاد از ۵ تا ۷ بهمن ۱۳۹۸ در پردیس دانشگاه آزاد اسلامی سیرجان برگزار شد.",
    summary_en: "The 2nd international exhibition of mining, mineral industries and the steel supply chain was held from 25 to 27 January 2020 at the Islamic Azad University campus in Sirjan.",
    body_fa: [
      "دومین نمایشگاه بین‌المللی معدن، صنایع معدنی و زنجیرهٔ تأمین فولاد (سیمکس ۲۰۲۰) شنبه ۵ بهمن ۱۳۹۸ با حضور محمدعلی دهقانی، معاون استاندار کرمان، در دانشگاه آزاد اسلامی سیرجان آغاز به کار کرد.",
      ["- بیش از ۱۰۰ غرفه در حدود ۸ هزار متر مربع", "- گروه فولاد مبارکه، فولاد هرمزگان، توکا فولاد، MMTE و شرکت ملی صنایع مس ایران از شرکت‌های حاضر", "- نمایندگان ایرانی برندهایی از ترکیه، هند، سوئد، آلمان، نروژ و چین"].join("\n"),
      "به گفتهٔ بردیا امیرتیموری، دبیر نمایشگاه، ظرفیت سیرجان به‌عنوان شهری معدنی و فولادی دلیل انتخاب آن برای میزبانی این دوره بود.",
    ].join("\n\n"),
    body_en: [
      "The 2nd International Exhibition of Mining, Mineral Industries and the Steel Supply Chain (SIMEX 2020) opened on Saturday 25 January 2020 at the Islamic Azad University in Sirjan with Mohammad Ali Dehghani, deputy governor of Kerman.",
      ["- Over 100 stands on about 8,000 m²", "- Mobarakeh Steel Group, Hormozgan Steel, Tuka Foolad, MMTE and National Iranian Copper Industries among the companies", "- Iranian representatives of brands from Türkiye, India, Sweden, Germany, Norway and China"].join("\n"),
      "Bardia Amirteymouri, secretary of the exhibition, said Sirjan was chosen as host for its strength as a mining and steel city.",
    ].join("\n\n"),
    image: "/news/simex-2020-1.webp",
    photos: [
      photo("simex-2020-1", 1400, 933, "بریدن روبان در آیین افتتاح سیمکس ۲۰۲۰", "Cutting the ribbon at the opening of SIMEX 2020"),
      photo("simex-2020-2", 1400, 933, "سالن پر از مهمان در آیین افتتاح", "A full auditorium at the opening ceremony"),
      photo("simex-2020-3", 1150, 766, "سخنرانی در آیین افتتاح", "A speech at the opening ceremony"),
      photo("simex-2020-4", 1400, 933, "بازدید از غرفهٔ قطعه‌های صنعتی", "Visiting a stand with industrial parts"),
      photo("simex-2020-5", 1400, 933, "بازدید از ماشین‌آلات در فضای باز", "Looking at machinery in the open air"),
      photo("simex-2020-6", 897, 596, "نمایش ماشین صنعتی در سالن", "An industrial machine on show in the hall"),
    ],
    sources: [
      { fa: "خبر افتتاح (آنا) در سایت اَرَتَ", en: "Opening news (ANA) on Aratta's website (Persian)", href: "/archive/4998" },
      { fa: "گزارش ایسنا در سایت اَرَتَ", en: "ISNA report on Aratta's website (Persian)", href: "/archive/4949" },
    ],
  },
  {
    slug: "simex-2019",
    edition: "simex-2019",
    event_on: "2019-01-15",
    title_fa: "سیمکس ۲۰۱۹؛ نخستین نمایشگاه بین‌المللی زنجیرهٔ تأمین فولاد در کرمان",
    title_en: "SIMEX 2019: the first international steel supply chain exhibition in Kerman",
    summary_fa: "نخستین دورهٔ سیمکس از ۲۵ تا ۲۸ دی ۱۳۹۷ در نمایشگاه بین‌المللی جنوب شرق کرمان برگزار شد.",
    summary_en: "The first SIMEX took place from 15 to 18 January 2019 at the South-East International Fairground in Kerman.",
    body_fa: [
      "نخستین نمایشگاه بین‌المللی زنجیرهٔ تأمین فولاد، ماشین‌آلات و تجهیزات وابسته (سیمکس ۲۰۱۹) از ۲۵ تا ۲۸ دی ۱۳۹۷ در نمایشگاه بین‌المللی جنوب شرق کرمان برگزار شد.",
      "این دوره در فضایی به وسعت ۶ هزار متر مربع برپا شد. هدف آن تعادل زنجیرهٔ فولاد و تکمیل حلقه‌های تولید، در استانی با ذخایر بزرگ سنگ‌آهن بود. شرکت گهرزمین از حامیان نمایشگاه بود.",
    ].join("\n\n"),
    body_en: [
      "The 1st International Exhibition of the Steel Supply Chain, Machinery and Related Equipment (SIMEX 2019) was held from 15 to 18 January 2019 at the South-East International Fairground in Kerman.",
      "It covered 6,000 m² and set out to balance the steel chain and complete the links of production in a province rich in iron ore. Gohar Zamin supported this edition.",
    ].join("\n\n"),
    image: "/news/simex-2019-1.webp",
    photos: [
      photo("simex-2019-1", 1024, 683, "بریدن روبان در آیین افتتاح سیمکس ۲۰۱۹", "Cutting the ribbon at the opening of SIMEX 2019"),
      photo("simex-2019-2", 1024, 683, "اهدای لوح یادبود", "Presenting a commemorative plaque"),
      photo("simex-2019-3", 1024, 683, "مهمانان آیین افتتاح", "Guests at the opening ceremony"),
      photo("simex-2019-4", 1024, 683, "گفت‌وگو در غرفهٔ یک شرکت مهندسی", "On the stand of an engineering company"),
      photo("simex-2019-5", 1024, 683, "بازدید از ماکت یک واحد صنعتی", "Looking at the model of an industrial plant"),
      photo("simex-2019-6", 1024, 683, "بررسی یک قطعهٔ صنعتی از نزدیک", "Examining an industrial part"),
    ],
    sources: [
      { fa: "صفحهٔ این دوره در سایت اَرَتَ", en: "This edition on Aratta's website (Persian)", href: "/archive/5207" },
      { fa: "خبر برگزاری (تین‌نیوز) در سایت اَرَتَ", en: "News (Tinn) on Aratta's website (Persian)", href: "/archive/5004" },
    ],
  },
];

export const heldPosts: SitePostSource[] = POSTS.map((post) => ({ ...post, kind: "news", pinned: false, published_at: PUBLISHED }));
