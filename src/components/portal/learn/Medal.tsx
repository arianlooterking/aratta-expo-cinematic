"use client";

import {
  Award,
  BookOpenCheck,
  CalendarCheck2,
  Compass,
  Eye,
  Gauge,
  Handshake,
  Landmark,
  ListChecks,
  PackageCheck,
  Phone,
  Repeat2,
  Rocket,
  Star,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/cn";
import type { LearnBadgeKey, Tier, WorkBadgeKey } from "@/lib/portal/achievements";
import { num } from "@/lib/portal/format";
import type { Section, Text } from "@/lib/portal/lessons";
import { usePortal } from "../PortalProvider";

/** Bronze, silver and gold, each from light to dark. */
const METAL: Record<Tier, [string, string, string]> = {
  bronze: ["#e9b38a", "#b8713f", "#5b2f12"],
  silver: ["#eef3f5", "#9fb0b8", "#35454d"],
  gold: ["#fbe3a3", "#d3a23c", "#5a3c05"],
};

/** A badge as the eight-pointed star of Persian tiles. Not earned yet: only its outline. */
export function Medal({ icon: Icon, tier, size = 64, className }: { icon: LucideIcon; tier: Tier | null; size?: number; className?: string }) {
  const id = useId();
  const [light, mid, dark] = METAL[tier ?? "silver"];
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        {tier ? (
          <>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={light} />
                <stop offset="1" stopColor={mid} />
              </linearGradient>
            </defs>
            <g fill={`url(#${id})`}>
              <rect x="17" y="17" width="66" height="66" rx="5" />
              <rect x="17" y="17" width="66" height="66" rx="5" transform="rotate(45 50 50)" />
            </g>
            <g fill="none" stroke={dark} strokeOpacity="0.28" strokeWidth="1.6">
              <rect x="23" y="23" width="54" height="54" rx="3" />
              <rect x="23" y="23" width="54" height="54" rx="3" transform="rotate(45 50 50)" />
            </g>
            <circle cx="50" cy="50" r="25" fill={light} fillOpacity="0.75" />
          </>
        ) : (
          <g fill="var(--p-sunken)" stroke="var(--p-line-strong)" strokeWidth="1.6" strokeDasharray="4 4" strokeLinejoin="round">
            <path d="M50 3.3 63.7 17H83v19.3L96.7 50 83 63.7V83H63.7L50 96.7 36.3 83H17V63.7L3.3 50 17 36.3V17h19.3Z" />
          </g>
        )}
      </svg>
      <Icon className="relative" style={{ width: size * 0.34, height: size * 0.34, color: tier ? dark : "var(--p-ink-3)" }} strokeWidth={2.1} />
    </span>
  );
}

/** Stars of a lesson: filled for what is done. */
export function Stars({ value, of, size = 16, fresh }: { value: number; of: number; size?: number; fresh?: boolean }) {
  const { lang } = usePortal();
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={lang === "fa" ? `${num(lang, value)} ستاره از ${num(lang, of)}` : `${value} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={cn(i < value ? "fill-[#e0ac3f] text-[#c48f24]" : "text-p-line-strong", fresh && i === value - 1 && "learn-star")}
          strokeWidth={1.8}
        />
      ))}
    </span>
  );
}

export const SECTION_ICON: Record<Section, LucideIcon> = { start: Compass, ops: PackageCheck, sales: Handshake, money: Landmark, lead: Users };
/** Each section's own colour, as in the menu. */
export const SECTION_HUE: Record<Section, string> = { start: "gold", ops: "teal", sales: "info", money: "orange", lead: "violet" };

type BadgeText = { icon: LucideIcon; title: Text; how: Text };
export const WORK_BADGE: Record<WorkBadgeKey, BadgeText> = {
  reliable: { icon: CalendarCheck2, title: { fa: "خوش قول", en: "Reliable" }, how: { fa: "کاری که به شما سپرده اند را سر وقت تمام کنید", en: "Finish work given to you on time" } },
  steady: { icon: ListChecks, title: { fa: "هفته های بی تاخیر", en: "No delays" }, how: { fa: "چند هفته پشت سر هم هیچ کاری دیر نشود", en: "Go week after week with nothing late" } },
  early: { icon: Rocket, title: { fa: "زودتر از موعد", en: "Ahead of time" }, how: { fa: "کار را دست کم یک روز زودتر تمام کنید", en: "Finish at least a day early" } },
  finisher: { icon: Award, title: { fa: "کار راه انداز", en: "Gets it done" }, how: { fa: "هر کار تمام شده حساب می شود", en: "Every finished task counts" } },
  talker: { icon: Phone, title: { fa: "پیگیر", en: "In touch" }, how: { fa: "تماس و گفتگو با مشتری را ثبت کنید", en: "Log calls and talks with clients" } },
  seller: { icon: Handshake, title: { fa: "فروشنده", en: "Closer" }, how: { fa: "فروش غرفه را به قرارداد برسانید", en: "Bring a booth sale to a contract" } },
  carrier: { icon: PackageCheck, title: { fa: "تحویل دهنده", en: "Delivery" }, how: { fa: "تجهیزات را تحویل دهید یا جمع کنید", en: "Deliver or collect equipment" } },
  solver: { icon: Wrench, title: { fa: "گره گشا", en: "Problem solver" }, how: { fa: "مشکل غرفه ها را حل کنید", en: "Solve problems at booths" } },
  watchful: { icon: Eye, title: { fa: "چشم بیدار", en: "Watchful" }, how: { fa: "مشکل را زود ببینید و ثبت کنید", en: "Spot a problem early and raise it" } },
};
export const LEARN_BADGE: Record<LearnBadgeKey, BadgeText> = {
  explorer: { icon: BookOpenCheck, title: { fa: "یادگیرنده", en: "Learner" }, how: { fa: "درس های بیشتری را تمام کنید", en: "Finish more lessons" } },
  "hands-on": { icon: Gauge, title: { fa: "دست به کار", en: "Hands-on" }, how: { fa: "تمرین ها را انجام دهید", en: "Do the practices" } },
  returning: { icon: Repeat2, title: { fa: "اهل تمرین", en: "Keeps practising" }, how: { fa: "درسی را دوباره انجام دهید", en: "Do a lesson again" } },
};
export const TIER_LABEL: Record<Tier, Text> = { bronze: { fa: "برنز", en: "Bronze" }, silver: { fa: "نقره", en: "Silver" }, gold: { fa: "طلا", en: "Gold" } };
export const LEVEL_LABEL: Text[] = [
  { fa: "تازه وارد", en: "Newcomer" },
  { fa: "همراه", en: "Team mate" },
  { fa: "کاربلد", en: "Skilled" },
  { fa: "حرفه ای", en: "Professional" },
  { fa: "خبره", en: "Expert" },
  { fa: "استاد", en: "Master" },
];
export const RECOGNITION: Record<string, Text> = {
  thanks: { fa: "سپاس", en: "Thank you" },
  teamwork: { fa: "همکاری", en: "Teamwork" },
  quality: { fa: "کیفیت کار", en: "Quality of work" },
  initiative: { fa: "پیشقدم بودن", en: "Initiative" },
  customer: { fa: "رفتار با مشتری", en: "Care for clients" },
  month: { fa: "همکار ماه", en: "Colleague of the month" },
};
