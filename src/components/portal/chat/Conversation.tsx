"use client";

import {
  ArrowRight,
  Bell,
  BellOff,
  Bot,
  CheckCheck,
  Copy,
  CornerUpLeft,
  Hash,
  Info,
  ListTodo,
  Lock,
  Pencil,
  RotateCcw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { handOver } from "@/lib/assistant/hand-over";
import { attachmentsOf, groupMessages, splitBody, type ChatAttachment } from "@/lib/portal/chat";
import { assistantOf, QUESTION, seenMessage, TASK, waitingMessage, withoutMark } from "@/lib/portal/chat-ai";
import { localDayKey, num, time, weekdayDate } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import type { ChatMessage, StaffMember, Task } from "@/lib/portal/types";
import { useAssistantLink } from "../assistant/useAssistantLink";
import { problems } from "../assistant/words";
import { useExhibition } from "../ExhibitionProvider";
import { personName, StaffAvatar } from "../people";
import { useCollection, usePortal } from "../PortalProvider";
import { TaskForm, type TaskPreset } from "../tasks/TaskForm";
import { Button, IconButton, Skeleton } from "../ui";
import { AiStar, AssistantAvatar } from "./AiStar";
import { AttachmentView } from "./AttachmentView";
import { ChannelDetails } from "./ChannelDetails";
import { Composer } from "./Composer";
import { RequestCard } from "./RequestCard";
import type { ChatRoom } from "./useChat";
import { useChatAssistant } from "./useChatAssistant";

const DAY = 86_400_000;

function dayLabel(lang: "fa" | "en", day: string) {
  const today = localDayKey(new Date());
  const yesterday = localDayKey(new Date(Date.now() - DAY));
  if (day === today) return lang === "fa" ? "امروز" : "Today";
  if (day === yesterday) return lang === "fa" ? "دیروز" : "Yesterday";
  return weekdayDate(lang, day);
}

/** Names people can be @mentioned by: their display name, as the database uses it. */
export function mentionName(s: Pick<StaffMember, "display_name" | "email">) {
  return (s.display_name ?? s.email).trim();
}

export function Conversation({ room, onBack }: { room: ChatRoom; onBack: () => void }) {
  const { lang, user, store, can } = usePortal();
  const x = useExhibition();
  const router = useRouter();
  const fa = lang === "fa";
  const { channel, member } = room;
  const messages = useCollection("chat_messages", { column: "channel_id", value: channel.id });
  const channelMembers = useCollection("chat_members", { column: "channel_id", value: channel.id });
  const notifications = useCollection("notifications", { column: "recipient_id", value: user.id });
  const [details, setDetails] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [request, setRequest] = useState<TaskPreset | null>(null);
  const [words, setWords] = useState<{ text: string } | null>(null);
  const aiOn = useAssistantLink().state === "on";
  const ai = useChatAssistant(channel.id, messages.rows);
  // Where "new messages" starts: the read marker when the conversation was opened.
  const [readMark] = useState(() => (member && member.unread_count > 0 ? member.last_read_at : null));
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const firstScroll = useRef(true);

  const people = useMemo(
    () => x.staff.filter((s) => s.status === "active").map((s) => ({ id: s.id, name: mentionName(s) })),
    [x.staff],
  );
  const byId = useMemo(() => new Map(messages.rows.map((m) => [m.id, m])), [messages.rows]);
  const days = useMemo(() => groupMessages(messages.rows), [messages.rows]);
  // An answer right under its question needs no quote of it.
  const plainAnswers = useMemo(() => {
    const line = days.flatMap((d) => d.runs.flatMap((r) => r.messages));
    return new Set(line.filter((m, i) => i > 0 && assistantOf(m) && m.reply_to === line[i - 1].id).map((m) => m.id));
  }, [days]);
  const dividerAt = useMemo(() => {
    if (!readMark) return null;
    for (const d of days) for (const run of d.runs) if (run.messages[0].created_at > readMark && run.messages[0].author_id !== user.id) return run.key;
    return null;
  }, [days, readMark, user.id]);

  // Read on open and whenever something new arrives while it is open.
  const unread = member ? member.unread_count + member.mention_count : 0;
  useEffect(() => {
    if (!member || unread === 0) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    void store.update("chat_members", member.id, { unread_count: 0, mention_count: 0, last_read_at: new Date().toISOString() });
  }, [member, unread, store]);
  const staleNotices = useMemo(
    () => notifications.rows.filter((n) => !n.read_at && n.entity_type === "chat" && n.entity_id === channel.id).map((n) => n.id),
    [notifications.rows, channel.id],
  );
  useEffect(() => {
    if (staleNotices.length) void store.markNotificationsRead(staleNotices);
  }, [staleNotices, store]);

  // Keep the newest message in view unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || messages.status === "loading") return;
    if (firstScroll.current) {
      firstScroll.current = false;
      const divider = el.querySelector<HTMLElement>("[data-new-divider]");
      if (divider) el.scrollTop = divider.offsetTop - 80;
      else el.scrollTop = el.scrollHeight;
      return;
    }
    if (stick.current) el.scrollTop = el.scrollHeight;
  }, [messages.rows, messages.status, ai.now?.state]);
  const retry = async () => {
    if (!ai.now) return;
    const { about, question, replyTo: to, draft } = ai.now;
    const text = await ai.ask({ about, question, replyTo: to, draft });
    if (text && draft) setWords({ text });
  };
  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  // Seen, waiting and asking only make sense where exactly two people talk.
  const partner = channel.kind === "direct" && room.partner && room.partner.id !== user.id ? room.partner : null;
  const partnerRead = partner ? channelMembers.rows.find((m) => m.staff_id === partner.id)?.last_read_at : null;
  const seen = useMemo(() => (partner ? seenMessage(messages.rows, user.id, partnerRead) : null), [messages.rows, user.id, partner, partnerRead]);
  const waiting = useMemo(() => (partner ? waitingMessage(messages.rows) : null), [messages.rows, partner]);

  /** The AI writes a reply into the box; the person reads, changes and sends it. */
  const suggest = async (m: ChatMessage) => {
    const text = await ai.ask({ about: user.id, question: null, replyTo: m.id, draft: true });
    if (text) setWords({ text });
  };
  const giveToAssistant = (m: ChatMessage) => {
    const name = m.author_id ? personName(x.staffById.get(m.author_id), lang) : (m.bot_name ?? "");
    const text = withoutMark(m.body);
    // Only put in the box: a colleague wrote these words, so the person decides what becomes of them.
    handOver(m.author_id === user.id ? text : fa ? `${name} نوشته است: «${text}»\n` : `${name} wrote: “${text}”\n`, false);
    router.push(`/${lang}/staff/assistant`);
  };
  const makeTask = (m: ChatMessage) => {
    const line = withoutMark(m.body).replace(/\s+/g, " ").trim();
    const mine = m.author_id === user.id;
    setRequest({ title: line.length > 120 ? `${line.slice(0, 117)}…` : line, people: partner ? [mine ? partner.id : user.id] : m.mentions.filter((id) => x.staffById.get(id)?.status === "active") });
  };
  /** A request is a task; the message in the chat shows it and how far it is. */
  const postRequests = async (made: Array<Pick<Task, "id" | "title" | "assignee_id">>) => {
    stick.current = true;
    for (const t of made) {
      const who = t.assignee_id ? personName(x.staffById.get(t.assignee_id), lang) : null;
      await store.insert("chat_messages", {
        id: newId(),
        channel_id: channel.id,
        author_id: user.id,
        body: who ? (fa ? `درخواست از ${who}: ${t.title}` : `Request to ${who}: ${t.title}`) : fa ? `درخواست: ${t.title}` : `Request: ${t.title}`,
        mentions: [],
        attachments: [],
        reply_to: null,
        entity_type: TASK,
        entity_id: t.id,
        link: `/staff/tasks/${t.id}`,
        created_at: new Date().toISOString(),
      });
    }
  };

  const memberCount = channelMembers.rows.length;
  const canPost = !channel.archived_at;
  const isAlerts = channel.slug === "alerts";
  const subtitle =
    channel.kind === "direct"
      ? (room.partner?.job_title ?? "")
      : [channel.topic, memberCount ? `${num(lang, memberCount)} ${fa ? "عضو" : memberCount === 1 ? "member" : "members"}` : null].filter(Boolean).join(fa ? "، " : " · ");

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-p-bg">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-p-line bg-p-surface px-2 sm:px-4">
        <IconButton label={fa ? "بازگشت" : "Back"} className="lg:hidden" onClick={onBack}>
          <ArrowRight className="size-5 ltr:rotate-180" />
        </IconButton>
        {channel.kind === "direct" ? (
          <StaffAvatar staff={room.partner} size={34} />
        ) : (
          <span className={cn("grid size-[34px] shrink-0 place-items-center rounded-xl", isAlerts ? "bg-p-danger-soft text-p-danger" : "bg-p-sunken text-p-ink-2")}>
            {isAlerts ? <Bot className="size-4" /> : channel.is_private ? <Lock className="size-4" /> : <Hash className="size-4" />}
          </span>
        )}
        <button type="button" onClick={() => setDetails(true)} className="min-w-0 flex-1 text-start">
          <span className="block truncate text-[15px] font-bold leading-tight">{room.title}</span>
          {subtitle ? <span className="block truncate text-xs text-p-ink-3">{subtitle}</span> : null}
        </button>
        {member ? (
          <IconButton
            label={member.muted ? (fa ? "صدا را روشن کن" : "Unmute") : fa ? "بی صدا" : "Mute"}
            onClick={() => store.update("chat_members", member.id, { muted: !member.muted })}
            active={member.muted}
          >
            {member.muted ? <BellOff className="size-5" /> : <Bell className="size-5" />}
          </IconButton>
        ) : null}
        <IconButton label={fa ? "درباره این گفتگو" : "About this chat"} onClick={() => setDetails(true)}>
          <Info className="size-5" />
        </IconButton>
      </div>

      {/* Messages */}
      <div ref={scroller} onScroll={onScroll} className="thin-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3 sm:px-5" onClick={() => setSelected(null)}>
        {messages.status === "loading" ? (
          <div className="grid gap-4 p-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-9 rounded-full" />
                <div className="grid flex-1 gap-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-10 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : messages.rows.length === 0 ? (
          <Welcome room={room} />
        ) : (
          days.map((d) => (
            <Fragment key={d.day}>
              <div className="sticky top-0 z-[1] my-3 flex justify-center">
                <span className="rounded-full border border-p-line bg-p-surface/95 px-3 py-1 text-xs font-medium text-p-ink-2 shadow-[var(--p-shadow)] backdrop-blur">
                  {dayLabel(lang, d.day)}
                </span>
              </div>
              {d.runs.map((run) => {
                const showDivider = run.key === dividerAt;
                return (
                  <Fragment key={run.key}>
                    {showDivider ? (
                      <div data-new-divider className="my-2 flex items-center gap-3 text-xs font-semibold text-p-danger">
                        <span className="h-px flex-1 bg-p-danger/40" />
                        {fa ? "پیام های تازه" : "New messages"}
                        <span className="h-px flex-1 bg-p-danger/40" />
                      </div>
                    ) : null}
                    <Run
                      messages={run.messages}
                      people={people}
                      byId={byId}
                      selected={selected}
                      onSelect={setSelected}
                      editing={editing}
                      onEdit={setEditing}
                      onReply={(m) => setReplyTo(m)}
                      onTask={can.edit && canPost ? makeTask : undefined}
                      onSuggest={aiOn && canPost ? suggest : undefined}
                      onAssistant={aiOn ? giveToAssistant : undefined}
                      seen={seen}
                      plainAnswers={plainAnswers}
                    />
                  </Fragment>
                );
              })}
            </Fragment>
          ))
        )}
        {ai.now ? (
          <div className="flex items-center gap-2.5 py-2 sm:gap-3" role="status" data-ai-writing>
            <AssistantAvatar staff={x.staffById.get(ai.now.about)} size={36} />
            {ai.now.state === "writing" ? (
              <>
                <span className="text-sm text-p-ink-2">
                  {ai.now.draft ? (fa ? "دستیار در حال نوشتن پیشنهاد پاسخ" : "The assistant is writing a reply for you") : assistantName(ai.now.about, user.id, x.staffById, lang) + (fa ? " در حال نوشتن" : " is writing")}
                </span>
                <span className="ai-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <IconButton size="sm" label={fa ? "توقف" : "Stop"} onClick={ai.now.stop}>
                  <Square className="size-3.5" />
                </IconButton>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1 text-sm text-p-ink-2">{problems[ai.now.problem ?? "failed"][lang]}</span>
                <Button size="sm" tone="quiet" icon={<RotateCcw className="size-3.5" />} onClick={() => void retry()}>
                  {fa ? "دوباره" : "Again"}
                </Button>
                <IconButton size="sm" label={fa ? "بستن" : "Dismiss"} onClick={ai.dismiss}>
                  <X className="size-4" />
                </IconButton>
              </>
            )}
          </div>
        ) : aiOn && canPost && partner && waiting && messages.status !== "loading" ? (
          <div className="flex flex-wrap gap-2 py-1.5 ps-[46px] sm:ps-12" data-next-step>
            {waiting.author_id === user.id && !assistantOf(waiting) ? (
              <Chip onClick={() => { stick.current = true; void ai.ask({ about: partner.id, question: withoutMark(waiting.body), replyTo: waiting.id }); }}>{fa ? `از دستیار ${personName(partner, lang)} بپرس` : `Ask ${personName(partner, lang)}'s assistant`}</Chip>
            ) : waiting.author_id === partner.id ? (
              <Chip onClick={() => void suggest(waiting)}>{fa ? "پیشنهاد پاسخ" : "Suggest a reply"}</Chip>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Composer */}
      {canPost ? (
        <Composer
          channelId={channel.id}
          placeholder={channel.kind === "direct" ? (fa ? `پیام به ${room.title}` : `Message ${room.title}`) : fa ? `پیام در #${room.title}` : `Message #${room.title}`}
          people={people}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          onSent={() => {
            stick.current = true;
            setReplyTo(null);
          }}
          joinFirst={!member && channel.kind === "channel"}
          asking={aiOn ? asking : null}
          onAsking={aiOn ? setAsking : undefined}
          onQuestion={(question, about, messageId) => void ai.ask({ about, question, replyTo: messageId })}
          onRequest={can.edit ? () => setRequest({ people: partner ? [partner.id] : [], request: true }) : undefined}
          words={words}
        />
      ) : (
        <div className="border-t border-p-line bg-p-surface p-3 text-center text-sm text-p-ink-3">
          {channel.archived_at ? (fa ? "این کانال بایگانی شده است." : "This channel is archived.") : fa ? "دسترسی فقط مشاهده" : "Read-only access"}
        </div>
      )}

      <TaskForm open={request !== null} onClose={() => setRequest(null)} preset={request ?? undefined} onMade={(made) => void postRequests(made)} />
      <ChannelDetails open={details} onClose={() => setDetails(false)} room={room} members={channelMembers.rows} onLeft={onBack} />
    </div>
  );
}

function Welcome({ room }: { room: ChatRoom }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <div className="mx-auto mt-10 max-w-sm text-center">
      <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-p-brand-soft text-p-brand">
        {room.channel.kind === "direct" ? <StaffAvatar staff={room.partner} size={56} /> : <Hash className="size-6" />}
      </div>
      <p className="text-base font-bold">{room.channel.kind === "direct" ? room.title : `# ${room.title}`}</p>
      <p className="mt-1 text-sm text-p-ink-3">
        {room.channel.kind === "direct"
          ? fa
            ? "این شروع گفتگوی شما دو نفر است. فقط شما دو نفر این پیام ها را می بینید."
            : "This is the start of your conversation. Only the two of you can see it."
          : (room.channel.topic ?? (fa ? "اولین پیام را بنویسید." : "Write the first message."))}
      </p>
    </div>
  );
}

