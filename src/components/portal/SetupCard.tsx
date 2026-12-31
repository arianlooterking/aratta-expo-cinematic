"use client";

import Link from "next/link";
import { Building2, CalendarPlus, CloudOff, Check, ChevronLeft, ChevronRight, Map as MapIcon, Smartphone, UserPlus, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { num } from "@/lib/portal/format";
import { useExhibition } from "./ExhibitionProvider";
import { NewExhibitionSheet } from "./NewExhibitionSheet";
import { usePersistentState, usePortal } from "./PortalProvider";
import { Card, IconButton, Progress } from "./ui";

type Step = { key: string; done: boolean; icon: ReactNode; title: string; hint: string } & ({ href: string } | { onClick: () => void });

/**
 * The first day: what a manager has to put in before the team can work.
 * Every step ticks itself off, and the card leaves when all are done.
 */
export function SetupCard({ prominent = false }: { prominent?: boolean }) {
  const { lang, can, mode } = usePortal();
  const fa = lang === "fa";
  const base = `/${lang}/staff`;
  const x = useExhibition();
  const [creating, setCreating] = useState(false);
  const [hidden, setHidden] = usePersistentState<"" | "1">("aratta.portal.setup.hidden", "");
  const [sawApp, setSawApp] = usePersistentState<"" | "1">("aratta.portal.setup.app", "");
  if (!can.manage) return null;

  const icon = "size-5";
  const steps: Step[] = [
    {
      key: "exhibition",
      done: x.exhibitions.length > 0,
      icon: <CalendarPlus className={icon} />,
      title: fa ? "اولین نمایشگاه را بسازید" : "Create the first exhibition",
      hint: fa ? "نام، تاریخ و محل. جیمکس ۱۴۰۵ با یک کلید پر می شود." : "Name, dates and place. JIMEX 1405 fills itself in with one tap.",
      onClick: () => setCreating(true),
    },
    {
      key: "halls",
      done: x.halls.length > 0,
      icon: <MapIcon className={icon} />,
      title: fa ? "سالن ها و غرفه ها را روی نقشه بگذارید" : "Put the halls and booths on the map",
      hint: fa ? "از روی عکس یا PDF پلان هم می شود." : "You can start from a picture or PDF of the plan.",
      href: `${base}/map`,
    },
    {
      key: "companies",
      done: x.companies.length > 0,
      icon: <Building2 className={icon} />,
      title: fa ? "فهرست شرکت ها را وارد کنید" : "Bring in your company list",
      hint: fa ? "فایل اکسل یا CSV خودتان را همان طور که هست بدهید." : "Use your own Excel or CSV file as it is.",
      href: `${base}/crm?import=1`,
    },
    ...(can.admin
      ? [
          {
            key: "team",
            done: x.staff.filter((s) => s.status !== "suspended").length > 1,
            icon: <UserPlus className={icon} />,
            title: fa ? "همکاران را دعوت کنید" : "Invite your colleagues",
            hint: fa ? "با جیمیل بدون گذرواژه وارد می شوند؛ نقش هر نفر را انتخاب کنید." : "Gmail users need no password; just choose each person's role.",
            href: `${base}/team?invite=1`,
          },
        ]
      : []),
    {
      key: "app",
      done: sawApp === "1",
      icon: <Smartphone className={icon} />,
      title: fa ? "پورتال را روی گوشی و کامپیوتر نصب کنید" : "Install the portal on your phone and computer",
      hint: fa ? "مثل یک اپ باز می شود و اعلان ها را می بینید." : "It opens like an app and shows your notifications.",
      href: `${base}/app`,
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  const Go = fa ? ChevronLeft : ChevronRight;
  // The sample portal arrives filled in, so only the app step would be left.
  const sampleDone = mode === "demo" && steps.every((s) => s.done || s.key === "app");
  if (!prominent && (!next || hidden || sampleDone)) return null;

  return (
    <Card className="overflow-hidden border-p-gold/40">
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <h2 className={cn("font-bold", prominent ? "text-xl" : "text-base")}>{fa ? "آماده سازی پورتال" : "Get the portal ready"}</h2>
          <p className="mt-1 text-[13px] text-p-ink-3">{fa ? `${num(lang, done)} از ${num(lang, steps.length)} قدم انجام شده` : `${done} of ${steps.length} steps done`}</p>
          <Progress value={done / steps.length} tone="gold" className="mt-3 max-w-sm" label={fa ? "پیشرفت آماده سازی" : "Setup progress"} />
        </div>
        {!prominent ? (
          <IconButton label={fa ? "پنهان کردن" : "Hide"} onClick={() => setHidden("1")}>
            <X className="size-4" />
          </IconButton>
        ) : null}
      </div>
      <ol className="divide-y divide-p-line border-t border-p-line">
        {/* On the overview only what is left: the work of the day comes first there. */}
        {steps.filter((s) => prominent || !s.done).map((s) => {
          const current = s === next;
          const body = (
            <>
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", s.done ? "bg-p-ok-soft text-p-ok" : current ? "bg-p-gold-soft text-p-gold" : "bg-p-sunken text-p-ink-3")}>{s.done ? <Check className="size-5" /> : s.icon}</span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[15px] font-semibold leading-6", s.done && "text-p-ink-3 line-through decoration-p-line-strong")}>{s.title}</span>
                {!s.done ? <span className="mt-0.5 block text-[13px] leading-6 text-p-ink-3">{s.hint}</span> : null}
              </span>
              {!s.done ? <Go className="size-4 shrink-0 text-p-ink-3" /> : null}
            </>
          );
          const style = cn("flex w-full items-center gap-3 px-4 py-3.5 text-start transition-colors sm:px-5", !s.done && "hover:bg-p-surface-2", current && "bg-p-gold-soft/40");
          return (
            <li key={s.key}>
              {s.done ? (
                <div className={style}>{body}</div>
              ) : "href" in s ? (
                <Link href={s.href} onClick={() => s.key === "app" && setSawApp("1")} className={style}>
                  {body}
                </Link>
              ) : (
                <button type="button" onClick={s.onClick} className={style}>
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <NewExhibitionSheet open={creating} onClose={() => setCreating(false)} />
    </Card>
  );
}

/** What a screen shows while there is no exhibition: the way to make one, or who can. */
export function NoExhibition({ icon }: { icon?: ReactNode }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { failed } = useExhibition();
  const [creating, setCreating] = useState(false);
  if (failed) return <CannotLoad />;
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-p-gold-soft text-p-gold">{icon ?? <CalendarPlus className="size-6" />}</span>
        <p className="text-lg font-bold">{fa ? "هنوز نمایشگاهی ساخته نشده" : "No exhibition yet"}</p>
        <p className="max-w-sm text-sm leading-7 text-p-ink-3">
          {can.manage
            ? fa
              ? "این صفحه برای یک نمایشگاه کار می کند. اولین نمایشگاه را بسازید تا نقشه، فروش، کارها و حسابداری آن باز شود."
              : "This page works for one exhibition. Create the first one to open its map, sales, tasks and accounting."
            : fa
              ? "وقتی مدیر نمایشگاه را بسازد، نقشه، فروش و کارهای آن همین جا می آید. تا آن زمان می توانید در گفتگو باشید."
              : "Once a manager creates the exhibition, its map, sales and tasks appear here. Until then you can use the team chat."}
        </p>
        {can.manage ? (
          <button type="button" onClick={() => setCreating(true)} className="mt-2 inline-flex h-12 items-center gap-2 rounded-xl bg-p-brand px-5 font-semibold text-p-brand-ink hover:brightness-110">
            <CalendarPlus className="size-5" />
            {fa ? "ساخت نمایشگاه" : "Create an exhibition"}
          </button>
        ) : (
          <Link href={`/${lang}/staff/chat`} className="mt-2 inline-flex h-12 items-center rounded-xl bg-p-brand px-5 font-semibold text-p-brand-ink hover:brightness-110">
            {fa ? "رفتن به گفتگو" : "Open the chat"}
          </Link>
        )}
      </Card>
      <NewExhibitionSheet open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

/** The lists did not arrive. The store keeps trying, so there is nothing to press. */
export function CannotLoad() {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center" role="status">
        <span className="grid size-14 place-items-center rounded-2xl bg-p-warn-soft text-p-warn">
          <CloudOff className="size-6" />
        </span>
        <p className="text-lg font-bold">{fa ? "اطلاعات نمایشگاه نرسید" : "The exhibition data didn't arrive"}</p>
        <p className="max-w-sm text-sm leading-7 text-p-ink-3">
          {fa ? "اینترنت خود را بررسی کنید. پورتال خودش دوباره تلاش می کند و به محض وصل شدن همین صفحه پر می شود." : "Check your internet. The portal keeps trying by itself and fills this page as soon as it connects."}
        </p>
      </Card>
    </div>
  );
}
