"use client";

import { AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { inquiryMessages, type InquiryProblem } from "@/lib/website-inquiry";

/** Shown in place of the send button once the office has the request. */
export function SentNote({ lang, reference, onAgain, againLabel }: { lang: "fa" | "en"; reference: string | null; onAgain?: () => void; againLabel?: string }) {
  const fa = lang === "fa";
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} role="status" className="rounded-2xl border border-jade-200/35 bg-jade-200/[0.07] p-5 outline-none">
      <p className="flex items-center gap-2 text-lg font-black text-ink">
        <CheckCircle2 size={22} className="shrink-0 text-[var(--success)]" />
        {fa ? "درخواست شما به شرکت اَرَتَ رسید" : "Aratta has your request"}
      </p>
      <p className="mt-2 text-sm leading-7 text-ink-70">
        {fa ? "همکاران اَرَتَ با شما تماس می‌گیرند. این درخواست رزرو یا تخصیص غرفه نیست." : "The Aratta team will contact you. This request is not a booking or a stand allocation."}
      </p>
      {reference ? (
        <p className="mt-3 text-sm text-ink-70">
          {fa ? "شماره پیگیری: " : "Reference: "}
          <span dir="ltr" className="font-latin select-all rounded-lg border border-ink/14 bg-ink/[0.05] px-2.5 py-1 font-bold tracking-wider text-ink">
            {reference}
          </span>
        </p>
      ) : null}
      {onAgain ? (
        <button type="button" onClick={onAgain} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
          <RotateCcw size={15} />
          {againLabel ?? (fa ? "درخواست تازه" : "New request")}
        </button>
      ) : null}
    </div>
  );
}

export function SendProblem({ lang, problem }: { lang: "fa" | "en"; problem: InquiryProblem }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-sm leading-7 text-[var(--danger)]">
      <AlertTriangle size={16} className="mt-1.5 shrink-0" />
      {inquiryMessages[problem][lang]}
    </p>
  );
}
