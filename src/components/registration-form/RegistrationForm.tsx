"use client";

import { AlertCircle, ArrowLeft, ArrowRight, Check, Download, Eye, LoaderCircle, Mail, Plus, Printer, RotateCcw, Send, Share2, Trash2 } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import "@/app/registration-form.css";
import { FormPreview } from "@/components/registration-form/FormPreview";
import { SignaturePad, StampPicker } from "@/components/registration-form/SignaturePad";
import { rememberContact, rememberedContact, useInbox, useSendInquiry } from "@/components/requests/inbox";
import { SendProblem, SentNote } from "@/components/requests/SentNote";
import { makePdf, type Extras } from "@/lib/form-canvas";
import { OFFICE_EMAIL } from "@/lib/public-requests";
import { STEPS, STEP_PAGE, TERMS, emptyForm, fasciaLetters, formProblems, formSummary, namedPeople, persianDigits, SLOTS, totals, type FormValues, type StepKey } from "@/lib/registration-form";
import { firstPhone } from "@/lib/website-inquiry";

type Lang = "fa" | "en";

const DRAFT = "aratta.registration-form.jimex-1405";
const FILE = "jimex-1405-registration-form-filled.pdf";
const AREAS = [15, 18, 24, 36, 54, 72];

const stepLabels: Record<StepKey, { fa: string; en: string }> = {
  company: { fa: "شرکت", en: "Company" },
  stand: { fa: "غرفه", en: "Stand" },
  fascia: { fa: "سردر", en: "Fascia" },
  people: { fa: "کارت‌ها", en: "Badges" },
  sign: { fa: "امضا", en: "Signature" },
  finish: { fa: "پایان", en: "Finish" },
};

const inputClass =
  "h-12 w-full rounded-2xl border border-ink/14 bg-shade/28 px-4 text-ink outline-none transition placeholder:text-ink-30 focus:border-aqua-200/60 focus:ring-4 focus:ring-aqua-200/10 aria-[invalid=true]:border-[var(--danger)]";

/** Today in the Persian calendar, the way the form asks for it. */
function today(fa: boolean) {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Tehran" }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const date = `${get("year")}/${get("month")}/${get("day")}`;
  return fa ? persianDigits(date) : date;
}

/** Only known fields of the right kind come back from the saved draft. */
function readDraft(raw: string | null): Partial<FormValues> {
  const saved = JSON.parse(raw ?? "null") as Record<string, unknown> | null;
  if (!saved || typeof saved !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [key, empty] of Object.entries(emptyForm)) {
    const value = saved[key];
    if (key === "people") {
      if (Array.isArray(value)) out.people = value.slice(0, TERMS.maxBadges).map((p: { first?: unknown; last?: unknown } | null) => ({ first: String(p?.first ?? ""), last: String(p?.last ?? "") }));
    } else if (typeof value === typeof empty) out[key] = value;
  }
  if (Array.isArray(out.people) && !out.people.length) delete out.people;
  return out as Partial<FormValues>;
}

