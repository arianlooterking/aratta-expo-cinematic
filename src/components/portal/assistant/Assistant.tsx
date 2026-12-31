"use client";

import { ArrowUp, FileSpreadsheet, FileText, Image as ImageIcon, Loader2, Paperclip, PlugZap, RotateCcw, Square, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { applySteps, undoStep, type ApplyTools } from "@/lib/assistant/apply";
import { AskError, converse, outcomeMessage, userMessage, type Ask, type AskProblem, type ChatMessage } from "@/lib/assistant/conversation";
import { ACCEPT, FileError, MAX_FILES, readAttachment, uniqueName, type Attachment } from "@/lib/assistant/files";
import { Planner, withDependents, withNeeds, type Step } from "@/lib/assistant/planner";
import { mayTakeBack, THINGS, type ThingName } from "@/lib/assistant/spec";
import { tableRows } from "@/lib/assistant/store-rows";
import { cn } from "@/lib/cn";
import { num, pick } from "@/lib/portal/format";
import { shrinkImage } from "@/lib/portal/image";
import { newId } from "@/lib/portal/store";
import { PageHeader } from "../crm/shared";
import { useExhibition } from "../ExhibitionProvider";
import { usePortal } from "../PortalProvider";
import { Button, Card, IconButton } from "../ui";
import { useRefreshWebsite } from "../website/useWebsite";
import { PlanCard } from "./PlanCard";
import { ReadyAnswers } from "./ReadyAnswers";

type Chip = Pick<Attachment, "name" | "kind" | "count">;
type Entry =
  | { id: string; kind: "asked"; text: string; files: Chip[] }
  | { id: string; kind: "answer"; text: string }
  | { id: string; kind: "plan"; steps: string[] }
  | { id: string; kind: "problem"; problem: AskProblem | "rounds" | "stopped" };
type Saved = { entries: Entry[]; steps: Step[]; messages: ChatMessage[] };
type Link = { state: "checking" } | { state: "on"; vision: boolean } | { state: "off"; code: string };

const problems: Record<AskProblem | "rounds" | "stopped", { fa: string; en: string }> = {
  offline: { fa: "اتصال اینترنت برقرار نیست. پیام شما مانده است.", en: "There's no connection. Your message is kept." },
  busy: { fa: "سرویس هوش مصنوعی الان شلوغ است. کمی بعد دوباره امتحان کنید.", en: "The AI service is busy. Try again in a moment." },
  timeout: { fa: "سرویس هوش مصنوعی دیر پاسخ داد.", en: "The AI service took too long." },
  off: { fa: "سرویس هوش مصنوعی وصل نیست. به مدیر سامانه خبر بدهید.", en: "The AI service isn't connected. Tell the administrator." },
  "sign-in": { fa: "دوباره وارد پورتال شوید.", en: "Sign in to the portal again." },
  database: { fa: "پایگاه داده پاسخ نمی دهد. چیزی ذخیره نشده است.", en: "The database isn't answering. Nothing was saved." },
  "too-long": { fa: "گفتگو یا فایل برای سرویس بزرگ است. گفتگوی تازه ای شروع کنید یا فایل کوچک تری بفرستید.", en: "The talk or a file is too long for the service. Start a new talk or use a smaller file." },
  failed: { fa: "پاسخی نرسید.", en: "No answer came back." },
  rounds: { fa: "این درخواست خیلی بزرگ شد. آن را در چند پیام بفرستید.", en: "This request got too big. Send it in several messages." },
  stopped: { fa: "متوقف شد.", en: "Stopped." },
};

const fileProblems: Record<string, { fa: string; en: string }> = {
  size: { fa: "بزرگ تر از ۱۰ مگابایت است", en: "is larger than 10 MB" },
  type: { fa: "خوانده نمی شود. اکسل (xlsx)، CSV، ورد (docx)، PDF، متن یا عکس بفرستید", en: "can't be read. Use Excel (xlsx), CSV, Word (docx), PDF, text or a picture" },
  empty: { fa: "خالی است یا متنی ندارد. اسکن را به صورت عکس بفرستید", en: "is empty or has no text. Send a scan as a picture" },
  read: { fa: "باز نشد", en: "couldn't be opened" },
};

const codes: AskProblem[] = ["busy", "timeout", "off", "sign-in", "database", "too-long"];
const plain = (text: string) => text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,6}\s+/gm, "").trim();
const noop = () => () => {};

