"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Eye, EyeOff, Loader2, LogOut, PencilLine, RefreshCw, Send, ShieldX, UserPlus } from "lucide-react";
import type { Lang } from "@/lib/lang";
import {
  ACCESS_LIMITS,
  accessRequestMessages,
  accessRequestProblem,
  profileProblem,
  requestStep,
  signUpProblem,
  type AccessRequestProblem,
} from "@/lib/platform/access-requests";
import type { Tables } from "@/lib/platform/database.types";
import { saveRequestPicture, type PictureChoice } from "@/lib/platform/pictures";
import type { SignInProvider } from "@/lib/platform/sign-in";
import { avatarPhoto, avatarPreset } from "@/lib/portal/avatar";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { AuthField, AuthFrame, AuthTextArea, authPrimaryButton, authSecondaryButton } from "./AuthFrame";
import { AvatarArt } from "../avatar-art";
import { PictureField } from "./PictureField";
import { ProviderButtons } from "./ProviderButtons";

type AccessRequest = Tables<"access_requests">;

const copy = {
  fa: {
    joinTitle: "درخواست دسترسی",
    joinLead: "اگر با اَرَتَ کار می‌کنید، حساب بسازید. مدیر سامانه درخواست را بررسی می‌کند و دسترسی شما را تعیین می‌کند.",
    email: "ایمیل",
    password: "گذرواژه",
    passwordHint: "دست‌کم ۱۰ نویسه",
    showPassword: "نمایش گذرواژه",
    hidePassword: "پنهان کردن گذرواژه",
    fullName: "نام و نام خانوادگی",
    phone: "شمارهٔ موبایل",
    company: "شرکت یا سازمان",
    jobTitle: "سمت",
    note: "چرا به سامانه نیاز دارید؟",
    optional: "اختیاری",
    send: "ارسال درخواست",
    sending: "در حال ارسال…",
    haveAccount: "حساب دارید؟",
    signIn: "ورود",
    closedTitle: "ثبت‌نام بسته است",
    closedBody: "فعلاً درخواست تازه پذیرفته نمی‌شود. اگر همکار اَرَتَ هستید، از مدیر سامانه بخواهید شما را اضافه کند.",
    sentTitle: "درخواست ثبت شد",
    sentBody: "اگر این ایمیل تازه باشد، درخواست شما ثبت شده است. برای دیدن وضعیت آن با همین ایمیل و گذرواژه وارد شوید.",
    unconfigured: "اتصال پایگاه داده هنوز تنظیم نشده است.",
    profileTitle: "مشخصات شما",
    profileLead: "مدیر سامانه با این مشخصات درخواست شما را بررسی می‌کند.",
    editTitle: "ویرایش مشخصات",
    save: "ذخیرهٔ تغییرات",
    cancel: "انصراف",
    signedInAs: "با این حساب وارد شده‌اید:",
    waitingTitle: "درخواست شما نزد مدیران است",
    waitingBody: "پس از تأیید، با ورود بعدی مستقیم وارد پورتال می‌شوید.",
    waitingPill: "در انتظار بررسی",
    sentOn: "ارسال شده در",
    checkAgain: "بررسی دوباره",
    editDetails: "ویرایش مشخصات",
    declinedTitle: "درخواست شما پذیرفته نشد",
    reason: "دلیل",
    declinedBody: "اگر فکر می‌کنید اشتباهی رخ داده، با اَرَتَ تماس بگیرید.",
    inactiveTitle: "دسترسی این حساب فعال نیست",
    inactiveBody: "با مدیر سامانه تماس بگیرید.",
    signOut: "خروج",
  },
  en: {
    joinTitle: "Request access",
    joinLead: "Work with Aratta? Create an account. An administrator reviews your request and sets your access.",
    email: "Email",
    password: "Password",
    passwordHint: "At least 10 characters",
    showPassword: "Show password",
    hidePassword: "Hide password",
    fullName: "Full name",
    phone: "Mobile number",
    company: "Company or organisation",
    jobTitle: "Job title",
    note: "Why do you need access?",
    optional: "optional",
    send: "Send request",
    sending: "Sending…",
    haveAccount: "Already have an account?",
    signIn: "Sign in",
    closedTitle: "Registration is closed",
    closedBody: "New requests aren’t being accepted right now. If you work with Aratta, ask an administrator to add you.",
    sentTitle: "Request received",
    sentBody: "If this email is new, your request is in. Sign in with this email and password to follow it.",
    unconfigured: "The database connection hasn’t been configured yet.",
    profileTitle: "About you",
    profileLead: "An administrator reviews your request with these details.",
    editTitle: "Edit your details",
    save: "Save changes",
    cancel: "Cancel",
    signedInAs: "Signed in as",
    waitingTitle: "Your request is with the admins",
    waitingBody: "Once it’s approved, your next visit takes you straight into the portal.",
    waitingPill: "Waiting for review",
    sentOn: "Sent on",
    checkAgain: "Check again",
    editDetails: "Edit details",
    declinedTitle: "Your request was declined",
    reason: "Reason",
    declinedBody: "If you think this is a mistake, contact Aratta.",
    inactiveTitle: "This account’s access isn’t active",
    inactiveBody: "Contact an administrator.",
    signOut: "Sign out",
  },
} as const;