export function RegistrationForm({ lang, exhibition }: { lang: Lang; exhibition: string }) {
  const fa = lang === "fa";
  const t = (persian: string, english: string) => (fa ? persian : english);
  const n = (value: number) => (fa ? value.toLocaleString("fa-IR") : value.toLocaleString("en-US"));

  const [v, setV] = useState<FormValues>(emptyForm);
  const [extras, setExtras] = useState<Extras>({ signature: [], stamp: null });
  const [step, setStep] = useState<StepKey>("company");
  const [page, setPage] = useState(2);
  const [field, setField] = useState<keyof FormValues | null>(null);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [visited, setVisited] = useState<ReadonlySet<StepKey>>(new Set());
  const [busy, setBusy] = useState<"download" | "print" | "share" | null>(null);
  const [failed, setFailed] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [canShare, setCanShare] = useState(false);
  /** The answers asked for beside the send button; they stay there while they are being typed. */
  const [asked, setAsked] = useState<ReadonlyArray<keyof FormValues>>([]);
  const restored = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const inbox = useInbox();
  const { state: sending, send, reset: resetSending } = useSendInquiry();

  useEffect(() => {
    let draft: Partial<FormValues> = {};
    try {
      draft = readDraft(window.localStorage.getItem(DRAFT));
    } catch {
      /* storage blocked or an old draft: start empty */
    }
    const known = rememberedContact();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore once after mount, so server and first client render match
    setV({ ...emptyForm, nameFa: known?.company ?? "", manager: known?.name ?? "", phone: known?.phone ?? "", email: known?.email ?? "", signedOn: today(fa), ...draft });
    try {
      setCanShare(Boolean(navigator.canShare?.({ files: [new File(["x"], FILE, { type: "application/pdf" })] })));
    } catch {
      setCanShare(false);
    }
    restored.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);
  useEffect(() => {
    // The untouched first state is never written over a saved draft.
    if (!restored.current || v === emptyForm) return;
    try {
      window.localStorage.setItem(DRAFT, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  }, [v]);

  const problems = useMemo(() => formProblems(v), [v]);
  const sum = useMemo(() => totals(v), [v]);
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setV((old) => ({ ...old, [key]: value }));
    if (sending.status === "failed") resetSending();
  };

  const go = useCallback((next: StepKey) => {
    setVisited((old) => new Set(old).add(step));
    setStep(next);
    setAsked([]);
    setPage(STEP_PAGE[next]);
    setField(null);
    // The next questions start at the top of the card, also on a phone.
    requestAnimationFrame(() => {
      const box = top.current?.getBoundingClientRect();
      if (box && (box.top < 0 || box.top > window.innerHeight * 0.6)) top.current?.scrollIntoView({ block: "start" });
      top.current?.focus({ preventScroll: true });
    });
  }, [step]);

  const index = STEPS.indexOf(step);
  const problemOf = (key: keyof FormValues) => {
    const p = problems.find((x) => x.field === key);
    if (!p) return null;
    const empty = !v[key];
    // An empty line that may stay empty is only mentioned at the end.
    if (!touched.has(key) && !visited.has(p.step)) return null;
    return p.needed || !empty ? p.text[lang] : null;
  };
  const line = (key: keyof FormValues) => ({
    id: `rf-${key}`,
    value: v[key] as string,
    "aria-invalid": Boolean(problemOf(key)) || undefined,
    "aria-describedby": problemOf(key) ? `rf-${key}-note` : undefined,
    onChange: (e: { target: { value: string } }) => set(key, e.target.value as never),
    onFocus: () => {
      setField(key);
      const slot = SLOTS[key];
      if (slot) setPage(slot[0]);
    },
    onBlur: () => setTouched((old) => new Set(old).add(key)),
    className: inputClass,
  });

  async function withPdf(kind: "download" | "print" | "share", deliver: (file: File) => void | Promise<void>) {
    if (busy) return false;
    setBusy(kind);
    setFailed(false);
    try {
      const blob = await makePdf(v, extras, fa ? `فرم ثبت‌نام جیمکس ۱۴۰۵، ${v.nameFa || "پرشده"}` : `JIMEX 1405 registration form, ${v.nameEn || v.nameFa || "filled in"}`);
      await deliver(new File([blob], FILE, { type: "application/pdf" }));
      return true;
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
      return false;
    } finally {
      setBusy(null);
    }
  }
  const save = () =>
    withPdf("download", (file) => {
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = FILE;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });
  const print = () => {
    // Opened at once, so the browser does not take it for a pop-up.
    const tab = window.open("", "_blank");
    void withPdf("print", (file) => {
      const url = URL.createObjectURL(file);
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 600_000);
    }).then((ok) => (ok ? undefined : tab?.close()));
  };
  const share = () => withPdf("share", (file) => navigator.share({ files: [file], title: FILE }));

  const needed = problems.filter((p) => p.needed);
  const optional = problems.filter((p) => !p.needed);
  const contactName = ([v.manager, v.ceo, v.signer].map((name) => name.trim()).find((name) => name.length > 1) ?? "").slice(0, 120);
  const summary = useMemo(() => formSummary(lang, v, exhibition), [lang, v, exhibition]);
  const mail = useMemo(() => {
    const subject = fa ? `فرم ثبت‌نام جیمکس ۱۴۰۵ - ${v.nameFa}` : `JIMEX 1405 registration form - ${v.nameEn || v.nameFa}`;
    const body = [
      fa ? "با سلام، فرم تکمیل‌شدهٔ ثبت‌نام پیوست است." : "Hello, the completed registration form is attached.",
      "",
      `${fa ? "شرکت" : "Company"}: ${v.nameFa}`,
      `${fa ? "نام" : "Name"}: ${contactName}`,
      `${fa ? "تلفن" : "Phone"}: ${v.phone}`,
      sum.all ? `${fa ? "متراژ" : "Area"}: ${fa ? persianDigits(sum.all) : sum.all} ${fa ? "متر مربع" : "m²"}` : null,
    ].filter((row) => row !== null).join("\n");
    return `mailto:${OFFICE_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [fa, v.nameFa, v.nameEn, v.phone, contactName, sum.all]);
  const submit = () => {
    if (needed.length) {
      // The button always answers: what is still missing is asked for right here.
      const fields = Array.from(new Set(needed.map((p) => p.field)));
      setAsked((old) => [...old, ...fields.filter((key) => !old.includes(key))]);
      setTouched((old) => new Set([...old, ...fields]));
      setTimeout(() => document.getElementById(`rf-${fields[0]}`)?.focus(), 60);
      return;
    }
    const contact = { name: contactName, company: v.nameFa.trim(), email: v.email.trim(), phone: firstPhone(v.phone) };
    rememberContact(contact);
    void send({ kind: "booth", lang, contact, exhibition, area: sum.all || null, message: summary });
  };
  const fix = (key: keyof FormValues, to: StepKey) => {
    setTouched((old) => new Set(old).add(key));
    go(to);
    setTimeout(() => document.getElementById(`rf-${key}`)?.focus(), 60);
  };
  const clear = () => {
    setV({ ...emptyForm, signedOn: today(fa) });
    setExtras({ signature: [], stamp: null });
    setTouched(new Set());
    setVisited(new Set());
    setAsked([]);
    setClearing(false);
    resetSending();
    go("company");
  };

  const Forward = fa ? ArrowLeft : ArrowRight;
  const Back = fa ? ArrowRight : ArrowLeft;
  const field_ = (key: keyof FormValues, label: string, input: ReactNode, more: { hint?: string; wide?: boolean; needed?: boolean } = {}) => (
    <div className={more.wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={`rf-${key}`} className="mb-2 flex items-baseline justify-between gap-3 text-sm font-semibold text-ink-82">
        <span>
          {label}
          {more.needed ? <span className="ms-1 text-[var(--gold)]" aria-hidden="true">*</span> : null}
        </span>
        {more.hint ? <span className="text-xs font-normal text-ink-58">{more.hint}</span> : null}
      </label>
      {input}
      {problemOf(key) ? (
        <p id={`rf-${key}-note`} className="mt-1.5 text-sm text-[var(--danger)]">
          {problemOf(key)}
        </p>
      ) : null}
    </div>
  );
  const ltr = { dir: "ltr" as const, style: { textAlign: fa ? ("right" as const) : ("left" as const) } };
  /** The answers the request cannot do without: in their own step, and beside the send button when one is missing. */
  const sendFields = {
    nameFa: () => field_("nameFa", t("نام شرکت به فارسی", "Company name in Persian"), <input {...line("nameFa")} dir="auto" autoComplete="organization" maxLength={80} />, { needed: true }),
    phone: () => field_("phone", t("تلفن", "Phone"), <input {...line("phone")} {...ltr} type="tel" autoComplete="tel" maxLength={24} />, { needed: true }),
    email: () => field_("email", t("ایمیل", "Email"), <input {...line("email")} {...ltr} type="email" autoComplete="email" maxLength={90} />),
    manager: () => field_("manager", t("نام مسئول غرفه", "Stand manager"), <input {...line("manager")} dir="auto" autoComplete="name" maxLength={50} />, { needed: true }),
    hallArea: () => field_("hallArea", t("سالن سرپوشیده", "Covered hall"), <input {...line("hallArea")} {...ltr} placeholder={t("متر مربع", "m²")} inputMode="decimal" maxLength={7} />, { hint: t("متری ۴٬۵۰۰٬۰۰۰ تومان", "4,500,000 toman per m²"), needed: true }),
    openArea: () => field_("openArea", t("فضای باز", "Open air"), <input {...line("openArea")} {...ltr} placeholder={t("متر مربع", "m²")} inputMode="decimal" maxLength={7} />, { hint: t("متری ۲٬۲۰۰٬۰۰۰ تومان", "2,200,000 toman per m²") }),
  } satisfies Partial<Record<keyof FormValues, () => ReactNode>>;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-start [&>*]:min-w-0">
      <div>
        <ol className="flex gap-1.5 sm:gap-2" aria-label={t("بخش‌های فرم", "Parts of the form")}>
          {STEPS.map((key, i) => {
            const done = visited.has(key) && !problems.some((p) => p.step === key && p.needed);
            return (
              <li key={key} className={step === key ? "min-w-0 flex-1" : "min-w-0 sm:flex-1"}>
                <button
                  type="button"
                  onClick={() => go(key)}
                  aria-current={step === key ? "step" : undefined}
                  aria-label={stepLabels[key][lang]}
                  className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border px-2.5 text-sm font-bold transition ${step === key ? "border-gilt-200/45 bg-gilt-200/12 text-ink" : "border-ink/10 bg-ink/[0.03] text-ink-62 hover:border-ink/25"}`}
                >
                  {done && step !== key ? <Check size={15} className="shrink-0 text-[var(--success)]" /> : <span className={fa ? "shrink-0" : "font-latin shrink-0"}>{n(i + 1)}</span>}
                  <span className={step === key ? "truncate" : "hidden truncate xl:inline"}>{stepLabels[key][lang]}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <div ref={top} tabIndex={-1} className="glass mt-4 scroll-mt-28 rounded-[2rem] p-5 outline-none sm:p-7">
          {step === "company" ? (
            <Part title={t("مشخصات شرکت", "Your company")} note={t("بخش‌های ستاره‌دار برای ارسال به شرکت اَرَتَ لازم است؛ بقیه را هر وقت خواستید کامل کنید.", "The starred lines are needed to send the form to Aratta. The rest can wait.")}>
              <div className="grid gap-5 sm:grid-cols-2">
                {sendFields.nameFa()}
                {field_("nameEn", t("نام شرکت به انگلیسی", "Company name in English"), <input {...line("nameEn")} {...ltr} maxLength={60} />)}
                {field_("nationalId", t("شناسهٔ ملی شرکت", "Company national ID"), <input {...line("nationalId")} {...ltr} inputMode="numeric" maxLength={14} />, { hint: t("۱۱ رقم", "11 digits") })}
                {field_("activity", t("زمینهٔ فعالیت", "Field of activity"), <input {...line("activity")} dir="auto" maxLength={90} />)}
                {field_("address", t("نشانی دفتر مرکزی", "Head office address"), <input {...line("address")} dir="auto" autoComplete="street-address" maxLength={150} />, { wide: true })}
                {field_("postalCode", t("کد پستی", "Postal code"), <input {...line("postalCode")} {...ltr} inputMode="numeric" autoComplete="postal-code" maxLength={14} />, { hint: t("۱۰ رقم", "10 digits") })}
                {sendFields.phone()}
                {field_("fax", t("فکس", "Fax"), <input {...line("fax")} {...ltr} type="tel" maxLength={24} />)}
                {sendFields.email()}
                {field_("website", t("وب‌سایت", "Website"), <input {...line("website")} {...ltr} inputMode="url" autoComplete="url" maxLength={90} />, { wide: true })}
                {sendFields.manager()}
                {field_("managerMobile", t("همراه مسئول غرفه", "Stand manager's mobile"), <input {...line("managerMobile")} {...ltr} type="tel" maxLength={20} />)}
                {field_("ceo", t("نام مدیرعامل", "Chief executive"), <input {...line("ceo")} dir="auto" maxLength={50} />)}
                {field_("ceoMobile", t("همراه مدیرعامل", "Chief executive's mobile"), <input {...line("ceoMobile")} {...ltr} type="tel" maxLength={20} />)}
              </div>
            </Part>
          ) : null}

          {step === "stand" ? (
            <Part title={t("متراژ غرفه", "Stand area")} note={t("نرخ‌ها همان است که در صفحهٔ ۲ فرم رسمی چاپ شده؛ حداقل متراژ ۱۵ متر مربع است.", "The rates are the ones printed on page 2 of the official form. The smallest stand is 15 m².")}>
              <div className="grid gap-5 sm:grid-cols-2">
                {sendFields.hallArea()}
                {sendFields.openArea()}
              </div>
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t("متراژهای پرکاربرد سالن", "Common hall sizes")}>
                {AREAS.map((m) => (
                  <button key={m} type="button" aria-pressed={sum.hall === m} onClick={() => set("hallArea", fa ? persianDigits(m) : String(m))} className={`min-h-11 rounded-full border px-4 text-sm font-bold ${sum.hall === m ? "border-gilt-200/50 bg-gilt-200/14 text-ink" : "border-ink/12 text-ink-70 hover:border-ink/28"}`}>
                    {t(`${n(m)} متر`, `${m} m²`)}
                  </button>
                ))}
              </div>
              <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-ink/12 bg-ink/[0.03] p-4">
                <input type="checkbox" checked={v.foreign} onChange={(e) => set("foreign", e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--gold)]" />
                <span>
                  <span className="block font-bold text-ink">{t("شرکت خارجی هستیم یا برند خارجی نمایش می‌دهیم", "We are a foreign company or will show a foreign brand")}</span>
                  <span className="mt-1 block text-sm leading-7 text-ink-62">{t("طبق فرم، شرکت خارجی متری ۱۵۰ یورو می‌پردازد؛ برای نمایندهٔ برند خارجی ۷۰ درصد متراژ ریالی و ۳۰ درصد با نرخ متری ۱۰۰ یورو حساب می‌شود. شرکت اَرَتَ مبلغ دقیق را اعلام می‌کند.", "By the form, a foreign company pays 150 euro per m². For representatives of a foreign brand, 70% of the area is charged in rial and 30% at 100 euro per m². The office works out the exact amount.")}</span>
                </span>
              </label>
              {sum.all ? (
                <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-gilt-200/30 bg-gilt-200/[0.07] p-4">
                    <dt className="text-sm text-ink-70">{t("جمع با نرخ چاپ‌شده در فرم", "Total at the form's printed rate")}</dt>
                    <dd className="mt-1 text-xl font-black text-ink">{sum.toman ? t(`${n(sum.toman)} تومان`, `${n(sum.toman)} toman`) : t("با شرکت اَرَتَ حساب می‌شود", "Worked out with Aratta")}</dd>
                  </div>
                  <div className="rounded-2xl border border-ink/12 bg-ink/[0.03] p-4">
                    <dt className="text-sm text-ink-70">{t("سهم کارت شناسایی", "Badges for this area")}</dt>
                    <dd className="mt-1 text-xl font-black text-ink">{t(`${n(sum.badges)} نفر`, `${sum.badges} people`)}</dd>
                  </div>
                </dl>
              ) : null}
              <p className="mt-5 text-sm leading-7 text-ink-62">
                {t("نرخ سالن برای فضای بدون تجهیزات است. در غرفه‌های کمتر از ۳۰ متر، ساخت غرفه توسط خودتان فقط با هماهنگی برگزارکننده انجام می‌شود.", "The hall rate is for space without equipment. Below 30 m², building your own stand needs the organiser's agreement.")}
              </p>
            </Part>
          ) : null}

          {step === "fascia" ? (
            <Part title={t("نام روی سردر غرفه", "The name on your fascia")} note={t("برای غرفه‌های پیش‌ساخته است و عیناً همین‌طور چاپ می‌شود. هر خانه یک حرف؛ حداکثر ۱۸ خانه.", "For shell scheme stands. It is printed exactly as written here: one letter per box, 18 at most.")}>
              {(["fasciaFa", "fasciaEn"] as const).map((key) => {
                const letters = fasciaLetters(v[key]);
                const persian = key === "fasciaFa";
                const source = (persian ? v.nameFa : v.nameEn).trim();
                return (
                  <div key={key} className="mb-7 last:mb-0">
                    {field_(key, persian ? t("به فارسی", "In Persian") : t("به لاتین", "In Latin letters"), <input {...line(key)} dir={persian ? "rtl" : "ltr"} maxLength={24} />, { hint: t(`${n(letters.length)} از ${n(TERMS.fasciaCells)}`, `${letters.length} of ${TERMS.fasciaCells}`) })}
                    <div className="rf-cells mt-3" dir={persian ? "rtl" : "ltr"} aria-hidden="true">
                      {Array.from({ length: TERMS.fasciaCells }, (_, i) => (
                        <span key={i}>{letters[i]}</span>
                      ))}
                    </div>
                    {source && source !== v[key].trim() && fasciaLetters(source).length === Array.from(source.replace(/\s+/g, " ")).length ? (
                      <button type="button" onClick={() => set(key, source)} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-[var(--gold)] hover:text-ink">
                        {t("همان نام شرکت را بگذار", "Use the company name")}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </Part>
          ) : null}

          {step === "people" ? (
            <Part
              title={t("کارت شناسایی نفرات غرفه", "Badges for your team")}
              note={
                sum.badges
                  ? t(`برای ${n(sum.all)} متر، ${n(sum.badges)} کارت صادر می‌شود (هر ۱۵ متر، ۲ نفر). نام‌ها را لاتین بنویسید.`, `${sum.all} m² gives you ${sum.badges} badges (two for every 15 m²). Write the names in Latin letters.`)
                  : t("هر ۱۵ متر مربع، ۲ کارت دارد. نام‌ها را لاتین بنویسید.", "Two badges for every 15 m². Write the names in Latin letters.")
              }
            >
              <ul className="grid gap-3">
                {v.people.map((person, i) => {
                  const change = (part: "first" | "last", value: string) => set("people", v.people.map((p, j) => (j === i ? { ...p, [part]: value } : p)));
                  return (
                    <li key={i} className="flex items-center gap-2 border-b border-ink/10 pb-3 last:border-0 sm:border-0 sm:pb-0">
                      <span className="w-6 shrink-0 text-center text-sm font-bold text-ink-58">{n(i + 1)}</span>
                      <span className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                      <input id={i ? undefined : "rf-people"} value={person.first} onChange={(e) => change("first", e.target.value)} dir="ltr" maxLength={24} placeholder="First name" aria-label={t(`نام نفر ${n(i + 1)}`, `First name, person ${i + 1}`)} className={inputClass} />
                      <input value={person.last} onChange={(e) => change("last", e.target.value)} dir="ltr" maxLength={28} placeholder="Last name" aria-label={t(`نام خانوادگی نفر ${n(i + 1)}`, `Last name, person ${i + 1}`)} className={inputClass} />
                      </span>
                      <button type="button" disabled={v.people.length < 2} onClick={() => set("people", v.people.filter((_, j) => j !== i))} aria-label={t(`حذف نفر ${n(i + 1)}`, `Remove person ${i + 1}`)} className="rf-round shrink-0">
                        <Trash2 size={16} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {v.people.length < Math.max(2, sum.badges) ? (
                <button type="button" onClick={() => set("people", [...v.people, { first: "", last: "" }])} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-2xl border border-ink/16 px-4 text-sm font-bold text-ink hover:border-ink/30">
                  <Plus size={17} />
                  {t("نفر بعدی", "Add a person")}
                </button>
              ) : null}
              {namedPeople(v.people).length ? problems.filter((p) => p.field === "people").map((p) => (
                <p key={p.text.en} className="mt-3 text-sm text-[var(--danger)]">{p.text[lang]}</p>
              )) : null}
              <p className="mt-5 text-sm leading-7 text-ink-62">{t("طبق فرم، پس از تحویل به برگزارکننده نام‌ها عوض نمی‌شود و برای مهمان خارجی کپی گذرنامه لازم است.", "By the form, names cannot be changed after it is handed in, and foreign guests need to send a copy of their passport.")}</p>
            </Part>
          ) : null}

          {step === "sign" ? (
            <Part title={t("تعهد و امضا", "Declaration and signature")} note={t("شرایط کامل در صفحه‌های ۲، ۴ و ۵ فرم آمده است. پیش از امضا آن‌ها را بخوانید.", "The full terms are on pages 2, 4 and 5 of the form, in Persian. Read them before signing.")}>
              <div className="mb-5 flex flex-wrap gap-2">
                {[2, 4, 5].map((p) => (
                  <button key={p} type="button" onClick={() => { setPage(p); dialog.current?.showModal(); }} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink/14 px-4 text-sm font-bold text-ink hover:border-ink/30">
                    <Eye size={16} />
                    {t(`خواندن صفحهٔ ${n(p)}`, `Read page ${p}`)}
                  </button>
                ))}
              </div>
              <ul className="mb-6 grid list-disc gap-1.5 ps-5 text-sm leading-7 text-ink-70">
                <li>{t("انصراف در کمتر از ۳۰ روز تا افتتاح پذیرفته نمی‌شود و وجه پرداختی برنمی‌گردد.", "Withdrawing less than 30 days before the opening is not accepted and nothing is refunded.")}</li>
                <li>{t("انصراف کتبی پیش از آن، با کسر ۳۰ درصد وجه واریزی همراه است.", "A written withdrawal before that costs 30% of what was paid.")}</li>
                <li>{t("اگر خودتان غرفه می‌سازید، غرفه‌ساز را حداکثر ۲۰ روز پیش از افتتاح کتبی معرفی کنید.", "If you build your own stand, name your builder in writing at least 20 days before the opening.")}</li>
              </ul>
              <div className="grid gap-5 sm:grid-cols-2">
                {field_("signer", t("نام مدیرعامل یا نمایندهٔ قانونی", "Chief executive or legal representative"), <input {...line("signer")} dir="auto" autoComplete="name" maxLength={50} />)}
                {field_("signerRole", t("سمت", "Position"), <input {...line("signerRole")} dir="auto" maxLength={40} />)}
                {field_("signedOn", t("تاریخ", "Date"), <input {...line("signedOn")} {...ltr} inputMode="numeric" maxLength={12} />, { hint: t("سال/ماه/روز", "Persian calendar, year/month/day") })}
              </div>
              <label htmlFor="rf-agreed" className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-gilt-200/30 bg-gilt-200/[0.06] p-4">
                <input id="rf-agreed" type="checkbox" checked={v.agreed} onChange={(e) => set("agreed", e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--gold)]" />
                <span className="text-sm leading-7 text-ink-82">
                  {v.foreign
                    ? t("اطلاعات و مقررات نمایشگاه را خوانده‌ام، فرم درخواست مشارکت را تکمیل می‌کنم و رعایت مفاد آن را تعهد می‌دهم.", "I have read the exhibition's information and rules, I am completing this request to take part, and I undertake to keep to them.")
                    : t("اطلاعات و مقررات نمایشگاه را خوانده‌ام، فرم درخواست مشارکت را تکمیل می‌کنم و رعایت مفاد آن را تعهد می‌دهم؛ اگر کالا یا برند خارجی نمایش بدهم، هزینهٔ غرفه را ارزی و ریالی می‌پردازم.", "I have read the exhibition's information and rules, I am completing this request to take part, and I undertake to keep to them. If I show foreign goods or brands, I will pay for the stand partly in foreign currency.")}
                </span>
              </label>
              <div className="mt-6">
                <h4 className="mb-2 text-sm font-semibold text-ink-82">{t("امضا (اختیاری)", "Signature (optional)")}</h4>
                <SignaturePad lang={lang} value={extras.signature} onChange={(signature) => setExtras((old) => ({ ...old, signature }))} />
              </div>
              <div className="mt-5">
                <h4 className="mb-2 text-sm font-semibold text-ink-82">{t("مهر شرکت (اختیاری)", "Company stamp (optional)")}</h4>
                <StampPicker lang={lang} value={extras.stamp} onChange={(stamp) => setExtras((old) => ({ ...old, stamp }))} />
              </div>
              <p className="mt-4 text-sm leading-7 text-ink-62">{t("می‌توانید این دو را خالی بگذارید و برگهٔ چاپ‌شده را دستی مهر و امضا کنید. امضا و مهر ذخیره نمی‌شود و با بستن صفحه پاک می‌شود.", "You can leave both empty, then sign and stamp the printed copy by hand. The signature and the stamp are not saved and go when you close the page.")}</p>
            </Part>
          ) : null}

          {step === "finish" ? (
            <Part title={needed.length ? t("بازبینی و دریافت فرم", "Check and download") : t("فرم شما آماده است", "Your form is ready")} note={t("هر هفت صفحهٔ فرم رسمی با پاسخ‌های شما، در یک فایل PDF.", "All seven pages of the official form with your answers, in one PDF.")}>
              {problems.length ? (
                <div className="mb-6 rounded-2xl border border-ink/12 bg-ink/[0.03] p-4">
                  <p className="flex items-center gap-2 font-bold text-ink">
                    <AlertCircle size={18} className="shrink-0 text-[var(--gold)]" />
                    {needed.length ? t("برای ارسال به شرکت اَرَتَ، این‌ها لازم است", "Needed before it can go to Aratta") : t("این‌ها هنوز خالی است یا بازبینی می‌خواهد", "Still empty, or worth another look")}
                  </p>
                  <ul className="mt-2">
                    {[...needed, ...optional].map((p) => (
                      <li key={p.field + p.text.en}>
                        <button type="button" onClick={() => fix(p.field, p.step)} className="flex min-h-11 w-full items-center justify-between gap-3 text-start text-sm text-ink-82 hover:text-ink">
                          <span>
                            {p.needed ? <span className="me-1 text-[var(--gold)]" aria-hidden="true">*</span> : null}
                            {p.text[lang]}
                          </span>
                          <span className="shrink-0 font-bold text-[var(--gold)]">{stepLabels[p.step][lang]}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={save} disabled={Boolean(busy)} className="liquid-button liquid-button--gold inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-5 font-black sm:col-span-2">
                  {busy === "download" ? <LoaderCircle size={19} className="animate-spin" /> : <Download size={19} />}
                  {t("دانلود فرم پرشده (PDF)", "Download the filled-in form (PDF)")}
                </button>
                <button type="button" onClick={print} disabled={Boolean(busy)} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-ink/16 px-4 font-bold text-ink hover:border-ink/30 ${canShare ? "" : "sm:col-span-2"}`}>
                  {busy === "print" ? <LoaderCircle size={18} className="animate-spin" /> : <Printer size={18} />}
                  {t("باز کردن برای چاپ", "Open to print")}
                </button>
                {canShare ? (
                  <button type="button" onClick={share} disabled={Boolean(busy)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-ink/16 px-4 font-bold text-ink hover:border-ink/30">
                    {busy === "share" ? <LoaderCircle size={18} className="animate-spin" /> : <Share2 size={18} />}
                    {t("فرستادن فایل با گوشی", "Share the file")}
                  </button>
                ) : null}
              </div>
              {failed ? (
                <p role="alert" className="mt-3 text-sm leading-7 text-[var(--danger)]">{t("فایل ساخته نشد. اتصال اینترنت را بررسی کنید و دوباره بزنید؛ پاسخ‌هایتان سر جایشان است.", "The file could not be made. Check your connection and try again. Your answers are safe.")}</p>
              ) : null}

              <div className="mt-7 border-t border-ink/12 pt-6">
                <h4 className="text-lg font-black text-ink">{t("ارسال به شرکت اَرَتَ", "Send it to Aratta")}</h4>
                {sending.status === "sent" ? (
                  <div className="mt-4">
                    <SentNote lang={lang} reference={sending.reference} onAgain={resetSending} againLabel={t("ارسال دوباره پس از ویرایش", "Send again after a change")} />
                  </div>
                ) : inbox ? (
                  <>
                    <p className="mt-2 text-sm leading-7 text-ink-66">{t("فرم پرشده همین حالا به کارشناسان اَرَتَ می‌رسد و شمارهٔ پیگیری می‌گیرید. نسخهٔ مهر و امضاشده را بعداً با ایمیل یا حضوری تحویل می‌دهید.", "The filled-in form reaches the Aratta team at once and you get a reference number. The stamped, signed copy follows by email or in person.")}</p>
                    {sending.status === "failed" ? (
                      <div className="mt-3">
                        <SendProblem lang={lang} problem={sending.problem} />
                        <a href={mail} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
                          <Mail size={16} />
                          {t("فرستادن با ایمیل", "Send it by email instead")}
                        </a>
                      </div>
                    ) : null}
                    {asked.length ? (
                      <div className="mt-4 rounded-2xl border border-gilt-200/35 bg-gilt-200/[0.06] p-4 sm:p-5">
                        <p role="status" className="flex items-center gap-2 font-bold text-ink">
                          {needed.length ? <AlertCircle size={18} className="shrink-0 text-[var(--gold)]" /> : <Check size={18} className="shrink-0 text-[var(--success)]" />}
                          {needed.length ? t("فقط همین مانده است؛ همین‌جا کامل کنید", "Only this is left; complete it right here") : t("کامل شد. حالا دکمهٔ ارسال را بزنید", "All set. Now press send")}
                        </p>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          {asked.map((key) => (key in sendFields ? <Fragment key={key}>{sendFields[key as keyof typeof sendFields]()}</Fragment> : null))}
                        </div>
                      </div>
                    ) : null}
                    <button type="button" onClick={submit} disabled={sending.status === "sending"} className="liquid-button liquid-button--gold mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 font-black disabled:opacity-60">
                      {sending.status === "sending" ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={18} />}
                      {sending.status === "sending" ? t("در حال ارسال…", "Sending…") : t("ارسال پاسخ‌ها به شرکت اَرَتَ", "Send my answers to Aratta")}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-sm leading-7 text-ink-66">
                      {t("اول فایل را دانلود کنید، بعد ایمیل آماده را باز کنید و فایل را به آن پیوست کنید. نشانی شرکت: ", "Download the file first, then open the ready email and attach it. Aratta's address: ")}
                      <bdi className="font-latin font-bold text-ink">{OFFICE_EMAIL}</bdi>
                    </p>
                    <a href={mail} className="liquid-button mt-4 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl px-5 font-black text-ink">
                      <Mail size={18} />
                      {t("باز کردن ایمیل آماده", "Open the ready email")}
                    </a>
                  </>
                )}
                <p className="mt-5 text-sm leading-7 text-ink-62">
                  {t("این فرم درخواست است و به‌تنهایی غرفه‌ای رزرو نمی‌کند. طبق فرم، اسناد پرداخت و نسخهٔ مهر و امضاشدهٔ فرم ۱ تا پنج روز کاری پس از تکمیل به برگزارکننده تحویل داده می‌شود.", "This form is a request and does not book a stand by itself. By the form, the payment documents and the stamped, signed form 1 are handed to the organiser within five working days.")}
                </p>
              </div>
            </Part>
          ) : null}

          <div className="mt-8 flex items-center justify-between gap-3">
            {index > 0 ? (
              <button type="button" onClick={() => go(STEPS[index - 1])} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-ink/16 px-4 font-bold text-ink hover:border-ink/30 sm:px-5">
                <Back size={18} />
                {t("قبلی", "Back")}
              </button>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => dialog.current?.showModal()} className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap px-1 text-sm font-bold text-[var(--gold)] hover:text-ink lg:hidden">
              <Eye size={18} />
              {t("دیدن برگه", "See page")}
            </button>
            {index < STEPS.length - 1 ? (
              <button type="button" onClick={() => go(STEPS[index + 1])} className="liquid-button liquid-button--gold inline-flex min-h-12 items-center gap-2 rounded-2xl px-6 font-black sm:px-8">
                {t("بعدی", "Next")}
                <Forward size={18} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-1 px-2 text-sm text-ink-62">
          <span>{t("پاسخ‌ها خودکار در همین مرورگر ذخیره می‌شود و تا خودتان نفرستید جایی نمی‌رود.", "Your answers are saved in this browser as you type and go nowhere until you send them.")}</span>
          {clearing ? (
            <span className="inline-flex items-center gap-4">
              <button type="button" onClick={clear} className="min-h-11 font-bold text-[var(--danger)]">{t("بله، همه را پاک کن", "Yes, clear everything")}</button>
              <button type="button" onClick={() => setClearing(false)} className="min-h-11 font-bold text-ink">{t("نه", "No")}</button>
            </span>
          ) : (
            <button type="button" onClick={() => setClearing(true)} className="inline-flex min-h-11 items-center gap-2 font-bold hover:text-ink">
              <RotateCcw size={15} />
              {t("پاک کردن فرم", "Clear the form")}
            </button>
          )}
        </div>
      </div>

      <FormPreview lang={lang} values={v} extras={extras} page={page} onPage={(p) => { setPage(p); setField(null); }} field={field} dialog={dialog} />
    </div>
  );
}

function Part({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-2xl font-black leading-[1.6] text-ink">{title}</h3>
      <p className="mb-6 mt-1.5 leading-8 text-ink-66">{note}</p>
      {children}
    </section>
  );
}
