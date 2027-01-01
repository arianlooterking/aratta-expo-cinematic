import { assistantPrompt, chatPrompt } from "@/lib/assistant/prompt";
import { askProviders, ProviderError, providers, readMessages } from "@/lib/assistant/provider";
import { chatToolDefinitions, toolDefinitions, type Asker } from "@/lib/assistant/spec";
import { getStaffSession } from "@/lib/platform/session";

/**
 * One turn of the portal's assistant: passes the talk to the AI service and
 * returns its next message. It never touches the database. The portal page runs
 * the tools in the person's browser, under that person's own rights. Everyone on
 * the team may use it; what it offers to change depends on the person's role.
 * Asked inside the team chat (place "chat") it can only look things up.
 *
 * Settings (docs/assistant.md): ASSISTANT_URL, ASSISTANT_MODEL, ASSISTANT_KEY,
 * and the same with ASSISTANT_BACKUP_ for a second service.
 */

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BODY = 4_000_000;
const WINDOW_MS = 60_000;
const TURNS_PER_WINDOW = 60;
const buckets = new Map<string, number[]>();

type Access = ({ ok: true; who: string; name: string } & Asker) | { ok: false; status: number; code: string };

async function access(): Promise<Access> {
  const session = await getStaffSession();
  if (session.state === "unreachable") return { ok: false, status: 503, code: "database" };
  if (session.state === "unconfigured") {
    // The public demo has no sign-in, so strangers could spend the company's credit.
    if (process.env.ASSISTANT_ALLOW_DEMO !== "1") return { ok: false, status: 503, code: "demo" };
    return { ok: true, who: "demo", name: "Demo manager", role: "owner", departments: [] };
  }
  if (session.state !== "active") return { ok: false, status: 401, code: "sign-in" };
  return { ok: true, who: session.staff.id, name: session.staff.display_name || "a colleague", role: session.staff.role, departments: session.staff.departments };
}

const answer = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function allow(who: string) {
  const now = Date.now();
  const recent = (buckets.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  const ok = recent.length < TURNS_PER_WINDOW;
  if (ok) recent.push(now);
  buckets.set(who, recent);
  return ok;
}

/** Whether the assistant can be used, and whether it can see pictures. */
export async function GET() {
  const a = await access();
  if (!a.ok) return answer({ available: false, code: a.code });
  const list = providers(process.env);
  return answer(list.length ? { available: true, vision: list[0].vision, backup: list.length > 1 } : { available: false, code: "off" });
}

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return answer({ code: "failed" }, 403);
  const a = await access();
  if (!a.ok) return answer({ code: a.code === "demo" ? "off" : a.code }, a.status);
  const list = providers(process.env);
  if (!list.length) return answer({ code: "off" }, 503);
  if (!allow(a.who)) return answer({ code: "busy" }, 429);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return answer({ code: "too-long" }, 413);
  let body: { messages?: unknown; lang?: unknown; exhibition?: { id?: unknown; name?: unknown } | null; place?: unknown; about?: { id?: unknown; name?: unknown } | null; draft?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return answer({ code: "failed" }, 400);
  }
  const messages = readMessages(body?.messages);
  if (!messages) return answer({ code: "failed" }, 400);
  const oneLine = (v: string) => v.replace(/[\r\n"]+/g, " ").slice(0, 200);
  const named = (v: { id?: unknown; name?: unknown } | null | undefined) => (typeof v?.id === "string" && /^[0-9a-f-]{36}$/i.test(v.id) && typeof v.name === "string" ? { id: v.id, name: oneLine(v.name) } : null);
  const who = { lang: body.lang === "en" ? ("en" as const) : ("fa" as const), name: oneLine(a.name), role: a.role, exhibition: named(body.exhibition) };
  const chat = body.place === "chat";
  const system = chat ? chatPrompt({ ...who, about: named(body.about), draft: body.draft === true }) : assistantPrompt({ ...who, departments: a.departments });

  try {
    return answer(await askProviders(list, system, messages, chat ? chatToolDefinitions() : toolDefinitions(a), request.signal));
  } catch (error) {
    const problem = error instanceof ProviderError ? error.problem : "failed";
    // A refused key is the office's to fix; the person sees that the assistant isn't connected.
    if (problem === "key") return answer({ code: "off" }, 503);
    return answer({ code: problem }, problem === "busy" ? 429 : problem === "timeout" ? 504 : problem === "too-long" ? 413 : 502);
  }
}
