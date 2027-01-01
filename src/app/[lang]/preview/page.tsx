import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { HomePage } from "@/components/HomePage";
import { isLang, type Lang } from "@/lib/lang";
import { getStaffSession } from "@/lib/platform/session";
import { EMPTY_SITE } from "@/lib/website-content";
import { getDraftSite } from "@/lib/website-content-source";

type Props = { params: Promise<{ lang: string }> };

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "پیش نمایش سایت | Preview",
  robots: { index: false, follow: false },
};

/**
 * The home page with every draft laid over it, for colleagues only: how the
 * site will look once the changes are published. Visitors never reach it.
 */
export default async function PreviewPage({ params }: Props) {
  const { lang: raw } = await params;
  if (!isLang(raw)) notFound();
  const lang = raw as Lang;
  const fa = lang === "fa";
  const session = await getStaffSession();
  if (session.state === "signed-out" || session.state === "pending") redirect(`/${lang}/staff/sign-in`);
  // The demo keeps drafts in the browser, which the server cannot see.
  const site = session.state === "active" ? await getDraftSite() : EMPTY_SITE;
  if (!site) redirect(`/${lang}/staff/sign-in`);

  const banner = (
    <div dir={fa ? "rtl" : "ltr"} className="fixed inset-x-0 bottom-3 z-[90] mx-auto flex w-[min(44rem,calc(100%-1.5rem))] flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/40 bg-[#1d1608]/92 px-4 py-3 text-sm text-amber-50 shadow-2xl backdrop-blur-xl">
      <span className="font-bold">
        {session.state === "active"
          ? fa
            ? "پیش نمایش: تغییرهای منتشر نشده هم دیده می شوند. بازدیدکنندگان هنوز این را نمی بینند."
            : "Preview: unpublished changes included. Visitors don't see this yet."
          : fa
            ? "پیش نمایش در حالت نمونه، فقط متن های اصلی سایت را نشان می دهد."
            : "In the demo the preview shows the site's own texts only."}
      </span>
      <Link href={`/${lang}/staff/website?tab=content`} className="rounded-xl bg-amber-300 px-3 py-1.5 font-black text-black">
        {fa ? "بازگشت به ویرایش" : "Back to editing"}
      </Link>
    </div>
  );
  return <HomePage lang={lang} site={site} banner={banner} />;
}