export function Assistant() {
  const { user } = usePortal();
  // The talk is read from this browser tab, so it starts after the page is in the browser.
  const here = useSyncExternalStore(noop, () => true, () => false);
  return here ? <Talk key={user.id} /> : null;
}

function restore(key: string): Saved {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key) ?? "null") as Saved | null;
    // Interrupted while saving: nobody knows whether it arrived, so it is not offered again.
    if (saved?.entries && saved.steps && saved.messages) return { ...saved, steps: saved.steps.map((s) => (s.state === "saving" ? { ...s, state: "failed", error: "offline" } : s)) };
  } catch {
    // A blocked or damaged storage: start fresh.
  }
  return { entries: [], steps: [], messages: [] };
}

function Talk() {
  const { lang, store, user, can } = usePortal();
  const x = useExhibition();
  const refreshWebsite = useRefreshWebsite();
  const fa = lang === "fa";
  const storageKey = `aratta.portal.assistant.${user.id}`;
  const [start] = useState(() => restore(storageKey));
  const [entries, setEntries] = useState<Entry[]>(start.entries);
  const [steps, setSteps] = useState<Step[]>(start.steps);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [link, setLink] = useState<Link>({ state: "checking" });
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [reading, setReading] = useState(0);
  const [refused, setRefused] = useState<string[]>([]);
  const [doing, setDoing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const messages = useRef<ChatMessage[]>(start.messages);
  const attached = useRef<Attachment[]>([]);
  const planned = useRef<Step[]>(start.steps);
  const stop = useRef<AbortController | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const busy = doing !== null;

  const check = useCallback(async (): Promise<Link> => {
    try {
      const r = (await (await fetch("/api/assistant", { cache: "no-store" })).json()) as { available?: boolean; vision?: boolean; code?: string };
      return r.available ? { state: "on", vision: Boolean(r.vision) } : { state: "off", code: r.code ?? "failed" };
    } catch {
      return { state: "off", code: "offline" };
    }
  }, []);
  useEffect(() => {
    let gone = false;
    void check().then((l) => {
      if (!gone) setLink(l);
    });
    return () => {
      gone = true;
    };
  }, [check]);
  useEffect(() => () => stop.current?.abort(), []);

  const keep = useCallback(
    (list: Entry[]) => {
      try {
        const light = messages.current.map((m) => (m.role === "user" && Array.isArray(m.content) ? { ...m, content: m.content.map((p) => (p.type === "text" ? p.text : "[picture]")).join("\n") } : m));
        window.sessionStorage.setItem(storageKey, JSON.stringify({ entries: list, steps: planned.current, messages: light } satisfies Saved));
      } catch {
        // Full or blocked: the talk still works, it just isn't kept after a reload.
      }
    },
    [storageKey],
  );
  useEffect(() => {
    if (!busy && !saving) keep(entries);
  }, [entries, steps, busy, saving, keep]);
  useEffect(() => {
    if (entries.length) end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [entries.length, busy]);

  const showSteps = (list: Step[]) => {
    planned.current = list;
    setSteps(list);
  };

  const ask: Ask = async (list, signal) => {
    let response: Response;
    try {
      response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: list, lang, exhibition: x.exhibition ? { id: x.exhibition.id, name: pick(lang, x.exhibition.name_fa, x.exhibition.name_en) } : null }),
        signal,
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new AskError("offline");
    }
    const body = (await response.json().catch(() => null)) as { content?: string; tool_calls?: never[]; code?: AskProblem } | null;
    if (!response.ok || !body) throw new AskError(body?.code && codes.includes(body.code) ? body.code : "failed");
    return { content: body.content ?? "", tool_calls: body.tool_calls ?? [] };
  };

  async function run() {
    const control = new AbortController();
    stop.current = control;
    setDoing("");
    const known = new Set(planned.current.map((s) => s.id));
    const planner = new Planner(
      { lang, user: { id: user.id, name: user.name, role: user.role, departments: user.departments }, exhibitionId: x.exhibition?.id ?? null, rows: (t) => tableRows(store, t), files: () => attached.current, newId },
      planned.current,
    );
    const add: Entry[] = [];
    try {
      const turn = await converse({
        messages: messages.current,
        planner,
        ask,
        signal: control.signal,
        onMessages: (m) => {
          messages.current = m;
        },
        onTool: (name, args) => setDoing(describe(name, args, fa)),
      });
      if (turn.answer) add.push({ id: newId(), kind: "answer", text: plain(turn.answer) });
      else add.push({ id: newId(), kind: "problem", problem: "rounds" });
    } catch (error) {
      add.push({ id: newId(), kind: "problem", problem: control.signal.aborted ? "stopped" : error instanceof AskError ? error.problem : "failed" });
    }
    stop.current = null;
    showSteps(planner.steps);
    const waiting = planner.steps.filter((s) => s.state === "waiting").map((s) => s.id);
    const fresh = planner.steps.some((s) => !known.has(s.id));
    setEntries((list) => {
      if (!fresh) return [...list, ...add];
      // One open plan at a time: what still waits moves to the newest card.
      const rest = list.flatMap((e): Entry[] => {
        if (e.kind !== "plan") return [e];
        const own = e.steps.filter((id) => !waiting.includes(id));
        return own.length ? [{ ...e, steps: own }] : [];
      });
      return [...rest, ...add, { id: newId(), kind: "plan", steps: waiting }];
    });
    setDoing(null);
  }

  function send(given?: string) {
    const words = (given ?? text).trim();
    if (busy || saving || reading || link.state !== "on" || (!words && !files.length)) return;
    const asked = words || (fa ? "این فایل را بررسی کن." : "Look at this file.");
    messages.current = [...messages.current, userMessage(asked, files, link.vision)];
    attached.current = [...attached.current, ...files];
    setEntries((list) => [...list, { id: newId(), kind: "asked", text: asked, files: files.map(({ name, kind, count }) => ({ name, kind, count })) }]);
    setText("");
    setFiles([]);
    setRefused([]);
    void run();
  }

  async function attach(list: FileList | readonly File[] | null) {
    const chosen = [...(list ?? [])].slice(0, MAX_FILES - files.length);
    setRefused(list && list.length > chosen.length ? [fa ? `در هر پیام تا ${num(lang, MAX_FILES)} فایل می شود فرستاد.` : `One message takes up to ${MAX_FILES} files.`] : []);
    setReading((n) => n + chosen.length);
    for (const file of chosen) {
      try {
        const read = await readAttachment(file);
        setFiles((now) => [...now, { ...read, name: uniqueName(read.name, [...attached.current, ...now].map((f) => f.name)) }]);
      } catch (error) {
        const p = fileProblems[error instanceof FileError ? error.problem : "read"][lang];
        setRefused((now) => [...now, fa ? `«${file.name}» ${p}.` : `“${file.name}” ${p}.`]);
      }
      setReading((n) => n - 1);
    }
  }

  const tools = (): ApplyTools => ({
    store,
    rows: (t) => tableRows(store, t),
    upload: async (name) => {
      const file = attached.current.find((f) => f.name === name)?.file;
      if (!file) return null;
      const small = await shrinkImage(file);
      const res = await store.uploadFile("website", `news/${newId()}.${/\.(\w+)$/.exec(small.name)?.[1]?.toLowerCase() ?? "webp"}`, small);
      return res.ok ? res.path : null;
    },
    onStep: (s) => showSteps(planned.current.map((p) => (p.id === s.id ? s : p))),
  });

  async function settle(ids: readonly string[], work: () => Promise<void>) {
    setSaving(true);
    try {
      await work();
    } finally {
      const now = planned.current.filter((s) => ids.includes(s.id));
      messages.current = [...messages.current, outcomeMessage(now)];
      if (now.some((s) => s.visible && (s.state === "done" || s.state === "undone"))) void refreshWebsite();
      setSaving(false);
    }
  }

  const save = (ids: readonly string[], none = false) =>
    settle(ids, async () => {
      const mine = planned.current.filter((s) => ids.includes(s.id));
      await applySteps(tools(), mine, new Set(none ? [] : ids.filter((id) => !left.has(id))));
    });

  const undo = (ids: readonly string[], one: string | null) =>
    settle(ids, async () => {
      const wanted = one ? withDependents(planned.current, one) : new Set(ids);
      for (const s of planned.current.filter((p) => wanted.has(p.id) && p.state === "done").reverse()) await undoStep(tools(), s);
    });

  const toggle = (id: string) =>
    setLeft((now) => {
      const next = new Set(now);
      if (next.has(id)) for (const n of withNeeds(planned.current, id)) next.delete(n);
      else for (const n of withDependents(planned.current, id)) next.add(n);
      return next;
    });

  function restart() {
    stop.current?.abort();
    messages.current = [];
    attached.current = [];
    showSteps([]);
    setEntries([]);
    setFiles([]);
    setLeft(new Set());
  }

  const looksOnly = user.role === "viewer";
  const examples = [
    looksOnly
      ? { fa: "کارهای عقب افتاده و پیگیری های امروز را بگو", en: "List overdue work and today's follow-ups" }
      : { fa: "کارهای عقب افتاده و پیگیری های امروز را بگو و برای هر کدام یک کار بساز", en: "List overdue work and today's follow-ups, and make a task for each" },
    can.manage
      ? { fa: "یک خبر برای سایت درباره باز شدن ثبت نام نمایشگاه بنویس و پیش نویس نگه دار", en: "Write website news about registration opening and keep it as a draft" }
      : looksOnly
        ? { fa: "وضعیت غرفه های این نمایشگاه را در چند خط بگو", en: "Sum up the booths of this exhibition in a few lines" }
        : { fa: "شرکت های این فایل را اضافه کن و برای هر کدام یک پیگیری بگذار", en: "Add the companies in this file and set a follow-up for each" },
    { fa: "کدام غرفه های فروخته شده هنوز فهرست تجهیزات ندارند؟", en: "Which sold booths have no furniture list yet?" },
  ].map((e) => e[lang]);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-3xl flex-col gap-4 px-4 py-5 sm:px-6 lg:min-h-[calc(100dvh-6rem)]" data-assistant={link.state}>
      <PageHeader
        eyebrow={fa ? "برای همه همکاران" : "For everyone on the team"}
        title={fa ? "دستیار هوشمند" : "AI assistant"}
        hint={
          looksOnly
            ? fa
              ? "هر چه در پورتال هست بپرسید. دسترسی شما برای دیدن است، پس چیزی تغییر نمی کند."
              : "Ask about anything in the portal. Your access is for looking, so nothing changes."
            : fa
              ? "چند کار را در یک پیام بنویسید یا فایل بفرستید. تا شما تایید نکنید چیزی ذخیره نمی شود."
              : "Write several jobs in one message, or send files. Nothing is saved until you confirm it."
        }
        actions={
          entries.length ? (
            <Button icon={<RotateCcw className="size-4" />} onClick={restart} disabled={saving}>
              {fa ? "گفتگوی تازه" : "New talk"}
            </Button>
          ) : null
        }
      />

      {link.state === "off" ? <Off code={link.code} onRetry={() => void check().then(setLink)} /> : null}
      {link.state === "off" || !entries.length ? <ReadyAnswers /> : null}

      <div className="flex flex-1 flex-col gap-4" role="log" aria-label={fa ? "گفتگو با دستیار" : "Talk with the assistant"}>
        {!entries.length && link.state === "on" ? (
          <div className="my-auto grid gap-2">
            <p className="text-sm text-p-ink-3">{fa ? "برای نمونه:" : "For example:"}</p>
            {examples.map((e) => (
              <button key={e} type="button" onClick={() => setText(e)} className="rounded-xl border border-p-line bg-p-surface px-4 py-3 text-start text-sm leading-6 transition-colors hover:border-p-line-strong hover:bg-p-surface-2">
                {e}
              </button>
            ))}
          </div>
        ) : null}
        {entries.map((e, i) => {
          if (e.kind === "asked")
            return (
              <div key={e.id} className="ms-auto max-w-[88%] rounded-2xl rounded-ee-md bg-p-brand-soft px-4 py-3">
                <p dir="auto" className="whitespace-pre-wrap text-[15px] leading-7 [overflow-wrap:anywhere]">{e.text}</p>
                {e.files.length ? <div className="mt-2 flex flex-wrap gap-1.5">{e.files.map((f) => <FileChip key={f.name} file={f} />)}</div> : null}
              </div>
            );
          if (e.kind === "answer")
            return (
              <p key={e.id} dir="auto" className="whitespace-pre-wrap text-[15px] leading-7 text-p-ink [overflow-wrap:anywhere]">
                {e.text}
              </p>
            );
          if (e.kind === "plan") {
            const own = steps.filter((s) => e.steps.includes(s.id));
            return (
              <PlanCard
                key={e.id}
                lang={lang}
                steps={own}
                chosen={new Set(own.filter((s) => !left.has(s.id)).map((s) => s.id))}
                busy={busy || saving}
                onToggle={toggle}
                onSave={() => void save(e.steps)}
                onDiscard={() => void save(e.steps, true)}
                mayUndo={(s) => s.action === "change" || mayTakeBack(user, s.thing)}
                onUndo={(id) => void undo(e.steps, id)}
              />
            );
          }
          return (
            <div key={e.id} role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-p-warn-soft px-4 py-3 text-sm">
              <span className="min-w-0 flex-1">{problems[e.problem][lang]}</span>
              {i === entries.length - 1 && !busy && link.state === "on" ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEntries((list) => list.filter((p) => p.id !== e.id));
                    void run();
                  }}
                >
                  {fa ? "دوباره" : "Try again"}
                </Button>
              ) : null}
            </div>
          );
        })}
        {busy ? (
          <p role="status" className="flex items-center gap-2 text-sm text-p-ink-3">
            <Loader2 className="size-4 animate-spin" />
            {doing || (fa ? "در حال فکر کردن" : "Thinking")}
          </p>
        ) : null}
        <div ref={end} className="scroll-mb-48" />
      </div>

      {/* Without a service there is nothing to send to; the ready questions stand alone. */}
      {link.state === "off" ? null : (
        <form
          className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 rounded-2xl border border-p-line-strong bg-p-surface p-2 shadow-[var(--p-shadow-lg)] focus-within:border-p-brand lg:bottom-5"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void attach(e.dataTransfer.files);
          }}
        >
          {refused.length ? (
            <ul role="alert" className="grid gap-1 px-2 pb-1 pt-1.5 text-[13px] leading-5 text-p-danger">
              {refused.map((line) => (
                <li key={line} className="[overflow-wrap:anywhere]">{line}</li>
              ))}
            </ul>
          ) : null}
          {files.length || reading ? (
            <div className="flex flex-wrap items-center gap-1.5 px-1 pb-2 pt-1">
              {files.map((f) => (
                <FileChip key={f.name} file={f} onRemove={() => setFiles((list) => list.filter((g) => g !== f))} />
              ))}
              {reading ? (
                <span className="inline-flex items-center gap-1.5 text-[13px] text-p-ink-3">
                  <Loader2 className="size-3.5 animate-spin" />
                  {fa ? "خواندن فایل" : "Reading the file"}
                </span>
              ) : null}
            </div>
          ) : null}
          <div className="flex items-end gap-1">
            <IconButton label={fa ? "افزودن فایل" : "Attach files"} disabled={link.state !== "on"} onClick={() => picker.current?.click()}>
              <Paperclip className="size-5" />
            </IconButton>
            <input
              ref={picker}
              type="file"
              multiple
              hidden
              accept={ACCEPT}
              onChange={(e) => {
                void attach(e.target.files ? [...e.target.files] : null);
                e.target.value = "";
              }}
            />
            <textarea
              dir="auto"
              rows={1}
              value={text}
              disabled={link.state !== "on"}
              maxLength={12000}
              aria-label={fa ? "پیام به دستیار" : "Message to the assistant"}
              placeholder={fa ? "چه کارهایی انجام شود؟" : "What should be done?"}
              className="field-sizing-content max-h-48 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-6 outline-none placeholder:text-p-ink-3 disabled:opacity-60"
              onChange={(e) => setText(e.target.value)}
              onPaste={(e) => {
                if (!e.clipboardData.files.length) return;
                e.preventDefault();
                void attach(e.clipboardData.files);
              }}
              onKeyDown={(e) => {
                // On a phone Enter makes a new line; the button sends.
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || window.matchMedia("(hover: none)").matches) return;
                e.preventDefault();
                send();
              }}
            />
            {busy ? (
              <IconButton label={fa ? "توقف" : "Stop"} tone="quiet" onClick={() => stop.current?.abort()}>
                <Square className="size-4 fill-current" />
              </IconButton>
            ) : (
              <IconButton type="submit" label={fa ? "فرستادن" : "Send"} tone="primary" disabled={link.state !== "on" || saving || reading > 0 || (!text.trim() && !files.length)}>
                <ArrowUp className="size-5" />
              </IconButton>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

function describe(name: string, args: Record<string, unknown>, fa: boolean) {
  if (name === "read_file" || name === "import_companies") return fa ? `خواندن ${String(args.name ?? args.file ?? "فایل")}` : `Reading ${String(args.name ?? args.file ?? "the file")}`;
  const [, action, thing] = /^(create|change)_(.+)$/.exec(name) ?? [null, null, String(args.what ?? "")];
  const label = THINGS[thing as ThingName]?.label[fa ? "fa" : "en"];
  if (!label) return "";
  if (action) return fa ? `آماده کردن ${label}` : `Preparing: ${label.toLowerCase()}`;
  return fa ? `جستجو: ${label}` : `Looking up: ${label.toLowerCase()}`;
}

function FileChip({ file, onRemove }: { file: Chip; onRemove?: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const Icon = file.kind === "table" ? FileSpreadsheet : file.kind === "image" ? ImageIcon : FileText;
  return (
    <span className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border border-p-line bg-p-surface px-2 text-[13px]">
      <Icon className="size-4 shrink-0 text-p-ink-3" />
      <span className="truncate" dir="auto">{file.name}</span>
      {file.kind === "table" && file.count ? <span className="shrink-0 text-p-ink-3">{fa ? `${num(lang, file.count)} ردیف` : `${file.count} rows`}</span> : null}
      {onRemove ? (
        <button type="button" onClick={onRemove} aria-label={fa ? `برداشتن ${file.name}` : `Remove ${file.name}`} className={cn("-me-1 grid size-6 shrink-0 place-items-center rounded-md text-p-ink-3 hover:bg-p-sunken hover:text-p-ink")}>
          <X className="size-3.5" />
        </button>
      ) : null}
    </span>
  );
}

/** Says what is missing, and that the portal doesn't depend on it. */
function Off({ code, onRetry }: { code: string; onRetry: () => void }) {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const notSet = code === "off" || code === "demo";
  const title = notSet ? (fa ? "دستیار هنوز به سرویس هوش مصنوعی وصل نیست" : "The assistant isn't connected to an AI service yet") : problems[(codes.includes(code as AskProblem) || code === "offline" ? code : "failed") as AskProblem][lang];
  const hint =
    code === "demo"
      ? fa
        ? "در نسخه نمونه خاموش است، چون بازدیدکننده ناشناس اعتبار شرکت را خرج می کند."
        : "It's off in the demo, where strangers could spend the company's credit."
      : notSet
        ? can.admin
          ? fa
            ? "نشانی، نام مدل و کلید سرویس را در تنظیمات میزبان سایت بگذارید (راهنما: docs/assistant.md). بقیه پورتال بدون آن کامل کار می کند."
            : "Add the service's address, model name and key in the website host's settings (guide: docs/assistant.md). The rest of the portal works fully without it."
          : fa
            ? "به مدیر سامانه خبر بدهید. بقیه پورتال بدون آن کامل کار می کند."
            : "Tell the administrator. The rest of the portal works fully without it."
        : fa
          ? "بقیه پورتال بدون دستیار کار می کند."
          : "The rest of the portal works without the assistant.";
  return (
    <Card role="status" className="flex flex-wrap items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-p-sunken text-p-ink-3">
        <PlugZap className="size-5" />
      </span>
      <span className="min-w-0 flex-1 basis-56">
        <span className="block text-sm font-semibold leading-6">{title}</span>
        <span className="block text-[13px] leading-6 text-p-ink-3">{hint}</span>
      </span>
      <Button size="sm" onClick={onRetry}>
        {fa ? "بررسی دوباره" : "Check again"}
      </Button>
    </Card>
  );
}
