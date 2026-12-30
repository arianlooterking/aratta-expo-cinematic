"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { restoreTheme } from "@/lib/theme";

/** Something failed while showing a public page: say it plainly and offer a way on. */
export default function PublicError({ error, retry }: { error: unknown; retry: () => void }) {
  const params = useParams<{ lang?: string }>();
  const fa = params.lang !== "en";
  const lang = fa ? "fa" : "en";
  useLayoutEffect(restoreTheme, []);
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="main-content" role="alert" className="section-shell flex min-h-dvh flex-col justify-center py-16">
      <h1 className="text-3xl font-bold sm:text-5xl">{fa ? "این صفحه باز نشد" : "This page didn't open"}</h1>
      <p className="mt-5 max-w-xl leading-8 text-ink-65">
        {fa ? "یک بار دیگر تلاش کنید. اگر باز هم نشد، با ما تماس بگیرید تا همان کار را برایتان انجام دهیم." : "Please try once more. If it still fails, contact us and we'll take care of it for you."}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={retry} className="min-h-12 rounded-2xl bg-[var(--gold)] px-6 font-bold text-[var(--on-gold)] transition hover:brightness-110">
          {fa ? "تلاش دوباره" : "Try again"}
        </button>
        <a href="mailto:info@arattaexpo.ir" className="inline-flex min-h-12 items-center rounded-2xl border border-ink/15 px-6 font-semibold" dir="ltr">
          info@arattaexpo.ir
        </a>
        <Link href={`/${lang}`} className="inline-flex min-h-12 items-center rounded-2xl px-4 font-semibold text-ink-65 hover:text-ink">
          {fa ? "صفحه اصلی" : "Home"}
        </Link>
      </div>
    </main>
  );
}
