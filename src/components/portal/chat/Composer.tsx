"use client";

import { AtSign, ListTodo, Loader2, Paperclip, Plus, SendHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CHAT_MAX_FILE_BYTES, findMentions, mentionQuery, storageName, type ChatAttachment } from "@/lib/portal/chat";
import { askedAssistant, QUESTION, withoutMark } from "@/lib/portal/chat-ai";
import { newId } from "@/lib/portal/store";
import type { ChatMessage } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { personName, StaffAvatar } from "../people";
import { usePortal } from "../PortalProvider";
import { normalizeSearch } from "../SearchPalette";
import { IconButton, MenuItem, Popover } from "../ui";
import { AiStar, AssistantAvatar } from "./AiStar";

type Pending = ChatAttachment & { key: string; uploading: boolean };

function coarsePointer() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

type Suggestion = { id: string; name: string; assistant?: boolean };

/**
 * Where messages are written. Enter sends on a computer (Shift+Enter for a new
 * line); on a phone the send button sends. Typing @ suggests colleagues and,
 * where an AI is connected, their assistants.
 */
export function Composer({
  channelId,
  placeholder,
  people,
  replyTo,
  onCancelReply,
  onSent,
  joinFirst,
  asking,
  onAsking,
  onQuestion,
  onRequest,
  words,
}: {
  channelId: string;
  placeholder: string;
  people: { id: string; name: string }[];
  replyTo: ChatMessage | null;
  onCancelReply: () => void;
  onSent: () => void;
  joinFirst: boolean;
  /** Whose assistant the next message is for, or null for an ordinary message. */
  asking: string | null;
  /** Undefined where no AI is connected. */
  onAsking?: (staffId: string | null) => void;
  /** The question has been sent and now wants its answer. */
  onQuestion: (question: string, about: string, messageId: string) => void;
  onRequest?: () => void;
  /** Text put into the box from outside, such as a suggested reply. */
  words: { text: string } | null;
}) {
  const { lang, store, user, toast } = usePortal();
  const { staffById } = useExhibition();
  const fa = lang === "fa";
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Pending[]>([]);
  const [cursor, setCursor] = useState(0);
  const [highlight, setHighlight] = useState(0);
  const [menu, setMenu] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const [filled, setFilled] = useState(words);
  if (words !== filled) {
    setFilled(words);
    if (words) {
      setText(words.text);
      setCursor(words.text.length);
    }
  }
  useEffect(() => {
    if (!words) return;
    area.current?.focus();
    area.current?.setSelectionRange(words.text.length, words.text.length);
  }, [words]);

  const withAssistants = Boolean(onAsking);
  const nameOf = (id: string) => (id === user.id ? (fa ? "من" : "me") : personName(staffById.get(id), lang));
  const mq = mentionQuery(text, cursor);
  const suggestions = useMemo((): Suggestion[] => {
    if (!mq) return [];
    const q = normalizeSearch(mq.query);
    const word = normalizeSearch(fa ? "دستیار" : "assistant");
    const found: Suggestion[] = people.filter((p) => p.id !== user.id && (!q || normalizeSearch(p.name).includes(q)));
    if (!withAssistants) return found.slice(0, 6);
    // Your own assistant first when its name is typed, and the assistant of whoever is found.
    const called = Boolean(q) && word.startsWith(q);
    const own: Suggestion[] = !q || called ? [{ id: user.id, name: user.name, assistant: true }] : [];
    const theirs = (called ? people.filter((p) => p.id !== user.id) : found.slice(0, 2)).map((p) => ({ ...p, assistant: true }));
    return called ? [...own, ...theirs].slice(0, 6) : [...own, ...found.slice(0, 5), ...(q ? theirs : [])].slice(0, 7);
  }, [mq, people, user.id, user.name, withAssistants, fa]);

  const uploading = files.some((f) => f.uploading);
  const ready = (text.trim().length > 0 || files.length > 0) && !uploading;

  const pickMention = (p: Suggestion) => {
    if (!mq) return;
    const before = text.slice(0, mq.start);
    const after = text.slice(cursor);
    if (p.assistant) {
      onAsking?.(p.id);
      const rest = `${before}${after.replace(/^\S*\s*/, "")}`;
      setText(rest);
      setCursor(before.length);
      requestAnimationFrame(() => {
        area.current?.focus();
        area.current?.setSelectionRange(before.length, before.length);
      });
      return;
    }
    const next = `${before}@${p.name} ${after.replace(/^\S*/, "")}`;
    const pos = before.length + p.name.length + 2;
    setText(next);
    setCursor(pos);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(pos, pos);
    });
  };

  const insertAt = () => {
    const el = area.current;
    const pos = el?.selectionStart ?? text.length;
    const needsSpace = pos > 0 && !/\s$/.test(text.slice(0, pos));
    const next = `${text.slice(0, pos)}${needsSpace ? " " : ""}@${text.slice(pos)}`;
    const at = pos + (needsSpace ? 2 : 1);
    setText(next);
    setCursor(at);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at, at);
    });
  };

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    for (const file of Array.from(list)) {
      if (file.size > CHAT_MAX_FILE_BYTES) {
        toast(fa ? `«${file.name}» بزرگ تر از ۲۵ مگابایت است` : `"${file.name}" is over 25 MB`, "error");
        continue;
      }
      const key = newId();
      const path = `chat/${channelId}/${key}/${storageName(file.name)}`;
      const entry: Pending = { key, path, name: file.name, type: file.type || "application/octet-stream", size: file.size, uploading: true };
      setFiles((f) => [...f, entry]);
      const result = await store.uploadFile("documents", path, file);
      if (result.ok) setFiles((f) => f.map((x) => (x.key === key ? { ...x, uploading: false } : x)));
      else {
        setFiles((f) => f.filter((x) => x.key !== key));
        toast(fa ? `«${file.name}» بارگذاری نشد` : `"${file.name}" didn't upload`, "error");
      }
    }
  };

  const send = async () => {
    if (!ready) return;
    const typed = text.trim();
    // "@دستیار …" written out by hand does the same as the star.
    const called = onAsking && !asking ? askedAssistant(typed) : null;
    if (called === "" && !files.length) {
      onAsking?.(user.id);
      setText("");
      return;
    }
    const about = asking ?? (called ? user.id : null);
    const body = called || typed;
    const attachments = files.map(({ path, name, type, size }) => ({ path, name, type, size }));
    const reply = replyTo?.id ?? null;
    const id = newId();
    setText("");
    setFiles([]);
    setCursor(0);
    onSent();
    const result = await store.insert("chat_messages", {
      id,
      channel_id: channelId,
      author_id: user.id,
      body,
      mentions: findMentions(body, people),
      attachments,
      reply_to: reply,
      ...(about && body ? { entity_type: QUESTION, entity_id: about } : {}),
      created_at: new Date().toISOString(),
    });
    if (!result.ok) {
      // Give the words back so nothing typed is lost.
      setText(typed);
    } else if (about && body) {
      onAsking?.(null);
      onQuestion(body, about, id);
    }
  };

  const replyName = replyTo ? (replyTo.author_id ? personName(staffById.get(replyTo.author_id), lang) : (replyTo.bot_name ?? "")) : "";

  return (
    <div className="relative shrink-0 border-t border-p-line bg-p-surface px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-4">
      {suggestions.length ? (
        <div className="absolute inset-x-2 bottom-full z-10 mb-1 rounded-2xl border border-p-line bg-p-surface p-1 shadow-[var(--p-shadow-lg)] sm:inset-x-4">
          {suggestions.map((p, i) => (
            <button
              key={`${p.id}${p.assistant ? ":ai" : ""}`}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pickMention(p)}
              className={cn("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start text-sm", i === highlight ? "bg-p-brand-soft text-p-brand" : "hover:bg-p-sunken")}
            >
              {p.assistant ? <AssistantAvatar staff={staffById.get(p.id)} size={26} /> : <StaffAvatar staff={staffById.get(p.id)} size={26} />}
              <span className="flex-1 truncate font-medium">{p.assistant ? (fa ? `دستیار ${nameOf(p.id)}` : p.id === user.id ? "My assistant" : `${p.name}'s assistant`) : p.name}</span>
              <span className="text-xs text-p-ink-3">{p.assistant ? (fa ? "هوش مصنوعی" : "AI") : staffById.get(p.id)?.job_title}</span>
            </button>
          ))}
        </div>
      ) : null}

      {replyTo ? (
        <div className="mb-2 flex items-start gap-2 rounded-xl bg-p-sunken px-3 py-2 text-xs">
          <div className="min-w-0 flex-1 border-s-2 border-p-brand ps-2">
            <span className="font-semibold text-p-brand">{fa ? `پاسخ به ${replyName}` : `Replying to ${replyName}`}</span>
            <span className="line-clamp-1 text-p-ink-3">{withoutMark(replyTo.body) || "📎"}</span>
          </div>
          <IconButton size="sm" label={fa ? "لغو پاسخ" : "Cancel reply"} onClick={onCancelReply}>
            <X className="size-4" />
          </IconButton>
        </div>
      ) : null}

      {files.length ? (
        <div className="mb-2 flex flex-wrap gap-2">
          {files.map((f) => (
            <span key={f.key} className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-p-line bg-p-sunken px-2.5 py-1.5 text-xs">
              {f.uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Paperclip className="size-3.5" />}
              <span className="max-w-48 truncate">{f.name}</span>
              <button type="button" aria-label={fa ? "برداشتن" : "Remove"} onClick={() => setFiles((list) => list.filter((x) => x.key !== f.key))} className="text-p-ink-3 hover:text-p-danger">
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {joinFirst ? (
        <p className="mb-1.5 px-1 text-xs text-p-ink-3">{fa ? "با فرستادن پیام به این کانال می پیوندید." : "Sending a message joins this channel."}</p>
      ) : null}

      {asking ? (
        <div data-asking className="animate-fade mb-2 flex items-start gap-2.5 rounded-xl bg-p-sunken px-3 py-2 text-xs">
          <AssistantAvatar staff={staffById.get(asking)} size={28} />
          <span className="min-w-0 flex-1 leading-5">
            <span className="block text-[13px] font-semibold text-p-ink">{fa ? `سوال از دستیار ${nameOf(asking)}` : asking === user.id ? "Asking my assistant" : `Asking ${nameOf(asking)}'s assistant`}</span>
            <span className="block text-p-ink-3">
              {fa ? "جواب را همه در این گفتگو می بینند. برای جواب دادن، آخرین پیام های اینجا به سرویس هوش مصنوعی فرستاده می شود." : "Everyone in this chat sees the answer. To answer, the last messages here go to the AI service."}
            </span>
          </span>
          <IconButton size="sm" label={fa ? "پیام معمولی" : "Ordinary message"} onClick={() => onAsking?.(null)}>
            <X className="size-4" />
          </IconButton>
        </div>
      ) : null}

      <div className="flex items-end gap-1.5" data-tour="chat-write">
        <input ref={picker} type="file" multiple hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
        <div className="relative">
          <IconButton label={fa ? "افزودن" : "Add"} active={menu} aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <Plus className={cn("size-5 transition-transform", menu && "rotate-45")} />
          </IconButton>
          <Popover open={menu} onClose={() => setMenu(false)} align="start" className="bottom-full top-auto! mb-2 mt-0! w-64">
            {onRequest ? (
              <MenuItem icon={<ListTodo className="size-5" />} onClick={() => { setMenu(false); onRequest(); }}>
                {fa ? "درخواست از همکار" : "Ask a colleague for something"}
              </MenuItem>
            ) : null}
            <MenuItem icon={<Paperclip className="size-5" />} onClick={() => { setMenu(false); picker.current?.click(); }}>
              {fa ? "عکس یا فایل" : "Photo or file"}
            </MenuItem>
            <MenuItem icon={<AtSign className="size-5" />} onClick={() => { setMenu(false); insertAt(); }}>
              {fa ? "نام بردن از همکار" : "Mention a colleague"}
            </MenuItem>
            {onAsking ? (
              <MenuItem icon={<AiStar />} onClick={() => { setMenu(false); onAsking(user.id); area.current?.focus(); }}>
                {fa ? "پرسیدن از دستیار" : "Ask the assistant"}
              </MenuItem>
            ) : null}
          </Popover>
        </div>
        <textarea
          ref={area}
          dir="auto"
          value={text}
          rows={1}
          placeholder={asking ? (fa ? "سوال خود را بنویسید" : "Write your question") : placeholder}
          onChange={(e) => {
            setText(e.target.value);
            setCursor(e.target.selectionStart);
            setHighlight(0);
          }}
          onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              void addFiles(e.clipboardData.files);
            }
          }}
          onKeyDown={(e) => {
            if (suggestions.length) {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((h) => (h + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                pickMention(suggestions[Math.min(highlight, suggestions.length - 1)]);
                return;
              }
            }
            if (e.key === "Escape" && asking) onAsking?.(null);
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !coarsePointer()) {
              e.preventDefault();
              void send();
            }
          }}
          className={cn(
            "thin-scroll max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-p-line bg-p-bg px-3.5 py-2.5 text-[15px] leading-6 outline-none transition-colors [field-sizing:content] placeholder:text-p-ink-3 focus:border-p-brand",
            asking && "ai-field",
          )}
        />
        {onAsking ? (
          <IconButton data-tour="chat-star" label={asking ? (fa ? "پیام معمولی" : "Ordinary message") : fa ? "پرسیدن از دستیار" : "Ask the assistant"} active={Boolean(asking)} aria-pressed={Boolean(asking)} onClick={() => { onAsking(asking ? null : user.id); area.current?.focus(); }}>
            <AiStar className="size-6" />
          </IconButton>
        ) : null}
        <button
          type="button"
          onClick={() => void send()}
          disabled={!ready}
          aria-label={fa ? "فرستادن" : "Send"}
          title={fa ? "فرستادن" : "Send"}
          className="grid size-11 shrink-0 place-items-center rounded-2xl bg-p-brand text-p-brand-ink shadow-[var(--p-shadow)] transition-[filter,opacity] hover:brightness-110 disabled:opacity-40"
        >
          <SendHorizontal className="size-5 rtl:rotate-180" />
        </button>
      </div>
    </div>
  );
}
