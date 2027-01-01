"use client";

import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  History,
  Images,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Undo2,
  Waypoints,
} from "lucide-react";
import { useMemo, useState } from "react";
import { getContent } from "@/data/aratta-content";
import { faq, journey } from "@/data/site-guides";
import { cn } from "@/lib/cn";
import { dayTime, num } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import type { StaffMember, WebsiteContentVersion } from "@/lib/portal/types";
import { canManageWebsite } from "@/lib/portal/website";
import {
  AREAS,
  areaDefaults,
  areaKey,
  BLOCK_TYPES,
  BLOCKS,
  blockEntry,
  blockKey,
  BUILT_IN_SECTIONS,
  cleanBlock,
  cleanDoc,
  emptyBlock,
  entryBlockId,
  gaps,
  LAYOUT_KEY,
  moveEntry,
  pick,
  placeEntry,
  sameDoc,
  setHidden,
  type AreaKey,
  type BaseContent,
  type BlockType,
  type Doc,
  type Layout,
} from "@/lib/website-content";
import { useCollection, usePortal } from "../../PortalProvider";
import { Button, Card, Empty, Pill, Sheet, Skeleton } from "../../ui";
import { NotReady } from "../NotReady";
import { DocEditor } from "./DocEditor";
import { useContent, useContentActions } from "./useContent";

const BASE: BaseContent = { fa: getContent("fa"), en: getContent("en"), journey, faq };

const blockIcons: Record<BlockType, React.ReactNode> = {
  text: <AlignLeft className="size-4" />,
  media: <Film className="size-4" />,
  gallery: <Images className="size-4" />,
  timeline: <Waypoints className="size-4" />,
  stats: <BarChart3 className="size-4" />,
  cta: <Megaphone className="size-4" />,
};

type Editing = { key: string; kind: "area"; area: AreaKey } | { key: string; kind: "block"; id: string; fresh?: boolean };

