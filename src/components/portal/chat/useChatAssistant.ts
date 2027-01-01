"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { askServer } from "@/lib/assistant/ask";
import { AskError, converse, type AskProblem } from "@/lib/assistant/conversation";
import { Planner } from "@/lib/assistant/planner";
import { CHAT_CLOSED, THINGS } from "@/lib/assistant/spec";
import { tableRows } from "@/lib/assistant/store-rows";
import { answer as readyAnswer } from "@/lib/portal/answers";
import { ASSISTANT, chatQuestion, conversationText, withMark } from "@/lib/portal/chat-ai";
import { pick } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import type { ChatMessage, EquipmentOrder } from "@/lib/portal/types";
import { plain } from "../assistant/words";
import { factsOf } from "../assistant/ReadyAnswers";
import { useExhibition } from "../ExhibitionProvider";
import { personName } from "../people";
import { usePortal } from "../PortalProvider";

/** `about`: whose assistant answers. `draft`: nothing is posted, the words go into the box. */
export type ChatAsk = { about: string; question: string | null; replyTo: string | null; draft?: boolean };
type Work = ChatAsk & { state: "writing" | "failed"; problem?: AskProblem | "rounds"; stop: () => void };

// Kept outside the screen: an answer still arrives after the person opened another chat.
const work = new Map<string, Work>();
const listeners = new Set<() => void>();
const put = (channel: string, w: Work | null) => {
  if (w) work.set(channel, w);
  else work.delete(channel);
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const closed = new Set(CHAT_CLOSED.map((t) => THINGS[t].table));

/**
 * Asks the assistant inside a conversation. It runs in the browser of the person who
 * asks, with their own rights, and can only look things up.
 */
export function useChatAssistant(channelId: string, messages: readonly ChatMessage[]) {
  const { lang, store, user } = usePortal();
  const x = useExhibition();
  const now = useSyncExternalStore(subscribe, () => work.get(channelId) ?? null, () => null);
  const latest = useRef({ x, messages });
  useEffect(() => {
    latest.current = { x, messages };
  }, [x, messages]);

  const ask = useCallback(
    async (o: ChatAsk): Promise<string | null> => {
      if (work.get(channelId)?.state === "writing") return null;
      const control = new AbortController();
      const mine: Work = { ...o, state: "writing", stop: () => control.abort() };
      put(channelId, mine);
      const { x: facts, messages: lines } = latest.current;
      const nameOf = (id: string) => (id === user.id ? user.name : personName(facts.staffById.get(id), lang));
      const owner = { id: o.about, name: nameOf(o.about) };
      const exhibition = facts.exhibition ? { id: facts.exhibition.id, name: pick(lang, facts.exhibition.name_fa, facts.exhibition.name_en) } : null;
      try {
        const planner = new Planner({
          lang,
          // Only looking things up, whatever this person may change elsewhere.
          user: { id: user.id, name: user.name, role: "viewer", departments: [] },
          exhibitionId: exhibition?.id ?? null,
          rows: (t) => (closed.has(t) ? Promise.reject(new Error("not open to the team chat")) : tableRows(store, t)),
          files: () => [],
          newId,
          report: async (key) => {
            const f = factsOf(lang, latest.current.x, key === "short" ? ((await tableRows(store, "equipment_orders")) as unknown as EquipmentOrder[]) : undefined);
            if (!f) throw new Error("the exhibition is still loading");
            return readyAnswer(key, f);
          },
        });
        const turn = await converse({
          // The question itself comes last; it is not repeated inside the conversation.
          messages: [{ role: "user", content: chatQuestion({ conversation: conversationText(lines.filter((m) => m.id !== o.replyTo || !o.question), nameOf), asker: user.name, question: o.question }) }],
          planner,
          ask: askServer({ lang, exhibition, place: "chat", about: o.about === user.id ? null : owner, draft: o.draft }),
          signal: control.signal,
        });
        const text = plain(turn.answer).slice(0, 4000);
        if (!text) {
          put(channelId, { ...mine, state: "failed", problem: turn.stopped === "rounds" ? "rounds" : "failed" });
          return null;
        }
        if (o.draft) {
          put(channelId, null);
          return text;
        }
        const saved = await store.insert("chat_messages", {
          id: newId(),
          channel_id: channelId,
          author_id: user.id,
          body: withMark(owner.name, text),
          mentions: [],
          attachments: [],
          reply_to: o.replyTo,
          entity_type: ASSISTANT,
          entity_id: o.about,
          created_at: new Date().toISOString(),
        });
        put(channelId, saved.ok ? null : { ...mine, state: "failed", problem: "database" });
        return saved.ok ? text : null;
      } catch (error) {
        put(channelId, control.signal.aborted ? null : { ...mine, state: "failed", problem: error instanceof AskError ? error.problem : "failed" });
        return null;
      }
    },
    [channelId, lang, store, user.id, user.name],
  );

  const dismiss = useCallback(() => put(channelId, null), [channelId]);
  return { now, ask, dismiss };
}
