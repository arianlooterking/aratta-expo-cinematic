"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { Lang } from "@/lib/lang";
import { isNativeApp, startNativeSignIn } from "@/lib/native/app";
import type { SignInProvider } from "@/lib/platform/sign-in";
import { getBrowserSupabase } from "@/lib/supabase/browser";

const copy = {
  fa: {
    or: "یا",
    google: "ادامه با Google",
    apple: "ادامه با Apple",
    redirecting: "در حال انتقال…",
    providerError: "اتصال به سرویس ورود برقرار نشد.",
    unconfigured: "اتصال پایگاه داده هنوز تنظیم نشده است.",
  },
  en: {
    or: "or",
    google: "Continue with Google",
    apple: "Continue with Apple",
    redirecting: "Redirecting…",
    providerError: "Couldn’t reach the sign-in provider.",
    unconfigured: "The database connection hasn’t been configured yet.",
  },
} as const;

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.92l-3.88-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.27v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.88 8.87 4.77 12 4.77Z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <path d="M16.37 12.73c-.03-2.6 2.13-3.86 2.22-3.92-1.21-1.77-3.09-2.01-3.76-2.04-1.6-.16-3.12.94-3.93.94-.82 0-2.06-.92-3.39-.89-1.74.03-3.35 1.01-4.25 2.57-1.81 3.14-.46 7.79 1.3 10.34.86 1.25 1.89 2.65 3.23 2.6 1.3-.05 1.79-.84 3.36-.84 1.57 0 2.01.84 3.38.81 1.4-.02 2.29-1.27 3.14-2.53.99-1.45 1.4-2.86 1.42-2.93-.03-.01-2.72-1.04-2.72-4.11ZM13.8 5.1c.71-.87 1.2-2.07 1.06-3.27-1.03.04-2.28.69-3.02 1.55-.66.76-1.24 1.99-1.09 3.16 1.15.09 2.33-.58 3.05-1.44Z" />
    </svg>
  );
}

/**
 * "Continue with Google / Apple", shown only for providers that are turned on.
 * On the web the provider sends the person back to /auth/callback on this
 * same origin, where the server exchanges the code. In the phone app sign-in
 * runs in the system browser and comes back through the app's link.
 */
export function ProviderButtons({
  lang,
  next,
  providers,
  disabled,
  onBusy,
  position = "after",
}: {
  lang: Lang;
  /** Where to land after signing in (a same-site path). */
  next: string;
  providers: readonly SignInProvider[];
  disabled?: boolean;
  onBusy?: (busy: boolean) => void;
  /** Where the "or" divider goes relative to the buttons. */
  position?: "before" | "after";
}) {
  const t = copy[lang];
  const [busy, setBusy] = useState<SignInProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!providers.length) return null;

  const mark = (value: SignInProvider | null) => {
    setBusy(value);
    onBusy?.(value !== null);
  };

  async function start(provider: SignInProvider) {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setError(t.unconfigured);
      return;
    }
    mark(provider);
    setError(null);
    if (isNativeApp()) {
      try {
        await startNativeSignIn(provider, next, () => mark(null));
      } catch {
        mark(null);
        setError(t.providerError);
      }
      return;
    }
    const redirectTo = new URL("/auth/callback", window.location.origin);
    redirectTo.searchParams.set("next", next);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: redirectTo.toString() },
    });
    if (oauthError) {
      mark(null);
      setError(t.providerError);
    }
  }

  const off = disabled || busy !== null;
  const divider = (
    <div className="flex items-center gap-3 text-xs text-[#65726d]">
      <span className="h-px flex-1 bg-[#10211d]/10" />
      {t.or}
      <span className="h-px flex-1 bg-[#10211d]/10" />
    </div>
  );

  return (
    <div className="space-y-3">
      {position === "before" ? divider : null}
      {providers.includes("google") ? (
        <button
          type="button"
          onClick={() => start("google")}
          disabled={off}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#10211d]/15 bg-white px-4 py-3.5 text-sm font-semibold shadow-sm transition hover:border-[#10211d]/30 hover:shadow disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198ba0]"
        >
          {busy === "google" ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <GoogleMark />}
          {busy === "google" ? t.redirecting : t.google}
        </button>
      ) : null}
      {providers.includes("apple") ? (
        <button
          type="button"
          onClick={() => start("apple")}
          disabled={off}
          className="flex w-full items-center justify-center gap-3 rounded-xl bg-black px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-black/85 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198ba0]"
        >
          {busy === "apple" ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <AppleMark />}
          {busy === "apple" ? t.redirecting : t.apple}
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      {position === "after" ? divider : null}
    </div>
  );
}
