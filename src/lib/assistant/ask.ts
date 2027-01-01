// Sends the talk to the portal's own server, which passes it on to the AI service.
import type { Lang } from "../lang";
import { AskError, type Ask, type AskProblem } from "./conversation.ts";

export const CODES: readonly AskProblem[] = ["busy", "timeout", "off", "sign-in", "database", "too-long"];

type About = { id: string; name: string } | null;
/** What the server should know besides the talk. `place: "chat"` allows only looking things up. */
export type AskWith = { lang: Lang; exhibition: About; place?: "chat"; about?: About; draft?: boolean };

export function askServer(extra: AskWith): Ask {
  return async (messages, signal) => {
    let response: Response;
    try {
      response = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages, ...extra }), signal });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new AskError("offline");
    }
    const body = (await response.json().catch(() => null)) as { content?: string; tool_calls?: never[]; code?: AskProblem } | null;
    if (!response.ok || !body) throw new AskError(body?.code && CODES.includes(body.code) ? body.code : "failed");
    return { content: body.content ?? "", tool_calls: body.tool_calls ?? [] };
  };
}
