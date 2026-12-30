import type { Lang } from "@/lib/lang";
import { localizeSourceLink } from "@/lib/legacy-archive";

export type ExhibitionStatus = "archived";

export type Exhibition = {
  title: string;
  date: string;
  location: string;
  status: ExhibitionStatus;
  image: string;
  href: string;
  summary: string;
};

export type NewsItem = {
  date: string;
  title: string;
  body: string;
  href?: string;
};

export type RelatedNewsItem = NewsItem & {
  source: string;
  sector: string;
  image: string;
};

export type BlogPostStatus = "draft" | "published";

export type BlogPost = {
  slug: string;
  status: BlogPostStatus;
  featured: boolean;
  title: string;
  excerpt: string;
  body: string[];
  category: string;
  publishedAt: string;
  readTime: string;
  author: string;
  coverImage: string;
  coverAlt: string;
  seoTitle: string;
  seoDescription: string;
};

export type SiteContent = {
  lang: Lang;
  dir: "rtl" | "ltr";
  brand: string;
  nav: Array<{ id: string; label: string }>;
  hero: {
    title: string;
    subtitle: string;
    primary: string;
    secondary: string;
    stages: Array<{ label: string; title: string; body: string }>;
    finale: { kicker: string; title: string; body: string };
    scrollHint: string;
    metrics: Array<{ value: string; label: string }>;
  };
  exhibitions: {
    kicker: string;
    title: string;
    note: string;
    items: Exhibition[];
  };
  services: {
    kicker: string;
    title: string;
    items: Array<{ title: string; body: string }>;
  };
  registration: {
    kicker: string;
    title: string;
    body: string;
    formTitle: string;
    fields: {
      name: string;
      company: string;
      email: string;
      phone: string;
      interest: string;
      message: string;
      submit: string;
      success: string;
      error: string;
      honeypot: string;
    };
    downloads: Array<{
      label: string;
      href: string;
      /** Where the original is published; empty when this site is the source. */
      type: string;
      fileName: string;
      size: string;
      category: "form" | "participants" | "equipment";
      description: string;
      /** The page of this site where the form can be filled in. */
      fillHref?: string;
    }>;
  };
  gallery: {
    kicker: string;
    title: string;
    items: Array<{ src: string; alt: string; caption: string }>;
  };
  news: {
    kicker: string;
    title: string;
    items: NewsItem[];
    relatedKicker: string;
    relatedTitle: string;
    relatedBody: string;
    relatedItems: RelatedNewsItem[];
  };
  blog: {
    kicker: string;
    title: string;
    body: string;
    emptyLabel: string;
    readMoreLabel: string;
    allPostsLabel: string;
    featuredLabel: string;
    posts: BlogPost[];
  };
  about: {
    kicker: string;
    title: string;
    body: string;
    proof: Array<string>;
  };
  contact: {
    kicker: string;
    title: string;
    addressLabel: string;
    address: string;
    emailLabel: string;
    phoneLabel: string;
    mapLabel: string;
    phones: string[];
    placeName: string;
    plusCode: string;
    mapsUrl: string;
    directionsUrl: string;
    mapEmbedUrl: string;
  };
  footer: {
    copyright: string;
    credit: string;
  };
};

const localFiles = {
  jimex: "/downloads/jimex-1405-registration-form.pdf",
  kimex: "/downloads/kimex-2025-participation-form.pdf",
  participants: "/downloads/kimex-2025-participants-list.pdf",
  equipment: "/downloads/aratta-expo-equipment-list.jpg",
};

const officeMap = {
  plusCode: "8322+PQ5",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=8322%2BPQ5%2C%20Kerman%2C%20Kerman%20Province%2C%20Iran",
  directionsUrl:
    "https://www.google.com/maps/dir/?api=1&destination=8322%2BPQ5%2C%20Kerman%2C%20Kerman%20Province%2C%20Iran",
  embedUrl:
    "https://maps.google.com/maps?hl=fa&q=8322%2BPQ5%2C%20Kerman%2C%20Kerman%20Province%2C%20Iran&z=16&output=embed",
};

/** The page of the 9th KIMEX on the old website. */
const kimex9Page = 
  "https://arattaexpo.ir/%d9%86%d9%87%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%a8%db%8c%d9%86-%d8%a7%d9%84%d9%85%d9%84%d9%84%db%8c-%d9%85%d8%b9%d8%af%d9%86%d8%8c-%d8%b5%d9%86%d8%a7%db%8c%d8%b9/";

const faExhibitions: Exhibition[] = [
  {
    title:
      "دهمین نمایشگاه بین‌المللی معدن، صنایع معدنی، ماشین‌آلات راه‌سازی و تجهیزات وابسته",
    date: "۲۲ تا ۲۵ مهر ۱۴۰۵",
    location: "رفسنجان",
    status: "archived",
    image: "/archive-covers/mining-machinery-archive.webp",
    href: "/fa/news/kimex-10",
    summary:
      "دهمین دورهٔ نمایشگاه معدن کرمان، با ۶۶ شرکت در رفسنجان برگزار شد.",
  },
  {
    title:
      "پنجمین نمایشگاه زنجیره تامین فولاد، مس، انرژی، فلزات آهنی و غیرآهنی و تجهیزات وابسته",
    date: "بهمن ۱۴۰۳",
    location: "کرمان",
    status: "archived",
    image: "/archive-covers/steel-copper-energy-archive.webp",
    href: "https://arattaexpo.ir/%d9%be%d9%86%d8%ac%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%b2%d9%86%d8%ac%db%8c%d8%b1%d9%87-%d8%aa%d8%a7%d9%85%db%8c%d9%86-%d9%81%d9%88%d9%84%d8%a7%d8%af%d8%8c-%d9%85/",
    summary:
      "نمایشگاه تخصصی زنجیره فولاد و مس با تمرکز بر تامین، تجهیزات، انرژی و شبکه‌سازی صنعتی.",
  },
  {
    title: "دومین نمایشگاه نهضت تولید در معدن، صنایع معدنی و زنجیره فولاد و مس",
    date: "۱۹ تا ۲۲ آبان ۱۴۰۳",
    location: "سیرجان",
    status: "archived",
    image: "/archive-covers/mineral-production-archive.webp",
    href: "https://arattaexpo.ir/%d8%af%d9%88%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d9%86%d9%87%d8%b6%d8%aa-%d8%aa%d9%88%d9%84%db%8c%d8%af-%d8%af%d8%b1-%d9%85%d8%b9%d8%af%d9%86%d8%8c-%d8%b5%d9%86%d8%a7/",
    summary:
      "رویداد معدنی سیرجان با حضور فعالان فولاد، مس و صنایع معدنی منطقه.",
  },
];

