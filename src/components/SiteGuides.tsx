import Link from "next/link";
import { ArrowUpLeft, ArrowUpRight, ChevronDown, FileText, Headphones, LayoutGrid, Wrench } from "lucide-react";
import { faq, journey, quickActions, t, type QuickAction } from "@/data/site-guides";
import type { Lang } from "@/lib/lang";

const actionIcon: Record<QuickAction["id"], typeof LayoutGrid> = {
  booth: LayoutGrid,
  forms: FileText,
  equipment: Wrench,
  contact: Headphones,
};

const actionHue: Record<QuickAction["id"], string> = { booth: "gold", forms: "lapis", equipment: "copper", contact: "pistachio" };
const stepHues = ["gold", "copper", "ruby", "lapis", "turquoise", "pistachio"] as const;

/** Four doors into the site, placed straight after the hero. */
export function QuickActions({ lang }: { lang: Lang }) {
  const Arrow = lang === "fa" ? ArrowUpLeft : ArrowUpRight;
  return (
    <nav aria-label={lang === "fa" ? "اقدام سریع" : "Quick actions"} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {quickActions.map((a) => {
        const Icon = actionIcon[a.id];
        return (
          <Link
            key={a.id}
            href={`/${lang}${a.href}`}
            data-hue={actionHue[a.id]}
            className="industrial-card group flex min-h-[8.5rem] flex-col justify-between rounded-[1.6rem] p-4 transition hover:-translate-y-0.5 hover:border-aqua-200/35 sm:p-5"
          >
            <span className="flex items-start justify-between gap-3">
              <span className="hue-tile grid h-12 w-12 place-items-center rounded-2xl">
                <Icon size={20} />
              </span>
              <Arrow size={18} className="text-ink-35 transition group-hover:text-[var(--hue)]" />
            </span>
            <span>
              <span className="block text-base font-black text-ink sm:text-lg">{t(lang, a.title)}</span>
              <span className="mt-1 block text-xs leading-6 text-ink-55 sm:text-sm">{t(lang, a.body)}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/** How taking part works, from choosing an event to the last show day. */
type JourneyGuide = { kicker: string; title: string; intro: string; steps: Array<{ kicker: string; title: string; body: string }> };

export function ExhibitorJourney({ lang, heading = true, guide }: { lang: Lang; heading?: boolean; guide?: JourneyGuide }) {
  const fa = lang === "fa";
  const steps = guide?.steps ?? journey.map((s) => ({ kicker: t(lang, s.kicker), title: t(lang, s.title), body: t(lang, s.body) }));
  return (
    <div>
      {heading ? (
        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
          <div>
            <div className="section-kicker">{guide?.kicker ?? (fa ? "مسیر مشارکت" : "Exhibitor journey")}</div>
            <h2 className="section-display-title mt-4 font-black text-ink">
              {guide?.title ?? (fa ? "از اولین تماس تا آخرین روز نمایشگاه" : "From first call to the last show day")}
            </h2>
          </div>
          <p className="site-copy text-ink-62">
            {guide?.intro ??
              (fa
                ? "شش قدم روشن که هر مشارکت‌کننده با تیم اَرَتَ طی می‌کند. در هر مرحله یک نفر از تیم پیگیر کار شماست."
                : "Six clear steps every exhibitor takes with the Aratta team, with one person following up at each stage.")}
          </p>
        </div>
      ) : null}
      <ol className={`${heading ? "mt-9" : ""} grid gap-3 sm:grid-cols-2 lg:grid-cols-3`}>
        {steps.map((step, i) => (
          <li key={`${i}-${step.title}`} data-hue={stepHues[i % stepHues.length]} className="industrial-card hue-top relative overflow-hidden rounded-[1.6rem] p-5 sm:p-6">
            <span className="pointer-events-none absolute top-4 font-latin ltr:right-5 rtl:left-5 text-[2.6rem] font-black leading-none text-[var(--hue)] opacity-25">
              {String(i + 1).padStart(2, "0")}
            </span>
            {lang === "fa" ? (
              <span className="text-xs font-black text-[var(--hue)]">
                گام {(i + 1).toLocaleString("fa-IR")}{step.kicker ? ` · ${step.kicker}` : ""}
              </span>
            ) : (
              <span className="font-latin text-xs font-black uppercase tracking-[0.2em] text-[var(--hue)]">
                {String(i + 1).padStart(2, "0")}{step.kicker ? ` · ${step.kicker}` : ""}
              </span>
            )}
            <h3 className="mt-3 text-lg font-black leading-8 text-ink sm:text-xl">{step.title}</h3>
            <p className="mt-2 text-sm leading-7 text-ink-60">{step.body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Frequent questions as a native accordion: works without JavaScript. */
export function FaqList({ lang, limit, items: given }: { lang: Lang; limit?: number; items?: Array<{ q: string; a: string }> }) {
  const all = given ?? faq.map((f) => ({ q: t(lang, f.q), a: t(lang, f.a) }));
  const items = limit ? all.slice(0, limit) : all;
  return (
    <div className="grid gap-3">
      {items.map((item, i) => (
        <details key={`${i}-${item.q}`} className="industrial-card group rounded-[1.4rem] px-5 py-1 open:border-gilt-200/25" open={i === 0}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-black text-ink [&::-webkit-details-marker]:hidden">
            {item.q}
            <ChevronDown size={19} className="shrink-0 text-[var(--hue,var(--gold))] transition group-open:rotate-180" />
          </summary>
          <p className="site-copy pb-5 text-ink-66">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
