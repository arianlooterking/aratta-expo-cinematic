"use client";

import { Check, CircleAlert, Eye, Globe2, Loader2, Minus, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Lang } from "@/lib/lang";
import type { Hold, Step } from "@/lib/assistant/planner";
import { THINGS } from "@/lib/assistant/spec";
import { num, sep } from "@/lib/portal/format";
import { Button, Card, Pill } from "../ui";

const why: Record<string, { fa: string; en: string }> = {
  needs: { fa: "به موردی وابسته است که ذخیره نشد", en: "It builds on something that wasn't saved" },
  changed: { fa: "در این فاصله کسی این مورد را تغییر داده است. دوباره از دستیار بخواهید.", en: "Someone changed this in the meantime. Ask the assistant again." },
  gone: { fa: "این مورد دیگر وجود ندارد", en: "This no longer exists" },
  "in-use": { fa: "همکاران روی این مورد کار کرده اند، پس برگردانده نشد", en: "Colleagues have worked on this since, so it stays" },
  upload: { fa: "تصویر بارگذاری نشد. دوباره پیوستش کنید.", en: "The picture didn't upload. Attach it again." },
  import: { fa: "فهرست ذخیره نشد", en: "The list wasn't saved" },
  "not-permitted": { fa: "اجازه این تغییر را ندارید", en: "You don't have permission for this" },
  duplicate: { fa: "از قبل ثبت شده است", en: "It already exists" },
  offline: { fa: "اتصال برقرار نیست", en: "No connection" },
};

const verb = {
  create: { fa: "تازه", en: "New" },
  change: { fa: "تغییر", en: "Change" },
  import: { fa: "فهرست", en: "List" },
};

const holds: Record<Hold, { fa: string; en: string }> = {
  public: { fa: "در سایت عمومی دیده می شود، پس با تایید شما انجام می شود.", en: "Visitors of the website will see this, so it waits for your yes." },
  list: { fa: "فهرست بلندی است، پس با تایید شما اضافه می شود.", en: "This is a whole list, so it waits for your yes." },
  many: { fa: "تعداد تغییرها زیاد است، پس بقیه با تایید شما انجام می شود.", en: "That is a lot of changes, so the rest waits for your yes." },
  visitor: { fa: "بر پایه نوشته بازدیدکننده سایت است، پس با تایید شما انجام می شود.", en: "This follows what a website visitor wrote, so it waits for your yes." },
  needs: { fa: "به مورد دیگری که منتظر تایید است وابسته است.", en: "This builds on something else that waits." },
};

const kindOf = (s: Step, lang: Lang) => `${THINGS[s.thing].label[lang]}${sep(lang)}${verb[s.action][lang]}`;
const shown = (s: Step) => s.changes.filter((c) => c.before !== null || c.after !== s.title);
const problemOf = (s: Step, lang: Lang) => (s.error ? (why[s.error]?.[lang] ?? (lang === "fa" ? "ذخیره نشد" : "It wasn't saved")) : null);

/** What the assistant has done, as it happens. Every line can be taken back. */
export function DoneCard({
  lang,
  steps,
  working,
  busy,
  mayUndo,
  onUndo,
}: {
  lang: Lang;
  steps: readonly Step[];
  /** The assistant is still at it. */
  working: boolean;
  busy: boolean;
  /** Only managers can delete most things, so a colleague's new record stays. */
  mayUndo: (step: Step) => boolean;
  /** One step, or all of the saved ones. */
  onUndo: (id: string | null) => void;
}) {
  const fa = lang === "fa";
  const done = steps.filter((s) => s.state === "done");
  const failed = steps.filter((s) => s.state === "failed").length;
  const undone = steps.filter((s) => s.state === "undone").length;
  const n = (v: number) => num(lang, v);
  const heading = working
    ? fa ? "در حال انجام" : "Working"
    : done.length || !undone
      ? [done.length ? (fa ? `${n(done.length)} مورد انجام شد` : `${done.length} done`) : "", failed ? (fa ? `${n(failed)} مورد نشد` : `${failed} not saved`) : ""].filter(Boolean).join(sep(lang)) || (fa ? "کنار گذاشته شد" : "Left out")
      : fa ? "برگردانده شد" : "Taken back";
  return (
    <Card className="overflow-hidden" data-assistant-done>
      <div className="flex min-h-12 items-center gap-2 border-b border-p-line px-4 py-2">
        <h2 className="flex flex-1 items-center gap-2 text-[15px] font-semibold">
          {working ? <Loader2 className="size-4 animate-spin text-p-ink-3" /> : null}
          {heading}
        </h2>
        {!working && done.length > 1 && done.every(mayUndo) ? (
          <Button tone="ghost" size="sm" disabled={busy} onClick={() => onUndo(null)} icon={<Undo2 className="size-4" />}>
            {fa ? "برگرداندن همه" : "Undo all"}
          </Button>
        ) : null}
      </div>
      <ol className="divide-y divide-p-line">
        {steps.map((s) => (
          <DoneRow key={s.id} step={s} lang={lang} onUndo={mayUndo(s) ? () => onUndo(s.id) : null} busy={busy || working} />
        ))}
      </ol>
    </Card>
  );
}

