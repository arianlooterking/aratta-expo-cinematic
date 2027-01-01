import Link from "next/link";
import { ArrowUpLeft, ArrowUpRight, CalendarCheck2, CalendarDays, Clapperboard, MapPin, Newspaper } from "lucide-react";
import { PosterStage } from "@/components/Poster";
import { PAST_EDITIONS, heldEditions, type LatestEdition } from "@/data/past-editions";

const hues = ["ruby", "copper", "lapis", "pistachio"] as const;

/** Under the next exhibition: the one just held, then the ones before it, each with its own official poster. */
export function EarlierEditions({ latest, lang }: { latest: LatestEdition; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const Arrow = fa ? ArrowUpLeft : ArrowUpRight;
  const before = heldEditions(lang).filter((e) => e.poster && e.startsOn < latest.startsOn);
  const shown = [latest, ...before].slice(0, hues.length);
  const count = PAST_EDITIONS.length + (PAST_EDITIONS.some((e) => e.key === latest.key) ? 0 : 1);

  return (
    <section className="relative z-[1] mt-9" aria-labelledby="earlier-title">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h3 id="earlier-title" className="text-2xl font-black leading-10 text-ink">
            {fa ? "نمایشگاه‌های قبلی" : "Earlier exhibitions"}
          </h3>
          <p className="text-sm leading-7 text-ink-60">{fa ? "از تازه‌ترین به قدیمی‌تر؛ روی هر پوستر بزنید تا بزرگ شود." : "Newest first. Tap a poster to enlarge it."}</p>
        </div>
        <Link href={`/${lang}/exhibitions#held`} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
          {fa ? `همهٔ ${count.toLocaleString("fa-IR")} نمایشگاه` : `All ${count} exhibitions`}
          <Arrow size={16} aria-hidden="true" />
        </Link>
      </div>

      {/* Phones and tablets swipe through the cards; desktops see them side by side. */}
      <ul className="card-rail -mx-5 mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:-mx-7 sm:px-7 xl:mx-0 xl:grid xl:grid-cols-4 xl:gap-5 xl:overflow-visible xl:px-0 xl:pb-0">
        {shown.map((item, i) => (
          <li key={item.key} data-hue={hues[i]} className="hue-top relative flex w-[84%] max-w-[22rem] shrink-0 snap-start flex-col overflow-hidden rounded-[1.8rem] border border-[color-mix(in_srgb,var(--hue)_32%,transparent)] bg-shade/24 before:z-[2] sm:w-[46%] xl:w-auto xl:max-w-none">
            <PosterStage
              card
              poster={{ src: item.poster!.large, small: item.poster!.small, width: item.poster!.width, height: item.poster!.height }}
              name={item.name}
              lang={lang}
            />
            <div className="flex flex-1 flex-col p-5">
              <p className="inline-flex w-fit items-center gap-1.5 text-xs font-black text-[var(--hue)]">
                <CalendarCheck2 size={14} aria-hidden="true" />
                {i === 0 ? (fa ? "آخرین نمایشگاه برگزارشده" : "Most recently held") : fa ? "برگزار شده" : "Held"}
              </p>
              <h4 className="mt-2 text-2xl font-black leading-10 text-ink">{item.short}</h4>
              <p className="text-sm leading-7 text-ink-66">{item.name}</p>
              <dl className="mb-5 mt-3 grid gap-1.5 text-sm leading-7">
                <div className="flex gap-2.5">
                  <dt>
                    <CalendarDays size={16} className="mt-1.5 text-[var(--hue)]" aria-hidden="true" />
                    <span className="sr-only">{fa ? "زمان" : "Dates"}</span>
                  </dt>
                  <dd className="font-bold text-ink">{item.dateText}</dd>
                </div>
                <div className="flex gap-2.5">
                  <dt>
                    <MapPin size={16} className="mt-1.5 text-[var(--hue)]" aria-hidden="true" />
                    <span className="sr-only">{fa ? "مکان" : "Place"}</span>
                  </dt>
                  <dd className="text-ink-75">{item.venue.includes(item.city) ? item.venue : `${item.venue}${fa ? "، " : ", "}${item.city}`}</dd>
                </div>
              </dl>
              <div className="mt-auto grid gap-1">
                {item.films.length ? (
                  <a href="#latest" className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-bold text-[var(--hue)] hover:text-ink">
                    <Clapperboard size={16} aria-hidden="true" />
                    {fa ? "فیلم‌ها و عکس‌ها" : "Films and photos"}
                  </a>
                ) : null}
                <Link href={item.report} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[color-mix(in_srgb,var(--hue)_38%,transparent)] bg-[color-mix(in_srgb,var(--hue)_12%,transparent)] px-4 py-3 text-sm font-black text-ink transition hover:bg-[color-mix(in_srgb,var(--hue)_22%,transparent)]">
                  <Newspaper size={17} className="text-[var(--hue)]" aria-hidden="true" />
                  {fa ? `گزارش ${item.short}` : `${item.short} report`}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-center text-xs text-ink-60 xl:hidden">{fa ? "برای دیدن نمایشگاه‌های قدیمی‌تر بکشید" : "Swipe for older exhibitions"}</p>
    </section>
  );
}