const enExhibitions: Exhibition[] = [
  {
    title:
      "10th International Exhibition of Mining, Mineral Industries, Road Machinery and Related Equipment",
    date: "October 14-17, 2026",
    location: "Rafsanjan",
    status: "archived",
    image: "/archive-covers/mining-machinery-archive.webp",
    href: "/en/news/kimex-10",
    summary:
      "The 10th Kerman mining exhibition, held in Rafsanjan with 66 companies.",
  },
  {
    title:
      "5th Steel, Copper, Energy, Ferrous and Non-Ferrous Metals Supply Chain Exhibition",
    date: "January 2025",
    location: "Kerman",
    status: "archived",
    image: "/archive-covers/steel-copper-energy-archive.webp",
    href: faExhibitions[1].href,
    summary:
      "Specialized supply-chain event for steel, copper, energy, equipment, and industrial networking.",
  },
  {
    title:
      "2nd Production Movement Exhibition for Mining, Mineral Industries, Steel and Copper",
    date: "November 9-12, 2024",
    location: "Sirjan",
    status: "archived",
    image: "/archive-covers/mineral-production-archive.webp",
    href: faExhibitions[2].href,
    summary:
      "Sirjan mining event connecting steel, copper, mineral-industry operators and regional partners.",
  },
];

const fa: SiteContent = {
  lang: "fa",
  dir: "rtl",
  brand: "شرکت توسعه تجارت اَرَتَ",
  nav: [
    { id: "home", label: "خانه" },
    { id: "about", label: "درباره ما" },
    { id: "exhibitions", label: "نمایشگاه‌ها" },
    { id: "plans", label: "پلان‌ها" },
    { id: "registration", label: "ثبت نام" },
    { id: "forms", label: "فرم‌ها" },
    { id: "equipment", label: "اجاره تجهیزات" },
    { id: "participants", label: "مشارکت‌کنندگان" },
    { id: "news", label: "اخبار" },
    { id: "industry-news", label: "اخبار مرتبط" },
    { id: "blog", label: "مجله اَرَتَ" },
    { id: "gallery", label: "گالری" },
    { id: "contact", label: "تماس" },
  ],
  hero: {
    title: "برگزارکنندهٔ نمایشگاه، سازندهٔ غرفه",
    subtitle:
      "نمایشگاه‌های معدن، فولاد و مس استان کرمان را برگزار می‌کنیم و غرفهٔ شرکت‌ها را طراحی می‌کنیم و می‌سازیم.",
    primary: "ثبت درخواست",
    secondary: "مشاهده نمایشگاه‌ها",
    // What each step of the build is for, not what the camera shows.
    stages: [
      {
        label: "زمین",
        title: "هر غرفه با یک پرسش آغاز می‌شود",
        body: "چه کسی باید این‌جا بایستد و با چه فکری برود؟ نقشه، پیش از هر متر سازه، پاسخ همین پرسش است.",
      },
      {
        label: "آویز",
        title: "اول، آن‌چه دیده نمی‌شود",
        body: "نور، تابلو و پرده همه به سازه‌ای تکیه دارند که پیش از آن‌ها بالا می‌رود. اعتماد هم همین‌طور ساخته می‌شود.",
      },
      {
        label: "کف",
        title: "زیر پای مهمان، همه‌چیز آماده است",
        body: "برق و شبکه از زیر کف می‌گذرد تا روز نمایشگاه، چیزی میان شما و گفت‌وگو نباشد.",
      },
      {
        label: "سازه",
        title: "پایین برای دیدن، بالا برای تصمیم",
        body: "طبقهٔ دوم، راهرو را از میز مذاکره جدا می‌کند. هر گفت‌وگو جای خودش را پیدا می‌کند.",
      },
      {
        label: "دیوار",
        title: "مرز میان شلوغی و تمرکز",
        body: "چوب، شیشه و پنل مات مسیر نگاه را می‌سازند؛ باز به روی رهگذر، آرام برای جلسه.",
      },
      {
        label: "نور",
        title: "نور می‌گوید چه چیزی مهم است",
        body: "چشم، پیش از خواندن هر نوشته، به سوی نور می‌رود. ما نور را جایی می‌گذاریم که محصول شماست.",
      },
      {
        label: "هویت",
        title: "نام شما، پیش از سلام",
        body: "کسی که از آن سوی سالن نگاه می‌کند، باید در یک لحظه بداند که هستید و چرا باید نزدیک شود.",
      },
      {
        label: "میزبانی",
        title: "غرفه آماده است؛ حالا نوبت آدم‌هاست",
        body: "همهٔ این ساختن برای چند دقیقه گفت‌وگوست؛ گفت‌وگویی که می‌تواند آغاز یک همکاری چندساله باشد.",
      },
    ],
    finale: {
      kicker: "یک تیم، از سالن تا غرفه",
      title: "نمایشگاه با ما، غرفه هم با ما",
      body: "سالن را آماده می‌کنیم، غرفهٔ شما را می‌سازیم و تا پایان نمایشگاه کنارتان هستیم.",
    },
    scrollHint: "آرام پایین بروید؛ غرفه ساخته می‌شود",
    metrics: [
      { value: "۱۰۰+", label: "غرفه در SIMEX 2020" },
      { value: "۸۰", label: "شرکت در SICE 2023" },
      { value: "۸٬۰۰۰", label: "مترمربع فضای SIMEX 2020" },
      { value: "۶", label: "کشور مبدأ برندهای حاضر در SIMEX 2020" },
    ],
  },
  exhibitions: {
    kicker: "آرشیو نمایشگاه‌ها",
    title: "رویدادهای تخصصی اَرَتَ",
    note:
      "این دوره‌ها برگزار شده‌اند. تاریخ دوره‌های بعد، پس از اعلام رسمی، در تقویم منتشر می‌شود.",
    items: faExhibitions,
  },
  services: {
    kicker: "خدمات نمایشگاهی",
    title: "برگزاری نمایشگاه و ساخت غرفه، با یک تیم",
    items: [
      {
        title: "برگزاری نمایشگاه",
        body: "طراحی سالن و نقشه غرفه‌ها، زمان‌بندی دوره، هماهنگی با حامیان و برنامه بازدید؛ از اولین جلسه تا روز افتتاح.",
      },
      {
        title: "طراحی و ساخت غرفه",
        body: "از طرح اولیه تا سازه، کف، نور و هویت بصری؛ غرفه‌ای که اندازه، بودجه و هدف حضور شما را می‌شناسد و پیش از افتتاح تحویل می‌شود.",
      },
      {
        title: "ثبت نام و فرم‌های رسمی",
        body: "فرم رسمی شرکت در نمایشگاه، فهرست مشارکت‌کنندگان و یک مسیر ساده برای درخواست غرفه و پیگیری با کارشناس فروش.",
      },
      {
        title: "اجاره تجهیزات و پشتیبانی اجرا",
        body: "مبلمان، نمایشگر، برق و پذیرایی غرفه؛ نیازسنجی، تحویل در روزهای غرفه‌سازی و جمع‌آوری پس از پایان نمایشگاه.",
      },
      {
        title: "رسانه، اخبار و گالری",
        body: "خبر و گزارش تصویری هر دوره، گالری عکس و معرفی نمایشگاه در رسانه‌های تخصصی معدن و صنعت.",
      },
    ],
  },
  registration: {
    kicker: "ثبت‌نام",
    title: "حضور در نمایشگاه را آغاز کنید",
    body:
      "فرم رسمی را دانلود کنید یا درخواست غرفه را در سه قدم بسازید. درخواست به دفتر اَرَتَ می‌رسد و کارشناس فروش برای متراژ، جانمایی و قرارداد تماس می‌گیرد.",
    formTitle: "درخواست غرفه در سه قدم",
    fields: {
      name: "نام و نام خانوادگی",
      company: "نام شرکت",
      email: "ایمیل کاری",
      phone: "شماره تماس",
      interest: "موضوع درخواست",
      message: "شرح درخواست",
      submit: "ساخت پیش‌نویس ایمیل",
      success: "درخواست باز کردن برنامه ایمیل انجام شد. اگر باز نشد، متن درخواست را کپی کنید و به info@arattaexpo.ir بفرستید. پیامی خودکار ارسال نشده است.",
      error: "نام، شماره تماس یا ایمیل درست و شرح درخواست را وارد کنید.",
      honeypot: "این فیلد را خالی بگذارید",
    },
    downloads: [
      {
        label: "فرم ثبت‌نام جیمکس ۱۴۰۵ (جیرفت)",
        href: localFiles.jimex,
        type: "PDF",
        fileName: "jimex-1405-registration-form.pdf",
        size: "1.3 MB",
        category: "form",
        description:
          "فرم رسمی ثبت‌نام دومین نمایشگاه معدن جنوب استان کرمان، ۱۷ تا ۱۹ بهمن ۱۴۰۵، همراه با نرخ‌ها و شرایط. می‌توانید آن را در سایت پر کنید.",
        fillHref: "/fa/registration-form",
      },
      {
        label: "فرم شرکت در نمایشگاه KIMEX 2025",
        href: localFiles.kimex,
        type: "PDF",
        fileName: "kimex-2025-participation-form.pdf",
        size: "1.0 MB",
        category: "form",
        description:
          "فرم رسمی شرکت در نمایشگاه KIMEX 2025، آماده دانلود مستقیم از نسخه محلی سایت.",
      },
      {
        label: "فهرست مشارکت‌کنندگان KIMEX 2025",
        href: localFiles.participants,
        type: "PDF",
        fileName: "kimex-2025-participants-list.pdf",
        size: "1.8 MB",
        category: "participants",
        description:
          "فهرست رسمی مشارکت‌کنندگان منتشرشده برای KIMEX 2025 با وضعیت آرشیوی.",
      },
      {
        label: "لیست تجهیزات نمایشگاه",
        href: localFiles.equipment,
        type: "JPG",
        fileName: "aratta-expo-equipment-list.jpg",
        size: "407 KB",
        category: "equipment",
        description:
          "تصویر رسمی لیست تجهیزات برای بررسی نیازهای اجرایی غرفه و هماهنگی اجاره.",
      },
    ],
  },
  gallery: {
    kicker: "گالری",
    title: "نمایشگاه از نزدیک",
    items: [
      { src: "/gallery/simex-2019-01.jpg", alt: "نمایشگاه سیمکس ۲۰۱۹", caption: "سیمکس ۲۰۱۹" },
      { src: "/gallery/expo-floor-01.jpg", alt: "سالن نمایشگاه", caption: "کف نمایشگاه" },
      { src: "/gallery/simex-2019-02.jpg", alt: "بازدیدکنندگان نمایشگاه", caption: "تعامل صنعتی" },
      { src: "/gallery/expo-floor-02.jpg", alt: "غرفه‌های نمایشگاهی", caption: "مسیر بازدید" },
      { src: "/gallery/simex-2020-01.jpg", alt: "نمایشگاه سیمکس ۲۰۲۰", caption: "سیمکس ۲۰۲۰" },
      { src: "/gallery/simex-2020-02.jpg", alt: "نشست نمایشگاهی", caption: "شبکه‌سازی" },
      { src: "/gallery/archive-03.jpg", alt: "آرشیو نمایشگاه اَرَتَ", caption: "آرشیو رویداد" },
      { src: "/gallery/archive-04.jpg", alt: "نمای سالن و بازدیدکنندگان", caption: "بازدید تخصصی" },
      { src: "/gallery/archive-05.jpg", alt: "تصویر نمایشگاه صنعتی", caption: "صنعت و معدن" },
      { src: "/gallery/archive-06.jpg", alt: "گزارش تصویری نمایشگاه", caption: "گزارش تصویری" },
    ],
  },
  news: {
    kicker: "اتاق خبر",
    title: "تازه‌ترین خبرهای اَرَتَ",
    items: [
      {
        date: "۲۲ اردیبهشت ۱۴۰۴",
        title: "نهمین نمایشگاه بین‌المللی معدن، صنایع معدنی و ماشین‌آلات وابسته",
        body: "اطلاعیه و مدارک منتشرشده برای رویداد کرمان، همراه با یادداشت تعلیق موقت نمایشگاه‌های تجاری در زمان انتشار.",
        href: kimex9Page,
      },
      {
        date: "۲۵ آذر ۱۴۰۳",
        title: "پنجمین نمایشگاه زنجیره تامین فولاد، مس، انرژی و تجهیزات وابسته",
        body: "اطلاعیه رسمی پنجمین دوره نمایشگاه زنجیره تأمین فولاد، مس و انرژی در کرمان، همراه با فرم ثبت‌نام.",
        href: "https://arattaexpo.ir/%d9%be%d9%86%d8%ac%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%b2%d9%86%d8%ac%db%8c%d8%b1%d9%87-%d8%aa%d8%a7%d9%85%db%8c%d9%86-%d9%81%d9%88%d9%84%d8%a7%d8%af%d8%8c-%d9%85/",
      },
      {
        date: "۱۵ شهریور ۱۴۰۳",
        title: "دومین نمایشگاه نهضت تولید در معدن و زنجیره فولاد و مس",
        body: "سیرجان میزبان فعالان معدنی، فولاد، مس و شرکت‌های صنعتی منطقه بود.",
        href: "https://arattaexpo.ir/%d8%af%d9%88%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d9%86%d9%87%d8%b6%d8%aa-%d8%aa%d9%88%d9%84%db%8c%d8%af-%d8%af%d8%b1-%d9%85%d8%b9%d8%af%d9%86%d8%8c-%d8%b5%d9%86%d8%a7/",
      },
      {
        date: "۱۷ دی ۱۴۰۲",
        title: "هشتمین نمایشگاه بین‌المللی معدن و تجهیزات وابسته کرمان",
        body: "گزارش رویداد تخصصی معدن، ماشین‌آلات، راه‌سازی و تجهیزات وابسته در کرمان.",
        href: "https://arattaexpo.ir/%d9%87%d8%b4%d8%aa%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%a8%db%8c%d9%86-%d8%a7%d9%84%d9%85%d9%84%d9%84%db%8c-%d9%85%d8%b9%d8%af%d9%86%d8%8c-%d8%b5%d9%86%d8%a7%db%8c/",
      },
      {
        date: "۱ مهر ۱۳۹۹",
        title: "ویدئو - بازدید و گفتگوی نمایشگاهی",
        body: "گفتگو و گزارش ویدئویی از فضای نمایشگاه و فعالان صنعتی حاضر در رویداد.",
        href: "https://arattaexpo.ir/video-%d8%b5%d8%ad%d8%a8%d8%aa-%d9%87%d8%a7%db%8c-%d9%85%d9%87%d9%86%d8%af%d8%b3-%d8%a7%db%8c%d9%85%d8%a7%d9%86-%d8%b9%d8%aa%db%8c%d9%82%db%8c-%d9%85%d8%af%db%8c%d8%b1-%d9%85%d8%ac%d8%aa%d9%85%d8%b9/",
      },
    ],
    relatedKicker: "اخبار صنعت",
    relatedTitle: "معدن، فولاد، مس و زنجیرهٔ تأمین",
    relatedBody:
      "گزارش، گفت‌وگو و مطالب آموزشی؛ هر مطلب با تاریخ، حوزه و لینک منبع.",
    relatedItems: [
      {
        date: "۱۴ دی ۱۴۰۲",
        title: "پایان چهارمین نمایشگاه زنجیره تامین فولاد، مس، انرژی و تجهیزات وابسته",
        body:
          "چهارمین دوره نمایشگاه زنجیره تأمین فولاد و مس (SICE 2023) با حضور ۸۰ شرکت بومی و غیربومی در کرمان به کار خود پایان داد.",
        href: "https://arattaexpo.ir/%d9%be%d8%a7%db%8c%d8%a7%d9%86-%da%86%d9%87%d8%a7%d8%b1%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%b2%d9%86%d8%ac%db%8c%d8%b1%d9%87-%d8%aa%d8%a7%d9%85%db%8c%d9%86-%d9%81/",
        source: "arattaexpo.ir",
        sector: "فولاد، مس و انرژی",
        image: "/official-archive/steel-supply-news-2024.jpg",
      },
      {
        date: "۱۷ دی ۱۴۰۲",
        title: "کارگاه آموزشی راهبردهای نوآورانه در بازاریابی و فروش",
        body:
          "کارگاهی برای غرفه‌داران و مدیران فروش درباره تبلیغات هدفمند، فروش نمایشگاهی و ارتباط مؤثر با مخاطبان صنعتی.",
        href: "https://arattaexpo.ir/%da%a9%d8%a7%d8%b1%da%af%d8%a7%d9%87-%d8%a2%d9%85%d9%88%d8%b2%d8%b4%db%8c-%d8%b1%d8%a7%d9%87-%d8%a8%d8%b1%d8%af%d9%87%d8%a7%db%8c-%d9%86%d9%88%d8%a2%d9%88%d8%b1%d8%a7%d9%86%d9%87-%d8%af%d8%b1-%d8%a8/",
        source: "arattaexpo.ir",
        sector: "بازاریابی نمایشگاهی",
        image: "/gallery/archive-05.jpg",
      },
      {
        date: "۱ مهر ۱۳۹۹",
        title: "گفتگو و محتوای ویدئویی از فضای نمایشگاهی",
        body:
          "گفت‌وگوی ویدئویی با فعالان صنعتی حاضر در نمایشگاه و گزارشی کوتاه از فضای غرفه‌ها و بازدیدها.",
        href: "https://arattaexpo.ir/video-%d8%b5%d8%ad%d8%a8%d8%aa-%d9%87%d8%a7%db%8c-%d9%85%d9%87%d9%86%d8%af%d8%b3-%d8%a7%db%8c%d9%85%d8%a7%d9%86-%d8%b9%d8%aa%db%8c%d9%82%db%8c-%d9%85%d8%af%db%8c%d8%b1-%d9%85%d8%ac%d8%aa%d9%85%d8%b9/",
        source: "arattaexpo.ir",
        sector: "رسانه و گزارش تصویری",
        image: "/gallery/archive-06.jpg",
      },
    ],
  },
  blog: {
    kicker: "مجله اَرَتَ",
    title: "راهنمای عملی نمایشگاه",
    body:
      "مقاله‌های کوتاه و کاربردی برای برگزارکنندگان، غرفه‌داران و تیم‌های اجرایی؛ از برنامه‌ریزی سالن تا تحویل تجهیزات.",
    emptyLabel: "هنوز مقاله منتشرشده‌ای وجود ندارد.",
    readMoreLabel: "مطالعه مقاله",
    allPostsLabel: "مشاهده همه مقاله‌ها",
    featuredLabel: "پیشنهاد سردبیر",
    posts: [
      {
        slug: "exhibition-booth-readiness-checklist",
        status: "published",
        featured: true,
        title: "چک‌لیست آماده‌سازی غرفه پیش از باز شدن درهای نمایشگاه",
        excerpt:
          "یک مسیر روشن برای کنترل سازه، برق، تجهیزات، مدارک و مسئول تحویل؛ پیش از آن‌که بازدیدکنندگان وارد سالن شوند.",
        body: [
          "آماده بودن غرفه فقط به پایان ساخت سازه محدود نمی‌شود. مسئول سالن باید بتواند در یک نگاه وضعیت برق، نور، تجهیزات درخواستی، علائم ایمنی و دسترسی غرفه‌دار را بررسی کند.",
          "کنترل را از موارد ثابت آغاز کنید: شماره غرفه، ابعاد نهایی، محل در و ستون، مسیر عبور و ظرفیت برق. هر مغایرت باید همان لحظه ثبت شود تا به یک پیام شفاهی گم‌شدنی تبدیل نشود.",
          "در مرحله تجهیزات، تعداد تحویل‌شده را با درخواست مقایسه کنید. اگر هشت صندلی ثبت شده اما هفت عدد در محل وجود دارد، کسری باید با وضعیت هشدار، مسئول پیگیری و زمان اقدام بعدی مشخص شود.",
          "پیش از تحویل غرفه، وضعیت مالی و استثناهای تاییدشده را نیز بررسی کنید. دسترسی نباید فقط بر اساس حافظه افراد یا پیام‌های پراکنده انجام شود.",
          "در پایان، یک بازبینی کوتاه با نام مسئول، ساعت کنترل و عکس مرجع ثبت کنید. این سابقه در زمان جمع‌آوری تجهیزات و حل اختلاف‌ها بسیار ارزشمند است.",
        ],
        category: "راهنمای اجرا",
        publishedAt: "۲۴ تیر ۱۴۰۵",
        readTime: "۷ دقیقه",
        author: "تیم عملیات اَرَتَ",
        coverImage: "/hero-v6/desktop/stage-06.webp",
        coverAlt: "غرفه نمایشگاهی تکمیل‌شده و آماده بهره‌برداری",
        seoTitle: "چک‌لیست آماده‌سازی غرفه نمایشگاهی | مجله اَرَتَ",
        seoDescription:
          "چک‌لیست عملی کنترل سازه، تجهیزات، برق، تحویل و وضعیت مالی غرفه پیش از آغاز نمایشگاه.",
      },
      {
        slug: "equipment-logistics-without-shortages",
        status: "published",
        featured: true,
        title: "چطور تجهیزات نمایشگاه را بدون کسری و دوباره‌کاری مدیریت کنیم؟",
        excerpt:
          "از موجودی اکسل تا تخصیص غرفه، تحویل و جمع‌آوری؛ روشی ساده برای اینکه صندلی، تلویزیون و تجهیزات در مسیر گم نشوند.",
        body: [
          "موجودی نمایشگاه باید یک منبع واحد و قابل اعتماد داشته باشد. نام تجهیز، مدل، اندازه، تعداد کل، تعداد تخصیص‌یافته و تعداد باقی‌مانده حداقل اطلاعات لازم هستند.",
          "هر تجهیز را با یک نام و کد ثابت ثبت کنید. تلویزیون ۳۵ اینچ و ۵۵ اینچ دو قلم مستقل‌اند و نباید فقط با عنوان عمومی تلویزیون گزارش شوند.",
          "زمان تخصیص، سامانه باید بلافاصله موجودی باقی‌مانده را محاسبه کند. اگر درخواست جدید از ظرفیت واقعی عبور می‌کند، هشدار باید پیش از وعده دادن به غرفه‌دار نمایش داده شود.",
          "تحویل و جمع‌آوری دو رویداد جدا هستند. تعداد جمع‌آوری‌شده را مستقل ثبت کنید تا کسری، خرابی یا جابه‌جایی به غرفه دیگر قابل پیگیری باشد.",
          "در پایان هر شیفت، اقلام دارای کسری، اقلام آماده تحویل و اقلام جمع‌آوری‌نشده را در یک صف اقدام کوتاه به تیم بعدی تحویل دهید.",
        ],
        category: "تجهیزات و لجستیک",
        publishedAt: "۱۹ تیر ۱۴۰۵",
        readTime: "۶ دقیقه",
        author: "تیم لجستیک اَرَتَ",
        coverImage: "/gallery/expo-floor-02.jpg",
        coverAlt: "مسیر غرفه‌ها و تجهیزات در سالن نمایشگاه",
        seoTitle: "مدیریت تجهیزات و موجودی نمایشگاه | مجله اَرَتَ",
        seoDescription:
          "راهنمای عملی کنترل موجودی، تخصیص، تحویل و جمع‌آوری تجهیزات غرفه‌های نمایشگاهی.",
      },
      {
        slug: "from-lead-to-booth-handover",
        status: "published",
        featured: false,
        title: "از اولین تماس تا تحویل غرفه؛ یک مسیر واحد برای فروش و عملیات",
        excerpt:
          "چگونه سرنخ، مذاکره، قرارداد، پرداخت و تحویل غرفه را به یک جریان قابل پیگیری تبدیل کنیم.",
        body: [
          "فرآیند نمایشگاه ماه‌ها پیش از ساخت سالن آغاز می‌شود. هر شرکت بالقوه باید با مسئول پیگیری، مرحله فروش، آخرین تماس و اقدام بعدی مشخص ثبت شود.",
          "پس از توافق اولیه، اطلاعات تجاری باید به عملیات متصل شود: متراژ غرفه، سالن، تجهیزات درخواستی، مبلغ قرارداد و برنامه پرداخت.",
          "پرداخت ناقص معمولاً مانع تحویل غرفه است، اما استثناها باید با دلیل مکتوب و تایید مسئول مجاز ثبت شوند. استثنای شفاهی قابل اتکا نیست.",
          "وقتی فروش و عملیات از یک پرونده مشترک استفاده کنند، تیم سالن می‌داند چه چیزی وعده داده شده و تیم مالی می‌بیند تحویل در چه مرحله‌ای قرار دارد.",
          "پس از نمایشگاه نیز همان پرونده برای جمع‌آوری تجهیزات، ثبت رضایت، پیگیری فرصت بعدی و برنامه‌ریزی رویداد آینده استفاده می‌شود.",
        ],
        category: "فروش و CRM",
        publishedAt: "۱۴ تیر ۱۴۰۵",
        readTime: "۵ دقیقه",
        author: "تیم تجاری اَرَتَ",
        coverImage: "/gallery/simex-2020-01.jpg",
        coverAlt: "گفت‌وگوی تجاری در فضای نمایشگاهی",
        seoTitle: "مسیر فروش تا تحویل غرفه نمایشگاهی | مجله اَرَتَ",
        seoDescription:
          "راهنمای اتصال سرنخ، مذاکره، پرداخت، تخصیص و تحویل غرفه در یک جریان کاری نمایشگاهی.",
      },
    ],
  },
  about: {
    kicker: "درباره اَرَتَ",
    title: "نمایشگاه برگزار می‌کنیم و غرفه می‌سازیم",
    body:
      "شرکت توسعه تجارت اَرَتَ دو کار را با یک تیم انجام می‌دهد: برگزاری نمایشگاه‌های تخصصی معدن، فولاد، مس و زنجیرهٔ تأمین، و طراحی و ساخت غرفهٔ شرکت‌هایی که در آن‌ها حاضر می‌شوند.",
    proof: ["معدن و صنایع معدنی", "فولاد و مس", "ماشین‌آلات و تجهیزات", "رسانه و مشارکت"],
  },
  contact: {
    kicker: "تماس",
    title: "تماس با دفتر کرمان",
    addressLabel: "آدرس دفتر",
    address: "کرمان، بلوار جهاد، نبش کوچه ۴۳، ساختمان بانک پارسیان",
    emailLabel: "ایمیل",
    phoneLabel: "تلفن",
    mapLabel: "محدوده دفتر کرمان",
    phones: ["034-91305910"],
    placeName: "شرکت توسعه تجارت اَرَتَ",
    plusCode: officeMap.plusCode,
    mapsUrl: officeMap.mapsUrl,
    directionsUrl: officeMap.directionsUrl,
    mapEmbedUrl: officeMap.embedUrl,
  },
  footer: {
    copyright: "کلیه محتوای این وبسایت متعلق به شرکت توسعه تجارت اَرَتَ است.",
    credit: "Aratta Expo — Exhibition, Trade Fair & Event",
  },
};

