import { getSupabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/**
 * Runs once a day on the live site (vercel.json). It reads the public calendar,
 * which keeps a small database plan from falling asleep over quiet weeks, and
 * reports whether the database answered. It changes nothing and returns no data.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const config = getSupabaseConfig();
  if (!config) return Response.json({ ok: true, database: "not configured" });
  try {
    const res = await fetch(`${config.url}/rest/v1/website_exhibitions?select=id&limit=1`, {
      headers: { apikey: config.publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    // A failure shows up red in the project's cron log.
    return Response.json({ ok: res.ok, database: res.ok ? "awake" : `status ${res.status}` }, { status: res.ok ? 200 : 502 });
  } catch {
    return Response.json({ ok: false, database: "no answer" }, { status: 502 });
  }
}
