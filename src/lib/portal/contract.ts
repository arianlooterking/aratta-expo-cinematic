// The booth contract: what it costs, when it is paid and the articles both
// sides sign. Plain functions, shared by the page and the tests. Nothing is
// stored: the contract is made from the booths, the company and the
// exhibition each time it is opened.
//
// The articles follow the official JIMEX 1405 registration form
// (public/downloads/jimex-1405-registration-form.pdf, pages 2 to 7). Two short
// sentences are not on it: "unless agreed otherwise below" in article 2 and the
// closing article about the attachment and the two copies.

import { addDays, linesTotal } from "./finance.ts";
import { boothListPrice } from "./money.ts";

export type ContractLang = "fa" | "en";
/** An Iranian exhibitor pays in the exhibition's currency, a foreign one in euro. */
export type ContractBasis = "local" | "foreign";
export type PlanKind = "transfer" | "cheque" | "cash";
export type Instalment = { amount: number | null; due: string | null; how: PlanKind; note: string };

/** Numbers printed on the form. */
export const FORM = {
  /** Euro a square metre for foreign exhibitors, and for an Iranian company showing a foreign brand (30% of the area). */
  euroRate: 150,
  euroBrandRate: 100,
  withdrawalDays: 30,
  builderDays: 20,
  ownBuildArea: 30,
  badges: { area: 15, people: 2 },
} as const;

export const ORGANISER = {
  fa: { name: "شرکت توسعه تجارت اَرَتَ (اَرَتَ اکسپو)", address: "کرمان، بلوار جهاد، نبش کوچهٔ ۴۳، ساختمان بانک پارسیان، طبقهٔ اول" },
  en: { name: "Aratta Trade Development Company (Aratta Expo)", address: "1st floor, Parsian Bank Building, corner of Alley 43, Jahad Boulevard, Kerman, Iran" },
  /** As on the website. */
  phone: "034-91305910",
} as const;

type BoothLike = { id: string; code: string; area_m2: number; price_override: number | null };

export type ContractLine = { boothId: string; code: string; area: number; /** Null when a lump sum was agreed. */ rate: number | null; amount: number };

/**
 * One line a booth: area × rate, or the lump sum agreed for it on the map. The
 * agreed sum is in the exhibition's currency, so a euro contract leaves it out.
 */
export function contractLines(booths: readonly BoothLike[], rate: number | null, basis: ContractBasis): ContractLine[] {
  return booths.map((b) => {
    const lump = basis === "local" ? b.price_override : null;
    return {
      boothId: b.id,
      code: b.code,
      area: b.area_m2,
      rate: lump == null ? rate : null,
      amount: boothListPrice({ area_m2: b.area_m2, price_override: lump }, rate) ?? 0,
    };
  });
}

/** Totals rounded the way invoices are, so the two papers agree. */
export function contractTotals(lines: readonly ContractLine[], discount: number, vatRate: number) {
  const gross = lines.reduce((s, l) => s + l.amount, 0);
  return linesTotal([{ quantity: 1, unit_price: gross, discount: Math.min(Math.max(0, discount), gross) }], vatRate);
}

/** "JIMEX-1405-12": the same booths always give the same number. */
export function contractNumber(slug: string, codes: readonly string[]) {
  const more = codes.length > 3 ? `+${codes.length - 3}` : "";
  return [slug.toUpperCase(), ...codes.slice(0, 3)].join("-") + more;
}

export type PlanCheck = { sum: number; /** What the instalments still lack; below zero when they are too much. */ left: number; missing: boolean; ok: boolean };

/** Instalments have to add up to the contract, each with an amount and a day. */
export function checkPlan(plan: readonly Instalment[], total: number): PlanCheck {
  const sum = plan.reduce((s, p) => s + (p.amount ?? 0), 0);
  const missing = plan.length === 0 || plan.some((p) => !p.amount || !p.due);
  const left = total - sum;
  return { sum, left, missing, ok: !missing && left === 0 };
}

/**
 * Splits the total into equal parts a month apart; the last one takes the
 * remainder. When the exhibition opens sooner than that, they move closer so the
 * last one falls due by the opening.
 */
export function splitPlan(total: number, parts: number, firstDay: string, opening: string | null = null): Instalment[] {
  const each = Math.floor(total / parts);
  const left = opening ? Math.round((Date.parse(opening) - Date.parse(firstDay)) / 86_400_000) : 0;
  const gap = left > 0 && parts > 1 ? Math.min(30, Math.max(1, Math.floor(left / (parts - 1)))) : 30;
  return Array.from({ length: parts }, (_, i) => ({
    amount: i === parts - 1 ? total - each * (parts - 1) : each,
    due: addDays(firstDay, i * gap),
    how: i === 0 ? "transfer" : "cheque",
    note: "",
  }));
}

/** Two cards for every full 15 m², counted over the whole area. */
export function badgeCount(area: number) {
  return Math.floor(area / FORM.badges.area) * FORM.badges.people;
}

