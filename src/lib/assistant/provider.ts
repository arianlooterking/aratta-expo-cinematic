// Talks to whichever AI service the site is set up with. Any service with the
// common "chat completions" interface and tool calls works, so the company can
// choose one that is allowed and reachable where it works. A second one can
// stand in when the first doesn't answer.
import type { ChatMessage, ContentPart, ToolCall } from "./conversation.ts";
import { SPILL, type ToolDefinition } from "./spec.ts";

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

/**
 * GLM writes a call as <arg_key>status</arg_key><arg_value>contracted</arg_value>.
 * When it slips on one mark, the service leaves the rest of the call inside the
 * value before it: {"id":"b1</arg_value><arg_key>status</arg_key>\t\"contracted\""}.
 * This takes such a value apart again. Anything that doesn't fit exactly stays as
 * it is, and the portal then asks for the call once more.
 */
export function mendArguments(args: string, fields: Record<string, unknown> | undefined): string {
  if (!fields || !SPILL.test(args)) return args;
  let given: unknown;
  try {
    given = JSON.parse(args);
  } catch {
    return args;
  }
  if (!given || typeof given !== "object" || Array.isArray(given)) return args;
  const out = new Map<string, unknown>();
  for (const [key, value] of Object.entries(given)) {
    if (typeof value !== "string" || !SPILL.test(value)) {
      if (out.has(key)) return args;
      out.set(key, value);
      continue;
    }
    const [head, ...rest] = value.split("<arg_key>");
    const parts = [[key, head.replace(/<\/arg_value>\s*$/, "")], ...rest.map((r) => r.replace(/<\/arg_value>\s*$/, "").split("</arg_key>"))];
    for (const part of parts) {
      if (part.length !== 2) return args;
      const name = part[0].trim();
      const words = part[1].replace(/^\s*<arg_value>/, "").trim();
      if (!Object.hasOwn(fields, name) || out.has(name) || SPILL.test(words)) return args;
      out.set(name, plainValue(words, (fields[name] as { type?: unknown } | null)?.type));
    }
  }
  return JSON.stringify(Object.fromEntries(out));
}

/** A value written as JSON ("contracted", 4, ["s1"]) or as bare words. */
function plainValue(words: string, type: unknown): unknown {
  try {
    const v: unknown = JSON.parse(words);
    return type === "string" && typeof v !== "string" ? words : v;
  } catch {
    return words;
  }
}

/** The answer in one shape. Open models sometimes print their thinking, or give arguments as an object. */
export function readReply(json: unknown, tools: readonly ToolDefinition[] = []): Omit<Reply, "by"> | null {
  const message = (json as { choices?: Array<{ message?: { content?: unknown; tool_calls?: unknown } }> } | null)?.choices?.[0]?.message;
  if (!message || typeof message !== "object") return null;
  const raw = typeof message.content === "string" ? message.content : Array.isArray(message.content) ? message.content.map((p) => (p as { text?: string }).text ?? "").join("") : "";
  const content = raw.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, "").trim();
  const tool_calls = (Array.isArray(message.tool_calls) ? message.tool_calls : []).flatMap((c, i): ToolCall[] => {
    const f = (c as { id?: unknown; function?: { name?: unknown; arguments?: unknown } }).function;
    if (typeof f?.name !== "string") return [];
    const id = (c as { id?: unknown }).id;
    const args = typeof f.arguments === "string" ? f.arguments : JSON.stringify(f.arguments ?? {});
    const fields = tools.find((t) => t.function.name === f.name)?.function.parameters.properties;
    return [{ id: typeof id === "string" && id ? id : `call_${i}`, type: "function", function: { name: f.name, arguments: mendArguments(args, fields) } }];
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
  const reply = response.ok ? readReply(body, tools) : null;
  if (!reply) {
    console.error(`[assistant] ${p.which} service: HTTP ${response.status}${response.ok ? ", nothing usable in the answer" : ""}`);
    throw new ProviderError("failed");
  }
  return { ...reply, by: p.which };
}

const withoutPictures = (m: ChatMessage): ChatMessage =>
  m.role === "user" && Array.isArray(m.content) ? { role: "user", content: m.content.map((p) => (p.type === "text" ? p.text : "[picture that can't be shown to you]")).join("\n") } : m;

/** After a quick refusal by every service, a moment's wait often helps. */
const PAUSE = 1500;
const QUICK = 10_000;

/** Asks the first service, and the second when the first doesn't deliver. When both turn it down at once, both are asked one more time. */
export async function askProviders(list: readonly Provider[], system: string, messages: readonly ChatMessage[], tools: ToolDefinition[], stop: AbortSignal, ms = [60_000, 50_000]): Promise<Reply> {
  const start = Date.now();
  let first: ProviderError | null = null;
  for (const again of [false, true]) {
    if (again) {
      if (!first || !["failed", "busy"].includes(first.problem) || Date.now() - start > QUICK) break;
      await new Promise((done) => setTimeout(done, PAUSE));
      stop.throwIfAborted();
    }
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
