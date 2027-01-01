"use client";

import { Check, Copy, Film, ImageIcon, ImageUp, Loader2, Search, Trash2, UploadCloud } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { WebsiteContent, WebsiteMedia, WebsitePost } from "@/lib/portal/types";
import { canManageWebsite } from "@/lib/portal/website";
import { mediaPaths, mediaUrl, type MediaValue } from "@/lib/website-content";
import { useCollection, usePortal } from "../../PortalProvider";
import { Button, Card, Empty, Field, Input, Pill, Segmented, Sheet, Skeleton } from "../../ui";
import { NotReady } from "../NotReady";
import { asValue, MAX_FILM_BYTES, readableSize, uploadError, uploadMedia, useMediaSrc } from "./media";

type Filter = "all" | "image" | "video";

/** Where each file is used, so nobody deletes a picture the website still shows. */
function useUsage() {
  const content = useCollection("website_content").rows as readonly WebsiteContent[];
  const posts = useCollection("website_posts").rows as readonly WebsitePost[];
  return useMemo(() => {
    const used = new Set<string>();
    for (const r of content) {
      mediaPaths(r.draft, used);
      mediaPaths(r.published, used);
    }
    for (const p of posts) if (p.image_path) used.add(p.image_path);
    return used;
  }, [content, posts]);
}

/**
 * The website's pictures and films. On its own it is the library; with
 * `pick` it lets a colleague choose one (or upload one) for a section.
 */
export function MediaLibrary({ pick }: { pick?: { accept: "image" | "video" | "any"; onPick: (value: MediaValue) => void } }) {
  const { lang, user, store, toast } = usePortal();
  const fa = lang === "fa";
  const canEdit = canManageWebsite(user);
  const { rows, status, error } = useCollection("website_media");
  const used = useUsage();
  const [filter, setFilter] = useState<Filter>(pick && pick.accept !== "any" ? pick.accept : "all");
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState<string[]>([]);
  const [open, setOpen] = useState<WebsiteMedia | null>(null);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...(rows as readonly WebsiteMedia[])]
      .filter((m) => filter === "all" || m.kind === filter)
      .filter((m) => !q || [m.name, m.alt_fa, m.alt_en].some((t) => t?.toLowerCase().includes(q)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [rows, filter, query]);

  async function upload(files: FileList | File[] | null) {
    const list = [...(files ?? [])];
    if (!list.length) return;
    let last: WebsiteMedia | null = null;
    for (const file of list) {
      setUploading((u) => [...u, file.name]);
      const res = await uploadMedia(store, file, user.id);
      setUploading((u) => u.filter((n, i) => i !== u.indexOf(file.name)));
      if (res.ok) last = res.row;
      else toast(`${file.name}: ${uploadError(res.reason, fa)}`, "error");
    }
    if (last && pick && list.length === 1 && (pick.accept === "any" || pick.accept === last.kind)) pick.onPick(asValue(last));
    else if (last) toast(fa ? "به رسانه ها اضافه شد" : "Added to the library");
  }

  if (status === "loading" && !rows.length) return <Skeleton className="h-72" />;
  if (status === "error") return <NotReady error={error} />;

  const accept = pick?.accept === "image" ? "image/*" : pick?.accept === "video" ? "video/mp4,video/webm,video/quicktime" : "image/*,video/mp4,video/webm,video/quicktime";
  return (
    <div className="grid gap-4">
      {canEdit ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void upload(e.dataTransfer.files);
          }}
          className={cn("flex flex-wrap items-center gap-4 rounded-2xl border border-dashed p-4 transition-colors", dragging ? "border-p-brand bg-p-brand/5" : "border-p-line-strong bg-p-surface-2")}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-p-sunken text-p-ink-2">
            <UploadCloud className="size-5" />
          </span>
          <div className="min-w-0 flex-1 text-[13px] leading-6 text-p-ink-3">
            <p className="font-medium text-p-ink">{fa ? "عکس یا فیلم را اینجا رها کنید" : "Drop pictures or films here"}</p>
            <p>{fa ? `عکس ها سبک می شوند. فیلم MP4 یا WebM، هر کدام تا ${readableSize(MAX_FILM_BYTES, true)}.` : `Pictures are made lighter. Films as MP4 or WebM, up to ${readableSize(MAX_FILM_BYTES, false)} each.`}</p>
          </div>
          <Button tone="primary" icon={uploading.length ? <Loader2 className="size-4 animate-spin" /> : <ImageUp className="size-4" />} disabled={uploading.length > 0} onClick={() => picker.current?.click()}>
            {uploading.length ? (fa ? `در حال بارگذاری (${uploading.length.toLocaleString("fa-IR")})` : `Uploading (${uploading.length})`) : fa ? "بارگذاری" : "Upload"}
          </Button>
          <input
            ref={picker}
            type="file"
            accept={accept}
            multiple
            hidden
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {!pick || pick.accept === "any" ? (
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: fa ? "همه" : "All" },
              { value: "image", label: fa ? "عکس" : "Pictures", icon: <ImageIcon className="size-3.5" /> },
              { value: "video", label: fa ? "فیلم" : "Films", icon: <Film className="size-3.5" /> },
            ]}
          />
        ) : null}
        <label className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-p-ink-3" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={fa ? "جستجو در نام و شرح" : "Search names and descriptions"} className="ps-9" />
        </label>
      </div>

      {items.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((m) => (
            <li key={m.id}>
              <Tile media={m} used={used.has(m.path)} onOpen={() => (pick ? pick.onPick(asValue(m)) : setOpen(m))} picking={Boolean(pick)} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={<ImageIcon className="size-5" />} title={rows.length ? (fa ? "چیزی پیدا نشد" : "Nothing found") : fa ? "هنوز عکس یا فیلمی نیست" : "No pictures or films yet"} hint={canEdit && !rows.length ? (fa ? "اولین عکس یا فیلم را بارگذاری کنید." : "Upload the first picture or film.") : undefined} />
      )}

      <Sheet open={Boolean(open)} onClose={() => setOpen(null)} closeLabel={fa ? "بستن" : "Close"} title={fa ? "جزئیات رسانه" : "Media details"}>
        {open ? <Details key={open.id} media={open} used={used.has(open.path)} canEdit={canEdit} onClose={() => setOpen(null)} /> : null}
      </Sheet>
    </div>
  );
}