type RunProps = {
  messages: ChatMessage[];
  people: { id: string; name: string }[];
  byId: Map<string, ChatMessage>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  editing: string | null;
  onEdit: (id: string | null) => void;
  onReply: (m: ChatMessage) => void;
  onTask?: (m: ChatMessage) => void;
  onSuggest?: (m: ChatMessage) => void;
  onAssistant?: (m: ChatMessage) => void;
  /** The newest of my messages the other person has read. */
  seen: string | null;
  plainAnswers: ReadonlySet<string>;
};

function assistantName(owner: string, me: string, staffById: ReadonlyMap<string, StaffMember>, lang: "fa" | "en") {
  const name = personName(staffById.get(owner), lang);
  return lang === "fa" ? `دستیار ${owner === me ? "من" : name}` : owner === me ? "My assistant" : `${name}'s assistant`;
}

function Chip({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="ai-chip inline-flex min-h-9 items-center gap-1.5 rounded-full border border-p-line bg-p-surface px-3 text-[13px] font-medium text-p-ink-2 shadow-[var(--p-shadow)] transition-colors hover:text-p-ink">
      <AiStar className="size-4" />
      {children}
    </button>
  );
}

/** Back-to-back messages from one sender, under one name and picture. */
function Run({ messages, ...rest }: RunProps) {
  const { lang, user } = usePortal();
  const { staffById } = useExhibition();
  const first = messages[0];
  const author = first.author_id ? (staffById.get(first.author_id) ?? null) : null;
  const isBot = !first.author_id;
  const mine = first.author_id === user.id;
  const fa = lang === "fa";
  // Words of an assistant: the picture is its person's, with a star, and whoever asked stands beside it.
  const owner = assistantOf(first);
  const name = owner ? assistantName(owner, user.id, staffById, lang) : isBot ? (first.bot_name ?? (fa ? "سامانه" : "System")) : personName(author, lang);
  return (
    <div className="group/run flex gap-2.5 py-1.5 sm:gap-3">
      <div className="w-9 shrink-0 pt-0.5">
        {isBot ? (
          <span className="grid size-9 place-items-center rounded-full bg-p-gold-soft text-p-gold">
            <Bot className="size-5" />
          </span>
        ) : owner ? (
          <AssistantAvatar staff={staffById.get(owner)} size={36} />
        ) : (
          <StaffAvatar staff={author} size={36} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className={cn("text-sm font-bold", mine && !owner ? "text-p-brand" : "text-p-ink")}>{name}</span>
          {isBot ? <span className="rounded-md bg-p-gold-soft px-1.5 py-px text-[10px] font-bold text-p-gold">{fa ? "دستیار" : "Bot"}</span> : null}
          {owner ? <span className="rounded-md bg-p-violet-soft px-1.5 py-px text-[10px] font-bold text-p-violet">{fa ? "هوش مصنوعی" : "AI"}</span> : null}
          {owner && owner !== first.author_id ? <span className="text-[11px] text-p-ink-3">{fa ? `به درخواست ${mine ? "شما" : personName(author, lang)}` : `asked by ${mine ? "you" : personName(author, lang)}`}</span> : null}
          <span className="text-[11px] text-p-ink-3">{time(lang, first.created_at)}</span>
        </div>
        <div className="grid gap-0.5">
          {messages.map((m) => (
            <MessageLine key={m.id} message={m} mine={mine} {...rest} />
          ))}
        </div>
      </div>
    </div>
  );
}

function MessageLine({ message: m, mine, people, byId, selected, onSelect, editing, onEdit, onReply, onTask, onSuggest, onAssistant, seen, plainAnswers }: Omit<RunProps, "messages"> & { message: ChatMessage; mine: boolean }) {
  const { lang, store, can, toast, user } = usePortal();
  const { staffById } = useExhibition();
  const fa = lang === "fa";
  const files = attachmentsOf(m.attachments);
  const removed = Boolean(m.deleted_at);
  const quoted = m.reply_to && !plainAnswers.has(m.id) ? byId.get(m.reply_to) : undefined;
  const quotedOwner = quoted ? assistantOf(quoted) : null;
  const isSelected = selected === m.id;
  const card = m.entity_type === TASK && Boolean(m.entity_id) && !removed;
  const owner = assistantOf(m);
  const body = owner ? withoutMark(m.body) : m.body;

  if (editing === m.id) return <EditBox message={m} onDone={() => onEdit(null)} />;

  const act = (run: () => void) => () => {
    run();
    onSelect(null);
  };
  const actions: Array<{ label: string; icon: React.ReactNode; run: () => void; danger?: boolean }> = removed
    ? []
    : [
        { label: fa ? "پاسخ" : "Reply", icon: <CornerUpLeft className="size-4" />, run: act(() => onReply(m)) },
        ...(onSuggest && !mine && m.author_id && body ? [{ label: fa ? "پیشنهاد پاسخ" : "Suggest a reply", icon: <AiStar className="size-4" />, run: act(() => onSuggest(m)) }] : []),
        ...(onTask && !card && m.kind === "text" && body ? [{ label: fa ? "تبدیل به کار" : "Make it a task", icon: <ListTodo className="size-4" />, run: act(() => onTask(m)) }] : []),
        ...(onAssistant && !card && body ? [{ label: fa ? "سپردن به دستیار" : "Give to the assistant", icon: <AiStar className="size-4" />, run: act(() => onAssistant(m)) }] : []),
        ...(body ? [{ label: fa ? "کپی" : "Copy", icon: <Copy className="size-4" />, run: act(() => void navigator.clipboard?.writeText(body).then(() => toast(fa ? "کپی شد" : "Copied"))) }] : []),
        ...(mine && m.kind === "text" && !owner && !card ? [{ label: fa ? "ویرایش" : "Edit", icon: <Pencil className="size-4" />, run: act(() => onEdit(m.id)) }] : []),
        ...(mine || can.manage
          ? [
              {
                label: fa ? "حذف" : "Remove",
                icon: <Trash2 className="size-4" />,
                danger: true,
                run: act(() => {
                  if (window.confirm(fa ? "این پیام حذف شود؟" : "Remove this message?")) void store.update("chat_messages", m.id, { deleted_at: new Date().toISOString() });
                }),
              },
            ]
          : []),
      ];

  return (
    <div
      className={cn("group relative -mx-1.5 rounded-xl px-1.5 py-0.5", isSelected ? "bg-p-sunken" : "hover:bg-p-sunken/60")}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(isSelected ? null : m.id);
      }}
    >
      {quoted ? (
        <div className="mb-1 mt-0.5 border-s-2 border-p-brand/60 ps-2 text-xs text-p-ink-3">
          <span className="font-semibold text-p-ink-2">
            {quotedOwner ? assistantName(quotedOwner, user.id, staffById, lang) : quoted.author_id ? personName(staffById.get(quoted.author_id), lang) : (quoted.bot_name ?? "")}
          </span>
          <span className="line-clamp-1">{quoted.deleted_at ? (fa ? "پیام حذف شد" : "Message removed") : withoutMark(quoted.body) || "📎"}</span>
        </div>
      ) : null}

      {removed ? (
        <p className="text-sm italic text-p-ink-3">{fa ? "این پیام حذف شد" : "This message was removed"}</p>
      ) : card ? (
        <RequestCard message={m} />
      ) : m.kind === "alert" ? (
        <div className="my-0.5 rounded-xl border border-p-danger/30 bg-p-danger-soft/60 px-3 py-2">
          <Body text={m.body} people={people} />
          {m.link?.startsWith("/staff/") ? (
            <Link href={`/${lang}${m.link}`} onClick={(e) => e.stopPropagation()} className="mt-1 inline-block text-xs font-semibold text-p-danger hover:underline">
              {fa ? "باز کردن ←" : "Open →"}
            </Link>
          ) : null}
        </div>
      ) : body ? (
        <>
          {m.entity_type === QUESTION && m.entity_id ? (
            <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-p-violet">
              <AiStar className="size-3.5" />
              {fa ? `سوال از ${m.entity_id === m.author_id ? "دستیار" : assistantName(m.entity_id, user.id, staffById, lang)}` : `To ${m.entity_id === m.author_id ? "the assistant" : assistantName(m.entity_id, user.id, staffById, lang)}`}
            </span>
          ) : null}
          <Body text={body} people={people} />
        </>
      ) : null}

      {files.length && !removed ? (
        <div className="mt-1 flex flex-wrap gap-2">
          {files.map((f: ChatAttachment) => (
            <AttachmentView key={f.path} file={f} />
          ))}
        </div>
      ) : null}
      {m.edited_at && !removed ? <span className="text-[11px] text-p-ink-3">{fa ? "(ویرایش شد)" : "(edited)"}</span> : null}
      {seen === m.id ? (
        <span className="flex items-center gap-1 text-[11px] text-p-ink-3" data-seen>
          <CheckCheck className="size-3.5 text-p-info" />
          {fa ? "دیده شد" : "Seen"}
        </span>
      ) : null}

      {/* Tapped: every action with its name. Under the mouse: the same as small signs. */}
      {isSelected && actions.length ? (
        <div className="animate-fade my-1.5 flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()} data-message-actions>
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={a.run}
              className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-p-line bg-p-surface px-2.5 text-[13px] font-medium shadow-[var(--p-shadow)]", a.danger ? "text-p-danger" : "text-p-ink-2 hover:text-p-ink")}
            >
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
      ) : actions.length ? (
        <div
          className="pointer-events-none absolute -top-4 end-1 z-[2] hidden gap-0.5 rounded-xl border border-p-line bg-p-surface p-0.5 opacity-0 shadow-[var(--p-shadow)] transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:hover)]:flex"
          onClick={(e) => e.stopPropagation()}
        >
          {actions.map((a) => (
            <IconButton key={a.label} size="sm" label={a.label} className={a.danger ? "text-p-danger" : undefined} onClick={a.run}>
              {a.icon}
            </IconButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Message text with @mentions highlighted and links clickable. Keeps line breaks. */
function Body({ text, people }: { text: string; people: { id: string; name: string }[] }) {
  const { user } = usePortal();
  const parts = useMemo(() => splitBody(text, people), [text, people]);
  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-p-ink" dir="auto">
      {parts.map((p, i) =>
        p.kind === "mention" ? (
          <span key={i} className={cn("rounded px-0.5 font-semibold", p.id === user.id ? "bg-p-gold-soft text-p-gold" : "bg-p-brand-soft text-p-brand")}>
            {p.value}
          </span>
        ) : p.kind === "link" ? (
          <a key={i} href={p.value} target="_blank" rel="noreferrer noopener" className="text-p-info underline underline-offset-2" onClick={(e) => e.stopPropagation()} dir="ltr">
            {p.value}
          </a>
        ) : (
          <Fragment key={i}>{p.value}</Fragment>
        ),
      )}
    </p>
  );
}

function EditBox({ message, onDone }: { message: ChatMessage; onDone: () => void }) {
  const { lang, store } = usePortal();
  const fa = lang === "fa";
  const [value, setValue] = useState(message.body);
  const save = async () => {
    const body = value.trim();
    if (body && body !== message.body) await store.update("chat_messages", message.id, { body });
    onDone();
  };
  return (
    <div className="my-1 grid gap-2 rounded-xl border border-p-brand bg-p-surface p-2">
      <textarea
        autoFocus
        dir="auto"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone();
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void save();
          }
        }}
        rows={Math.min(6, value.split("\n").length + 1)}
        className="w-full resize-none bg-transparent text-[15px] leading-7 outline-none"
      />
      <div className="flex justify-end gap-2">
        <Button size="sm" tone="ghost" onClick={onDone}>
          {fa ? "انصراف" : "Cancel"}
        </Button>
        <Button size="sm" tone="primary" onClick={() => void save()}>
          {fa ? "ذخیره" : "Save"}
        </Button>
      </div>
    </div>
  );
}
