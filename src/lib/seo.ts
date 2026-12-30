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
    title: "شرکت توسعه تجارت اَرَتَ | سامانه نمایشگاه های صنعتی",
    shortTitle: "شرکت توسعه تجارت اَرَتَ",
    description:
      "برگزارکننده نمایشگاه‌های تخصصی معدن، فولاد و مس در کرمان، سیرجان و جیرفت: تقویم نمایشگاه‌ها، درخواست غرفه، فرم‌ها، پلان سالن‌ها و اخبار.",
    imageAlt: "غرفه صنعتی اَرَتَ اکسپو با هویت دو زبانه و نورپردازی حرفه ای",
    locale: "fa_IR",
    alternateLocale: "en_US",
  },
  en: {
    title: "Aratta Expo | Industrial & Mining Exhibition Systems",
    shortTitle: "Aratta Expo",
    description:
      "Organiser of specialist mining, steel and copper exhibitions in Kerman, Sirjan and Jiroft: calendar, booth requests, forms, hall plans and news.",
    imageAlt: "Aratta Expo industrial booth with bilingual identity and premium lighting",
    locale: "en_US",
    alternateLocale: "fa_IR",
  },
};

export function getLanguageSeo(lang: Lang) {
  return languageSeo[lang];
}