const en: SiteContent = {
  lang: "en",
  dir: "ltr",
  brand: "Aratta Expo",
  nav: [
    { id: "home", label: "Home" },
    { id: "about", label: "About" },
    { id: "exhibitions", label: "Exhibitions" },
    { id: "plans", label: "Plans" },
    { id: "registration", label: "Registration" },
    { id: "forms", label: "Forms" },
    { id: "equipment", label: "Equipment" },
    { id: "participants", label: "Participants" },
    { id: "news", label: "News" },
    { id: "industry-news", label: "Related News" },
    { id: "blog", label: "Blog" },
    { id: "gallery", label: "Gallery" },
    { id: "contact", label: "Contact" },
  ],
  hero: {
    title: "We run exhibitions. We build stands.",
    subtitle:
      "We hold the mining, steel and copper exhibitions of Kerman Province, and we design and build the stands companies meet their market on.",
    primary: "Register Interest",
    secondary: "View Exhibitions",
    // What each step of the build is for, not what the camera shows.
    stages: [
      {
        label: "Plot",
        title: "Every stand starts with a question",
        body: "Who should stop here, and what should they leave thinking? The plan answers that before a single metre is built.",
      },
      {
        label: "Rigging",
        title: "First, the part nobody sees",
        body: "Light, signs and screens all hang from a frame that goes up before them. Trust is built the same way.",
      },
      {
        label: "Floor",
        title: "Everything is ready underfoot",
        body: "Power and data run beneath the floor, so on show day nothing comes between you and the conversation.",
      },
      {
        label: "Structure",
        title: "Look below, decide above",
        body: "The upper floor separates the aisle from the negotiating table. Every conversation finds its own place.",
      },
      {
        label: "Walls",
        title: "Between the crowd and the quiet",
        body: "Timber, glass and matt panels guide the eye: open to the passer-by, calm for the meeting.",
      },
      {
        label: "Light",
        title: "Light says what matters",
        body: "The eye goes to light before it reads a word. We put it where your product is.",
      },
      {
        label: "Brand",
        title: "Your name, before hello",
        body: "Someone looking from across the hall should know in a moment who you are and why to come closer.",
      },
      {
        label: "Hosting",
        title: "The stand is ready. Now it is about people",
        body: "All of this is built for a few minutes of conversation, the kind that can start years of working together.",
      },
    ],
    finale: {
      kicker: "One team, from hall to stand",
      title: "Your exhibition and your stand, with us",
      body: "We prepare the hall, build your stand and stay beside you until the exhibition closes.",
    },
    scrollHint: "Scroll slowly and watch it take shape",
    metrics: [
      { value: "100+", label: "booths at SIMEX 2020" },
      { value: "80", label: "companies at SICE 2023" },
      { value: "8,000", label: "square metres at SIMEX 2020" },
      { value: "6", label: "countries of origin for SIMEX 2020 brands" },
    ],
  },
  exhibitions: {
    kicker: "Exhibition archive",
    title: "Aratta's specialized events",
    note:
      "These editions have been held. Dates for the next ones appear in the calendar once they are officially announced.",
    items: enExhibitions,
  },
  services: {
    kicker: "Exhibition Services",
    title: "Exhibitions and stands, from one team",
    items: [
      {
        title: "Running exhibitions",
        body: "Hall design and booth plans, the edition timetable, sponsor coordination and the visitor programme, from the first meeting to opening day.",
      },
      {
        title: "Stand design and building",
        body: "From the first sketch to structure, floor, light and branding: a stand that fits your size, your budget and your reason for coming, handed over before the doors open.",
      },
      {
        title: "Registration and official forms",
        body: "The official participation form, participant lists and a simple way to request a booth and follow up with a sales specialist.",
      },
      {
        title: "Equipment rental and show support",
        body: "Furniture, screens, power and hospitality for your booth: needs assessment, delivery during build-up and collection after the show.",
      },
      {
        title: "Media, news, and gallery",
        body: "News and photo reports for every edition, a photo gallery, and coverage in specialist mining and industry media.",
      },
    ],
  },
  registration: {
    kicker: "Registration",
    title: "Start your exhibition inquiry",
    body:
      "Download the official form or build a booth request in three steps. It reaches the Aratta office, and a sales specialist contacts you about area, placement and contract.",
    formTitle: "Booth request in three steps",
    fields: {
      name: "Full name",
      company: "Company",
      email: "Work email",
      phone: "Phone",
      interest: "Inquiry topic",
      message: "Request details",
      submit: "Create email draft",
      success: "Your email app was requested. If it did not open, copy the inquiry and email info@arattaexpo.ir. No message has been sent automatically.",
      error: "Enter your name, a valid phone number or email, and what you need.",
      honeypot: "Leave this field empty",
    },
    downloads: [
      {
        label: "JIMEX 1405 registration form (Jiroft)",
        href: localFiles.jimex,
        type: "PDF",
        fileName: "jimex-1405-registration-form.pdf",
        size: "1.3 MB",
        category: "form",
        description:
          "Official registration form of the 2nd southern Kerman mining exhibition, 6–8 February 2027, with rates and terms (in Persian). You can fill it in on this site.",
        fillHref: "/en/registration-form",
      },
      {
        label: "KIMEX 2025 participation form",
        href: localFiles.kimex,
        type: "PDF",
        fileName: "kimex-2025-participation-form.pdf",
        size: "1.0 MB",
        category: "form",
        description:
          "Official KIMEX 2025 participation form, available as a direct download.",
      },
      {
        label: "KIMEX 2025 participant list",
        href: localFiles.participants,
        type: "PDF",
        fileName: "kimex-2025-participants-list.pdf",
        size: "1.8 MB",
        category: "participants",
        description:
          "Published KIMEX 2025 participant list, shown with archive context.",
      },
      {
        label: "Exhibition equipment list",
        href: localFiles.equipment,
        type: "JPG",
        fileName: "aratta-expo-equipment-list.jpg",
        size: "407 KB",
        category: "equipment",
        description:
          "Official equipment list image for booth requirements and rental coordination.",
      },
    ],
  },
  gallery: {
    kicker: "Gallery",
    title: "From the exhibition floor",
    items: [
      { src: "/gallery/simex-2019-01.jpg", alt: "SIMEX 2019 exhibition", caption: "SIMEX 2019" },
      { src: "/gallery/expo-floor-01.jpg", alt: "Exhibition hall", caption: "Exhibition floor" },
      { src: "/gallery/simex-2019-02.jpg", alt: "Exhibition visitors", caption: "Industrial meetings" },
      { src: "/gallery/expo-floor-02.jpg", alt: "Exhibition booths", caption: "Visitor route" },
      { src: "/gallery/simex-2020-01.jpg", alt: "SIMEX 2020 exhibition", caption: "SIMEX 2020" },
      { src: "/gallery/simex-2020-02.jpg", alt: "Exhibition session", caption: "Networking" },
      { src: "/gallery/archive-03.jpg", alt: "Aratta exhibition archive", caption: "Event archive" },
      { src: "/gallery/archive-04.jpg", alt: "Hall and exhibition visitors", caption: "Trade visitors" },
      { src: "/gallery/archive-05.jpg", alt: "Industrial exhibition photo", caption: "Industry floor" },
      { src: "/gallery/archive-06.jpg", alt: "Exhibition photo report", caption: "Photo report" },
    ],
  },
  news: {
    kicker: "Newsroom",
    title: "Latest news from Aratta",
    items: [
      {
        date: "May 12, 2025",
        title: "9th international mining, mineral industries, and machinery exhibition",
        body: "Published notice and participation documents for the Kerman event, including the temporary trade-event suspension announced at the time.",
        href: enExhibitions[0].href,
      },
      {
        date: "December 15, 2024",
        title: "5th steel, copper, energy, and equipment supply chain exhibition",
        body: "Official notice for the 5th steel, copper and energy supply-chain exhibition in Kerman, with the registration form.",
        href: "https://arattaexpo.ir/%d9%be%d9%86%d8%ac%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%b2%d9%86%d8%ac%db%8c%d8%b1%d9%87-%d8%aa%d8%a7%d9%85%db%8c%d9%86-%d9%81%d9%88%d9%84%d8%a7%d8%af%d8%8c-%d9%85/",
      },
      {
        date: "September 5, 2024",
        title: "2nd production movement exhibition for mining, steel, and copper",
        body: "Sirjan hosted mining, steel, copper, and regional industrial operators.",
        href: "https://arattaexpo.ir/%d8%af%d9%88%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d9%86%d9%87%d8%b6%d8%aa-%d8%aa%d9%88%d9%84%db%8c%d8%af-%d8%af%d8%b1-%d9%85%d8%b9%d8%af%d9%86%d8%8c-%d8%b5%d9%86%d8%a7/",
      },
      {
        date: "January 7, 2024",
        title: "8th international exhibition of mining and related equipment in Kerman",
        body: "A specialized mining, road machinery, and related equipment event in Kerman.",
        href: "https://arattaexpo.ir/%d9%87%d8%b4%d8%aa%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%a8%db%8c%d9%86-%d8%a7%d9%84%d9%85%d9%84%d9%84%db%8c-%d9%85%d8%b9%d8%af%d9%86%d8%8c-%d8%b5%d9%86%d8%a7%db%8c/",
      },
      {
        date: "September 22, 2020",
        title: "Video - exhibition visit and interview",
        body: "Video interview and field coverage featuring industrial leaders and the exhibition environment.",
        href: "https://arattaexpo.ir/video-%d8%b5%d8%ad%d8%a8%d8%aa-%d9%87%d8%a7%db%8c-%d9%85%d9%87%d9%86%d8%af%d8%b3-%d8%a7%db%8c%d9%85%d8%a7%d9%86-%d8%b9%d8%aa%db%8c%d9%82%db%8c-%d9%85%d8%af%db%8c%d8%b1-%d9%85%d8%ac%d8%aa%d9%85%d8%b9/",
      },
    ],
    relatedKicker: "Industry news",
    relatedTitle: "Mining, steel, copper and supply chain",
    relatedBody:
      "Reports, interviews and practical insight, each with its date, sector and source link.",
    relatedItems: [
      {
        date: "January 4, 2024",
        title: "4th steel, copper, energy, and equipment supply-chain exhibition concluded",
        body:
          "The 4th steel and copper supply-chain exhibition (SICE 2023) closed in Kerman after hosting 80 companies from across the country.",
        href: "https://arattaexpo.ir/%d9%be%d8%a7%db%8c%d8%a7%d9%86-%da%86%d9%87%d8%a7%d8%b1%d9%85%db%8c%d9%86-%d9%86%d9%85%d8%a7%db%8c%d8%b4%da%af%d8%a7%d9%87-%d8%b2%d9%86%d8%ac%db%8c%d8%b1%d9%87-%d8%aa%d8%a7%d9%85%db%8c%d9%86-%d9%81/",
        source: "arattaexpo.ir",
        sector: "Steel, copper, and energy",
        image: "/official-archive/steel-supply-news-2024.jpg",
      },
      {
        date: "January 7, 2024",
        title: "Training workshop on innovative marketing and sales strategies",
        body:
          "A workshop for exhibitors and sales managers on targeted advertising, trade-show selling and reaching industrial buyers.",
        href: "https://arattaexpo.ir/%da%a9%d8%a7%d8%b1%da%af%d8%a7%d9%87-%d8%a2%d9%85%d9%88%d8%b2%d8%b4%db%8c-%d8%b1%d8%a7%d9%87-%d8%a8%d8%b1%d8%af%d9%87%d8%a7%db%8c-%d9%86%d9%88%d8%a2%d9%88%d8%b1%d8%a7%d9%86%d9%87-%d8%af%d8%b1-%d8%a8/",
        source: "arattaexpo.ir",
        sector: "Exhibition marketing",
        image: "/gallery/archive-05.jpg",
      },
      {
        date: "September 22, 2020",
        title: "Exhibition interview and video media archive",
        body:
          "Video interviews with industry leaders at the exhibition and a short report from the booths and visits.",
        href: "https://arattaexpo.ir/video-%d8%b5%d8%ad%d8%a8%d8%aa-%d9%87%d8%a7%db%8c-%d9%85%d9%87%d9%86%d8%af%d8%b3-%d8%a7%db%8c%d9%85%d8%a7%d9%86-%d8%b9%d8%aa%db%8c%d9%82%db%8c-%d9%85%d8%af%db%8c%d8%b1-%d9%85%d8%ac%d8%aa%d9%85%d8%b9/",
        source: "arattaexpo.ir",
        sector: "Media and photo reports",
        image: "/gallery/archive-06.jpg",
      },
    ],
  },
  blog: {
    kicker: "Aratta Journal",
    title: "A practical guide to exhibitions",
    body:
      "Short, practical articles for organizers, exhibitors and operations teams, from hall planning to equipment handover.",
    emptyLabel: "No articles have been published yet.",
    readMoreLabel: "Read article",
    allPostsLabel: "View all articles",
    featuredLabel: "Editor’s pick",
    posts: [
      {
        slug: "exhibition-booth-readiness-checklist",
        status: "published",
        featured: true,
        title: "The booth-readiness checklist before exhibition doors open",
        excerpt:
          "A clear control path for structure, power, equipment, documents, and handover ownership before visitors enter the hall.",
        body: [
          "A booth is not ready simply because construction has finished. The hall lead must be able to verify power, lighting, requested equipment, safety signs, and exhibitor access in one short review.",
          "Begin with fixed facts: booth number, final dimensions, doors and columns, circulation clearance, and electrical capacity. Record every mismatch immediately so it does not disappear into a verbal message.",
          "For equipment, compare the delivered count with the request. If eight chairs were assigned but only seven are present, record the shortage, owner, and next action as a visible exception.",
          "Before handover, review payment status and any approved exception. Access decisions should never depend on individual memory or scattered messages.",
          "Close the check with the responsible person, inspection time, and a reference photo. That record becomes valuable during collection and dispute resolution.",
        ],
        category: "Field operations",
        publishedAt: "July 15, 2026",
        readTime: "7 min read",
        author: "Aratta Operations Team",
        coverImage: "/hero-v6/desktop/stage-06.webp",
        coverAlt: "Completed exhibition booth ready for operation",
        seoTitle: "Exhibition booth readiness checklist | Aratta Journal",
        seoDescription:
          "A practical checklist for booth structure, equipment, power, handover, and payment controls before an exhibition opens.",
      },
      {
        slug: "equipment-logistics-without-shortages",
        status: "published",
        featured: true,
        title: "How to manage exhibition equipment without shortages or rework",
        excerpt:
          "From spreadsheet inventory to booth allocation, delivery, and collection—a simple system for keeping every item accountable.",
        body: [
          "Exhibition inventory needs one reliable source of truth. Item name, model, size, total quantity, allocated quantity, and remaining quantity are the minimum useful fields.",
          "Use a stable name and code for every material. A 35-inch television and a 55-inch television are separate items and should never be reported under one generic television label.",
          "When an item is assigned, remaining stock should update immediately. If a new request exceeds real capacity, the warning must appear before a promise is made to the exhibitor.",
          "Delivery and collection are separate events. Record the collected count independently so shortages, damage, and transfers between booths remain traceable.",
          "At the end of every shift, hand over a short action queue covering shortages, items ready for delivery, and equipment still waiting for collection.",
        ],
        category: "Equipment and logistics",
        publishedAt: "July 10, 2026",
        readTime: "6 min read",
        author: "Aratta Logistics Team",
        coverImage: "/gallery/expo-floor-02.jpg",
        coverAlt: "Booth and equipment routes inside an exhibition hall",
        seoTitle: "Exhibition equipment and inventory management | Aratta Journal",
        seoDescription:
          "A practical guide to inventory, allocation, delivery, and collection for exhibition booth equipment.",
      },
      {
        slug: "from-lead-to-booth-handover",
        status: "published",
        featured: false,
        title: "From first lead to booth handover: one commercial and operations path",
        excerpt:
          "Connect leads, negotiations, contracts, payments, and booth handover in one traceable exhibition workflow.",
        body: [
          "Exhibition delivery starts months before hall construction. Every prospective company needs an owner, sales stage, latest contact, and clear next action.",
          "After initial agreement, commercial details must connect to operations: booth area, hall, requested equipment, contract value, and payment plan.",
          "An unpaid balance normally blocks handover, while exceptions require a written reason and approval from an authorized manager. Verbal exceptions are not auditable.",
          "When sales and operations share one account record, the hall team knows what was promised and finance can see how far delivery has progressed.",
          "After the exhibition, the same record supports equipment collection, satisfaction follow-up, the next opportunity, and planning for future events.",
        ],
        category: "Sales and CRM",
        publishedAt: "July 5, 2026",
        readTime: "5 min read",
        author: "Aratta Commercial Team",
        coverImage: "/gallery/simex-2020-01.jpg",
        coverAlt: "Commercial conversation on the exhibition floor",
        seoTitle: "From exhibition lead to booth handover | Aratta Journal",
        seoDescription:
          "A guide to connecting leads, negotiations, payments, booth allocation, and operational handover.",
      },
    ],
  },
  about: {
    kicker: "About Aratta",
    title: "We run exhibitions and we build stands",
    body:
      "Aratta Trade Development Company does two jobs with one team: it runs specialist exhibitions for mining, steel, copper and their supply chains, and it designs and builds the stands of the companies that take part.",
    proof: ["Mining industries", "Steel and copper", "Machinery and equipment", "Media and participation"],
  },
  contact: {
    kicker: "Contact",
    title: "Contact the Kerman office",
    addressLabel: "Office address",
    address: "Kerman, Jahad Boulevard, corner of Alley 43, Parsian Bank Building",
    emailLabel: "Email",
    phoneLabel: "Phone",
    mapLabel: "Kerman office area",
    phones: ["034-91305910"],
    placeName: "Aratta Trade Development Company",
    plusCode: officeMap.plusCode,
    mapsUrl: officeMap.mapsUrl,
    directionsUrl: officeMap.directionsUrl,
    mapEmbedUrl: officeMap.embedUrl,
  },
  footer: {
    copyright: "All website content belongs to Aratta Trade Development Company.",
    credit: "Aratta Expo — Exhibition, Trade Fair & Event",
  },
};

function connectArchive(content: SiteContent): SiteContent {
  const local = (href: string) => localizeSourceLink(href, content.lang);
  return {...content,
    exhibitions: {...content.exhibitions, items: content.exhibitions.items.map(item=>({...item,href:local(item.href)}))},
    news: {...content.news, items: content.news.items.map(item=>({...item,href:item.href?local(item.href):undefined})),relatedItems:content.news.relatedItems.map(item=>({...item,href:item.href?local(item.href):undefined}))},
  };
}

export const contentByLang: Record<Lang, SiteContent> = { fa:connectArchive(fa), en:connectArchive(en) };

export function getContent(lang: Lang) {
  return contentByLang[lang];
}

export function getPublishedBlogPosts(lang: Lang) {
  return contentByLang[lang].blog.posts.filter((post) => post.status === "published");
}

export function getPublishedBlogPost(lang: Lang, slug: string) {
  return getPublishedBlogPosts(lang).find((post) => post.slug === slug);
}
