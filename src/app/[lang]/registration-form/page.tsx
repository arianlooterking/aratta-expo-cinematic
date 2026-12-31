import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { RegistrationForm } from "@/components/registration-form/RegistrationForm";
import { SiteChrome } from "@/components/SiteChrome";
import { SiteFooter } from "@/components/SiteFooter";
import { getContent } from "@/data/aratta-content";
import { socialCover } from "@/lib/seo";
import { isLang, languages } from "@/lib/lang";
import { calendarStatus, dateRange } from "@/lib/public-calendar";
import { getUpcomingExhibitions } from "@/lib/public-calendar-source";

type Props = { params: Promise<{ lang: string }> };

const SERIES = "jimex-1405";

// The page closes by itself once the exhibition is over.
export const revalidate = 600;

export function generateStaticParams() {
  return languages.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const fa = lang === "fa";
  const title = fa ? "پر کردن فرم ثبت‌نام جیمکس ۱۴۰۵ | اَرَتَ" : "Fill in the JIMEX 1405 registration form | Aratta";
  const description = fa
    ? "فرم رسمی ثبت‌نام نمایشگاه جیمکس ۱۴۰۵ را در سایت پر کنید، دانلود یا چاپ کنید و برای شرکت اَرَتَ بفرستید."
    : "Fill in the official JIMEX 1405 registration form on the site, download or print it, and send it to Aratta.";
  return {
    title,
    description,
    alternates: { canonical: `/${lang}/registration-form`, languages: { fa: "/fa/registration-form", en: "/en/registration-form" } },
    openGraph: { title, description, type: "website", images: [socialCover("site", lang)] },
    twitter: { card: "summary_large_image", title, description, images: [socialCover("site", lang).url] },
  };
}

export default async function RegistrationFormPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const fa = lang === "fa";
  const content = getContent(lang);
  const calendar = await getUpcomingExhibitions(lang);
  const show = calendar.items.find((e) => e.key === SERIES || e.seriesKey === SERIES);
  const open = show && ["registration-open", "scheduled", "live"].includes(calendarStatus(show));
  const pdf = show?.documents?.find((d) => d.type === "PDF");
  const Next = fa ? ChevronLeft : ChevronRight;
  return (
    <>
      <SiteChrome content={content} />
      <main id="main-content" data-hue="turquoise" className="hue-wash relative isolate section-shell min-h-screen pb-20 pt-32 sm:pt-36">
        <nav aria-label={fa ? "مسیر صفحه" : "Breadcrumb"} className="mb-6 flex flex-wrap items-center gap-2 text-sm text-[var(--gold)]">
          <Link href={`/${lang}`} className="inline-flex min-h-11 items-center">{fa ? "خانه" : "Home"}</Link>
          <Next size={14} aria-hidden="true" />
          <Link href={`/${lang}/registration`} className="inline-flex min-h-11 items-center">{fa ? "ثبت‌نام" : "Registration"}</Link>
        </nav>
        {open ? (
          <>
            <header className="mb-9 grid gap-5 lg:grid-cols-[1.12fr_0.88fr] lg:items-end lg:gap-8">
              <div>
                <p className="section-kicker">
                  {show.shortName ?? show.name}
                  {show.startsOn ? <> · {dateRange(lang, show.startsOn, show.endsOn)}</> : null}
                </p>
                <h1 className="mt-3 text-3xl font-black leading-[1.55] text-ink sm:text-4xl sm:leading-[1.5]">{fa ? "فرم رسمی ثبت‌نام را همین‌جا پر کنید" : "Fill in the official registration form here"}</h1>
                <p className="mt-3 text-lg leading-9 text-ink-70">
                  {fa ? "هر چه می‌نویسید همان لحظه روی برگهٔ رسمی می‌نشیند. در پایان، فرم کامل را دانلود یا چاپ کنید، یا برای شرکت اَرَتَ بفرستید." : "What you type appears on the official page as you go. At the end, download or print the finished form, or send it to Aratta."}
                </p>
              </div>
              {pdf ? (
                <p className="lg:text-end">
                  <a href={pdf.href} download={pdf.fileName} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-ink/16 px-4 text-sm font-bold text-ink hover:border-ink/30">
                    <Download size={17} className="text-[var(--gold)]" />
                    {fa ? "دانلود فرم خالی (PDF)" : "Download the blank form (PDF)"}
                  </a>
                </p>
              ) : null}
            </header>
            <RegistrationForm lang={lang} exhibition={show.name} />
          </>
        ) : (
          <div className="mx-auto max-w-2xl py-16 text-center">
            <h1 className="text-3xl font-black leading-[1.6] text-ink">{fa ? "ثبت‌نام این نمایشگاه بسته است" : "Registration for this exhibition is closed"}</h1>
            <p className="mt-4 leading-9 text-ink-70">{fa ? "برای دوره‌های بعد، تقویم نمایشگاه‌ها را ببینید یا درخواست غرفه بفرستید." : "See the calendar for the next exhibitions, or send a booth request."}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href={`/${lang}/exhibitions`} className="liquid-button inline-flex min-h-12 items-center rounded-2xl px-6 font-black text-ink">{fa ? "نمایشگاه‌ها" : "Exhibitions"}</Link>
              <Link href={`/${lang}/registration#booth-request`} className="inline-flex min-h-12 items-center rounded-2xl border border-ink/16 px-6 font-bold text-ink hover:border-ink/30">{fa ? "درخواست غرفه" : "Request a booth"}</Link>
            </div>
          </div>
        )}
      </main>
      <SiteFooter content={content} />
    </>
  );
}
