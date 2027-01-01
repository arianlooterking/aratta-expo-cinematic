"use client";

import { ExternalLink, EyeOff, ImageUp, Loader2, Newspaper, Pencil, PenLine, Send, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { officialPosts } from "@/data/official-posts";
import { date } from "@/lib/portal/format";
import { shrinkImage } from "@/lib/portal/image";
import { newId } from "@/lib/portal/store";
import type { WebsitePost } from "@/lib/portal/types";
import { postSlug } from "@/lib/site-news";
import { useCollection, useNow, usePortal } from "../PortalProvider";
import { Button, Card, Empty, Field, Input, Pill, Segmented, Sheet, Skeleton, Textarea } from "../ui";
import { Toggle } from "./ListingCard";
import { NotReady } from "./NotReady";
import { useRefreshWebsite } from "./useWebsite";

type Draft = {
  id: string | null;
  slug: string | null;
  kind: "news" | "notice";
  title_fa: string;
  title_en: string;
  summary_fa: string;
  summary_en: string;
  body_fa: string;
  body_en: string;
  image_path: string | null;
  pinned: boolean;
  published: boolean;
  published_at: string | null;
};

const blank: Draft = { id: null, slug: null, kind: "news", title_fa: "", title_en: "", summary_fa: "", summary_en: "", body_fa: "", body_en: "", image_path: null, pinned: false, published: false, published_at: null };

const draftOf = (p: Partial<WebsitePost>): Draft => ({
  ...blank,
  id: p.id ?? null,
  slug: p.slug ?? null,
  kind: p.kind ?? "news",
  title_fa: p.title_fa ?? "",
  title_en: p.title_en ?? "",
  summary_fa: p.summary_fa ?? "",
  summary_en: p.summary_en ?? "",
  body_fa: p.body_fa ?? "",
  body_en: p.body_en ?? "",
  image_path: p.image_path ?? null,
  pinned: p.pinned ?? false,
  published: p.published ?? false,
  published_at: p.published_at ?? null,
});

export function NewsDesk({ canPublish }: { canPublish: boolean }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const { rows, status, error } = useCollection("website_posts");
  const now = useNow();
  const [draft, setDraft] = useState<Draft | null>(null);
  const posts = useMemo(() => [...(rows as readonly WebsitePost[])].sort((a, b) => (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at)), [rows]);
  const slugs = useMemo(() => new Set(posts.map((p) => p.slug)), [posts]);
  const official = officialPosts.filter((p) => !slugs.has(p.slug));
  const title = (p: { title_fa: string; title_en?: string | null }) => (fa ? p.title_fa : p.title_en || p.title_fa);

  if (status === "loading" && !posts.length) return <Skeleton className="h-72" />;
  if (status === "error") return <NotReady error={error} note={fa ? "خبرهای سایت تا آن زمان همان خبرهای داخل برنامه هستند." : "Until then the website shows the news built into it."} />;
  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-p-line p-4">
          <p className="min-w-0 flex-1 text-[13px] leading-6 text-p-ink-3">
            {fa ? "خبر منتشر شده همان لحظه در صفحه اول و صفحه خبرهای سایت دیده می شود." : "A published post shows on the home page and the news page straight away."}
          </p>
          {canPublish ? (
            <Button tone="primary" icon={<PenLine className="size-4" />} onClick={() => setDraft(blank)}>
              {fa ? "خبر تازه" : "Write news"}
            </Button>
          ) : null}
        </div>
        {posts.length || official.length ? (
          <ul className="divide-y divide-p-line">
            {posts.map((p) => {
              const waiting = p.published && p.published_at && now && new Date(p.published_at).getTime() > now;
              return (
                <PostLine
                  key={p.id}
                  title={title(p)}
                  meta={p.published_at ? date(lang, p.published_at) : fa ? "منتشر نشده" : "Not published"}
                  pill={
                    p.published ? (
                      waiting ? <Pill tone="info">{fa ? "زمان بندی شده" : "Scheduled"}</Pill> : <Pill tone="ok">{fa ? "روی سایت" : "Live"}</Pill>
                    ) : (
                      <Pill>{fa ? "پیش نویس" : "Draft"}</Pill>
                    )
                  }
                  pinned={p.pinned}
                  href={p.published && !waiting ? `/${lang}/news/${p.slug}` : null}
                  onEdit={canPublish ? () => setDraft(draftOf(p)) : null}
                />
              );
            })}
            {official.map((p) => (
              <PostLine
                key={p.slug}
                title={title(p)}
                meta={date(lang, p.published_at)}
                pill={<Pill tone="ok">{fa ? "روی سایت" : "Live"}</Pill>}
                pinned={Boolean(p.pinned) && (!p.pinned_until || !now || new Date(now).toISOString().slice(0, 10) <= p.pinned_until)}
                href={`/${lang}/news/${p.slug}`}
                // Saving makes a portal copy with the same address, which replaces the built-in one.
                onEdit={canPublish ? () => setDraft(draftOf({ slug: p.slug, kind: p.kind === "notice" ? "notice" : "news", title_fa: p.title_fa, title_en: p.title_en, summary_fa: p.summary_fa, summary_en: p.summary_en, body_fa: p.body_fa ?? "", body_en: p.body_en, pinned: Boolean(p.pinned), published: true, published_at: p.published_at })) : null}
              />
            ))}
          </ul>
        ) : (
          <Empty icon={<Newspaper className="size-5" />} title={fa ? "هنوز خبری نیست" : "No news yet"} />
        )}
      </Card>
      {!canPublish ? <p className="text-xs text-p-ink-3">{fa ? "مدیران و تیم بازاریابی می توانند خبر منتشر کنند." : "Managers and the marketing team can publish."}</p> : null}
      <Sheet open={Boolean(draft)} onClose={() => setDraft(null)} wide closeLabel={fa ? "بستن" : "Close"} title={draft?.id || draft?.slug ? (fa ? "ویرایش خبر" : "Edit post") : fa ? "خبر تازه" : "Write news"}>
        {draft ? <Editor key={draft.id ?? draft.slug ?? "new"} start={draft} taken={slugs} onClose={() => setDraft(null)} /> : null}
      </Sheet>
    </>
  );
}

