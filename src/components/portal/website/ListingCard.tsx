"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { countdownText } from "@/lib/portal/countdown";
import { date, pick } from "@/lib/portal/format";
import type { Exhibition } from "@/lib/portal/types";
import { Pill, Textarea } from "../ui";

/** One exhibition's place on the public website: shown or hidden, inquiries, one-line intro. */
export function ListingCard({
  e,
  lang,
  editable,
  onChange,
}: {
  e: Exhibition;
  lang: "fa" | "en";
  editable: boolean;
  onChange: (patch: Partial<Pick<Exhibition, "website_listed" | "registration_open" | "website_summary_fa" | "website_summary_en">>) => void;
}) {
  const fa = lang === "fa";
  const [summary, setSummary] = useState((fa ? e.website_summary_fa : e.website_summary_en) ?? "");
  const listed = Boolean(e.website_listed);
  const countdown = countdownText(lang, e);
  return (
    <li className="rounded-xl border border-p-line p-3">
      <div className="flex items-start gap-2">
        <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
        <div className="min-w-0 flex-1">
          <p className="text-pretty text-sm font-semibold leading-relaxed">{pick(lang, e.name_fa, e.name_en)}</p>
          <p className="text-xs text-p-ink-3">
            {e.starts_on ? date(lang, e.starts_on) : fa ? "بدون تاریخ" : "No dates"}
            {countdown ? ` · ${countdown}` : ""}
          </p>
        </div>
        {listed ? <Pill tone="ok">{fa ? "روی سایت" : "Live"}</Pill> : <Pill>{fa ? "پنهان" : "Hidden"}</Pill>}
      </div>
      <div className="mt-3 grid gap-2">
        <Toggle label={fa ? "نمایش در سایت" : "Show on website"} on={listed} disabled={!editable} onChange={(v) => onChange({ website_listed: v })} />
        <Toggle
          label={fa ? "پذیرش درخواست غرفه" : "Booth inquiries open"}
          on={Boolean(e.registration_open)}
          disabled={!editable || !listed}
          onChange={(v) => onChange({ registration_open: v })}
        />
        {listed && editable ? (
          <Textarea
            rows={2}
            value={summary}
            placeholder={fa ? "یک جمله معرفی برای سایت (اختیاری)" : "One-line intro for the website (optional)"}
            onChange={(ev) => setSummary(ev.target.value)}
            onBlur={() => {
              const value = summary.trim() || null;
              const current = (fa ? e.website_summary_fa : e.website_summary_en) ?? null;
              if (value !== current) onChange(fa ? { website_summary_fa: value } : { website_summary_en: value });
            }}
            className="text-[13px]"
          />
        ) : null}
        {listed && !e.starts_on ? (
          <p className="text-xs text-p-warn">{fa ? "تاریخ ندارد؛ در سایت «به زودی اعلام می شود» نمایش داده می شود." : "No dates yet; the website shows it as “dates to be announced”."}</p>
        ) : null}
      </div>
    </li>
  );
}

export function Toggle({ label, on, disabled, onChange }: { label: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={cn("flex items-center justify-between gap-3 text-[13px]", disabled && "opacity-50")}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-p-brand" : "bg-p-line-strong")}
      >
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", on ? "start-[1.125rem]" : "start-0.5")} />
      </button>
    </label>
  );
}