function problemText(lang: Lang, problem: AccessRequestProblem) {
  return accessRequestMessages[problem][lang];
}

export function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </p>
  );
}

function optionalLabel(lang: Lang, label: string) {
  return `${label} (${copy[lang].optional})`;
}

/** Name, mobile, company, title and note: the same on both screens. */
function ProfileFields({ lang, initial, disabled }: { lang: Lang; initial?: Partial<AccessRequest> & { suggestedName?: string | null }; disabled: boolean }) {
  const t = copy[lang];
  return (
    <>
      <AuthField
        label={t.fullName}
        name="full_name"
        required
        autoComplete="name"
        maxLength={ACCESS_LIMITS.name}
        defaultValue={initial?.full_name ?? initial?.suggestedName ?? ""}
        disabled={disabled}
      />
      <AuthField
        label={t.phone}
        name="phone"
        type="tel"
        dir="ltr"
        required
        autoComplete="tel"
        inputMode="tel"
        placeholder="09xx xxx xxxx"
        maxLength={24}
        defaultValue={initial?.phone ?? ""}
        disabled={disabled}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <AuthField
          label={optionalLabel(lang, t.company)}
          name="company"
          autoComplete="organization"
          maxLength={ACCESS_LIMITS.company}
          defaultValue={initial?.company ?? ""}
          disabled={disabled}
        />
        <AuthField
          label={optionalLabel(lang, t.jobTitle)}
          name="job_title"
          autoComplete="organization-title"
          maxLength={ACCESS_LIMITS.jobTitle}
          defaultValue={initial?.job_title ?? ""}
          disabled={disabled}
        />
      </div>
      <AuthTextArea
        label={optionalLabel(lang, t.note)}
        name="note"
        rows={3}
        maxLength={ACCESS_LIMITS.note}
        defaultValue={initial?.note ?? ""}
        disabled={disabled}
      />
    </>
  );
}

function readProfile(form: FormData) {
  const text = (key: string) => String(form.get(key) ?? "");
  return { fullName: text("full_name"), phone: text("phone"), company: text("company"), jobTitle: text("job_title"), note: text("note") };
}

function RequestPicture({ avatar }: { avatar: string }) {
  const photo = avatarPhoto(avatar);
  return (
    <span className="mx-auto block size-20 overflow-hidden rounded-full ring-1 ring-[#10211d]/10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : <AvatarArt preset={avatarPreset({ id: "", avatar_url: avatar })} className="size-full" />}
    </span>
  );
}

export function SignOutButton({ lang }: { lang: Lang }) {
  return (
    <form action="/auth/sign-out" method="post">
      <input type="hidden" name="lang" value={lang} />
      <button type="submit" className={authSecondaryButton}>
        <LogOut aria-hidden className="h-4 w-4 rtl:-scale-x-100" />
        {copy[lang].signOut}
      </button>
    </form>
  );
}

