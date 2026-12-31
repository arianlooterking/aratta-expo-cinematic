// Talks to whichever AI service the site is set up with. Any service with the
// common "chat completions" interface and tool calls works, so the company can
// choose one that is allowed and reachable where it works. A second one can
// stand in when the first doesn't answer.
import type { ChatMessage, ContentPart, ToolCall } from "./conversation.ts";
import type { ToolDefinition } from "./spec.ts";

export type Provider = { url: string; key: string | null; model: string; vision: boolean; which: "main" | "backup"; effort?: string };
type Env = Record<string, string | undefined>;

function provider(env: Env, prefix: string, which: Provider["which"]): Provider | null {
  const url = env[`${prefix}_URL`]?.trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
  const model = env[`${prefix}_MODEL`]?.trim();
  if (!url || !model || !/^https?:\/\//.test(url)) return null;
  const effort = env[`${prefix}_EFFORT`]?.trim().toLowerCase();
  return { url, model, key: env[`${prefix}_KEY`]?.trim() || null, vision: env[`${prefix}_SEES_PICTURES`]?.trim() === "1", which, ...(effort ? { effort } : {}) };
}

/** A backup without an address of its own is a second model at the main service, with the same key. */
export function providers(env: Env): Provider[] {
  const main = provider(env, "ASSISTANT", "main");
  const same = !env.ASSISTANT_BACKUP_URL?.trim();
  const backup = provider(same ? { ...env, ASSISTANT_BACKUP_URL: env.ASSISTANT_URL, ASSISTANT_BACKUP_KEY: env.ASSISTANT_KEY } : env, "ASSISTANT_BACKUP", "backup");
  return [main, backup].filter((p) => p !== null);
}

export type Reply = { content: string; tool_calls: ToolCall[]; by: Provider["which"] };
export type ProviderProblem = "busy" | "timeout" | "key" | "too-long" | "failed";
export class ProviderError extends Error {
  readonly problem: ProviderProblem;
  constructor(problem: ProviderProblem) {
    super(problem);
    this.problem = problem;
  }
}

/** The answer in one shape. Open models sometimes print their thinking, or give arguments as an object. */
export function readReply(json: unknown): Omit<Reply, "by"> | null {
  const message = (json as { choices?: Array<{ message?: { content?: unknown; tool_calls?: unknown } }> } | null)?.choices?.[0]?.message;
  if (!message || typeof message !== "object") return null;
  const raw = typeof message.content === "string" ? message.content : Array.isArray(message.content) ? message.content.map((p) => (p as { text?: string }).text ?? "").join("") : "";
  const content = raw.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, "").trim();
  const tool_calls = (Array.isArray(message.tool_calls) ? message.tool_calls : []).flatMap((c, i): ToolCall[] => {
    const f = (c as { id?: unknown; function?: { name?: unknown; arguments?: unknown } }).function;
    if (typeof f?.name !== "string") return [];
    const id = (c as { id?: unknown }).id;
    return [{ id: typeof id === "string" && id ? id : `call_${i}`, type: "function", function: { name: f.name, arguments: typeof f.arguments === "string" ? f.arguments : JSON.stringify(f.arguments ?? {}) } }];
  });
  return content || tool_calls.length ? { content, tool_calls } : null;
}

// Models that turned down the fine-tuning settings, so they are not sent again.
const plain = new Set<string>();
const isTooLong = (status: number, body: unknown) => status === 413 || (status === 400 && /context|too long|maximum.*token/i.test(JSON.stringify(body ?? "")));

