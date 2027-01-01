// What works right now, as plain yes and no answers. Reads only what the
// publishable key may ask, so it can never leak data or change anything.

export type Probe = { ok: boolean; status: number; body: unknown; ms: number } | null;
export type Health = {
  /** null: this copy of the site has no database (the demo). */
  database: { answers: boolean; ms: number | null } | null;
  signIn: { email: boolean; google: boolean; apple: boolean; signUps: boolean } | null;
  /** Parts of the database that arrive with an update; null when it couldn't be asked. */
  parts: { accessRequests: boolean | null; websiteRequests: boolean | null; websiteNews: boolean | null; pictures: boolean | null };
  phoneAlerts: boolean | null;
};

/** PostgREST names a missing table; every other answer, "not allowed" included, means it exists. */
export function tableExists(p: Probe): boolean | null {
  if (!p || p.status >= 500) return null;
  const code = (p.body as { code?: unknown } | null)?.code;
  if (p.status === 404 || code === "PGRST205" || code === "42P01") return false;
  return true;
}

/** Same for a column that came with a later update. */
export function columnExists(p: Probe): boolean | null {
  if ((p?.body as { code?: unknown } | null)?.code === "42703") return false;
  return tableExists(p);
}

export function readSignIn(p: Probe): Health["signIn"] {
  const b = p?.ok ? (p.body as { external?: Record<string, unknown>; disable_signup?: unknown } | null) : null;
  if (!b?.external) return null;
  return { email: b.external.email === true, google: b.external.google === true, apple: b.external.apple === true, signUps: b.disable_signup !== true };
}

type Config = { url: string; publishableKey: string };

async function ask(config: Config, path: string, wait: number): Promise<Probe> {
  const began = Date.now();
  try {
    const res = await fetch(`${config.url.replace(/\/+$/, "")}${path}`, {
      headers: { apikey: config.publishableKey, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(wait),
    });
    const body: unknown = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, body, ms: Date.now() - began };
  } catch {
    return null;
  }
}

export async function checkHealth(config: Config | null, wait = 4000): Promise<Health> {
  if (!config) return { database: null, signIn: null, parts: { accessRequests: null, websiteRequests: null, websiteNews: null, pictures: null }, phoneAlerts: null };
  const table = (name: string) => ask(config, `/rest/v1/${name}?select=id&limit=1`, wait);
  const [calendar, settings, access, inbox, news, pictures, push] = await Promise.all([
    table("website_exhibitions"),
    ask(config, "/auth/v1/settings", wait),
    table("access_requests"),
    table("website_inquiries"),
    table("website_posts"),
    ask(config, "/rest/v1/access_requests?select=avatar&limit=1", wait),
    // The sender refuses this without its secret; only "not found" means it isn't there.
    ask(config, "/functions/v1/push", wait),
  ]);
  return {
    database: { answers: Boolean(calendar?.ok), ms: calendar?.ok ? calendar.ms : null },
    signIn: readSignIn(settings),
    parts: { accessRequests: tableExists(access), websiteRequests: tableExists(inbox), websiteNews: tableExists(news), pictures: columnExists(pictures) },
    phoneAlerts: push && push.status < 500 ? push.status !== 404 : null,
  };
}

/** One answer serves everyone for a few seconds, so watching the site never loads the database. */
let kept: { at: number; health: Promise<Health> } | null = null;
export function recentHealth(config: Config | null, fresh = 10_000) {
  if (!kept || Date.now() - kept.at > fresh) kept = { at: Date.now(), health: checkHealth(config) };
  return kept.health;
}