function Notice({ tone, icon, title, children }: { tone: "wait" | "bad" | "ok"; icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  const tones = { wait: "bg-amber-50 text-amber-900", bad: "bg-red-50 text-red-900", ok: "bg-emerald-50 text-emerald-900" };
  return (
    <div className={`flex items-start gap-3 rounded-2xl p-4 ${tones[tone]}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 space-y-1">
        <h2 className="font-semibold">{title}</h2>
        {children ? <div className="space-y-1 text-sm leading-relaxed">{children}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Join */

/**
 * For people outside the company: continue with Google or Apple, or create an
 * email and password account with the profile in one go. The database checks
 * everything again (access_request_sign_up) and answers the same way for an
 * email that already has an account.
 */
export function JoinPanel({
  lang,
  providers,
  open,
  unconfigured,
}: {
  lang: Lang;
  providers: readonly SignInProvider[];
  open: boolean;
  unconfigured?: boolean;
}) {
  const t = copy[lang];
  const [busy, setBusy] = useState<"form" | "provider" | null>(null);
  const [error, setError] = useState<string | null>(unconfigured ? t.unconfigured : null);
  const [showPassword, setShowPassword] = useState(false);
  const [sent, setSent] = useState(false);
  const [picture, setPicture] = useState<PictureChoice | null>(null);
  const requestPath = `/${lang}/staff/request`;
  const signInPath = `/${lang}/staff/sign-in`;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setError(t.unconfigured);
      return;
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const profile = readProfile(form);
    const problem = signUpProblem({ ...profile, email, password });
    if (problem) {
      setError(problemText(lang, problem));
      return;
    }
    setBusy("form");
    setError(null);
    const { error: rpcError } = await supabase.rpc("access_request_sign_up", {
      p_email: email,
      p_password: password,
      p_full_name: profile.fullName,
      p_phone: profile.phone,
      p_company: profile.company || null,
      p_job_title: profile.jobTitle || null,
      p_note: profile.note || null,
    });
    if (rpcError) {
      setBusy(null);
      setError(problemText(lang, accessRequestProblem(rpcError)));
      return;
    }
    // Signing straight in shows the request's status. If the email already had
    // an account, this password won't match and the neutral note stays.
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setBusy(null);
      setSent(true);
      return;
    }
    // The request is in; the picture follows, now that the account can upload.
    const pictureSaved = picture ? await saveRequestPicture(supabase, picture) : true;
    // A full page load, so the server reads the new session.
    window.location.assign(new URL(pictureSaved ? requestPath : `${requestPath}?picture=missing`, window.location.href).toString());
  }

  return (
    <AuthFrame lang={lang}>
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold">{t.joinTitle}</h2>
          {open && !sent ? <p className="text-sm text-[#65726d]">{t.joinLead}</p> : null}
        </div>

        {sent ? (
          <div className="space-y-4">
            <Notice tone="ok" icon={<CheckCircle2 aria-hidden className="h-5 w-5" />} title={t.sentTitle}>
              <p>{t.sentBody}</p>
            </Notice>
            <a href={signInPath} className={authPrimaryButton}>
              {t.signIn}
            </a>
          </div>
        ) : !open ? (
          <div className="space-y-4">
            <Notice tone="wait" icon={<ShieldX aria-hidden className="h-5 w-5" />} title={t.closedTitle}>
              <p>{t.closedBody}</p>
            </Notice>
            <a href={signInPath} className={authSecondaryButton}>
              {t.signIn}
            </a>
          </div>
        ) : (
          <>
            <ProviderButtons
              lang={lang}
              next={requestPath}
              providers={providers}
              disabled={busy === "form"}
              onBusy={(on) => setBusy(on ? "provider" : null)}
              position="after"
            />
            <form className="space-y-4" onSubmit={submit} noValidate>
              <AuthField
                label={t.email}
                name="email"
                type="email"
                dir="ltr"
                required
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="email"
                placeholder="name@example.com"
                maxLength={ACCESS_LIMITS.email}
                disabled={busy !== null}
              />
              <AuthField
                label={t.password}
                hint={t.passwordHint}
                name="password"
                type={showPassword ? "text" : "password"}
                dir="ltr"
                required
                minLength={ACCESS_LIMITS.passwordMin}
                autoComplete="new-password"
                disabled={busy !== null}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? t.hidePassword : t.showPassword}
                    aria-pressed={showPassword}
                    className="grid h-9 w-9 place-items-center rounded-lg text-[#65726d] transition hover:bg-[#10211d]/5 focus-visible:outline-2 focus-visible:outline-[#198ba0]"
                  >
                    {showPassword ? <EyeOff aria-hidden className="h-5 w-5" /> : <Eye aria-hidden className="h-5 w-5" />}
                  </button>
                }
              />
              <PictureField lang={lang} value={picture} onChange={setPicture} disabled={busy !== null} />
              <ProfileFields lang={lang} disabled={busy !== null} />
              <ErrorLine message={error} />
              <button type="submit" disabled={busy !== null || unconfigured} className={authPrimaryButton}>
                {busy === "form" ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <UserPlus aria-hidden className="h-5 w-5" />}
                {busy === "form" ? t.sending : t.send}
              </button>
            </form>
          </>
        )}

        {!sent ? (
          <p className="border-t border-[#10211d]/10 pt-5 text-sm text-[#65726d]">
            {t.haveAccount}{" "}
            <a href={signInPath} className="font-semibold text-[#126f80] underline-offset-4 hover:underline">
              {t.signIn}
            </a>
          </p>
        ) : null}
      </div>
    </AuthFrame>
  );
}

/* --------------------------------------------------------------- Request */

/**
 * For a signed-in account that is not active staff: the profile step after a
 * first Google or Apple sign-in, then the state of the request.
 */
export function RequestPanel({
  lang,
  email,
  request,
  suggestedName,
  googlePhoto,
  pictureMissing = false,
  suspended,
  open,
}: {
  lang: Lang;
  email: string | null;
  request: AccessRequest | null;
  suggestedName: string | null;
  googlePhoto?: string | null;
  /** The request arrived but its picture didn't. */
  pictureMissing?: boolean;
  suspended: boolean;
  open: boolean;
}) {
  const t = copy[lang];
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picture, setPicture] = useState<PictureChoice | null>(null);
  const [pictureLost, setPictureLost] = useState(pictureMissing);
  const step = requestStep({ request, staffStatus: suspended ? "suspended" : null, editing });

  // An admin's decision shows up without a reload.
  const userId = request?.user_id ?? null;
  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase || !userId) return;
    const channel = supabase
      .channel(`access-request:${userId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "access_requests", filter: `user_id=eq.${userId}` }, () => router.refresh())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, router]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const profile = readProfile(new FormData(event.currentTarget));
    const problem = profileProblem(profile);
    if (problem) {
      setError(problemText(lang, problem));
      return;
    }
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("access_request_save", {
      p_full_name: profile.fullName,
      p_phone: profile.phone,
      p_company: profile.company || null,
      p_job_title: profile.jobTitle || null,
      p_note: profile.note || null,
    });
    if (rpcError) {
      setBusy(false);
      const reason = accessRequestProblem(rpcError);
      setError(problemText(lang, reason));
      if (reason === "staff" || reason === "decided") router.refresh();
      return;
    }
    setPictureLost(picture ? !(await saveRequestPicture(supabase, picture, request?.avatar)) : false);
    setPicture(null);
    setBusy(false);
    setEditing(false);
    router.refresh();
  }

  const who = email ? (
    <p className="text-xs text-[#65726d]">
      {t.signedInAs} <bdi dir="ltr" className="font-semibold text-[#10211d]">{email}</bdi>
    </p>
  ) : null;

  const when = request
    ? new Intl.DateTimeFormat(lang === "fa" ? "fa-IR-u-ca-persian" : "en-GB", { dateStyle: "medium" }).format(new Date(request.created_at))
    : "";

  let body: React.ReactNode;
  if (step === "profile" && !request && !open) {
    body = (
      <Notice tone="wait" icon={<ShieldX aria-hidden className="h-5 w-5" />} title={t.closedTitle}>
        <p>{t.closedBody}</p>
      </Notice>
    );
  } else if (step === "profile") {
    body = (
      <form className="space-y-4" onSubmit={save} noValidate>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold">{request ? t.editTitle : t.profileTitle}</h2>
          <p className="text-sm text-[#65726d]">{t.profileLead}</p>
          {who}
        </div>
        <PictureField lang={lang} value={picture} onChange={setPicture} googlePhoto={googlePhoto} saved={request?.avatar} disabled={busy} />
        <ProfileFields lang={lang} initial={request ?? { suggestedName }} disabled={busy} />
        <ErrorLine message={error} />
        <button type="submit" disabled={busy} className={authPrimaryButton}>
          {busy ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <Send aria-hidden className="h-5 w-5 rtl:-scale-x-100" />}
          {busy ? t.sending : request ? t.save : t.send}
        </button>
        {request ? (
          <button type="button" className={authSecondaryButton} disabled={busy} onClick={() => setEditing(false)}>
            {t.cancel}
          </button>
        ) : null}
      </form>
    );
  } else if (step === "waiting" && request) {
    body = (
      <div className="space-y-4">
        <Notice tone="wait" icon={<Clock3 aria-hidden className="h-5 w-5" />} title={t.waitingTitle}>
          <p>{t.waitingBody}</p>
        </Notice>
        {pictureLost ? <ErrorLine message={problemText(lang, "picture")} /> : null}
        {request.avatar ? <RequestPicture avatar={request.avatar} /> : null}
        <dl className="grid gap-x-4 gap-y-2 rounded-2xl border border-[#10211d]/10 p-4 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-[#65726d]">{t.fullName}</dt>
          <dd dir="auto" className="font-semibold">{request.full_name}</dd>
          <dt className="text-[#65726d]">{t.phone}</dt>
          <dd><bdi dir="ltr">{request.phone}</bdi></dd>
          {request.company ? (
            <>
              <dt className="text-[#65726d]">{t.company}</dt>
              <dd>{request.company}</dd>
            </>
          ) : null}
          <dt className="text-[#65726d]">{t.sentOn}</dt>
          <dd>{when}</dd>
        </dl>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            className={authSecondaryButton}
            disabled={checking}
            onClick={() => {
              setChecking(true);
              router.refresh();
              window.setTimeout(() => setChecking(false), 800);
            }}
          >
            <RefreshCw aria-hidden className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            {t.checkAgain}
          </button>
          <button type="button" className={authSecondaryButton} onClick={() => setEditing(true)}>
            <PencilLine aria-hidden className="h-4 w-4" />
            {t.editDetails}
          </button>
        </div>
      </div>
    );
  } else if (step === "declined") {
    body = (
      <Notice tone="bad" icon={<ShieldX aria-hidden className="h-5 w-5" />} title={t.declinedTitle}>
        {request?.decline_reason ? (
          <p>
            <span className="font-semibold">{t.reason}: </span>
            <bdi>{request.decline_reason}</bdi>
          </p>
        ) : null}
        <p>{t.declinedBody}</p>
      </Notice>
    );
  } else {
    body = (
      <Notice tone="bad" icon={<ShieldX aria-hidden className="h-5 w-5" />} title={t.inactiveTitle}>
        <p>{t.inactiveBody}</p>
      </Notice>
    );
  }

  return (
    <AuthFrame lang={lang}>
      <div className="space-y-5">
        {body}
        {step !== "profile" || (!request && !open) ? who : null}
        <SignOutButton lang={lang} />
      </div>
    </AuthFrame>
  );
}
