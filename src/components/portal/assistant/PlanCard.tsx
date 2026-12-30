"use client";

import { Check, CircleAlert, Eye, Globe2, Loader2, Minus, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Lang } from "@/lib/lang";
import type { Step } from "@/lib/assistant/planner";
import { THINGS } from "@/lib/assistant/spec";
import { num } from "@/lib/portal/format";
import { Button, Card, IconButton, Pill } from "../ui";

const why: Record<string, { fa: string; en: string }> = {
  needs: { fa: "به موردی وابسته است که ذخیره نشد", en: "It builds on a step that wasn't saved" },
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

export function PlanCard({
  lang,
  steps,
  chosen,
  busy,
  onToggle,
  onSave,
  onDiscard,
  mayUndo,
  onUndo,
}: {
  lang: Lang;
  steps: readonly Step[];
  chosen: ReadonlySet<string>;
  busy: boolean;
  onToggle: (id: string) => void;
  onSave: () => void;
  onDiscard: () => void;
  /** Only managers can delete most things, so a colleague's new record stays. */
  mayUndo: (step: Step) => boolean;
  /** One step, or all of the saved ones. */
  onUndo: (id: string | null) => void;
}) {
  const fa = lang === "fa";
  const waiting = steps.filter((s) => s.state === "waiting" || s.state === "saving");
  const picked = waiting.filter((s) => chosen.has(s.id));
  const done = steps.filter((s) => s.state === "done").length;
  const undoable = steps.filter((s) => s.state === "done" && mayUndo(s)).length;
  const publishes = picked.some((s) => s.visible);
  return (
    <Card className="overflow-hidden" data-assistant-plan>
      <div className="flex flex-wrap items-center gap-2 border-b border-p-line px-4 py-3">
        <h2 className="flex-1 text-[15px] font-semibold">
          {waiting.length ? (fa ? "پیش از ذخیره بررسی کنید" : "Check before saving") : fa ? "نتیجه" : "Result"}
        </h2>
        <span className="text-[13px] text-p-ink-3">
          {waiting.length ? (fa ? `${num(lang, picked.length)} از ${num(lang, waiting.length)} انتخاب شده` : `${picked.length} of ${waiting.length} chosen`) : fa ? `${num(lang, done)} مورد ذخیره شد` : `${done} saved`}
        </span>
      </div>
      <ol className="divide-y divide-p-line">
        {steps.map((s) => (
          <StepRow key={s.id} step={s} lang={lang} chosen={chosen.has(s.id)} busy={busy} onToggle={() => onToggle(s.id)} onUndo={mayUndo(s) ? () => onUndo(s.id) : null} />
        ))}
      </ol>
      {waiting.length ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-p-line bg-p-surface-2 px-4 py-3">
          <Button tone="primary" disabled={busy || !picked.length} onClick={onSave} icon={busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}>
            {publishes ? (fa ? `ذخیره و انتشار ${num(lang, picked.length)} مورد` : `Save and publish ${picked.length}`) : fa ? `ذخیره ${num(lang, picked.length)} مورد` : `Save ${picked.length}`}
          </Button>
          <Button tone="ghost" disabled={busy} onClick={onDiscard}>
            {fa ? "هیچ کدام" : "None of these"}
          </Button>
          {publishes ? <span className="basis-full text-[13px] text-p-ink-3">{fa ? "مواردی که نشان چشم دارند همان لحظه در سایت عمومی دیده می شوند." : "Items with the eye show on the public website straight away."}</span> : null}
        </div>
      ) : done > 1 && undoable === done ? (
        <div className="border-t border-p-line bg-p-surface-2 px-4 py-3">
          <Button tone="ghost" size="sm" disabled={busy} onClick={() => onUndo(null)} icon={<Undo2 className="size-4" />}>
            {fa ? "برگرداندن همه" : "Undo all"}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

function StepRow({ step: s, lang, chosen, busy, onToggle, onUndo }: { step: Step; lang: Lang; chosen: boolean; busy: boolean; onToggle: () => void; onUndo: (() => void) | null }) {
  const fa = lang === "fa";
  const off = s.state === "skipped" || s.state === "undone" || (s.state === "waiting" && !chosen);
  const problem = s.error ? (why[s.error]?.[lang] ?? (fa ? "ذخیره نشد" : "It wasn't saved")) : null;
  const head = (
    <>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn("text-sm font-semibold", off && "text-p-ink-3")} dir="auto">{s.title}</span>
        <Pill tone={s.action === "change" ? "info" : "brand"}>{`${verb[s.action][lang]} · ${THINGS[s.thing].label[lang]}`}</Pill>
        {s.area === "website" ? (
          <Pill tone="gold">
            {s.visible ? <Eye className="size-3.5" /> : <Globe2 className="size-3.5" />}
            {s.visible ? (fa ? "در سایت عمومی" : "On the public website") : fa ? "سایت، پیش نویس" : "Website, draft"}
          </Pill>
        ) : null}
        {s.state === "undone" ? <Pill>{fa ? "برگردانده شد" : "Undone"}</Pill> : null}
        {s.state === "skipped" ? <Pill>{fa ? "کنار گذاشته شد" : "Left out"}</Pill> : null}
      </span>
    </>
  );
  return (
    <li className="flex gap-3 px-4 py-3" data-step-state={s.state}>
      <span className="grid size-6 shrink-0 place-items-center">
        {s.state === "waiting" ? (
          <input type="checkbox" id={`step-${s.id}`} checked={chosen} disabled={busy} onChange={onToggle} className="size-[18px] accent-[var(--p-brand)]" />
        ) : s.state === "saving" ? (
          <Loader2 className="size-4 animate-spin text-p-ink-3" />
        ) : s.state === "done" ? (
          <Check className="size-5 text-p-ok" aria-label={fa ? "ذخیره شد" : "Saved"} />
        ) : s.state === "failed" ? (
          <CircleAlert className="size-5 text-p-danger" aria-label={fa ? "ذخیره نشد" : "Not saved"} />
        ) : (
          <Minus className="size-4 text-p-ink-3" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        {s.state === "waiting" ? (
          <label htmlFor={`step-${s.id}`} className="block cursor-pointer">
            {head}
          </label>
        ) : (
          head
        )}
        {problem ? <p className="mt-1 text-[13px] text-p-danger">{problem}</p> : null}
        <dl className={cn("mt-1.5 grid gap-1 text-[13px]", off && "opacity-60")}>
          {s.changes.filter((c) => c.before !== null || c.after !== s.title).map((c) => (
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
      </div>
      {s.state === "done" && onUndo ? (
        <IconButton size="sm" label={fa ? "برگرداندن" : "Undo"} disabled={busy} onClick={onUndo}>
          <Undo2 className="size-4" />
        </IconButton>
      ) : null}
    </li>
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