function PostLine({ title, meta, pill, pinned, href, onEdit }: { title: string; meta: string; pill: React.ReactNode; pinned: boolean; href: string | null; onEdit: (() => void) | null }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <li className="flex items-center gap-2 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[15px] font-medium leading-7" dir="auto">
          {title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-p-ink-3">
          {pill}
          {pinned ? <Pill tone="gold">{fa ? "بالای صفحه" : "Pinned"}</Pill> : null}
          <span>{meta}</span>
        </p>
      </div>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" aria-label={fa ? "دیدن در سایت" : "View on the website"} title={fa ? "دیدن در سایت" : "View on the website"} className="grid size-11 shrink-0 place-items-center rounded-xl text-p-ink-3 hover:bg-p-sunken hover:text-p-ink">
          <ExternalLink className="size-[18px]" />
        </a>
      ) : null}
      {onEdit ? (
        <button type="button" onClick={onEdit} aria-label={fa ? "ویرایش" : "Edit"} title={fa ? "ویرایش" : "Edit"} className="grid size-11 shrink-0 place-items-center rounded-xl text-p-ink-3 hover:bg-p-sunken hover:text-p-ink">
          <Pencil className="size-[18px]" />
        </button>
      ) : null}
    </li>
  );
}

function Editor({ start, taken, onClose }: { start: Draft; taken: ReadonlySet<string>; onClose: () => void }) {
  const { lang, store, toast, user } = usePortal();
  const fa = lang === "fa";
  const refresh = useRefreshWebsite();
  const [d, setD] = useState<Draft>(start);
  const [text, setText] = useState<"fa" | "en">("fa");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    let alive = true;
    if (d.image_path) void store.fileUrl("website", d.image_path).then((url) => alive && setPreview(url));
    return () => {
      alive = false;
    };
  }, [store, d.image_path]);

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const small = await shrinkImage(file);
    const ext = small.type === "image/webp" ? "webp" : small.type === "image/png" ? "png" : "jpg";
    const res = await store.uploadFile("website", `news/${newId()}.${ext}`, small);
    setUploading(false);
    if (res.ok) set("image_path", res.path);
    else toast(fa ? "تصویر بارگذاری نشد" : "The picture didn't upload", "error");
  }

  async function save(published: boolean) {
    if (!d.title_fa.trim()) {
      setText("fa");
      return toast(fa ? "عنوان فارسی لازم است" : "A Persian title is needed", "error");
    }
    if (published && !d.body_fa.trim()) {
      setText("fa");
      return toast(fa ? "متن خبر را بنویسید" : "Write the text of the post", "error");
    }
    setBusy(true);
    const optional = (v: string) => v.trim() || null;
    const fields = {
      kind: d.kind,
      title_fa: d.title_fa.trim(),
      title_en: optional(d.title_en),
      summary_fa: optional(d.summary_fa),
      summary_en: optional(d.summary_en),
      body_fa: d.body_fa.trim(),
      body_en: optional(d.body_en),
      image_path: d.image_path,
      pinned: d.pinned,
      published,
      published_at: published ? (d.published_at ?? new Date().toISOString()) : d.published_at,
    };
    const res = d.id
      ? await store.update("website_posts", d.id, fields)
      : await store.insert("website_posts", { id: newId(), slug: d.slug ?? postSlug(d.title_en, new Date(), taken), created_by: user.id, ...fields });
    if (res.ok && (published || start.published)) await refresh();
    setBusy(false);
    if (!res.ok) return;
    toast(published ? (fa ? "در سایت منتشر شد" : "Published on the website") : fa ? "پیش نویس ذخیره شد" : "Draft saved");
    onClose();
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<"news" | "notice"> value={d.kind} onChange={(v) => set("kind", v)} options={[{ value: "news", label: fa ? "خبر" : "News" }, { value: "notice", label: fa ? "اطلاعیه" : "Notice" }]} />
        <Segmented<"fa" | "en">
          value={text}
          onChange={setText}
          options={[
            { value: "fa", label: "فارسی" },
            { value: "en", label: fa ? "English (اختیاری)" : "English (optional)" },
          ]}
        />
      </div>
      <Field label={text === "fa" ? "عنوان *" : "Title"}>
        <Input key={`t-${text}`} dir={text === "fa" ? "rtl" : "ltr"} maxLength={200} value={text === "fa" ? d.title_fa : d.title_en} onChange={(e) => set(text === "fa" ? "title_fa" : "title_en", e.target.value)} />
      </Field>
      <Field label={text === "fa" ? "خلاصه یک یا دو جمله ای" : "One or two sentence summary"}>
        <Textarea key={`s-${text}`} rows={2} dir={text === "fa" ? "rtl" : "ltr"} maxLength={500} value={text === "fa" ? d.summary_fa : d.summary_en} onChange={(e) => set(text === "fa" ? "summary_fa" : "summary_en", e.target.value)} />
      </Field>
      <Field label={text === "fa" ? "متن" : "Text"} hint={fa ? "خط خالی، پاراگراف تازه می سازد. خط هایی که با - شروع شوند فهرست می شوند." : "An empty line starts a new paragraph. Lines starting with - become a list."}>
        <Textarea key={`b-${text}`} rows={9} dir={text === "fa" ? "rtl" : "ltr"} maxLength={20000} value={text === "fa" ? d.body_fa : d.body_en} onChange={(e) => set(text === "fa" ? "body_fa" : "body_en", e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => picker.current?.click()} disabled={uploading} className="relative grid min-h-32 place-items-center overflow-hidden rounded-2xl border border-dashed border-p-line-strong bg-p-surface-2 text-sm text-p-ink-3 hover:border-p-brand">
          {d.image_path && preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a blob or storage address, already shrunk
            <img src={preview} alt="" className="absolute inset-0 size-full object-cover" />
          ) : null}
          <span className={d.image_path && preview ? "relative rounded-lg bg-black/60 px-3 py-1.5 text-white" : "flex flex-col items-center gap-2 p-4 text-center"}>
            {uploading ? <Loader2 className="size-5 animate-spin" /> : d.image_path && preview ? null : <ImageUp className="size-5" />}
            {d.image_path && preview ? (fa ? "عوض کردن تصویر" : "Change picture") : fa ? "افزودن تصویر" : "Add a picture"}
          </span>
        </button>
        <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="grid content-start gap-3 rounded-2xl border border-p-line p-4">
          <Toggle label={fa ? "بالای خبرها بماند" : "Keep at the top"} on={d.pinned} onChange={(v) => set("pinned", v)} />
          <p className="text-xs leading-6 text-p-ink-3">{fa ? "فقط چیزی را منتشر کنید که تایید شده است؛ همه آن را می بینند." : "Publish only what is confirmed; everyone can see it."}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-p-line pt-4">
        {d.id ? (
          <Button
            tone={confirming ? "danger" : "ghost"}
            icon={<Trash2 className="size-4" />}
            className="me-auto"
            onClick={async () => {
              if (!confirming) return setConfirming(true);
              const res = await store.remove("website_posts", d.id!);
              if (!res.ok) return;
              if (start.published) await refresh();
              toast(fa ? "خبر حذف شد" : "Post deleted");
              onClose();
            }}
          >
            {confirming ? (fa ? "حذف برای همیشه؟" : "Delete for good?") : fa ? "حذف" : "Delete"}
          </Button>
        ) : null}
        <Button disabled={busy || uploading} icon={start.published && d.id ? <EyeOff className="size-4" /> : null} onClick={() => void save(false)}>
          {start.published && d.id ? (fa ? "برداشتن از سایت" : "Take off the website") : fa ? "ذخیره پیش نویس" : "Save draft"}
        </Button>
        <Button tone="primary" disabled={busy || uploading} icon={busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} onClick={() => void save(true)}>
          {start.published ? (fa ? "ذخیره و نمایش" : "Save and show") : fa ? "انتشار در سایت" : "Publish"}
        </Button>
      </div>
    </div>
  );
}
