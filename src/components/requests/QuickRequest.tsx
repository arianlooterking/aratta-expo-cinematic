"use client";

import { LoaderCircle, Mail, Send, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { rememberedContact, useInbox, useSendInquiry } from "@/components/requests/inbox";
import { SendProblem, SentNote } from "@/components/requests/SentNote";
import { validateContact, type Contact } from "@/lib/public-requests";
import type { InquiryKind } from "@/lib/website-inquiry";

/**
 * A small request that needs only a name and a way to answer: "notify me" and
 * "send me the hall plan". It is a plain email link until the office inbox is
 * known to be reachable, then the same button opens a short form.
 */
export function QuickRequest({
  lang,
  kind,
  exhibition,
  title,
  intro,
  message,
  mailto,
  className,
  children,
}: {
  lang: "fa" | "en";
  kind: InquiryKind;
  exhibition: string;
  title: string;
  intro: string;
  /** What the office reads when the visitor adds nothing. */
  message: string;
  mailto: string;
  className: string;
  children: ReactNode;
}) {
  const fa = lang === "fa";
  const inbox = useInbox();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [contact, setContact] = useState<Contact>({ name: "", company: "", email: "", phone: "" });
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [tried, setTried] = useState(false);
  const { state, send, reset } = useSendInquiry();
  const bad = tried ? validateContact(contact) : [];

  const field = (key: keyof Contact, label: string, type: string, autoComplete: string, placeholder?: string) => (
    <label className="grid gap-1.5 text-start">
      <span className="text-sm font-semibold text-ink-82">{label}</span>
      <input
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={contact[key]}
        onChange={(e) => setContact((c) => ({ ...c, [key]: e.target.value }))}
        aria-invalid={bad.includes(key) || undefined}
        dir={type === "text" ? undefined : "ltr"}
        className={`h-12 w-full rounded-2xl border bg-shade/28 px-4 text-ink outline-none transition placeholder:text-ink-40 focus:border-aqua-200/60 focus:ring-4 focus:ring-aqua-200/10 ${bad.includes(key) ? "border-[var(--danger)]" : "border-ink/12"}`}
      />
    </label>
  );

  return (
    <>
      <a
        href={mailto}
        aria-haspopup={inbox ? "dialog" : undefined}
        onClick={(e) => {
          if (!inbox) return;
          e.preventDefault();
          const known = rememberedContact();
          if (known && !contact.name) setContact(known);
          if (state.status !== "sending") reset();
          dialog.current?.showModal();
        }}
        className={className}
      >
        {children}
      </a>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="request-dialog m-auto w-[min(30rem,calc(100vw-1.5rem))] overflow-visible bg-transparent p-0 text-ink backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[1.8rem] border border-ink/14 bg-[var(--field-option)] p-5 text-start shadow-2xl sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl font-black leading-8">
              {title}
            </h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label={fa ? "بستن" : "Close"} className="-me-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-60 hover:bg-ink/[0.06] hover:text-ink">
              <X size={20} />
            </button>
          </div>
          <p className="mt-1 text-sm font-bold leading-7 text-[var(--cyan)]">{exhibition}</p>
          {state.status === "sent" ? (
            <div className="mt-5">
              <SentNote lang={lang} reference={state.reference} onAgain={() => dialog.current?.close()} againLabel={fa ? "بستن" : "Close"} />
            </div>
          ) : (
            <form
              noValidate
              className="mt-4 grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                setTried(true);
                if (validateContact(contact).length) return;
                void send({ kind, lang, contact, exhibition, message: note.trim() ? `${message}\n\n${note.trim()}` : message, website });
              }}
            >
              <p className="text-sm leading-7 text-ink-62">{intro}</p>
              <div className="sr-only" aria-hidden="true">
                <input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>
              {field("name", fa ? "نام و نام خانوادگی" : "Full name", "text", "name")}
              <div className="grid gap-4 sm:grid-cols-2">
                {field("phone", fa ? "شماره تماس" : "Phone", "tel", "tel")}
                {field("email", fa ? "ایمیل" : "Email", "email", "email")}
              </div>
              {field("company", fa ? "نام شرکت (اختیاری)" : "Company (optional)", "text", "organization")}
              <label className="grid gap-1.5">
                <span className="text-sm font-semibold text-ink-82">{fa ? "توضیح (اختیاری)" : "Note (optional)"}</span>
                <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="rounded-2xl border border-ink/12 bg-shade/28 px-4 py-3 text-ink outline-none focus:border-aqua-200/60 focus:ring-4 focus:ring-aqua-200/10" />
              </label>
              <div aria-live="polite">
                {bad.length ? <p className="text-sm text-[var(--danger)]">{fa ? "نام و شماره تماس یا ایمیل درست را وارد کنید." : "Enter your name and a valid phone number or email."}</p> : null}
                {state.status === "failed" ? <SendProblem lang={lang} problem={state.problem} /> : null}
              </div>
              <button type="submit" disabled={state.status === "sending"} className="liquid-button inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-black text-ink disabled:opacity-60">
                {state.status === "sending" ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={18} />}
                {fa ? "ارسال به دفتر اَرَتَ" : "Send to the Aratta office"}
              </button>
              <a href={mailto} className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-bold text-ink-60 hover:text-ink">
                <Mail size={15} />
                {fa ? "با ایمیل خودم می‌فرستم" : "Use my own email instead"}
              </a>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
