import type { Lang } from "./lang";

// Switch to the owned domain only after DNS, mail routing and TLS are verified.
// A separate host can set its public URL without changing the existing Sites build.
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://arattaexpo.arianai.chatgpt.site").replace(/\/+$/, "");

export type SocialCover = "site" | "staff" | "assistant" | "access";

/**
 * The picture a messenger shows with a link (public/og). Kept well under
 * 300 KB, the size WhatsApp still shows large. Messengers keep a picture by
 * its address for days, so a new design needs a new file name.
 */
export function socialCover(cover: SocialCover, lang: Lang) {
  return { url: `/og/${cover}-${lang}.jpg`, width: 1200, height: 630, type: "image/jpeg" };
}

export const siteName = "Aratta Expo";

export const languageSeo: Record<
  Lang,
  {
    title: string;
    shortTitle: string;
    description: string;
    imageAlt: string;
    locale: string;
    alternateLocale: string;
  }
> = {
  fa: {
    title: "شرکت توسعه تجارت اَرَتَ | برگزاری نمایشگاه و ساخت غرفه",
    shortTitle: "شرکت توسعه تجارت اَرَتَ",
    description:
      "برگزارکنندهٔ نمایشگاه‌های تخصصی معدن، فولاد و مس در استان کرمان، و طراح و سازندهٔ غرفه: تقویم نمایشگاه‌ها، درخواست غرفه، فرم ثبت‌نام، پلان سالن‌ها و اخبار.",
    imageAlt: "نشان شرکت توسعه تجارت اَرَتَ کنار غرفه‌ای آماده در سالن نمایشگاه",
    locale: "fa_IR",
    alternateLocale: "en_US",
  },
  en: {
    title: "Aratta Expo | Exhibitions and Exhibition Stands",
    shortTitle: "Aratta Expo",
    description:
      "Organiser of specialist mining, steel and copper exhibitions in Kerman Province, and builder of exhibition stands: calendar, booth requests, registration form, hall plans and news.",
    imageAlt: "The Aratta Expo logo beside a finished stand in an exhibition hall",
    locale: "en_US",
    alternateLocale: "fa_IR",
  },
};

export function getLanguageSeo(lang: Lang) {
  return languageSeo[lang];
}