function Tile({ media, used, onOpen, picking }: { media: WebsiteMedia; used: boolean; onOpen: () => void; picking: boolean }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const src = useMediaSrc(media.kind === "video" ? media.poster_path : media.path);
  return (
    <button type="button" onClick={onOpen} className="group grid w-full gap-2 text-start">
      <span className="relative block aspect-[4/3] overflow-hidden rounded-xl border border-p-line bg-p-sunken">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a storage or browser address
          <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition group-hover:scale-[1.03]" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-p-ink-3">{media.kind === "video" ? <Film className="size-6" /> : <ImageIcon className="size-6" />}</span>
        )}
        {media.kind === "video" ? (
          <span className="absolute bottom-2 start-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] text-white">
            <Film className="size-3" />
            {media.duration_s ? formatDuration(media.duration_s, fa) : fa ? "فیلم" : "Film"}
          </span>
        ) : null}
        {picking ? (
          <span className="absolute inset-0 grid place-items-center bg-black/0 opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-black">
              <Check className="size-3.5" />
              {fa ? "انتخاب" : "Choose"}
            </span>
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-xs text-p-ink-3">
        <span className="truncate" dir="auto">
          {media.name || (fa ? "بی نام" : "Untitled")}
        </span>
        {used ? <span className="ms-auto size-1.5 shrink-0 rounded-full bg-p-ok" title={fa ? "روی سایت به کار رفته" : "Used on the website"} /> : null}
      </span>
    </button>
  );
}

