"use client";

import { ArrowUp, FileSpreadsheet, FileText, Image as ImageIcon, ListChecks, Loader2, MessageCircleQuestion, Newspaper, Paperclip, PhoneCall, PlugZap, RotateCcw, Sparkles, Square, SquareCheckBig, UserCheck, X } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { applySteps, undoStep, type ApplyTools } from "@/lib/assistant/apply";
import { AskError, converse, outcomeMessage, shortAnswer, userMessage, type Ask, type AskProblem, type ChatMessage } from "@/lib/assistant/conversation";
import { ACCEPT, FileError, MAX_FILES, readAttachment, uniqueName, type Attachment } from "@/lib/assistant/files";
import { onHandOver, takeOver } from "@/lib/assistant/hand-over";
import { Planner, withDependents, withNeeds, type Step } from "@/lib/assistant/planner";
import { mayTakeBack, mayWrite, THINGS, type ThingName } from "@/lib/assistant/spec";
import { tableRows } from "@/lib/assistant/store-rows";
import { cn } from "@/lib/cn";
import { answer as readyAnswer, QUESTIONS, type AnswerKey } from "@/lib/portal/answers";
import { num, pick } from "@/lib/portal/format";
import { shrinkImage } from "@/lib/portal/image";
import { newId } from "@/lib/portal/store";
import type { EquipmentOrder } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { usePortal } from "../PortalProvider";
import { Button, Card, IconButton } from "../ui";
import { useRefreshWebsite } from "../website/useWebsite";
import { factsOf, ReadyAnswer, ReadyQuestions } from "./ReadyAnswers";
import { AskCard, DoneCard } from "./StepCards";
import { checkAssistant, useAssistantLink } from "./useAssistantLink";

type Chip = Pick<Attachment, "name" | "kind" | "count">;
type Entry =
  | { id: string; kind: "asked"; text: string; files: Chip[] }
  | { id: string; kind: "answer"; text: string }
  | { id: string; kind: "ready"; ask: AnswerKey }
  | { id: string; kind: "plan"; steps: string[] }
  | { id: string; kind: "problem"; problem: AskProblem | "rounds" | "stopped" };
type Saved = { entries: Entry[]; steps: Step[]; messages: ChatMessage[] };

