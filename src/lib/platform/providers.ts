import "server-only";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { providersFromSettings, providersOverridden, signInProviders, type SignInProvider } from "./sign-in";

const FRESH_MS = 5 * 60_000;
/** After a failed read, try again sooner, but not on every page view. */
const RETRY_MS = 60_000;
const TIMEOUT_MS = 2500;

let cached: { providers: SignInProvider[]; until: number } | null = null;
let inflight: Promise<SignInProvider[]> | null = null;

async function readSettings(url: string, key: string): Promise<SignInProvider[]> {
  try {
    const response = await fetch(`${url.replace(/\/+$/, "")}/auth/v1/settings`, {
      headers: { apikey: key, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`settings ${response.status}`);
    const providers = providersFromSettings(await response.json());
    cached = { providers, until: Date.now() + FRESH_MS };
    return providers;
  } catch {
    // No buttons rather than buttons that fail; the page itself keeps working.
    cached = { providers: [], until: Date.now() + RETRY_MS };
    return [];
  }
}

/**
 * Which Google / Apple buttons the sign-in and request pages show.
 * NEXT_PUBLIC_SIGN_IN_PROVIDERS decides when it is set. Otherwise the buttons
 * follow the providers turned on in the Supabase project, read from its public
 * auth settings with the publishable key and kept for five minutes.
 */
export async function getSignInProviders(): Promise<SignInProvider[]> {
  const setting = process.env.NEXT_PUBLIC_SIGN_IN_PROVIDERS;
  if (providersOverridden(setting)) return signInProviders(setting);
  const config = getSupabaseConfig();
  if (!config) return [];
  if (cached && cached.until > Date.now()) return cached.providers;
  inflight ??= readSettings(config.url, config.publishableKey).finally(() => {
    inflight = null;
  });
  return inflight;
}