function formatDuration(s: number, fa: boolean) {
  const text = `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  return fa ? text.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : text;
}

function Details({ media, used, canEdit, onClose }: { media: WebsiteMedia; used: boolean; canEdit: boolean; onClose: () => void }) {
  const { lang, store, toast } = usePortal();
  const fa = lang === "fa";
  const src = useMediaSrc(media.path);
  const poster = useMediaSrc(media.poster_path);
  const [name, setName] = useState(media.name);
  const [altFa, setAltFa] = useState(media.alt_fa ?? "");
  const [altEn, setAltEn] = useState(media.alt_en ?? "");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const link = typeof window === "undefined" ? mediaUrl(media.path) : `${window.location.origin}${mediaUrl(media.path)}`;

  async function save() {
    setBusy(true);
    const res = await store.update("website_media", media.id, { name: name.trim().slice(0, 200), alt_fa: altFa.trim() || null, alt_en: altEn.trim() || null });
    setBusy(false);
    if (res.ok) {
      toast(fa ? "ذخیره شد" : "Saved");
      onClose();
    }
  }

  async function remove() {
    if (!confirming) return setConfirming(true);
    setBusy(true);
    const res = await store.remove("website_media", media.id);
    if (res.ok) await store.removeFiles("website", [media.path, ...(media.poster_path ? [media.poster_path] : [])]);
    setBusy(false);
    if (res.ok) {
      toast(fa ? "حذف شد" : "Deleted");
      onClose();
    }
  }

  return (
    <div className="grid gap-4">
      <div className="overflow-hidden rounded-2xl border border-p-line bg-black">
        {media.kind === "video" ? (
          src ? <video src={src} poster={poster ?? undefined} controls playsInline preload="metadata" className="block max-h-80 w-full" /> : <Skeleton className="h-56" />
        ) : src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a storage or browser address
          <img src={src} alt={altFa} className="block max-h-80 w-full object-contain" />
        ) : (
          <Skeleton className="h-56" />
        )}
      </div>
      <p className="flex flex-wrap gap-2 text-xs text-p-ink-3">
        <Pill>{media.kind === "video" ? (fa ? "فیلم" : "Film") : fa ? "عکس" : "Picture"}</Pill>
        {media.width && media.height ? <span className="tabular" dir="ltr">{media.width} × {media.height}</span> : null}
        <span>{readableSize(media.bytes, fa)}</span>
        {used ? <Pill tone="ok">{fa ? "روی سایت به کار رفته" : "Used on the website"}</Pill> : null}
      </p>
      <Field label={fa ? "نام" : "Name"}>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} disabled={!canEdit} dir="auto" />
      </Field>
      <Field label={fa ? "شرح تصویر (فارسی)" : "Description (Persian)"} hint={fa ? "برای نابینایان و موتورهای جستجو: در یک جمله چه چیزی دیده می شود." : "For screen readers and search engines: what it shows, in one sentence."}>
        <Input value={altFa} onChange={(e) => setAltFa(e.target.value)} maxLength={200} disabled={!canEdit} dir="rtl" />
      </Field>
      <Field label={fa ? "شرح تصویر (انگلیسی)" : "Description (English)"}>
        <Input value={altEn} onChange={(e) => setAltEn(e.target.value)} maxLength={200} disabled={!canEdit} dir="ltr" />
      </Field>
      {link ? (
        <Button
          icon={<Copy className="size-4" />}
          onClick={() => {
            void navigator.clipboard?.writeText(link).then(() => toast(fa ? "نشانی کپی شد" : "Address copied"));
          }}
        >
          {fa ? "کپی نشانی" : "Copy address"}
        </Button>
      ) : null}
      {canEdit ? (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-p-line pt-4">
          <Button tone={confirming ? "danger" : "ghost"} className="me-auto" icon={<Trash2 className="size-4" />} disabled={busy || used} title={used ? (fa ? "اول آن را از بخش هایی که نشانش می دهند بردارید" : "First take it out of the parts that show it") : undefined} onClick={() => void remove()}>
            {used ? (fa ? "در حال استفاده" : "In use") : confirming ? (fa ? "حذف برای همیشه؟" : "Delete for good?") : fa ? "حذف" : "Delete"}
          </Button>
          <Button tone="primary" disabled={busy} onClick={() => void save()}>
            {fa ? "ذخیره" : "Save"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
