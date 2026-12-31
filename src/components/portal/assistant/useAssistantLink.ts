"use client";

import { useEffect, useSyncExternalStore } from "react";

/** Whether an AI service is connected. One answer for the whole portal, asked once. */
export type AssistantLink = { state: "checking" } | { state: "on"; vision: boolean } | { state: "off"; code: string };

const START: AssistantLink = { state: "checking" };
let last: AssistantLink = START;
let asking: Promise<void> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function checkAssistant(): Promise<void> {
  asking ??= (async () => {
    try {
      const r = (await (await fetch("/api/assistant", { cache: "no-store" })).json()) as { available?: boolean; vision?: boolean; code?: string };
      last = r.available ? { state: "on", vision: Boolean(r.vision) } : { state: "off", code: r.code ?? "failed" };
    } catch {
      last = { state: "off", code: "offline" };
    }
    asking = null;
    for (const listener of listeners) listener();
  })();
  return asking;
}

export function useAssistantLink(): AssistantLink {
  useEffect(() => {
    if (last.state !== "on") void checkAssistant();
  }, []);
  return useSyncExternalStore(subscribe, () => last, () => START);
}
