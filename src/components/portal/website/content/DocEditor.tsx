"use client";

import { ArrowDown, ArrowUp, Copy, Film, ImageIcon, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { emptyItem, type Bi, type Doc, type Field, type ItemField, type ListField, type ListItem, type MediaValue } from "@/lib/website-content";
import { usePortal } from "../../PortalProvider";
import { Button, Field as FieldBox, IconButton, Input, Select, Sheet, Textarea } from "../../ui";
import { useMediaSrc } from "./media";
import { MediaLibrary } from "./MediaLibrary";

/**
 * A form built from a section's fields. Every text has a Persian and an
 * English box, one under the other, so both languages stay in step.
 */
export function DocEditor({ fields, doc, onChange, disabled }: { fields: readonly Field[]; doc: Doc; onChange: (doc: Doc) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-5">
      {fields.map((f) =>
        f.kind === "list" ? (
          <ListEditor key={f.key} field={f} items={(doc[f.key] as ListItem[] | undefined) ?? []} onChange={(items) => onChange({ ...doc, [f.key]: items })} disabled={disabled} />
        ) : (
          <ValueEditor key={f.key} field={f} value={doc[f.key]} onChange={(v) => onChange({ ...doc, [f.key]: v })} disabled={disabled} />
        ),
      )}
    </div>
  );
}

function ValueEditor({ field, value, onChange, disabled }: { field: ItemField; value: unknown; onChange: (v: unknown) => void; disabled?: boolean }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const label = fa ? field.label.fa : field.label.en;
  const hint = field.hint ? (fa ? field.hint.fa : field.hint.en) : undefined;
  switch (field.kind) {
    case "text": {
      const v = (value as Bi | null) ?? { fa: "", en: "" };
      const Box = field.lines ? Textarea : Input;
      const missing = (v.fa.trim() === "") !== (v.en.trim() === "");
      return (
        <FieldBox label={`${label}${field.required ? " *" : ""}`} hint={hint}>
          <div className={cn("grid gap-1.5", missing && "rounded-xl ring-2 ring-p-warn/50")}>
            <LangBox tag="فا">
              <Box dir="rtl" className="pl-10" rows={field.lines} maxLength={field.max} value={v.fa} disabled={disabled} onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onChange({ ...v, fa: e.target.value })} />
            </LangBox>
            <LangBox tag="EN">
              <Box dir="ltr" className="pr-10" rows={field.lines} maxLength={field.max} value={v.en} disabled={disabled} placeholder="The same in English" onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onChange({ ...v, en: e.target.value })} />
            </LangBox>
          </div>
        </FieldBox>
      );
    }
    case "link":
      return (
        <FieldBox label={label} hint={hint}>
          <Input dir="ltr" value={typeof value === "string" ? value : ""} maxLength={500} disabled={disabled} placeholder="/fa/registration" onChange={(e) => onChange(e.target.value)} />
        </FieldBox>
      );
    case "choice":
      return (
        <FieldBox label={label} hint={hint}>
          <Select value={typeof value === "string" ? value : field.initial} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {fa ? o.label.fa : o.label.en}
              </option>
            ))}
          </Select>
        </FieldBox>
      );
    case "media":
      return (
        <FieldBox label={`${label}${field.required ? " *" : ""}`} hint={hint}>
          <MediaInput value={(value as MediaValue | null) ?? null} accept={field.accept} onChange={onChange} disabled={disabled} />
        </FieldBox>
      );
  }
}

function LangBox({ tag, children }: { tag: string; children: React.ReactNode }) {
  return (
    <div className="relative">
      <span aria-hidden className={cn("pointer-events-none absolute top-2.5 rounded bg-p-sunken px-1 text-[10px] font-bold text-p-ink-3", tag === "EN" ? "right-2" : "left-2")}>
        {tag}
      </span>
      {children}
    </div>
  );
}

