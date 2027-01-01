import type { Lang } from "@/lib/lang";

const copy = {
  fa: {
    eyebrow: "پورتال کارکنان",
    title: "پایگاه داده الان پاسخ نمی‌دهد",
    body: "هر چه تا حالا ذخیره شده سر جایش است و کسی از حساب خارج نشده. اینترنت را بررسی کنید و چند لحظهٔ دیگر دوباره امتحان کنید.",
    retry: "تلاش دوباره",
    site: "رفتن به وب‌سایت",
  },
  en: {
    eyebrow: "Staff portal",
    title: "The database isn’t answering right now",
    body: "Everything saved so far is safe, and nobody has been signed out. Check your connection and try again in a moment.",
    retry: "Try again",
    site: "Go to the website",
  },
};

/** Shown in place of a staff page while the database can't be reached. Works without JavaScript. */
export function DatabaseSilent({ lang }: { lang: Lang }) {
  const t = copy[lang];
  return (
    <main className="grid min-h-screen place-items-center bg-[#f2f4f0] px-5 py-12 text-[#10231b]">
      <section role="alert" data-database-silent className="w-full max-w-xl rounded-3xl border border-black/8 bg-white p-7 shadow-[0_24px_80px_rgba(16,35,27,0.12)] sm:p-10">
        <p className="text-xs font-bold text-[#7a5d1f]">{t.eyebrow}</p>
        <h1 className="mt-3 text-2xl font-black leading-snug sm:text-3xl">{t.title}</h1>
        <p className="mt-3 leading-7 text-black/65">{t.body}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {/* An empty address reloads the same page. */}
          <a href="" className="grid min-h-11 place-items-center rounded-xl bg-[#10231b] px-5 py-3 font-bold text-white transition hover:bg-[#1b3b2e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b6b26]">
            {t.retry}
          </a>
          <a href={`/${lang}`} className="grid min-h-11 place-items-center rounded-xl border border-black/12 px-5 py-3 font-bold transition hover:bg-black/[0.035] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b6b26]">
            {t.site}
          </a>
        </div>
      </section>
    </main>
  );
}