/** True for the exhibition whose form the articles were taken from. */
export function termsAreOwn(slug: string) {
  return /^jimex-1405/.test(slug);
}

export type ArticleKey = "foreign" | "withdrawal" | "force" | "build" | "signs";
export const ARTICLE_KEYS: readonly ArticleKey[] = ["foreign", "withdrawal", "force", "build", "signs"];

export const ARTICLE_TITLE: Record<ArticleKey, Record<ContractLang, string>> = {
  foreign: { fa: "کالا و برند خارجی", en: "Foreign goods and brands" },
  withdrawal: { fa: "انصراف و استرداد وجه", en: "Withdrawal and refunds" },
  force: { fa: "شرایط قهریه (فورس ماژور)", en: "Force majeure" },
  build: { fa: "ساخت غرفه", en: "Building the stand" },
  signs: { fa: "سردرب غرفه و کارت شناسایی", en: "Name on the stand and badges" },
};

type ArticleFacts = {
  lang: ContractLang;
  basis: ContractBasis;
  /** First day of the exhibition, yyyy-mm-dd. */
  startsOn: string | null;
  area: number;
  /** Writes a day and a number in the contract's own language. */
  day: (iso: string) => string;
  num: (n: number) => string;
};

/** The clauses of one article, in the order of the form. */
export function articleClauses(key: ArticleKey, f: ArticleFacts): string[] {
  const fa = f.lang === "fa";
  const before = (days: number) => (f.startsOn ? f.day(addDays(f.startsOn, -days)) : null);
  const badges = badgeCount(f.area);
  switch (key) {
    case "foreign":
      if (f.basis === "foreign")
        return [
          fa
            ? "مشارکت‌کننده به‌عنوان مشارکت‌کنندهٔ خارجی شرکت می‌کند و هزینهٔ غرفه به یورو محاسبه و پرداخت می‌شود."
            : "The exhibitor takes part as a foreign exhibitor, and the stand is priced and paid in euro.",
        ];
      return [
        fa
          ? "مشارکت‌کننده به‌عنوان شرکت ایرانی و با پرداخت ریالی شرکت می‌کند و متعهد می‌شود در صورت نمایش کالای خارجی یا اعلام نمایندگی برند خارجی در سردرب غرفه یا لایت‌باکس‌ها، هزینهٔ غرفه را به‌صورت ارزی و ریالی بپردازد."
          : "The exhibitor takes part as an Iranian company paying in rial, and undertakes to pay partly in foreign currency if it shows foreign goods or announces that it represents a foreign brand on the stand.",
        fa
          ? `در این حالت هزینهٔ ${f.num(70)} درصد متراژ غرفه ریالی و ${f.num(30)} درصد آن ارزی، به ازای هر متر مربع ${f.num(FORM.euroBrandRate)} یورو، محاسبه می‌شود.`
          : `In that case 70% of the area is priced in rial and 30% in euro, at ${FORM.euroBrandRate} euro per m².`,
      ];
    case "withdrawal": {
      const day = before(FORM.withdrawalDays);
      return fa
        ? [
            `انصراف مشارکت‌کننده در فاصلهٔ کمتر از سی (۳۰) روز تقویمی تا افتتاح نمایشگاه به هیچ عنوان پذیرفته نمی‌شود.${day ? ` سی روز پیش از افتتاح، ${day} است.` : ""}`,
            "اگر مشارکت‌کننده از غرفهٔ تخصیص‌یافته استفاده نکند، هیچ وجهی مسترد نمی‌شود و برگزارکننده می‌تواند برای حفظ نظم نمایشگاه غرفه را به متقاضی دیگری واگذار کند. این کار حقی برای مطالبهٔ وجه از سوی مشارکت‌کننده ایجاد نمی‌کند.",
            "اگر بیش از سی (۳۰) روز تقویمی تا برگزاری نمایشگاه مانده باشد و مشارکت‌کننده انصراف خود را کتبی اعلام کند، سی درصد (۳۰٪) از کل وجوه واریزی به‌عنوان خسارت، هزینه‌های اداری و اجرایی و فرصت ازدست‌رفته کسر می‌شود. مابقی، پس از تسویهٔ کامل تعهدات مالی مشارکت‌کننده، ظرف شصت (۶۰) روز کاری پس از پایان نمایشگاه مسترد می‌شود.",
          ]
        : [
            `Withdrawal less than thirty (30) calendar days before the opening is not accepted under any circumstances.${day ? ` Thirty days before the opening is ${day}.` : ""}`,
            "If the exhibitor does not use the stand given to it, nothing is refunded, and the organiser may give the stand to another applicant to keep the exhibition in order. This gives the exhibitor no right to claim money back.",
            "If more than thirty (30) calendar days remain and the exhibitor withdraws in writing, thirty per cent (30%) of everything paid is kept for damages, administrative and operating costs and lost opportunity. The rest is refunded within sixty (60) working days after the exhibition ends, once the exhibitor has settled all its financial obligations to the organiser.",
          ];
    }
    case "force":
      return [
        fa
          ? "اگر شرایط قهریه، از جمله جنگ، ناامنی، بلایای طبیعی، بیماری‌های فراگیر، تصمیمات حاکمیتی یا موارد دیگر خارج از ارادهٔ برگزارکننده، نمایشگاه را به تعویق بیندازد، انصراف مشارکت‌کننده پذیرفته نمی‌شود. وجوه پرداختی قابل استرداد نیست و برای تاریخ جدید نمایشگاه معتبر می‌ماند."
          : "If force majeure, including war, insecurity, natural disaster, epidemic, a decision of the authorities or anything else beyond the organiser's control, postpones the exhibition, withdrawal is not accepted. What has been paid is not refunded and stays valid for the new dates.",
      ];
    case "build": {
      const day = before(FORM.builderDays);
      return fa
        ? [
            `اگر مشارکت‌کننده غرفه را خودش می‌سازد، باید شرکت غرفه‌ساز را حداکثر بیست (۲۰) روز تقویمی پیش از افتتاح${day ? ` (تا ${day})` : ""} کتبی معرفی کند، نقشه‌های اجرایی را ارائه دهد و مجوز ساخت‌وساز بگیرد.`,
            "غرفه‌ساز باید هزینه‌های مربوط را طبق مقررات و تعرفه‌های جاری سایت نمایشگاهی بپردازد، تعهدات لازم را بدهد و مجوز رسمی غرفه‌سازی بگیرد. مسئولیت پیامدهای معرفی دیرهنگام غرفه‌ساز یا نداشتن مجوز با مشارکت‌کننده است و برگزارکننده می‌تواند از غرفه‌سازی جلوگیری کند.",
            `ساخت غرفهٔ خودساز با متراژ کمتر از ${f.num(FORM.ownBuildArea)} متر مربع فقط با هماهنگی برگزارکننده مجاز است. هر تغییر، مانند باز کردن سردرب، کف‌سازی یا تغییر کف غرفه، باید کتبی به برگزارکننده اعلام شود.`,
          ]
        : [
            `If the exhibitor builds its own stand, it names its builder in writing at least twenty (20) calendar days before the opening${day ? ` (by ${day})` : ""}, hands in the working drawings and obtains the building permit.`,
            "The builder pays the charges set by the exhibition site's current rules and tariffs, gives the undertakings required and obtains the official permit. The exhibitor answers for the consequences of naming the builder late or building without a permit, and the organiser may stop the work.",
            `A stand smaller than ${FORM.ownBuildArea} m² may be built by the exhibitor only in agreement with the organiser. Any change, such as removing the fascia or changing the floor, has to be announced to the organiser in writing.`,
          ];
    }
    case "signs":
      return fa
        ? [
            "نام روی سردرب غرفه‌های پیش‌ساخته همان است که مشارکت‌کننده در فرم سردرب می‌نویسد. اگر فرم سردرب هنگام ثبت‌نام تحویل نشود، نام ثبت‌شده در فرم ثبت‌نام درج می‌شود.",
            `به ازای هر ${f.num(FORM.badges.area)} متر مربع برای ${f.num(FORM.badges.people)} نفر کارت شناسایی صادر می‌شود${badges ? `؛ سهم این قرارداد ${f.num(badges)} کارت است` : ""}. پس از تحویل فرم به برگزارکننده، نام‌ها عوض نمی‌شود و برای مهمان خارجی کپی گذرنامه لازم است.`,
          ]
        : [
            "The name on the fascia of a ready-built stand is the one the exhibitor writes on the fascia form. If that form is not handed in at registration, the name on the registration form is used.",
            `Badges are issued for ${FORM.badges.people} people per ${FORM.badges.area} m²${badges ? `, which makes ${badges} for this contract` : ""}. Names cannot be changed once the form is handed in, and foreign guests send a copy of their passport.`,
          ];
  }
}

/** How the price is paid when there are no instalments: page 2 of the form. */
export function fullPaymentClause(lang: ContractLang) {
  return lang === "fa"
    ? "مشارکت‌کننده ۱۰۰ درصد مبلغ قرارداد را نقداً می‌پردازد و سند پرداخت را ظرف پنج (۵) روز کاری پس از تکمیل فرم ثبت‌نام، همراه نسخهٔ مهر و امضاشدهٔ آن، به برگزارکننده تحویل می‌دهد. در غیر این صورت برگزارکننده در قبال جانمایی غرفه طبق اولویت ثبت‌نام مسئولیتی ندارد."
    : "The exhibitor pays 100% of the contract in cash and hands the proof of payment to the organiser within five (5) working days of completing the registration form, together with the signed and stamped form. Otherwise the organiser is not responsible for placing the stand in order of registration.";
}

export function closingClause(lang: ContractLang) {
  return lang === "fa"
    ? "فرم ثبت‌نام مهر و امضاشده پیوست این قرارداد است. قرارداد در دو نسخه تنظیم شد و با مهر و امضای دو طرف معتبر است."
    : "The signed and stamped registration form is attached to this contract. The contract is made in two copies and is valid once both sides have signed and stamped it.";
}
