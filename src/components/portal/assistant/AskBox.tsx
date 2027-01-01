"use client";

import { ArrowUp, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { handOver } from "@/lib/assistant/hand-over";
import { usePortal } from "../PortalProvider";
import { IconButton } from "../ui";
import { useAssistantLink } from "./useAssistantLink";

/** One line on the first page: write a job, and the assistant opens and does it. */
export function AskBox() {
  const { lang, user } = usePortal();
  const fa = lang === "fa";
  const router = useRouter();
  const link = useAssistantLink();
  const [text, setText] = useState("");
  if (link.state !== "on") return null;
  const label = user.role === "viewer" ? (fa ? "از دستیار بپرسید" : "Ask the assistant") : fa ? "به دستیار بگویید چه کاری انجام دهد" : "Tell the assistant what to do";
  return (
    <form
      data-ask-box
      className="flex items-center gap-1 rounded-2xl border border-p-line-strong bg-p-surface p-1.5 ps-4 shadow-[var(--p-shadow)] focus-within:border-p-brand"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        handOver(text);
        router.push(`/${lang}/staff/assistant`);
      }}
    >
      <Sparkles className="size-5 shrink-0 text-p-gold" />
      <input
        dir="auto"
        value={text}
        maxLength={12000}
        enterKeyHint="send"
        aria-label={label}
        placeholder={label}
        className="h-10 min-w-0 flex-1 bg-transparent px-2 text-[15px] outline-none placeholder:text-p-ink-3"
        onChange={(e) => setText(e.target.value)}
      />
      <IconButton type="submit" tone="primary" label={fa ? "فرستادن" : "Send"} disabled={!text.trim()}>
        <ArrowUp className="size-5" />
      </IconButton>
    </form>
  );
}
