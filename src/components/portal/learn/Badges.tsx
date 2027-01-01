"use client";

import { Heart, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { BadgeState, Tier } from "@/lib/portal/achievements";
import { date, num, sep } from "@/lib/portal/format";
import { SECTIONS, type Text } from "@/lib/portal/lessons";
import type { Recognition } from "@/lib/portal/types";
import { useHomeCollection, usePortal } from "../PortalProvider";
import { personName } from "../people";
import { Card, IconButton, Progress, SectionTitle } from "../ui";
import { LEARN_BADGE, LEVEL_LABEL, Medal, RECOGNITION, SECTION_ICON, TIER_LABEL, WORK_BADGE } from "./Medal";
import type { Achievements } from "./useWork";

type Shown = { key: string; icon: (typeof WORK_BADGE)["reliable"]["icon"]; title: Text; how: Text; tier: Tier | null; count: number; next: number | null };

/** Every badge in one list: sections learned, learning habits, and work. */
export function badgeList(a: Achievements): Shown[] {
  const sections: Shown[] = a.sections.map((s) => ({
    key: `section-${s.section}`,
    icon: SECTION_ICON[s.section],
    title: SECTIONS[s.section].badge,
    how: s.complete ? { fa: "تمرین ها را هم انجام دهید تا طلایی شود", en: "Do the practices too and it turns gold" } : { fa: `درس های «${SECTIONS[s.section].title.fa}» را تمام کنید`, en: `Finish the lessons of ${SECTIONS[s.section].title.en}` },
    tier: s.gold ? "gold" : s.complete ? "silver" : null,
    count: s.complete ? s.stars : s.learned,
    next: s.gold ? null : s.complete ? s.possible : s.lessons.length,
  }));
  const from = <K extends string>(list: Array<BadgeState<K>>, text: Record<K, { icon: Shown["icon"]; title: Text; how: Text }>): Shown[] => list.map((b) => ({ ...b, ...text[b.key], key: b.key }));
  return [...sections, ...from(a.learning, LEARN_BADGE), ...from(a.work, WORK_BADGE)];
}

export function Badges({ a }: { a: Achievements }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const all = badgeList(a);
  const have = all.filter((b) => b.tier);
  // What is nearest first: that is the one worth going for.
  const open = all.filter((b) => !b.tier).sort((x, y) => y.count / (y.next ?? 1) - x.count / (x.next ?? 1));
  return (
    <div className="grid gap-5">
      <LevelCard a={a} earned={have.length} />
      {have.length ? (
        <Card className="p-4 sm:p-5">
          <SectionTitle title={fa ? "نشان های شما" : "Your badges"} />
          <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
            {have.map((b) => (
              <li key={b.key} className="grid content-start justify-items-center gap-1.5 text-center">
                <Medal icon={b.icon} tier={b.tier} size={80} />
                <span className="text-sm font-bold leading-6">{b.title[lang]}</span>
                <span className="text-xs leading-5 text-p-ink-3">
                  {TIER_LABEL[b.tier!][lang]}
                  {b.next ? `${sep(lang)}${fa ? `بعدی با ${num(lang, b.next)}، الان ${num(lang, b.count)}` : `next at ${b.next}, now ${b.count}`}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <Card className="p-4 sm:p-5">
        <SectionTitle
          title={fa ? "نشان هایی که می توانید بگیرید" : "Badges you can earn"}
          hint={fa ? "لازم نیست همه را داشته باشید. هر کس در کار خودش نشان می گیرد." : "You don't need them all. Each person earns badges in their own work."}
        />
        <ul className="mt-3 grid gap-x-6 md:grid-cols-2">
          {open.map((b) => (
            <li key={b.key} className="flex items-center gap-3 border-b border-p-line py-3 last:border-b-0">
              <Medal icon={b.icon} tier={null} size={48} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-6">{b.title[lang]}</p>
                <p className="text-xs leading-5 text-p-ink-3">{b.how[lang]}</p>
                {b.next ? <Progress value={b.count / b.next} tone="gold" className="mt-1.5 h-1.5" label={b.title[lang]} /> : null}
              </div>
              {b.next ? <span className="tabular shrink-0 text-xs text-p-ink-3">{fa ? `${num(lang, b.count)} از ${num(lang, b.next)}` : `${b.count} of ${b.next}`}</span> : null}
            </li>
          ))}
        </ul>
      </Card>
      <Thanks notes={a.notes} empty={fa ? "وقتی مدیر از کار شما قدردانی کند، این جا می ماند." : "When a manager thanks you for your work, it stays here."} />
    </div>
  );
}

function LevelCard({ a, earned }: { a: Achievements; earned: number }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const { level, share } = a.level;
  const next = LEVEL_LABEL[level + 1];
  return (
    <Card className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-p-gold">{fa ? "سطح شما" : "Your level"}</p>
        <p className="mt-0.5 text-2xl font-bold">{LEVEL_LABEL[level][lang]}</p>
        <Progress value={share} tone="gold" className="mt-3 max-w-md" label={fa ? "پیشرفت تا سطح بعد" : "Progress to the next level"} />
        <p className="mt-2 text-[13px] leading-6 text-p-ink-3">
          {next ? (fa ? `سطح بعد: ${next.fa}. با درس، تمرین و کار ثبت شده جلو می روید.` : `Next: ${next.en}. Lessons, practices and recorded work move you forward.`) : fa ? "به بالاترین سطح رسیده اید." : "You've reached the highest level."}
        </p>
      </div>
      <dl className="flex gap-6 text-center">
        <div>
          <dd className="tabular text-2xl font-bold">{num(lang, earned)}</dd>
          <dt className="text-xs text-p-ink-3">{fa ? "نشان" : "badges"}</dt>
        </div>
        <div>
          <dd className="tabular text-2xl font-bold">{num(lang, a.totals.stars)}</dd>
          <dt className="text-xs text-p-ink-3">{fa ? `ستاره از ${num(lang, a.totals.possible)}` : `stars of ${a.totals.possible}`}</dt>
        </div>
      </dl>
    </Card>
  );
}

/** Thank-you notes. Whoever gave one can take it back. */
export function Thanks({ notes, empty, className }: { notes: readonly Recognition[]; empty?: string; className?: string }) {
  const { lang, home, can, toast } = usePortal();
  const fa = lang === "fa";
  const staff = useHomeCollection("staff_members").rows;
  if (!notes.length && !empty) return null;
  return (
    <Card className={cn("p-4 sm:p-5", className)}>
      <SectionTitle title={fa ? "قدردانی ها" : "Thank-you notes"} hint={notes.length ? undefined : empty} />
      {notes.length ? (
        <ul className="mt-3 grid gap-2.5">
          {notes.map((n) => {
            const giver = staff.find((s) => s.id === n.given_by);
            const mine = can.manage && (n.given_by === home.user.id || can.admin) && n.staff_id !== home.user.id;
            return (
              <li key={n.id} className="flex items-start gap-3 rounded-2xl bg-p-gold-soft px-4 py-3 print:break-inside-avoid print:border print:border-black/30">
                <Heart className="mt-1 size-4 shrink-0 fill-current text-[var(--p-rose)]" />
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="text-sm leading-7 [overflow-wrap:anywhere]">{n.note}</p>
                  <p className="text-xs leading-5 text-p-ink-3">
                    {RECOGNITION[n.kind]?.[lang] ?? n.kind}
                    {giver ? `${sep(lang)}${personName(giver, lang)}` : ""}
                    {sep(lang)}
                    {date(lang, n.created_at)}
                  </p>
                </div>
                {mine ? (
                  <IconButton
                    label={fa ? "پس گرفتن" : "Take back"}
                    size="sm"
                    className="print:hidden"
                    onClick={async () => {
                      if ((await home.store.remove("recognitions", n.id)).ok) toast(fa ? "پس گرفته شد" : "Taken back");
                    }}
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </Card>
  );
}