function DoneRow({ step: s, lang, busy, onUndo }: { step: Step; lang: Lang; busy: boolean; onUndo: (() => void) | null }) {
  const fa = lang === "fa";
  const [open, setOpen] = useState(false);
  const off = s.state === "undone" || s.state === "skipped";
  const problem = problemOf(s, lang);
  const changes = shown(s);
  const brief = changes.map((c) => `${c.label}: ${c.before !== null ? `${c.before} ${fa ? "←" : "→"} ` : ""}${c.after}`).join(sep(lang));
  return (
    <li className="flex items-start gap-3 px-4 py-3" data-step-state={s.state}>
      <span className="grid size-6 shrink-0 place-items-center">
        {s.state === "saving" ? (
          <Loader2 className="size-4 animate-spin text-p-ink-3" aria-label={fa ? "در حال ذخیره" : "Saving"} />
        ) : s.state === "done" ? (
          <Check className="size-5 text-p-ok" aria-label={fa ? "ذخیره شد" : "Saved"} />
        ) : s.state === "failed" ? (
          <CircleAlert className="size-5 text-p-danger" aria-label={fa ? "ذخیره نشد" : "Not saved"} />
        ) : (
          <Minus className="size-4 text-p-ink-3" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-6">
          {s.path && s.state === "done" ? (
            <Link href={`/${lang}/staff${s.path}`} dir="auto" className="font-semibold text-p-ink underline-offset-4 [overflow-wrap:anywhere] hover:text-p-brand hover:underline">
              {s.title}
            </Link>
          ) : (
            <span dir="auto" className={cn("font-semibold [overflow-wrap:anywhere]", off && "text-p-ink-3")}>{s.title}</span>
          )}{" "}
          <span className="text-[13px] text-p-ink-3">{off ? (s.state === "undone" ? (fa ? "برگردانده شد" : "Taken back") : fa ? "کنار گذاشته شد" : "Left out") : kindOf(s, lang)}</span>
        </p>
        {problem ? <p className="text-[13px] leading-6 text-p-danger">{problem}</p> : null}
        {brief && !off ? (
          open ? (
            <Changes step={s} lang={lang} />
          ) : (
            <p className="line-clamp-2 text-[13px] leading-6 text-p-ink-2 [overflow-wrap:anywhere]">{brief}</p>
          )
        ) : null}
        {!off && brief.length > 110 ? (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-0.5 min-h-6 text-xs font-semibold text-p-brand hover:underline">
            {open ? (fa ? "بستن" : "Close") : fa ? "همه جزئیات" : "All details"}
          </button>
        ) : null}
      </div>
      {s.state === "done" && onUndo ? (
        <Button tone="ghost" size="sm" className="-me-2" disabled={busy} onClick={onUndo} icon={<Undo2 className="size-4" />}>
          {fa ? "برگردان" : "Undo"}
        </Button>
      ) : null}
    </li>
  );
}

/** The few things that wait for a yes. */
export function AskCard({
  lang,
  steps,
  chosen,
  busy,
  onToggle,
  onSave,
  onDiscard,
}: {
  lang: Lang;
  steps: readonly Step[];
  chosen: ReadonlySet<string>;
  busy: boolean;
  onToggle: (id: string) => void;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const fa = lang === "fa";
  const picked = steps.filter((s) => chosen.has(s.id));
  const reasons = [...new Set(steps.flatMap((s) => (s.hold && s.hold !== "needs" ? [s.hold] : [])))];
  const several = steps.length > 1;
  // "Publish" only when that is what happens: taking a post off the website is a plain yes.
  const publishes = picked.some((s) => s.visible) && picked.every((s) => !s.visible || s.ops.every((op) => { const v = op.kind === "insert" ? op.row : op.patch; return v.published !== false && v.website_listed !== false; }));
  const count = several ? ` ${num(lang, picked.length)}` : "";
  const label = publishes
    ? several ? (fa ? `انتشار${count} مورد` : `Publish${count}`) : fa ? "انتشار در سایت" : "Publish on the website"
    : several ? (fa ? `انجام${count} مورد` : `Do${count}`) : fa ? "بله، انجام بده" : "Yes, do it";
  return (
    <Card className="overflow-hidden border-p-gold/50" data-assistant-ask>
      <div className="border-b border-p-line px-4 py-3">
        <h2 className="text-[15px] font-semibold">{fa ? "منتظر تایید شما" : "Waiting for your yes"}</h2>
        {reasons.map((r) => (
          <p key={r} className="mt-0.5 text-[13px] leading-6 text-p-ink-3">{holds[r][lang]}</p>
        ))}
      </div>
      <ol className="divide-y divide-p-line">
        {steps.map((s) => {
          const off = !chosen.has(s.id);
          const head = (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span dir="auto" className={cn("text-sm font-semibold leading-6 [overflow-wrap:anywhere]", off && "text-p-ink-3")}>{s.title}</span>
              <span className="text-[13px] text-p-ink-3">{kindOf(s, lang)}</span>
              {s.area === "website" ? (
                <Pill tone="gold">
                  {s.visible ? <Eye className="size-3.5" /> : <Globe2 className="size-3.5" />}
                  {s.visible ? (fa ? "در سایت عمومی" : "On the public website") : fa ? "سایت، پیش نویس" : "Website, draft"}
                </Pill>
              ) : null}
            </span>
          );
          return (
            <li key={s.id} className="flex gap-3 px-4 py-3" data-step-state={s.state}>
              {several ? (
                <span className="grid size-6 shrink-0 place-items-center">
                  {s.state === "waiting" ? (
                    <input type="checkbox" id={`step-${s.id}`} checked={!off} disabled={busy} onChange={() => onToggle(s.id)} className="size-[18px] accent-[var(--p-brand)]" />
                  ) : s.state === "saving" ? (
                    <Loader2 className="size-4 animate-spin text-p-ink-3" />
                  ) : s.state === "done" ? (
                    <Check className="size-5 text-p-ok" />
                  ) : (
                    <Minus className="size-4 text-p-ink-3" />
                  )}
                </span>
              ) : null}
              <div className="min-w-0 flex-1">
                {several && s.state === "waiting" ? <label htmlFor={`step-${s.id}`} className="block cursor-pointer">{head}</label> : head}
                <Changes step={s} lang={lang} off={off} />
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-2 border-t border-p-line bg-p-surface-2 px-4 py-3">
        <Button tone="primary" disabled={busy || !picked.length} onClick={onSave} icon={busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}>
          {label}
        </Button>
        <Button tone="ghost" disabled={busy} onClick={onDiscard}>
          {fa ? "نه" : "No"}
        </Button>
      </div>
    </Card>
  );
}

function Changes({ step, lang, off }: { step: Step; lang: Lang; off?: boolean }) {
  const fa = lang === "fa";
  return (
    <dl className={cn("mt-1.5 grid gap-1 text-[13px] leading-6", off && "opacity-60")}>
      {shown(step).map((c) => (
        <div key={c.label} className="flex flex-wrap gap-x-2">
          <dt className="text-p-ink-3">{c.label}:</dt>
          <dd className="min-w-0 max-w-full">
            {c.before !== null ? (
              <>
                <Value text={c.before} old lang={lang} />
                <span className="mx-1.5 inline-block text-p-ink-3 rtl:-scale-x-100" aria-label={fa ? "می شود" : "becomes"}>→</span>
              </>
            ) : null}
            <Value text={c.after} lang={lang} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Long texts open on a tap, so a news post can be read in full before it goes out. */
function Value({ text, old, lang }: { text: string; old?: boolean; lang: Lang }) {
  const look = cn("whitespace-pre-wrap [overflow-wrap:anywhere]", old ? "text-p-ink-3 line-through" : "font-medium text-p-ink");
  if (text.length <= 140) return <span dir="auto" className={look}>{text}</span>;
  return (
    <details className="group inline-block max-w-full align-top">
      <summary className="cursor-pointer list-none">
        <span dir="auto" className={cn(look, "line-clamp-2 group-open:hidden")}>{text}</span>
        <span className="text-xs font-semibold text-p-brand group-open:hidden">{lang === "fa" ? "خواندن همه متن" : "Read it all"}</span>
        <span className="hidden text-xs font-semibold text-p-brand group-open:inline">{lang === "fa" ? "بستن" : "Close"}</span>
      </summary>
      <span dir="auto" className={cn(look, "block leading-6")}>{text}</span>
    </details>
  );
}
