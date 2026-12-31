"use client";

import { Copy, LoaderCircle, Mail, Send } from "lucide-react";
import { FormEvent, useId, useMemo, useState } from "react";
import { useInbox, useSendInquiry } from "@/components/requests/inbox";
import { SendProblem, SentNote } from "@/components/requests/SentNote";
import type { SiteContent } from "@/data/aratta-content";
import { mailto as mailLink, validateContact } from "@/lib/public-requests";

type InquiryFormProps = {
  content: SiteContent;
  compact?: boolean;
};

const initialState = { name: "", company: "", email: "", phone: "", interest: "", message: "", website: "" };
type FormState = typeof initialState;

/** One tap fills in the subject; anything else can still be typed. */
const topics = {
  fa: ["درخواست غرفه", "اجاره تجهیزات", "غرفه‌سازی", "حمایت و همکاری", "رسانه و خبر"],
  en: ["Booth request", "Equipment rental", "Stand building", "Sponsorship", "Press"],
};

const secondary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-ink/20 px-5 py-3 text-sm text-ink-85 transition hover:border-ink/35";

export function InquiryForm({ content, compact = false }: InquiryFormProps) {
  const fa = content.lang === "fa";
  const fields = content.registration.fields;
  const inbox = useInbox();
  const { state, send, reset } = useSendInquiry();
  const [form, setForm] = useState<FormState>(initialState);
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState<"" | "mail" | "copied" | "blocked">("");
  const bad = validateContact(form);
  const incomplete = bad.length > 0 || !form.message.trim();

  const { text, mailto } = useMemo(() => {
    const body = [
      `${fields.name}: ${form.name}`,
      `${fields.company}: ${form.company || "-"}`,
      `${fields.email}: ${form.email || "-"}`,
      `${fields.phone}: ${form.phone || "-"}`,
      `${fields.interest}: ${form.interest || "-"}`,
      "",
      `${fields.message}:`,
      form.message,
    ].join("\n");
    const subject = `${form.interest || (fa ? "پیام از وب‌سایت" : "Website message")} - ${form.company || form.name}`;
    return { text: body, mailto: mailLink(subject, body) };
  }, [fa, fields, form]);

  const update = (key: keyof FormState) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  function openMail() {
    if (incomplete) return setTried(true);
    setNote("mail");
    window.location.href = mailto;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (incomplete) return;
    if (!inbox) return openMail();
    void send({
      kind: "contact",
      lang: content.lang,
      contact: { name: form.name, company: form.company, email: form.email, phone: form.phone },
      message: form.interest.trim() ? `${form.interest.trim()}\n\n${form.message}` : form.message,
      website: form.website,
    });
  }

  if (state.status === "sent") {
    return (
      <SentNote
        lang={content.lang}
        reference={state.reference}
        onAgain={() => {
          setForm((f) => ({ ...f, interest: "", message: "" }));
          setTried(false);
          reset();
        }}
      />
    );
  }

  const flagged = (key: "name" | "email" | "phone") => tried && bad.includes(key);
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="sr-only" aria-hidden="true">
        <label>
          {fields.honeypot}
          <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => update("website")(e.target.value)} />
        </label>
      </div>

      <div className={compact ? "grid gap-4" : "grid gap-4 md:grid-cols-2"}>
        <Field label={fields.name} value={form.name} onChange={update("name")} autoComplete="name" invalid={flagged("name")} required />
        <Field label={fields.company} value={form.company} onChange={update("company")} autoComplete="organization" />
        <Field label={fields.phone} value={form.phone} onChange={update("phone")} type="tel" autoComplete="tel" invalid={flagged("phone")} />
        <Field label={fields.email} value={form.email} onChange={update("email")} type="email" autoComplete="email" invalid={flagged("email")} />
      </div>

      <div className="grid gap-3">
        <Field label={fields.interest} value={form.interest} onChange={update("interest")} />
        <div className="flex flex-wrap gap-2" role="group" aria-label={fa ? "موضوع‌های آماده" : "Ready subjects"}>
          {(fa ? topics.fa : topics.en).map((topic) => (
            <button
              key={topic}
              type="button"
              aria-pressed={form.interest === topic}
              onClick={() => update("interest")(form.interest === topic ? "" : topic)}
              className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition ${form.interest === topic ? "hue-term text-[var(--hue)]" : "border-ink/14 text-ink-75 hover:border-ink/35 hover:text-ink"}`}
            >
              {topic}
            </button>
          ))}
        </div>
      </div>
      <label className="grid gap-2">
        <span className="text-sm font-semibold text-ink-82">{fields.message}</span>
        <textarea
          required
          rows={compact ? 4 : 5}
          value={form.message}
          aria-invalid={(tried && !form.message.trim()) || undefined}
          onChange={(event) => update("message")(event.target.value)}
          className={`min-h-32 rounded-3xl border bg-shade/28 px-4 py-3 text-ink outline-none transition placeholder:text-ink-30 focus:border-aqua-200/60 focus:ring-4 focus:ring-aqua-200/10 ${tried && !form.message.trim() ? "border-[var(--danger)]" : "border-ink/12"}`}
        />
      </label>

      <div aria-live="polite" className="empty:hidden">
        {tried && incomplete ? <p className="text-sm text-[var(--danger)]">{fields.error}</p> : null}
        {state.status === "failed" ? <SendProblem lang={content.lang} problem={state.problem} /> : null}
      </div>

      <button
        type="submit"
        disabled={state.status === "sending"}
        className="liquid-button inline-flex min-h-12 items-center justify-center gap-3 rounded-full px-6 py-3 font-bold text-ink disabled:opacity-60"
      >
        {state.status === "sending" ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={18} />}
        {inbox ? (fa ? "ارسال پیام" : "Send message") : fields.submit}
      </button>

      <div className="grid gap-2 sm:grid-cols-2">
        {inbox ? (
          <button type="button" onClick={openMail} className={secondary}>
            <Mail size={17} />
            {fa ? "ارسال با ایمیل خودم" : "Use my own email"}
          </button>
        ) : null}
        <button
          type="button"
          className={`${secondary} ${inbox ? "" : "sm:col-span-2"}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setNote("copied");
            } catch {
              setNote("blocked");
            }
          }}
        >
          <Copy size={17} />
          {fa ? "کپی متن درخواست" : "Copy inquiry text"}
        </button>
      </div>
      <p aria-live="polite" className="text-sm leading-7 text-ink-75 empty:hidden">
        {note === "mail" ? fields.success : null}
        {note === "copied" ? (fa ? "متن درخواست کپی شد." : "Inquiry copied.") : null}
        {note === "blocked"
          ? fa
            ? "کپی خودکار در این مرورگر مجاز نیست؛ متن فرم را انتخاب و کپی کنید."
            : "Clipboard access is unavailable. Select and copy your form text."
          : null}
      </p>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  required,
  invalid,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  invalid?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="grid gap-2">
      <span className="text-sm font-semibold text-ink-82">{label}</span>
      <input
        id={id}
        type={type}
        required={required}
        autoComplete={autoComplete}
        value={value}
        aria-invalid={invalid || undefined}
        dir={type === "text" ? undefined : "ltr"}
        onChange={(event) => onChange(event.target.value)}
        className={`h-12 w-full rounded-full border bg-shade/28 px-4 text-ink outline-none transition placeholder:text-ink-30 focus:border-aqua-200/60 focus:ring-4 focus:ring-aqua-200/10 ${invalid ? "border-[var(--danger)]" : "border-ink/12"}`}
      />
    </label>
  );
}
