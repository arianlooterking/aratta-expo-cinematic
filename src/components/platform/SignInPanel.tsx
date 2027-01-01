"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, Smartphone, UserPlus } from "lucide-react";
import type { Lang } from "@/lib/lang";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { signInProblem, type SignInProblem, type SignInProvider } from "@/lib/platform/sign-in";
import { AuthField, AuthFrame, authPrimaryButton } from "./AuthFrame";
import { ProviderButtons } from "./ProviderButtons";

type SignInPanelProps = {
  lang: Lang;
  next: string;
  error?: string | null;
  /** Google / Apple buttons, shown only once they are turned on in Supabase. */
  providers?: readonly SignInProvider[];
  /** The database takes access requests, so the "request access" link leads somewhere. */
  canRequest?: boolean;
};

const copy = {
  fa: {
    cardTitle: "ورود به حساب کاری",
    cardLead: "با ایمیل و گذرواژه‌تان وارد شوید.",
    email: "ایمیل",
    password: "گذرواژه",
    showPassword: "نمایش گذرواژه",
    hidePassword: "پنهان کردن گذرواژه",
    submit: "ورود",
    signingIn: "در حال ورود…",
    newHere: "هنوز در سامانه نیستید؟",
    requestAccess: "درخواست دسترسی",
    forgot: "گذرواژه را فراموش کرده‌اید؟ از مدیر سامانه بخواهید گذرواژهٔ تازه‌ای برایتان بگذارد.",
    appleNote: "در ورود با Apple، گزینهٔ «اشتراک ایمیل» را انتخاب کنید تا ایمیل شما با دعوت‌نامه یکسان باشد.",
    callbackError: "ورود کامل نشد. لطفاً دوباره تلاش کنید.",
    unconfigured: "اتصال پایگاه داده هنوز تنظیم نشده است.",
    missing: "ایمیل و گذرواژه را وارد کنید.",
    problems: {
      credentials: "ایمیل یا گذرواژه درست نیست.",
      "too-many": "تلاش‌های زیادی انجام شد. چند دقیقهٔ دیگر دوباره امتحان کنید.",
      offline: "اتصال برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.",
      unknown: "ورود انجام نشد. لطفاً دوباره تلاش کنید.",
    } satisfies Record<SignInProblem, string>,
    getApp: "دریافت اپ موبایل برای اندروید و آیفون",
  },
  en: {
    cardTitle: "Sign in to your work account",
    cardLead: "Sign in with your email and password.",
    email: "Email",
    password: "Password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    submit: "Sign in",
    signingIn: "Signing in…",
    newHere: "Not in the portal yet?",
    requestAccess: "Request access",
    forgot: "Forgot your password? Ask an administrator to set a new one for you.",
    appleNote: "With Apple, choose “Share My Email” so your address matches the invite.",
    callbackError: "Sign-in didn’t finish. Please try again.",
    unconfigured: "The database connection hasn’t been configured yet.",
    missing: "Enter your email and password.",
    problems: {
      credentials: "That email or password isn’t right.",
      "too-many": "Too many attempts. Try again in a few minutes.",
      offline: "Couldn’t connect. Check your internet and try again.",
      unknown: "Sign-in didn’t work. Please try again.",
    } satisfies Record<SignInProblem, string>,
    getApp: "Get the phone app for Android and iPhone",
  },
} as const;

export function SignInPanel({ lang, next, error, providers = [], canRequest = true }: SignInPanelProps) {
  const t = copy[lang];
  const [busy, setBusy] = useState<"password" | "provider" | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const message =
    localError ??
    (error === "callback" ? t.callbackError : error === "unconfigured" ? t.unconfigured : null);

  async function signInWithPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setLocalError(t.unconfigured);
      return;
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    if (!email || !password) {
      setLocalError(t.missing);
      return;
    }
    setBusy("password");
    setLocalError(null);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setBusy(null);
        setLocalError(t.problems[signInProblem(signInError)]);
        return;
      }
    } catch (caught) {
      setBusy(null);
      setLocalError(t.problems[signInProblem(caught)]);
      return;
    }
    // A full page load, so the server reads the new session. Someone who is
    // not staff yet is taken on to their access request from there.
    window.location.assign(next);
  }

  return (
    <AuthFrame lang={lang}>
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold">{t.cardTitle}</h2>
          <p className="text-sm text-[#65726d]">{t.cardLead}</p>
        </div>

        <form className="space-y-4" onSubmit={signInWithPassword} noValidate data-sign-in-form>
          <AuthField
            label={t.email}
            name="email"
            type="email"
            dir="ltr"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            inputMode="email"
            placeholder="name@example.com"
            disabled={busy !== null}
          />
          <AuthField
            label={t.password}
            name="password"
            type={showPassword ? "text" : "password"}
            dir="ltr"
            required
            autoComplete="current-password"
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
          {message ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
              {message}
            </p>
          ) : null}
          <button type="submit" disabled={busy !== null} className={authPrimaryButton}>
            {busy === "password" ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <LogIn aria-hidden className="h-5 w-5 rtl:-scale-x-100" />}
            {busy === "password" ? t.signingIn : t.submit}
          </button>
        </form>

        <ProviderButtons
          lang={lang}
          next={next}
          providers={providers}
          disabled={busy === "password"}
          onBusy={(on) => setBusy(on ? "provider" : null)}
          position="before"
        />

        {canRequest ? (
          <a
            href={`/${lang}/staff/join`}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#10211d]/10 bg-[#10211d]/[0.03] px-4 py-3 text-sm transition hover:border-[#10211d]/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198ba0]"
          >
            <span className="text-[#65726d]">{t.newHere}</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#126f80]">
              <UserPlus aria-hidden className="h-4 w-4" />
              {t.requestAccess}
            </span>
          </a>
        ) : null}

        <div className="space-y-2 border-t border-[#10211d]/10 pt-5 text-xs leading-relaxed text-[#65726d]">
          <p>{t.forgot}</p>
          {providers.includes("apple") ? <p>{t.appleNote}</p> : null}
          {/* Pointless inside the app itself (NativeBridge marks <html>). */}
          <a
            href={`/${lang}/app`}
            className="inline-flex items-center gap-1.5 pt-1 font-semibold text-[#126f80] underline-offset-4 hover:underline [.native-app_&]:hidden"
          >
            <Smartphone aria-hidden className="h-4 w-4" />
            {t.getApp}
          </a>
        </div>
      </div>
    </AuthFrame>
  );
}