async function askOne(p: Provider, messages: unknown[], tools: ToolDefinition[], ms: number, stop: AbortSignal): Promise<Reply> {
  const limit = AbortSignal.timeout(ms);
  const name = `${p.url} ${p.model}`;
  // Thinking counts as output, so the limit has to leave room for it.
  const send = async (settings: object) => {
    const response = await fetch(`${p.url}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", ...(p.key ? { authorization: `Bearer ${p.key}` } : {}) },
      body: JSON.stringify({ model: p.model, messages, tools, tool_choice: "auto", max_tokens: 16_000, ...settings }),
      signal: AbortSignal.any([limit, stop]),
      cache: "no-store",
    });
    return { response, body: (await response.json().catch(() => null)) as unknown };
  };
  let response: Response;
  let body: unknown;
  try {
    const tuned = !plain.has(name);
    ({ response, body } = await send(tuned ? { temperature: 0.2, ...(p.effort ? { reasoning_effort: p.effort } : {}) } : {}));
    if (tuned && (response.status === 400 || response.status === 422) && !isTooLong(response.status, body)) {
      ({ response, body } = await send({}));
      if (response.ok) plain.add(name);
    }
  } catch {
    throw new ProviderError(limit.aborted ? "timeout" : "failed");
  }
  if (response.status === 401 || response.status === 403) throw new ProviderError("key");
  if (response.status === 429 || response.status === 402) throw new ProviderError("busy");
  if (isTooLong(response.status, body)) throw new ProviderError("too-long");
  const reply = response.ok ? readReply(body) : null;
  if (!reply) throw new ProviderError("failed");
  return { ...reply, by: p.which };
}

const withoutPictures = (m: ChatMessage): ChatMessage =>
  m.role === "user" && Array.isArray(m.content) ? { role: "user", content: m.content.map((p) => (p.type === "text" ? p.text : "[picture that can't be shown to you]")).join("\n") } : m;

/** Asks the first service, and the second when the first doesn't deliver. */
export async function askProviders(list: readonly Provider[], system: string, messages: readonly ChatMessage[], tools: ToolDefinition[], stop: AbortSignal, ms = [60_000, 50_000]): Promise<Reply> {
  let first: ProviderError | null = null;
  for (const [i, p] of list.entries()) {
    try {
      const talk = p.vision ? messages : messages.map(withoutPictures);
      return await askOne(p, [{ role: "system", content: system }, ...talk], tools, ms[i] ?? ms[ms.length - 1], stop);
    } catch (error) {
      if (stop.aborted) throw error;
      const problem = error instanceof ProviderError ? error : new ProviderError("failed");
      console.error(`[assistant] ${p.which} service: ${problem.problem}`);
      first ??= problem;
    }
  }
  throw first ?? new ProviderError("failed");
}

const MAX_MESSAGES = 400;
const PICTURE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** Only the message shapes the portal sends; everything else is refused. The instructions are never taken from the browser. */
export function readMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || !value.length || value.length > MAX_MESSAGES) return null;
  const out: ChatMessage[] = [];
  for (const m of value as Array<Record<string, unknown>>) {
    if (!m || typeof m !== "object") return null;
    if (m.role === "user") {
      if (typeof m.content === "string") out.push({ role: "user", content: m.content });
      else if (Array.isArray(m.content)) {
        const parts: ContentPart[] = [];
        for (const p of m.content as Array<Record<string, unknown>>) {
          const url = (p?.image_url as { url?: unknown } | undefined)?.url;
          if (p?.type === "text" && typeof p.text === "string") parts.push({ type: "text", text: p.text });
          else if (p?.type === "image_url" && typeof url === "string" && PICTURE.test(url)) parts.push({ type: "image_url", image_url: { url } });
          else return null;
        }
        out.push({ role: "user", content: parts });
      } else return null;
    } else if (m.role === "assistant") {
      const calls: ToolCall[] = [];
      for (const c of (Array.isArray(m.tool_calls) ? m.tool_calls : []) as Array<{ id?: unknown; function?: { name?: unknown; arguments?: unknown } }>) {
        if (typeof c?.id !== "string" || typeof c.function?.name !== "string" || typeof c.function.arguments !== "string") return null;
        calls.push({ id: c.id, type: "function", function: { name: c.function.name, arguments: c.function.arguments } });
      }
      const content = typeof m.content === "string" ? m.content : null;
      out.push(calls.length ? { role: "assistant", content, tool_calls: calls } : { role: "assistant", content: content ?? "" });
    } else if (m.role === "tool" && typeof m.tool_call_id === "string" && typeof m.content === "string") {
      out.push({ role: "tool", tool_call_id: m.tool_call_id, content: m.content });
    } else return null;
  }
  return out[0].role === "user" ? out : null;
}