/** The home page, section by section: order, what shows, texts, pictures and films. */
export function ContentDesk() {
  const { lang, user, store } = usePortal();
  const fa = lang === "fa";
  const canEdit = canManageWebsite(user);
  const content = useContent();
  const { saveDraft, publish, discard } = useContentActions();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const { layout, byKey, pending, status, error } = content;

  const blockTitle = (id: string) => {
    const doc = cleanBlock(content.current(blockKey(id)));
    const type = doc ? (doc.type as BlockType) : "text";
    return { type, title: pick(doc?.title, lang) || (fa ? BLOCKS[type].label.fa : BLOCKS[type].label.en) };
  };
  const removed = useMemo(() => content.blockIds.filter((id) => !layout.order.includes(blockEntry(id))), [content.blockIds, layout.order]);
  const changedKeys = useMemo(() => new Set(pending.map((r) => r.key)), [pending]);
  const lastPublished = useMemo(() => content.rows.reduce<string | null>((m, r) => (r.published_at && (!m || r.published_at > m) ? r.published_at : m), null), [content.rows]);

  if (status === "loading" && !content.rows.length) return <Skeleton className="h-96" />;
  if (status === "error") return <NotReady error={error} note={fa ? "تا آن زمان سایت همان متن های داخل برنامه را نشان می دهد." : "Until then the website shows the texts built into it."} />;

  const setLayout = (next: Layout) => {
    if (!canEdit || sameDoc(next, layout)) return;
    void saveDraft(LAYOUT_KEY, next as unknown as Doc);
  };

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    await action();
    setBusy(false);
  }

  const rowFor = (entry: string, index: number) => {
    const id = entryBlockId(entry);
    const builtIn = BUILT_IN_SECTIONS.find((s) => s.key === entry);
    const hidden = layout.hidden.includes(entry);
    const info = id ? blockTitle(id) : null;
    const edit: Editing | null = id ? { key: blockKey(id), kind: "block", id } : builtIn?.area ? { key: areaKey(builtIn.area), kind: "area", area: builtIn.area } : null;
    const changed = edit ? changedKeys.has(edit.key) : false;
    return (
      <li
        key={entry}
        draggable={canEdit}
        onDragStart={() => setDragged(entry)}
        onDragEnd={() => setDragged(null)}
        onDragOver={(e) => dragged && dragged !== entry && e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (dragged) setLayout(placeEntry(layout, dragged, index));
          setDragged(null);
        }}
        className={cn("flex items-center gap-2 px-3 py-2.5 sm:px-4", hidden && "bg-p-sunken/60", dragged === entry && "opacity-40")}
      >
        {canEdit ? <GripVertical className="hidden size-4 shrink-0 cursor-grab text-p-ink-3 sm:block" aria-hidden /> : null}
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", id ? "bg-p-brand/10 text-p-brand" : "bg-p-sunken text-p-ink-3")}>{info ? blockIcons[info.type] : <span className="tabular text-xs font-bold">{num(lang, index + 1)}</span>}</span>
        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-[14px] font-medium", hidden && "text-p-ink-3 line-through decoration-p-ink-3/40")} dir="auto">
            {info ? info.title : builtIn ? (fa ? builtIn.label.fa : builtIn.label.en) : entry}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-p-ink-3">
            {info ? <span>{fa ? BLOCKS[info.type].label.fa : BLOCKS[info.type].label.en}</span> : builtIn && !builtIn.area ? <span>{fa ? "خودکار از پرتال" : "Filled from the portal"}</span> : <span>{fa ? "متن های قابل ویرایش" : "Editable texts"}</span>}
            {hidden ? <Pill>{fa ? "پنهان" : "Hidden"}</Pill> : null}
            {changed ? <Pill tone="warn">{fa ? "منتشر نشده" : "Not published"}</Pill> : null}
          </p>
        </div>
        {canEdit ? (
          <div className="flex shrink-0 items-center">
            <RowButton label={fa ? "بالاتر" : "Move up"} disabled={index === 0} onClick={() => setLayout(moveEntry(layout, entry, -1))}>
              <ArrowUp className="size-4" />
            </RowButton>
            <RowButton label={fa ? "پایین تر" : "Move down"} disabled={index === layout.order.length - 1} onClick={() => setLayout(moveEntry(layout, entry, 1))}>
              <ArrowDown className="size-4" />
            </RowButton>
            <RowButton label={hidden ? (fa ? "نمایش در سایت" : "Show on the website") : fa ? "پنهان کردن" : "Hide"} onClick={() => setLayout(setHidden(layout, entry, !hidden))}>
              {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </RowButton>
            {edit ? (
              <RowButton label={fa ? "ویرایش" : "Edit"} onClick={() => setEditing(edit)}>
                <Pencil className="size-4" />
              </RowButton>
            ) : (
              <span className="size-10" aria-hidden />
            )}
          </div>
        ) : null}
        {!canEdit && edit ? (
          <RowButton label={fa ? "دیدن" : "View"} onClick={() => setEditing(edit)}>
            <Eye className="size-4" />
          </RowButton>
        ) : null}
      </li>
    );
  };

  return (
    <div className="grid gap-4">
      <Card data-tour="content-status" className={cn("flex flex-wrap items-center gap-3 p-4", pending.length > 0 && "border-p-warn/40")}>
        <div className="min-w-0 flex-1">
          {pending.length ? (
            <>
              <p className="font-semibold">{fa ? `${num(lang, pending.length)} تغییر هنوز منتشر نشده` : `${pending.length} change${pending.length === 1 ? "" : "s"} not yet published`}</p>
              <p className="mt-0.5 text-[13px] leading-6 text-p-ink-3">{fa ? "بازدیدکنندگان فعلا نسخه قبلی را می بینند. پیش نمایش را ببینید، بعد منتشر کنید." : "Visitors still see the previous version. Look at the preview, then publish."}</p>
            </>
          ) : (
            <>
              <p className="font-semibold">{fa ? "همه چیز منتشر شده است" : "Everything is published"}</p>
              <p className="mt-0.5 text-[13px] leading-6 text-p-ink-3">{lastPublished ? (fa ? `آخرین انتشار: ${dayTime(lang, lastPublished)}` : `Last published ${dayTime(lang, lastPublished)}`) : fa ? "سایت متن های اصلی خودش را نشان می دهد." : "The website shows its own texts."}</p>
            </>
          )}
        </div>
        <a href={`/${lang}/preview`} target="_blank" rel="noreferrer">
          <Button icon={<Eye className="size-4" />} tabIndex={-1}>
            {fa ? "پیش نمایش" : "Preview"}
          </Button>
        </a>
        {canEdit && pending.length ? (
          <>
            <Button tone="ghost" icon={<Undo2 className="size-4" />} disabled={busy} onClick={() => void run(() => discard())}>
              {fa ? "کنار گذاشتن" : "Discard"}
            </Button>
            <Button tone="primary" icon={<Send className="size-4" />} disabled={busy} onClick={() => void run(() => publish())}>
              {fa ? "انتشار همه" : "Publish all"}
            </Button>
          </>
        ) : null}
      </Card>

      {!canEdit ? (
        <p className="flex items-center gap-2 rounded-xl bg-p-sunken px-3 py-2 text-[13px] text-p-ink-3">
          <Lock className="size-4 shrink-0" />
          {fa ? "مدیران، تیم بازاریابی و همکارانی که مدیر سیستم در صفحه «تیم» اجازه داده، می توانند سایت را ویرایش کنند." : "Managers, the marketing team and colleagues an administrator allowed on the Team page can edit the website."}
        </p>
      ) : null}

      <Card className="overflow-hidden" data-tour="content-sections">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-p-line p-4">
          <div className="min-w-0">
            <p className="font-semibold">{fa ? "بخش های صفحه اول" : "Home page sections"}</p>
            <p className="mt-0.5 text-[13px] leading-6 text-p-ink-3">{fa ? "ترتیب را با پیکان ها یا کشیدن عوض کنید؛ چشم، بخش را پنهان یا دیدنی می کند." : "Change the order with the arrows or by dragging; the eye hides or shows a section."}</p>
          </div>
          {canEdit ? (
            <Button tone="primary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
              {fa ? "افزودن بخش" : "Add a section"}
            </Button>
          ) : null}
        </div>
        <ul className="divide-y divide-p-line">
          <li className="flex items-center gap-2 bg-p-surface-2 px-3 py-2.5 sm:px-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-p-sunken text-p-ink-3">
              <Lock className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium">{fa ? AREAS.hero.label.fa : AREAS.hero.label.en}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-p-ink-3">
                <span>{fa ? "همیشه اول صفحه" : "Always first"}</span>
                {changedKeys.has(areaKey("hero")) ? <Pill tone="warn">{fa ? "منتشر نشده" : "Not published"}</Pill> : null}
              </p>
            </div>
            <RowButton label={canEdit ? (fa ? "ویرایش" : "Edit") : fa ? "دیدن" : "View"} onClick={() => setEditing({ key: areaKey("hero"), kind: "area", area: "hero" })}>
              {canEdit ? <Pencil className="size-4" /> : <Eye className="size-4" />}
            </RowButton>
          </li>
          {layout.order.map(rowFor)}
          <li className="flex items-center gap-2 bg-p-surface-2 px-3 py-2.5 text-[13px] text-p-ink-3 sm:px-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-p-sunken">
              <Lock className="size-4" />
            </span>
            {fa ? "پایین صفحه (نشانی، شبکه ها و پیوندها)" : "Footer (address, networks and links)"}
          </li>
        </ul>
      </Card>

      {removed.length ? (
        <Card className="overflow-hidden">
          <p className="border-b border-p-line p-4 font-semibold">{fa ? "بخش های برداشته شده" : "Removed sections"}</p>
          <ul className="divide-y divide-p-line">
            {removed.map((id) => {
              const info = blockTitle(id);
              const row = byKey.get(blockKey(id));
              return (
                <li key={id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-p-sunken text-p-ink-3">{blockIcons[info.type]}</span>
                  <p className="min-w-0 flex-1 truncate text-[14px]" dir="auto">
                    {info.title}
                  </p>
                  {canEdit ? (
                    <>
                      <Button size="sm" icon={<RotateCcw className="size-3.5" />} onClick={() => setLayout({ ...layout, order: [...layout.order, blockEntry(id)] })}>
                        {fa ? "برگرداندن" : "Put back"}
                      </Button>
                      <ForeverButton onDelete={() => row && void run(() => store.remove("website_content", row.id))} />
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <Sheet open={adding} onClose={() => setAdding(false)} wide closeLabel={fa ? "بستن" : "Close"} title={fa ? "چه بخشی اضافه شود؟" : "What kind of section?"}>
        <AddSection
          layout={layout}
          onAdd={async (type, after) => {
            const id = newId();
            const ok = await saveDraft(blockKey(id), emptyBlock(type));
            if (!ok) return;
            const order = [...layout.order];
            order.splice(after + 1, 0, blockEntry(id));
            await saveDraft(LAYOUT_KEY, { ...layout, order } as unknown as Doc);
            setAdding(false);
            setEditing({ key: blockKey(id), kind: "block", id, fresh: true });
          }}
        />
      </Sheet>

      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} wide closeLabel={fa ? "بستن" : "Close"} title={editing ? editorTitle(editing, fa, editing.kind === "block" ? blockTitle(editing.id).title : "") : ""}>
        {editing ? <Editor key={editing.key} editing={editing} canEdit={canEdit} onClose={() => setEditing(null)} onRemoveBlock={(id) => setLayout({ ...layout, order: layout.order.filter((e) => e !== blockEntry(id)), hidden: layout.hidden.filter((e) => e !== blockEntry(id)) })} /> : null}
      </Sheet>
    </div>
  );
}

function editorTitle(e: Editing, fa: boolean, blockName: string) {
  if (e.kind === "area") return fa ? AREAS[e.area].label.fa : AREAS[e.area].label.en;
  return blockName;
}

function RowButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-10 place-items-center rounded-xl text-p-ink-3 hover:bg-p-sunken hover:text-p-ink disabled:pointer-events-none disabled:opacity-30">
      {children}
    </button>
  );
}

function ForeverButton({ onDelete }: { onDelete: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [sure, setSure] = useState(false);
  return (
    <Button size="sm" tone={sure ? "danger" : "ghost"} icon={<Trash2 className="size-3.5" />} onClick={() => (sure ? onDelete() : setSure(true))}>
      {sure ? (fa ? "حذف برای همیشه؟" : "Delete for good?") : fa ? "حذف" : "Delete"}
    </Button>
  );
}

function AddSection({ layout, onAdd }: { layout: Layout; onAdd: (type: BlockType, after: number) => Promise<void> }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [after, setAfter] = useState(layout.order.length - 1);
  const [busy, setBusy] = useState(false);
  const label = (entry: string) => {
    const s = BUILT_IN_SECTIONS.find((x) => x.key === entry);
    return s ? (fa ? s.label.fa : s.label.en) : fa ? "بخش افزوده" : "Added section";
  };
  return (
    <div className="grid gap-4">
      <label className="grid gap-1.5 text-[13px]">
        <span className="font-medium">{fa ? "جای بخش تازه: بعد از" : "Place the new section after"}</span>
        <select className="h-10 rounded-xl border border-p-line bg-p-surface px-3" value={after} onChange={(e) => setAfter(Number(e.target.value))}>
          {layout.order.map((entry, i) => (
            <option key={entry} value={i}>
              {num(lang, i + 1)}. {label(entry)}
            </option>
          ))}
        </select>
      </label>
      <ul className="grid gap-3 sm:grid-cols-2">
        {BLOCK_TYPES.map((type) => (
          <li key={type}>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onAdd(type, after);
                setBusy(false);
              }}
              className="flex h-full w-full items-start gap-3 rounded-2xl border border-p-line p-4 text-start transition hover:border-p-brand hover:bg-p-brand/5 disabled:opacity-50"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-p-brand/10 text-p-brand">{blockIcons[type]}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{fa ? BLOCKS[type].label.fa : BLOCKS[type].label.en}</span>
                <span className="mt-1 block text-[13px] leading-6 text-p-ink-3">{fa ? BLOCKS[type].hint.fa : BLOCKS[type].hint.en}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Editor({ editing, canEdit, onClose, onRemoveBlock }: { editing: Editing; canEdit: boolean; onClose: () => void; onRemoveBlock: (id: string) => void }) {
  const { lang, toast } = usePortal();
  const fa = lang === "fa";
  const content = useContent();
  const { saveDraft, publish } = useContentActions();
  const spec = editing.kind === "area" ? AREAS[editing.area] : BLOCKS[(cleanBlock(content.current(editing.key))?.type as BlockType) ?? "text"];
  const start = useMemo<Doc>(() => {
    const saved = content.current(editing.key);
    if (editing.kind === "area") return { ...areaDefaults(editing.area, BASE), ...cleanDoc(spec.fields, saved ?? {}) };
    return cleanBlock(saved) ?? emptyBlock("text");
    // Only when the editor opens: later saves must not reset what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing.key]);
  const [doc, setDoc] = useState<Doc>(start);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"edit" | "history">("edit");
  const [removing, setRemoving] = useState(false);
  const problems = gaps(spec.fields, doc);
  const changed = !sameDoc(doc, start);
  const row = content.byKey.get(editing.key);

  async function save(andPublish: boolean) {
    setBusy(true);
    const clean = editing.kind === "area" ? cleanDoc(spec.fields, doc) : { type: doc.type, ...cleanDoc(spec.fields, doc) };
    const ok = changed || !row ? await saveDraft(editing.key, clean) : true;
    if (ok && andPublish) {
      // A new section shows only once the page lists it, so the order goes with it.
      const keys = [editing.key, ...(editing.kind === "block" ? [LAYOUT_KEY] : [])];
      await publish(keys);
    } else if (ok) toast(fa ? "پیش نویس ذخیره شد؛ هنوز روی سایت نیست" : "Draft saved; not on the website yet");
    setBusy(false);
    if (ok) onClose();
  }

  if (view === "history") return <Versions contentKey={editing.key} onBack={() => setView("edit")} onRestore={(data) => {
    setDoc(editing.kind === "area" ? { ...areaDefaults(editing.area, BASE), ...cleanDoc(spec.fields, data) } : cleanBlock(data) ?? doc);
    setView("edit");
    toast(fa ? "نسخه قبلی در فرم آمد؛ برای نگه داشتن ذخیره کنید" : "The earlier version is in the form; save to keep it");
  }} />;

  return (
    <div className="grid gap-5">
      <p className="text-[13px] leading-6 text-p-ink-3">{fa ? spec.hint.fa : spec.hint.en}</p>
      <DocEditor fields={spec.fields} doc={doc} onChange={setDoc} disabled={!canEdit} />
      {problems.length ? (
        <div className="rounded-xl bg-p-warn-soft px-3 py-2 text-[13px] leading-6 text-p-warn">
          <p className="font-semibold">{fa ? "پیش از انتشار نگاه کنید:" : "Check before publishing:"}</p>
          <ul className="list-disc ps-5">
            {problems.slice(0, 6).map((g, i) => (
              <li key={i}>
                {fa ? g.field.fa : g.field.en}
                {g.item !== undefined ? ` ${num(lang, g.item + 1)}` : ""}:{" "}
                {g.missing === "en" ? (fa ? "متن انگلیسی ندارد" : "no English text") : g.missing === "fa" ? (fa ? "متن فارسی ندارد" : "no Persian text") : g.missing === "media" ? (fa ? "عکس یا فیلم ندارد" : "no picture or film") : fa ? "خالی است" : "empty"}
              </li>
            ))}
            {problems.length > 6 ? <li>{fa ? `و ${num(lang, problems.length - 6)} مورد دیگر` : `and ${problems.length - 6} more`}</li> : null}
          </ul>
        </div>
      ) : null}
      <div className="sticky bottom-0 z-20 -mx-5 flex flex-wrap items-center gap-2 border-t border-p-line bg-p-surface px-5 pt-3 pb-1">
        <Button tone="ghost" icon={<History className="size-4" />} onClick={() => setView("history")}>
          {fa ? "نسخه های قبلی" : "Earlier versions"}
        </Button>
        {canEdit && editing.kind === "area" ? (
          <Button tone="ghost" icon={<RotateCcw className="size-4" />} onClick={() => setDoc(areaDefaults(editing.area, BASE))}>
            {fa ? "متن اصلی سایت" : "Site's own text"}
          </Button>
        ) : null}
        {canEdit && editing.kind === "block" ? (
          <Button
            tone={removing ? "danger" : "ghost"}
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              if (!removing) return setRemoving(true);
              onRemoveBlock(editing.id);
              toast(fa ? "از صفحه برداشته شد؛ با انتشار از سایت هم برداشته می شود" : "Taken off the page; publishing takes it off the website");
              onClose();
            }}
          >
            {removing ? (fa ? "برداشتن از صفحه؟" : "Take off the page?") : fa ? "برداشتن" : "Remove"}
          </Button>
        ) : null}
        <span className="flex-1" />
        {canEdit ? (
          <>
            <Button disabled={busy} onClick={() => void save(false)}>
              {fa ? "ذخیره پیش نویس" : "Save draft"}
            </Button>
            <Button tone="primary" icon={<Send className="size-4" />} disabled={busy} onClick={() => void save(true)}>
              {fa ? "ذخیره و انتشار" : "Save and publish"}
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function Versions({ contentKey, onBack, onRestore }: { contentKey: string; onBack: () => void; onRestore: (data: Doc) => void }) {
  const { lang, user } = usePortal();
  const fa = lang === "fa";
  const { rows, status } = useCollection("website_content_versions", { column: "content_key", value: contentKey });
  const staff = useCollection("staff_members").rows as readonly StaffMember[];
  const list = useMemo(() => [...(rows as readonly WebsiteContentVersion[])].sort((a, b) => b.published_at.localeCompare(a.published_at)), [rows]);
  const who = (id: string | null) => staff.find((s) => s.id === id)?.display_name ?? (fa ? "همکار" : "A colleague");
  return (
    <div className="grid gap-4">
      <p className="text-[13px] leading-6 text-p-ink-3">{fa ? "هر بار که این بخش منتشر شده، نسخه ای نگه داشته شده است. با «بازگرداندن» آن نسخه در فرم می آید تا دوباره منتشرش کنید." : "A copy is kept each time this part is published. Restore puts that copy in the form so you can publish it again."}</p>
      {status === "loading" && !list.length ? (
        <Skeleton className="h-40" />
      ) : list.length ? (
        <ul className="divide-y divide-p-line rounded-2xl border border-p-line">
          {list.map((v, i) => (
            <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium">{dayTime(lang, v.published_at)}</p>
                <p className="text-xs text-p-ink-3">
                  {who(v.published_by)}
                  {i === 0 ? ` · ${fa ? "همین حالا روی سایت" : "On the website now"}` : ""}
                </p>
              </div>
              {canManageWebsite(user) ? (
                <Button size="sm" icon={<RotateCcw className="size-3.5" />} onClick={() => onRestore(v.data as Doc)}>
                  {fa ? "بازگرداندن" : "Restore"}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={<History className="size-5" />} title={fa ? "هنوز منتشر نشده" : "Not published yet"} />
      )}
      <div>
        <Button onClick={onBack}>{fa ? "بازگشت به ویرایش" : "Back to editing"}</Button>
      </div>
    </div>
  );
}