function MediaInput({ value, accept, onChange, disabled }: { value: MediaValue | null; accept: "image" | "video" | "any"; onChange: (v: MediaValue | null) => void; disabled?: boolean }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const [open, setOpen] = useState(false);
  const thumb = useMediaSrc(value ? (value.kind === "video" ? (value.poster ?? null) : value.src) : null);
  return (
    <>
      <div className="flex items-center gap-3 rounded-xl border border-p-line p-2">
        <button type="button" disabled={disabled} onClick={() => setOpen(true)} className="relative grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-p-sunken text-p-ink-3">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element -- a storage or browser address
            <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" />
          ) : value?.kind === "video" ? (
            <Film className="size-5" />
          ) : (
            <ImageIcon className="size-5" />
          )}
          {value?.kind === "video" ? <Film className="absolute bottom-1 start-1 size-3.5 text-white drop-shadow" /> : null}
        </button>
        <div className="min-w-0 flex-1 text-[13px]">
          {value ? (
            <p className="truncate text-p-ink-3" dir="ltr">
              {value.src.split("/").pop()}
            </p>
          ) : (
            <p className="text-p-ink-3">{accept === "video" ? (fa ? "فیلمی انتخاب نشده" : "No film chosen") : accept === "image" ? (fa ? "عکسی انتخاب نشده" : "No picture chosen") : fa ? "عکس یا فیلمی انتخاب نشده" : "Nothing chosen"}</p>
          )}
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Button size="sm" disabled={disabled} onClick={() => setOpen(true)}>
              {value ? (fa ? "عوض کردن" : "Change") : fa ? "انتخاب یا بارگذاری" : "Choose or upload"}
            </Button>
            {value ? (
              <Button size="sm" tone="ghost" disabled={disabled} icon={<X className="size-3.5" />} onClick={() => onChange(null)}>
                {fa ? "برداشتن" : "Remove"}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} wide closeLabel={fa ? "بستن" : "Close"} title={fa ? "رسانه های سایت" : "Website media"}>
        <MediaLibrary
          pick={{
            accept,
            onPick: (v) => {
              onChange(v);
              setOpen(false);
            },
          }}
        />
      </Sheet>
    </>
  );
}

function ListEditor({ field, items, onChange, disabled }: { field: ListField; items: ListItem[]; onChange: (items: ListItem[]) => void; disabled?: boolean }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const noun = fa ? field.item.fa : field.item.en;
  const num = (n: number) => (fa ? n.toLocaleString("fa-IR") : String(n));
  const move = (i: number, step: -1 | 1) => {
    const j = i + step;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const canRemove = !field.fixed && items.length > (field.min ?? 0);
  return (
    <fieldset className="grid gap-3 rounded-2xl border border-p-line p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold">
        {fa ? field.label.fa : field.label.en} <span className="font-normal text-p-ink-3">({num(items.length)})</span>
      </legend>
      {field.hint ? <p className="-mt-1 text-xs leading-6 text-p-ink-3">{fa ? field.hint.fa : field.hint.en}</p> : null}
      <ol className="grid gap-3">
        {items.map((item, i) => (
          <li key={i} className="rounded-xl bg-p-surface-2 p-3">
            <div className="mb-2 flex items-center gap-1">
              <span className="me-auto text-xs font-semibold text-p-ink-3">
                {noun} {num(i + 1)}
              </span>
              {!field.fixed ? (
                <>
                  <IconButton label={fa ? "بالاتر" : "Move up"} size="sm" disabled={disabled || i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="size-4" />
                  </IconButton>
                  <IconButton label={fa ? "پایین تر" : "Move down"} size="sm" disabled={disabled || i === items.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="size-4" />
                  </IconButton>
                  <IconButton label={fa ? "تکرار" : "Duplicate"} size="sm" disabled={disabled || items.length >= field.max} onClick={() => onChange([...items.slice(0, i + 1), structuredClone(item), ...items.slice(i + 1)])}>
                    <Copy className="size-4" />
                  </IconButton>
                </>
              ) : null}
              {canRemove ? (
                <IconButton label={fa ? "حذف" : "Remove"} size="sm" disabled={disabled} onClick={() => onChange(items.filter((_, k) => k !== i))}>
                  <Trash2 className="size-4" />
                </IconButton>
              ) : null}
            </div>
            <div className="grid gap-3">
              {field.fields.map((sub) => (
                <ValueEditor key={sub.key} field={sub} value={item[sub.key]} disabled={disabled} onChange={(v) => onChange(items.map((x, k) => (k === i ? { ...x, [sub.key]: v } : x)))} />
              ))}
            </div>
          </li>
        ))}
      </ol>
      {!field.fixed && items.length < field.max ? (
        <Button icon={<Plus className="size-4" />} disabled={disabled} onClick={() => onChange([...items, emptyItem(field)])}>
          {fa ? `افزودن ${noun}` : `Add ${noun.toLowerCase()}`}
        </Button>
      ) : null}
    </fieldset>
  );
}
