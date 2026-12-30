import type { Metadata } from "next";
import type { Lang } from "../lang";
import { socialCover, type SocialCover } from "../seo.ts";

type Portal = Exclude<SocialCover, "site">;

const words: Record<Portal, Record<Lang, { title: string; description: string }>> = {
  staff: {
    fa: { title: "پورتال کارکنان اَرَتَ", description: "نقشهٔ سالن، فروش غرفه، تحویل و کارهای تیم. ورود با حساب گوگل یا ایمیل کاری." },
    en: { title: "Aratta staff portal", description: "Hall plan, booth sales, handover and team tasks. Sign in with Google or your work email." },
  },
  assistant: {
    fa: { title: "دستیار هوشمند اَرَتَ", description: "کار را بنویسید یا فایل بفرستید. بعد از تأیید شما، در پورتال و سایت انجام می‌شود." },
    en: { title: "Aratta AI assistant", description: "Write the job or send a file. Once you confirm, it is done in the portal and on the website." },
  },
  access: {
    fa: { title: "مدیریت دسترسی‌های اَرَتَ", description: "درخواست‌های تازه را تأیید کنید و برای هر همکار نقش و واحد بگذارید." },
    en: { title: "Aratta access management", description: "Approve new requests and give each colleague a role and a department." },
  },
};

/** Which cover a portal address shows when someone sends it. */
export function portalCover(path: string): Portal {
  if (/^\/(fa|en)\/staff\/assistant(?:[/?#]|$)/.test(path)) return "assistant";
  if (/^\/(fa|en)\/staff\/team(?:[/?#]|$)/.test(path)) return "access";
  return "staff";
}

/**
 * Title, text and picture of a portal link in a messenger. The messenger is
 * never signed in, so it always ends on the sign-in page, which asks for the
 * preview of the page the link was for.
 */
export function portalLinkPreview(lang: Lang, path: string): Metadata {
  const cover = portalCover(path);
  const { title, description } = words[cover][lang];
  const picture = socialCover(cover, lang);
  return {
    title,
    description,
    openGraph: { title, description, siteName: "Aratta Expo", type: "website", locale: lang === "fa" ? "fa_IR" : "en_US", images: [{ ...picture, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [picture.url] },
  };
}
