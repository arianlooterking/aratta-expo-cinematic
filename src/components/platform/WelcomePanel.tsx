"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import type { Lang } from "@/lib/lang";
import { ACCESS_LIMITS, accessRequestMessages, cleanPhone, profileProblem, type AccessRequestProblem } from "@/lib/platform/access-requests";
import { savePicture, type PictureChoice } from "@/lib/platform/pictures";
import { copyGooglePhoto } from "@/lib/portal/image";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { AuthField, AuthFrame, authPrimaryButton } from "./AuthFrame";
import { ErrorLine, SignOutButton } from "./AccessRequestPanels";
import { PictureField } from "./PictureField";

const copy = {
  fa: {
    title: "خوش آمدید",
    lead: "دسترسی شما آماده است. نام، شماره و تصویرتان را یک بار ثبت کنید تا همکاران شما را بشناسند.",
    signedInAs: "با این حساب وارد شده‌اید:",
    fullName: "نام و نام خانوادگی",
    phone: "شمارهٔ موبایل",
    jobTitle: "سمت (اختیاری)",
    enter: "ورود به پورتال",
    saving: "در حال ذخیره…",
    pictureFailed: "تصویر ذخیره نشد. یکی دیگر انتخاب کنید یا بدون تصویر وارد شوید؛ بعداً هم می‌شود آن را گذاشت.",
  },
  en: {
    title: "Welcome",
    lead: "Your access is ready. Add your name, number and picture once, so colleagues know who you are.",
    signedInAs: "Signed in as",
    fullName: "Full name",
    phone: "Mobile number",
    jobTitle: "Job title (optional)",
    enter: "Enter the portal",
    saving: "Saving…",
    pictureFailed: "The picture wasn’t saved. Pick another one, or go on without it and add it later.",
  },
} as const;

/** The one form between a colleague's first sign-in and the portal. */
export function WelcomePanel({
  lang,
  email,
  name,
  jobTitle,
  phone,
  picture: saved,
  googlePhoto,
}: {
  lang: Lang;
  email: string | null;
  name: string | null;
  jobTitle: string | null;
  phone: string | null;
  picture: string | null;
  googlePhoto: string | null;
}) {
  const t = copy[lang];
  const [picture, setPicture] = useState<PictureChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Go = lang === "fa" ? ArrowLeft : ArrowRight;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const profile = { fullName: text("full_name"), phone: text("phone"), jobTitle: text("job_title") };
    const refuse = (problem: AccessRequestProblem) => setError(accessRequestMessages[problem][lang]);
    const problem = profileProblem(profile);
    if (problem) return refuse(problem);
    setBusy(true);
    setError(null);
    try {
      if (picture) {
        if (!(await savePicture(supabase, picture, saved))) {
          // The next press goes on without it: a picture never keeps anyone out.
          setPicture(null);
          setBusy(false);
          setError(t.pictureFailed);
          return;
        }
      } else if (googlePhoto && saved?.startsWith("https://")) {
        // Google's own address may not open in Iran, so keep a copy of the picture here.
        const file = await copyGooglePhoto(googlePhoto).catch(() => null);
        if (file) await savePicture(supabase, { kind: "photo", file, preview: "" }, saved);
      }
      const { error: rpcError } = await supabase.rpc("update_my_profile", {
        p_display_name: profile.fullName.replace(/\s+/g, " "),
        p_phone: cleanPhone(profile.phone),
        p_job_title: profile.jobTitle,
        p_locale: lang,
      });
      if (rpcError) {
        setBusy(false);
        return refuse(/fetch|network/i.test(rpcError.message) ? "offline" : "unknown");
      }
    } catch {
      setBusy(false);
      return refuse("offline");
    }
    // A full page load, so the portal starts with the new name.
    window.location.assign(new URL(`/${lang}/staff`, window.location.href).toString());
  }

  return (
    <AuthFrame lang={lang}>
      <div className="space-y-5">
        <form className="space-y-4" onSubmit={save} noValidate>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold">{t.title}</h2>
            <p className="text-sm leading-relaxed text-[#65726d]">{t.lead}</p>
            {email ? (
              <p className="text-xs text-[#65726d]">
                {t.signedInAs} <bdi dir="ltr" className="font-semibold text-[#10211d]">{email}</bdi>
              </p>
            ) : null}
          </div>
          <PictureField lang={lang} value={picture} onChange={setPicture} googlePhoto={googlePhoto} saved={saved} disabled={busy} />
          <AuthField label={t.fullName} name="full_name" required autoComplete="name" maxLength={ACCESS_LIMITS.name} defaultValue={name ?? ""} disabled={busy} />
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
            defaultValue={phone ?? ""}
            disabled={busy}
          />
          <AuthField label={t.jobTitle} name="job_title" autoComplete="organization-title" maxLength={ACCESS_LIMITS.jobTitle} defaultValue={jobTitle ?? ""} disabled={busy} />
          <ErrorLine message={error} />
          <button type="submit" disabled={busy} className={authPrimaryButton}>
            {busy ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : null}
            {busy ? t.saving : t.enter}
            {busy ? null : <Go aria-hidden className="h-5 w-5" />}
          </button>
        </form>
        <SignOutButton lang={lang} />
      </div>
    </AuthFrame>
  );
}
