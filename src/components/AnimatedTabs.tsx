"use client";

import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Cpu,
  DraftingCompass,
  FileText,
  Handshake,
  Images,
  Layers3,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { SiteContent } from "@/data/aratta-content";
import { cn } from "@/lib/cn";
import { boothStageFrames } from "@/lib/booth-scenes";
import { BuildBackdrop } from "@/components/backdrops/BuildBackdrop";

const serviceMeta = [
  {
    icon: Handshake,
    route: "exhibitions",
    frame: boothStageFrames[1].src,
  },
  {
    icon: DraftingCompass,
    route: "registration",
    frame: boothStageFrames[4].src,
  },
  {
    icon: FileText,
    route: "forms",
    frame: boothStageFrames[2].src,
  },
  {
    icon: Cpu,
    route: "equipment",
    frame: boothStageFrames[3].src,
  },
  {
    icon: Images,
    route: "gallery",
    frame: boothStageFrames[5].src,
  },
] as const;

const sectionCopy = {
  fa: {
    intro:
      "همان تیمی که نمایشگاه را برگزار می‌کند، غرفهٔ شما را هم می‌سازد؛ برای همین سالن، زمان‌بندی و غرفه از روز اول با هم هماهنگ‌اند.",
    serviceLabel: "خدمت",
    deliverables: "آنچه دریافت می‌کنید",
    tabsLabel: "خدمات اَرَتَ",
    count: "۵ خدمت",
    open: ["تقویم نمایشگاه‌ها", "درخواست غرفه", "فرم‌ها و فایل‌ها", "اجاره تجهیزات", "گالری و گزارش‌ها"],
    tracks: [
      ["نقشه و جانمایی سالن", "زمان‌بندی دوره", "هماهنگی با حامیان", "برنامه بازدیدکنندگان"],
      ["طراحی بر اساس هدف شما", "سازه، کف و دیوار", "نور، نمایشگر و هویت بصری", "تحویل پیش از افتتاح"],
      ["فرم رسمی شرکت", "فهرست مشارکت‌کنندگان", "دانلود مستقیم فایل‌ها", "پیگیری با کارشناس فروش"],
      ["فهرست تجهیزات", "نیازسنجی غرفه", "تحویل در روزهای غرفه‌سازی", "جمع‌آوری پس از نمایشگاه"],
      ["آرشیو تصاویر", "خبر و گزارش هر دوره", "گالری عکس", "معرفی در رسانه‌های تخصصی"],
    ],
  },
  en: {
    intro:
      "The team that runs the exhibition also builds your stand, so the hall, the timetable and the stand fit together from day one.",
    serviceLabel: "Service",
    deliverables: "What you get",
    tabsLabel: "Aratta services",
    count: "5 services",
    open: ["Exhibition calendar", "Request a stand", "Forms and files", "Equipment rental", "Gallery and reports"],
    tracks: [
      ["Hall and booth layout", "Edition timetable", "Sponsor coordination", "Visitor programme"],
      ["Design around your goal", "Structure, floor and walls", "Light, screens and branding", "Handover before opening"],
      ["Official participation form", "Participant lists", "Direct file downloads", "Follow-up with a sales specialist"],
      ["Equipment list", "Booth needs assessment", "Delivery during build-up", "Collection after the show"],
      ["Photo archive", "News and reports for every edition", "Photo gallery", "Specialist media coverage"],
    ],
  },
} as const;

const faDigits = (value: number) => value.toLocaleString("fa-IR", { minimumIntegerDigits: 2 });

type AnimatedTabsProps = {
  content: SiteContent;
};

