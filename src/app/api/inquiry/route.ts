import { inquiryArgs, inquiryProblem, readInquiry } from "@/lib/website-inquiry";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

const MAX_BODY = 32_000;
const FRESH_MS = 5 * 60_000;
const RETRY_MS = 30_000;

let known: { available: boolean; until: number } | null = null;

function answer(body: unknown, status = 200, cache = "no-store") {
  return Response.json(body, { status, headers: { "Cache-Control": cache } });
}

/** A visitor pressing Send gets more patience than the quiet check when a page opens. */
async function callInbox(args: Record<string, unknown>, patience = 8000) {
  const config = getSupabaseConfig();
  if (!config) return null;
  const res = await fetch(`${config.url}/rest/v1/rpc/submit_website_inquiry`, {
    method: "POST",
    headers: { apikey: config.publishableKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(patience),
  });
  const body: unknown = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, body };
}

/** Whether requests can go straight to the office. The forms offer email either way. */
export async function GET() {
  if (!known || known.until < Date.now()) {
    let available = false;
    try {
      // An impossible kind is refused by name when the inbox exists, and files nothing.
      const res = await callInbox({ p_kind: "probe", p_full_name: "-", p_message: "-" }, 3000);
      available = (res?.body as { message?: unknown } | null)?.message === "inquiry:kind";
    } catch {
      available = false;
    }
    known = { available, until: Date.now() + (available ? FRESH_MS : RETRY_MS) };
  }
  return answer({ available: known.available }, 200, "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
}

/** Files a visitor's request in the staff portal and returns its reference. */
export async function POST(request: Request) {
  // Only the site's own forms: browsers always say where a cross-site post comes from.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return answer({ ok: false, problem: "unknown" }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer({ ok: false, problem: "text" }, 415);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return answer({ ok: false, problem: "text" }, 413);
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return answer({ ok: false, problem: "text" }, 400);
  }

  const check = readInquiry(json);
  if (!check.ok) {
    // A bot learns nothing from the answer.
    if (check.problem === "trap") return answer({ ok: true, reference: null });
    return answer({ ok: false, problem: check.problem }, 422);
  }

  try {
    const res = await callInbox(inquiryArgs(check.value));
    if (!res) return answer({ ok: false, problem: "unavailable" }, 503);
    if (res.ok && typeof res.body === "string") return answer({ ok: true, reference: res.body });
    const problem = inquiryProblem(res.status, res.body);
    if (problem === "unavailable") known = { available: false, until: Date.now() + RETRY_MS };
    if (problem === "unavailable" || problem === "unknown") console.error("website inquiry refused", res.status, (res.body as { code?: unknown } | null)?.code);
    return answer({ ok: false, problem }, problem === "unavailable" ? 503 : problem === "later" ? 429 : 422);
  } catch (error) {
    console.error("website inquiry failed", error instanceof Error ? error.name : "unknown");
    return answer({ ok: false, problem: "unavailable" }, 503);
  }
}
