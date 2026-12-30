import type { Lang } from "@/lib/lang";

// Switch to the owned domain only after DNS, mail routing and TLS are verified.
// A separate host can set its public URL without changing the existing Sites build.
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://arattaexpo.arianai.chatgpt.site").replace(/\/+$/, "");

export const socialPreviewImage = {
  url: "/og/aratta-expo-booth-preview-v2.png",
  width: 1672,
  height: 941,
} as const;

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
    imageAlt: "غرفه صنعتی اَرَتَ اکسپو با هویت دو زبانه و نورپردازی حرفه ای",
    locale: "fa_IR",
    alternateLocale: "en_US",
  },
  en: {
    title: "Aratta Expo | Exhibitions and Exhibition Stands",
    shortTitle: "Aratta Expo",
    description:
      "Organiser of specialist mining, steel and copper exhibitions in Kerman Province, and builder of exhibition stands: calendar, booth requests, registration form, hall plans and news.",
    imageAlt: "Aratta Expo industrial booth with bilingual identity and premium lighting",
    locale: "en_US",
    alternateLocale: "fa_IR",
  },
};

export function getLanguageSeo(lang: Lang) {
  return languageSeo[lang];
}