export function AnimatedTabs({ content }: AnimatedTabsProps) {
  const [active, setActive] = useState(0);
  const copy = sectionCopy[content.lang];
  const current = content.services.items[active] ?? content.services.items[0];
  const activeMeta = serviceMeta[active] ?? serviceMeta[0];
  const ActiveIcon = activeMeta.icon;
  const activeTracks = copy.tracks[active] ?? copy.tracks[0];
  const number = (index: number) =>
    content.lang === "fa" ? faDigits(index + 1) : String(index + 1).padStart(2, "0");

  return (
    <section id="forms" className="relative isolate overflow-hidden section-pad">
      <BuildBackdrop motif="truss" lang={content.lang} className="end-[-25%] top-0 w-[140vw] lg:end-[calc(50%-min(590px,47%)-5rem)] lg:top-[-4rem] lg:w-[min(720px,50vw)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-aqua-200/22 to-transparent" />
      <div className="section-shell">
        <div className="grid gap-8 lg:grid-cols-[0.92fr_1.08fr] lg:items-end">
          <div>
            <div className="section-kicker">{content.services.kicker}</div>
            <h2 className="section-display-title mt-4 max-w-4xl text-balance font-black text-ink">
              {content.services.title}
            </h2>
          </div>
          <p className="site-copy max-w-2xl text-lg text-ink-64 lg:ms-auto">
            {copy.intro}
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <motion.article
            key={current.title}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: "easeOut" }}
            className="on-photo industrial-card relative min-h-[500px] overflow-hidden rounded-[2rem] lg:min-h-[600px]"
          >
            <Image
              src={activeMeta.frame}
              alt={current.title}
              fill
              unoptimized
              sizes="(min-width: 1024px) 62vw, 100vw"
              className="object-cover"
              priority={false}
            />
            <div className="absolute inset-0 bg-[linear-gradient(270deg,rgba(1,8,10,0.94)_0%,rgba(1,8,10,0.8)_45%,rgba(1,8,10,0.5)_100%)] ltr:bg-[linear-gradient(90deg,rgba(1,8,10,0.94)_0%,rgba(1,8,10,0.8)_45%,rgba(1,8,10,0.5)_100%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_12%,rgba(0,0,0,0.2)_30%,rgba(0,0,0,0.84)_54%,rgba(0,0,0,0.9)_100%)]" />

            <div className="relative z-10 flex min-h-[500px] max-w-2xl lg:min-h-[600px] flex-col justify-between p-5 sm:p-8 lg:p-10">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full border border-aqua-100/22 bg-aqua-100/8 px-4 py-2 text-xs font-black text-[var(--cyan)]">
                    {copy.serviceLabel} {number(active)}
                  </span>
                </div>

                <div className="mt-9 grid h-20 w-20 place-items-center rounded-[1.4rem] border border-ink/18 bg-ink/12 text-[var(--cyan)] shadow-[0_20px_90px_rgba(62,231,255,0.18)] backdrop-blur-2xl">
                  <ActiveIcon size={34} strokeWidth={1.7} />
                </div>

                <h3 className="card-display-title mt-8 text-balance font-black text-ink">
                  {current.title}
                </h3>
                <p className="site-copy mt-5 max-w-xl text-base text-ink-72 sm:text-lg">
                  {current.body}
                </p>
              </div>

              <div className="mt-10">
                <div className="mb-4 flex items-center gap-2 text-sm font-black text-ink-86">
                  <Layers3 size={18} className="text-[var(--gold)]" />
                  {copy.deliverables}
                </div>
                <div className="grid border-y border-ink/12 sm:grid-cols-2">
                  {activeTracks.map((track, index) => (
                    <div
                      key={track}
                      className={cn(
                        "flex items-center gap-3 py-4 text-sm font-bold text-ink-78",
                        index % 2 === 0 ? "sm:border-e sm:border-ink/12" : "",
                        index > 1 ? "border-t border-ink/12" : "",
                      )}
                    >
                      <span className="text-xs font-black text-[var(--gold)]">
                        {number(index)}
                      </span>
                      <span>{track}</span>
                    </div>
                  ))}
                </div>

                <Link
                  href={`/${content.lang}/${activeMeta.route}`}
                  className="liquid-button mt-7 inline-flex min-h-12 items-center justify-center gap-3 rounded-full px-6 text-sm font-black text-ink"
                >
                  {copy.open[active] ?? copy.open[0]}
                  <ArrowUpRight size={18} />
                </Link>
              </div>
            </div>
          </motion.article>

          <div className="grid content-start gap-4">
            <div className="mb-1 flex items-center justify-between gap-4">
              <div className="text-sm font-black text-ink">{copy.tabsLabel}</div>
              <div className="text-xs font-bold text-ink-42">{copy.count}</div>
            </div>

            {content.services.items.map((item, index) => {
              const meta = serviceMeta[index] ?? serviceMeta[0];
              const RowIcon = meta.icon;
              const isActive = active === index;

              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => setActive(index)}
                  className={cn(
                    "group relative overflow-hidden rounded-[1.5rem] border p-4 text-start transition duration-300 sm:p-5",
                    isActive
                      ? "border-aqua-200/45 bg-aqua-200/12 shadow-[0_22px_80px_rgba(62,231,255,0.12)]"
                      : "border-ink/10 bg-ink/[0.035] hover:border-ink/24 hover:bg-ink/[0.06]",
                  )}
                >
                  <div className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-[var(--cyan)] to-[var(--gold)] opacity-0 transition group-hover:opacity-80" />
                  <div
                    className={cn(
                      "absolute inset-y-5 end-5 w-px bg-gradient-to-b from-transparent via-ink/16 to-transparent transition",
                      isActive ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <div className="relative flex items-start gap-3 sm:gap-4">
                    <span
                      className={cn(
                        "grid h-11 w-11 shrink-0 place-items-center rounded-[0.95rem] border transition sm:h-[3.25rem] sm:w-[3.25rem] sm:rounded-[1.1rem]",
                        isActive
                          ? "border-aqua-100/32 bg-aqua-100/12 text-[var(--cyan)]"
                          : "border-ink/12 bg-shade/28 text-[var(--gold)]",
                      )}
                    >
                      <RowIcon size={23} strokeWidth={1.7} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-black text-ink-40">
                        {number(index)}
                      </span>
                      <span className="mt-2 block text-lg font-black leading-7 text-ink">
                        {item.title}
                      </span>
                      <span className="mt-2 block text-sm leading-7 text-ink-56">
                        {item.body}
                      </span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

      </div>
    </section>
  );
}
