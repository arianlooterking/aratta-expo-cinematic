"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpLeft, ArrowUpRight, Search } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { getBrandAssets } from "@/lib/brand-assets";
import type { Lang } from "@/lib/lang";
import { restoreTheme } from "@/lib/theme";

const none = () => () => {};

const copy = {
  fa: {
    title: "این صفحه پیدا نشد",
    body: "نشانی تغییر کرده یا درست وارد نشده است. از این‌جا ادامه دهید یا در سایت جستجو کنید.",
    placeholder: "نام نمایشگاه، فرم یا موضوع",
    search: "جستجو",
    links: [
      ["", "صفحه اصلی"],
      ["/exhibitions", "تقویم نمایشگاه‌ها"],
      ["/registration", "ثبت‌نام و درخواست غرفه"],
      ["/forms", "فرم‌ها و فایل‌ها"],
      ["/news", "اخبار"],
      ["/contact", "تماس با ما"],
    ],
  },
  en: {
    title: "We couldn't find this page",
    body: "The address has changed or was typed differently. Carry on from here, or search the site.",
    placeholder: "Exhibition, form or topic",
    search: "Search",
    links: [
      ["", "Home"],
      ["/exhibitions", "Exhibition calendar"],
      ["/registration", "Registration and booth requests"],
      ["/forms", "Forms and files"],
      ["/news", "News"],
      ["/contact", "Contact us"],
    ],
  },
} as const;

/** The page for addresses that don't exist, in the visitor's language. */
export function NotFoundView() {
  // The server can't know the address here, so the language settles in the browser.
  const lang: Lang = useSyncExternalStore(
    none,
    () => (/^\/en(\/|$)/.test(window.location.pathname) ? "en" : "fa"),
    () => "fa",
  );
  // This page can replace a whole document, which loses the visitor's light or dark choice.
  useLayoutEffect(restoreTheme, []);
  const t = copy[lang];
  const Arrow = lang === "fa" ? ArrowUpLeft : ArrowUpRight;
  return (
    <main id="main-content" lang={lang} dir={lang === "fa" ? "rtl" : "ltr"} className="section-shell flex min-h-dvh flex-col justify-center py-16">
      <Link href={`/${lang}`} className="w-fit" aria-label={t.links[0][1]}>
        <Image src={getBrandAssets(lang).icon192} alt="" width={64} height={64} className="rounded-2xl" />
      </Link>
      <p className="mt-10 text-sm text-[var(--gold)]"><span className="font-latin">404</span></p>
      <h1 className="mt-3 text-3xl font-bold sm:text-5xl">{t.title}</h1>
      <p className="mt-5 max-w-xl leading-8 text-ink-65">{t.body}</p>
      <form action={`/${lang}/archive`} className="mt-8 flex max-w-xl gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t.search}</span>
          <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-50" />
          <input name="q" type="search" placeholder={t.placeholder} className="h-12 w-full rounded-2xl border border-ink/15 bg-transparent ps-12 pe-4 text-base text-ink outline-none focus:border-[var(--gold)]" />
        </label>
        <button type="submit" className="h-12 shrink-0 rounded-2xl bg-[var(--gold)] px-5 font-bold text-[var(--on-gold)] transition hover:brightness-110">
          {t.search}
        </button>
      </form>
      <ul className="mt-10 grid max-w-3xl gap-x-6 sm:grid-cols-2">
        {t.links.map(([path, label]) => (
          <li key={path} className="border-b border-ink/15">
            <Link href={`/${lang}${path}`} className="flex min-h-13 items-center justify-between gap-3 py-3 font-medium hover:text-[var(--gold)]">
              {label}
              <Arrow aria-hidden className="size-4 text-ink-50" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