const problems: Record<AskProblem | "rounds" | "stopped", { fa: string; en: string }> = {
  offline: { fa: "اتصال اینترنت برقرار نیست. پیام شما مانده است.", en: "There's no connection. Your message is kept." },
  busy: { fa: "سرویس هوش مصنوعی الان شلوغ است. کمی بعد دوباره امتحان کنید.", en: "The AI service is busy. Try again in a moment." },
  timeout: { fa: "سرویس هوش مصنوعی دیر پاسخ داد.", en: "The AI service took too long." },
  off: { fa: "سرویس هوش مصنوعی وصل نیست. به مدیر سامانه خبر بدهید.", en: "The AI service isn't connected. Tell the administrator." },
  "sign-in": { fa: "دوباره وارد پورتال شوید.", en: "Sign in to the portal again." },
  database: { fa: "پایگاه داده پاسخ نمی دهد. کمی بعد دوباره امتحان کنید.", en: "The database isn't answering. Try again in a moment." },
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
  const { lang, store, user } = usePortal();
  const x = useExhibition();
  const refreshWebsite = useRefreshWebsite();
  const link = useAssistantLink();
  const fa = lang === "fa";
  const storageKey = `aratta.portal.assistant.${user.id}`;
  const [start] = useState(() => restore(storageKey));
  const [entries, setEntries] = useState<Entry[]>(start.entries);
  const [steps, setSteps] = useState<Step[]>(start.steps);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [reading, setReading] = useState(0);
  const [refused, setRefused] = useState<string[]>([]);
  const [doing, setDoing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const messages = useRef<ChatMessage[]>(start.messages);
  const attached = useRef<Attachment[]>([]);
  const planned = useRef<Step[]>(start.steps);
  const stop = useRef<AbortController | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const facts = useRef(x);
  const busy = doing !== null;

  useEffect(() => {
    facts.current = x;
  }, [x]);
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
  // Also in the middle of the work: what is saved already must not vanish with a reload.
  useEffect(() => keep(entries), [entries, steps, busy, saving, keep]);
  useEffect(() => {
    if (entries.length) log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [entries.length, steps.length, busy]);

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

  async function run() {
    const control = new AbortController();
    stop.current = control;
    setDoing("");
    const known = new Set(planned.current.map((s) => s.id));
    const card = newId();
    const planner = new Planner(
      {
        lang,
        user: { id: user.id, name: user.name, role: user.role, departments: user.departments },
        exhibitionId: x.exhibition?.id ?? null,
        rows: (t) => tableRows(store, t),
        files: () => attached.current,
        newId,
        save: async (step) => {
          const before = planned.current.filter((s) => step.needs.includes(s.id));
          return (await applySteps({ ...tools(), onStep: () => {} }, [...before, step], new Set([step.id]))).at(-1)!;
        },
        // Each change shows in the talk the moment it is saved.
        onSteps: (list) => {
          showSteps(list);
          const own = list.filter((s) => !known.has(s.id) && s.state !== "waiting").map((s) => s.id);
          if (own.length) setEntries((now) => (now.some((e) => e.id === card) ? now.map((e) => (e.id === card ? { id: card, kind: "plan", steps: own } : e)) : [...now, { id: card, kind: "plan", steps: own }]));
        },
        report: async (key) => {
          const now = factsOf(lang, facts.current, key === "short" ? ((await tableRows(store, "equipment_orders")) as unknown as EquipmentOrder[]) : undefined);
          if (!now) throw new Error("the exhibition is still loading");
          return readyAnswer(key, now);
        },
      },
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
    const fresh = waiting.some((id) => !known.has(id));
    setEntries((list) => {
      if (!fresh) return [...list, ...add];
      // One question at a time: what still waits moves to the newest card.
      const rest = list.flatMap((e): Entry[] => {
        if (e.kind !== "plan") return [e];
        const own = e.steps.filter((id) => !waiting.includes(id));
        return own.length ? [{ ...e, steps: own }] : [];
      });
      return [...rest, ...add, { id: newId(), kind: "plan", steps: waiting }];
    });
    setDoing(null);
  }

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
      const mine = planned.current.filter((s) => ids.includes(s.id) || s.state === "done");
      await applySteps(tools(), mine, new Set(none ? [] : ids.filter((id) => !left.has(id))));
    });

  const mayUndo = (s: Step) => s.action === "change" || mayTakeBack(user, s.thing);

  const undo = (ids: readonly string[], one: string | null) => {
    const wanted = one ? withDependents(planned.current, one) : new Set(ids);
    return settle([...new Set([...ids, ...wanted])], async () => {
      for (const s of planned.current.filter((p) => wanted.has(p.id) && p.state === "done" && mayUndo(p)).reverse()) await undoStep(tools(), s);
    });
  };

  function send(given?: string) {
    const words = (given ?? text).trim();
    if (busy || saving || reading || link.state !== "on" || (!words && !files.length)) return;
    const asked = words || (fa ? "این فایل را بررسی کن." : "Look at this file.");
    setEntries((list) => [...list, { id: newId(), kind: "asked", text: asked, files: files.map(({ name, kind, count }) => ({ name, kind, count })) }]);
    setText("");
    setAsking(false);
    setRefused([]);
    // "Yes", "no" and "undo" need no AI: they mean the last card.
    const short = files.length ? null : shortAnswer(asked);
    const cards = entries.filter((e) => e.kind === "plan");
    const open = cards.find((e) => planned.current.some((s) => e.steps.includes(s.id) && s.state === "waiting"));
    // The card follows the answer, so the result stands where the person is reading.
    const follow = (card: Entry) => setEntries((list) => [...list.filter((e) => e.id !== card.id), card]);
    if (open && (short === "yes" || short === "no")) {
      follow(open);
      messages.current = [...messages.current, { role: "user", content: asked }];
      void save(open.steps, short === "no");
      return;
    }
    const last = cards.at(-1);
    if (short === "undo" && last && planned.current.some((s) => last.steps.includes(s.id) && s.state === "done" && mayUndo(s))) {
      follow(last);
      messages.current = [...messages.current, { role: "user", content: asked }];
      void undo(last.steps, null);
      return;
    }
    messages.current = [...messages.current, userMessage(asked, files, link.vision)];
    attached.current = [...attached.current, ...files];
    setFiles([]);
    void run();
  }

  /** A ready question is answered by the portal; the AI only hears that it was asked. */
  function askReady(key: AnswerKey) {
    const q = QUESTIONS.find((e) => e.key === key)!;
    messages.current = [
      ...messages.current,
      { role: "user", content: `[Portal, not the person: the ready question “${q.en}” was opened on this page. ${key === "unpaid" ? "Its rows are about money and aren't available to you." : `report with about="${key}" gives you the same rows.`}]` },
    ];
    setAsking(false);
    setEntries((list) => [...list, { id: newId(), kind: "asked", text: q[lang], files: [] }, { id: newId(), kind: "ready", ask: key }]);
  }

  const arrive = useEffectEvent(() => {
    const words = takeOver();
    if (!words) return;
    // Still at work on something else: keep the words in the box instead of losing them.
    if (busy || saving || reading) setText(words);
    else send(words);
  });
  const on = link.state === "on";
  useEffect(() => {
    if (!on) return;
    // After the page has settled, so the talk is there to add to.
    const timer = setTimeout(arrive, 0);
    const off = onHandOver(arrive);
    if (window.matchMedia("(hover: hover)").matches) box.current?.focus({ preventScroll: true });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [on]);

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
    box.current?.focus({ preventScroll: true });
  }

  /** Puts a half-written job in the box, with its first gap marked, ready to type over. */
  function begin(words: string) {
    setText(words);
    requestAnimationFrame(() => {
      const at = words.indexOf("…");
      box.current?.focus();
      if (at >= 0) box.current?.setSelectionRange(at, at + 1);
    });
  }

  const looksOnly = user.role === "viewer";
  const starts: Start[] = [
    { icon: <ListChecks />, fa: "کارهای امروز من", en: "My work today", ask: { fa: "کارها، پیگیری ها و مشکلاتی را که امروز منتظر من است کوتاه بگو", en: "Tell me briefly which tasks, follow-ups and problems wait for me today" } },
    ...(looksOnly
      ? [{ icon: <SquareCheckBig />, fa: "وضعیت این نمایشگاه", en: "How this exhibition stands", ask: { fa: "وضعیت غرفه ها و کارهای این نمایشگاه را در چند خط بگو", en: "Sum up the booths and the work of this exhibition in a few lines" } }]
      : [
          { icon: <SquareCheckBig />, fa: "رزرو یا فروش غرفه", en: "Reserve or sell a booth", begin: { fa: "غرفه … را برای شرکت … رزرو کن", en: "Reserve booth … for …" } },
          { icon: <PhoneCall />, fa: "ثبت تماس با شرکت", en: "Log a call", begin: { fa: "با شرکت … تماس گرفتم. نتیجه: … پیگیری بعدی: …", en: "I called …. Result: … Next follow-up: …" } },
          { icon: <UserCheck />, fa: "سپردن کار به همکار", en: "Give a colleague a task", begin: { fa: "یک کار برای … بساز: … تا …", en: "Make a task for …: … by …" } },
          { icon: <FileSpreadsheet />, fa: "افزودن شرکت ها از فایل", en: "Add companies from a file", file: { fa: "شرکت های این فایل را اضافه کن", en: "Add the companies in this file" } },
        ]),
    ...(mayWrite(user, "news") ? [{ icon: <Newspaper />, fa: "خبر برای سایت", en: "News for the website", begin: { fa: "یک خبر برای سایت بنویس درباره …", en: "Write website news about …" } }] : []),
  ];
  const promise = looksOnly
    ? fa
      ? "هر چه در پورتال هست بپرسید. دسترسی شما برای دیدن است، پس چیزی تغییر نمی کند."
      : "Ask about anything in the portal. Your access is for looking, so nothing changes."
    : user.role === "member"
      ? fa
        ? "چند کار را در یک پیام بنویسید یا فایل بفرستید. همان لحظه در پورتال انجام می شود."
        : "Write several jobs in one message, or send files. It is done in the portal straight away."
      : fa
        ? "چند کار را در یک پیام بنویسید یا فایل بفرستید. همان لحظه انجام می شود و هر مورد دکمه برگرداندن دارد."
        : "Write several jobs in one message, or send files. It is done straight away, and every change has an undo button.";
  const lastPlan = entries.findLast((e) => e.kind === "plan")?.id;

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-assistant={link.state}>
      {entries.length ? (
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-p-line px-4 sm:px-6">
          <h1 className="flex flex-1 items-center gap-2 text-[15px] font-bold">
            <Sparkles className="size-4 text-p-gold" />
            {fa ? "دستیار هوشمند" : "AI assistant"}
          </h1>
          <Button size="sm" icon={<RotateCcw className="size-4" />} onClick={restart} disabled={saving}>
            {fa ? "گفتگوی تازه" : "New talk"}
          </Button>
        </div>
      ) : null}

      <div ref={log} className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:px-6" role="log" aria-label={fa ? "گفتگو با دستیار" : "Talk with the assistant"}>
          {link.state === "off" ? <Off code={link.code} onRetry={() => void checkAssistant()} /> : null}
          {!entries.length ? (
            <div className={cn("grid gap-6", link.state === "off" ? "" : "my-auto")}>
              {link.state === "off" ? null : (
                <div className="grid gap-4">
                  <div>
                    <h1 className="text-2xl font-bold leading-tight sm:text-[28px]">{looksOnly ? (fa ? "چه می خواهید بدانید؟" : "What would you like to know?") : fa ? "چه کاری انجام بدهم؟" : "What should I do?"}</h1>
                    <p className="mt-2 max-w-xl text-sm leading-7 text-p-ink-3">{promise}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {starts.map((s) => (
                      <button
                        key={s.en}
                        type="button"
                        disabled={!on}
                        onClick={() => {
                          if (s.ask) return send(s.ask[lang]);
                          begin((s.begin ?? s.file)![lang]);
                          if (s.file) picker.current?.click();
                        }}
                        className="flex min-h-14 items-center gap-3 rounded-2xl border border-p-line bg-p-surface px-3 py-2.5 text-start text-sm font-semibold leading-5 shadow-[var(--p-shadow)] transition-colors hover:border-p-line-strong hover:bg-p-surface-2 disabled:opacity-60"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-p-brand-soft text-p-brand [&>svg]:size-[18px]">{s.icon}</span>
                        <span className="min-w-0">{s[lang]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <ReadyQuestions onAsk={askReady} />
            </div>
          ) : null}
          {entries.map((e, i) => {
            if (e.kind === "asked")
              return (
                <div key={e.id} className="ms-auto max-w-[88%] rounded-2xl rounded-ee-md bg-p-brand-soft px-4 py-2.5">
                  <p dir="auto" className="whitespace-pre-wrap text-[15px] leading-7 [overflow-wrap:anywhere]">{e.text}</p>
                  {e.files.length ? <div className="mb-1 mt-1.5 flex flex-wrap gap-1.5">{e.files.map((f) => <FileChip key={f.name} file={f} />)}</div> : null}
                </div>
              );
            if (e.kind === "answer")
              return (
                <p key={e.id} dir="auto" className="whitespace-pre-wrap text-[15px] leading-7 text-p-ink [overflow-wrap:anywhere]">
                  {e.text}
                </p>
              );
            if (e.kind === "ready") return <ReadyAnswer key={e.id} ask={e.ask} />;
            if (e.kind === "plan") {
              const own = steps.filter((s) => e.steps.includes(s.id));
              if (own.some((s) => s.state === "waiting" || (s.state === "saving" && s.hold)))
                return (
                  <AskCard
                    key={e.id}
                    lang={lang}
                    steps={own}
                    chosen={new Set(own.filter((s) => !left.has(s.id)).map((s) => s.id))}
                    busy={busy || saving}
                    onToggle={toggle}
                    onSave={() => void save(e.steps)}
                    onDiscard={() => void save(e.steps, true)}
                  />
                );
              return <DoneCard key={e.id} lang={lang} steps={own} working={busy && e.id === lastPlan && i === entries.length - 1} busy={busy || saving} mayUndo={mayUndo} onUndo={(id) => void undo(e.steps, id)} />;
            }
            return (
              <div key={e.id} role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-p-warn-soft px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">{problems[e.problem][lang]}</span>
                {i === entries.length - 1 && !busy && on ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEntries((list) => list.filter((p) => p.id !== e.id));
                      void run();
                    }}
                  >
                    {e.problem === "stopped" || e.problem === "rounds" ? (fa ? "ادامه بده" : "Continue") : fa ? "دوباره" : "Try again"}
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
        </div>
      </div>

      {/* Without a service there is nothing to send to; the ready questions stand alone. */}
      <div className="mx-auto grid w-full max-w-3xl shrink-0 gap-2 px-3 pb-3 pt-1 sm:px-6 lg:pb-5">
        {asking || (link.state === "off" && entries.length) ? (
          <div className="thin-scroll max-h-[40dvh] overflow-y-auto rounded-2xl border border-p-line bg-p-surface-2 p-3">
            <ReadyQuestions onAsk={askReady} />
          </div>
        ) : null}
        {link.state === "off" ? null : (
          <form
            data-tour="assistant-box"
            className="rounded-2xl border border-p-line-strong bg-p-surface p-2 shadow-[var(--p-shadow-lg)] focus-within:border-p-brand"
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
              <IconButton label={fa ? "افزودن فایل" : "Attach files"} disabled={!on} onClick={() => picker.current?.click()}>
                <Paperclip className="size-5" />
              </IconButton>
              {entries.length ? (
                <IconButton label={fa ? "پرسش های آماده" : "Ready questions"} active={asking} aria-expanded={asking} onClick={() => setAsking(!asking)}>
                  <MessageCircleQuestion className="size-5" />
                </IconButton>
              ) : null}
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
                ref={box}
                dir="auto"
                rows={1}
                value={text}
                disabled={!on}
                maxLength={12000}
                aria-label={fa ? "پیام به دستیار" : "Message to the assistant"}
                placeholder={looksOnly ? (fa ? "بپرسید" : "Ask") : fa ? "بنویسید چه کاری انجام شود" : "Write what to do"}
                className="field-sizing-content max-h-48 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-6 outline-none placeholder:text-p-ink-3 disabled:opacity-60"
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
                <IconButton type="submit" label={fa ? "فرستادن" : "Send"} tone="primary" disabled={!on || saving || reading > 0 || (!text.trim() && !files.length)}>
                  <ArrowUp className="size-5" />
                </IconButton>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

type Words = { fa: string; en: string };
/** A first step on the empty page: ask at once, start a sentence to complete, or pick a file. */
type Start = Words & { icon: ReactNode; ask?: Words; begin?: Words; file?: Words };

function describe(name: string, args: Record<string, unknown>, fa: boolean) {
  if (name === "report") return fa ? "گرفتن فهرست از پورتال" : "Reading the portal's list";
  if (name === "read_file" || name === "import_companies") return fa ? `خواندن ${String(args.name ?? args.file ?? "فایل")}` : `Reading ${String(args.name ?? args.file ?? "the file")}`;
  const [, action, thing] = /^(create|change)_(.+)$/.exec(name) ?? [null, null, String(args.what ?? "")];
  const label = THINGS[thing as ThingName]?.label[fa ? "fa" : "en"];
  if (!label) return "";
  if (action) return fa ? `ثبت ${label}` : `Saving: ${label.toLowerCase()}`;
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
