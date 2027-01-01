"use client";

import { useCallback, useMemo } from "react";
import { newId } from "@/lib/portal/store";
import type { WebsiteContent } from "@/lib/portal/types";
import { LAYOUT_KEY, normalizeLayout, parseKey, sameDoc, type Doc, type Layout } from "@/lib/website-content";
import type { Json } from "@/lib/platform/database.types";
import { useCollection, usePortal } from "../../PortalProvider";
import { useRefreshWebsite } from "../useWebsite";

/** The rows of the website's content, by key, with what the editor needs. */
export function useContent() {
  const { rows, status, error } = useCollection("website_content");
  const byKey = useMemo(() => new Map((rows as readonly WebsiteContent[]).map((r) => [r.key, r])), [rows]);
  const blockIds = useMemo(() => [...byKey.keys()].flatMap((k) => { const p = parseKey(k); return p?.kind === "block" ? [p.id] : []; }), [byKey]);
  /** The version colleagues are working on: the draft, or else what is published. */
  const current = useCallback((key: string): Doc | null => {
    const r = byKey.get(key);
    return ((r?.draft ?? r?.published ?? null) as Doc | null) ?? null;
  }, [byKey]);
  const layout: Layout = useMemo(() => normalizeLayout(current(LAYOUT_KEY), blockIds), [current, blockIds]);
  const published: Layout = useMemo(() => normalizeLayout(byKey.get(LAYOUT_KEY)?.published ?? null, blockIds), [byKey, blockIds]);
  const pending = useMemo(() => (rows as readonly WebsiteContent[]).filter((r) => r.draft != null && !sameDoc(r.draft, r.published)), [rows]);
  return { rows: rows as readonly WebsiteContent[], byKey, status, error, current, layout, published, pending, blockIds };
}

/** Saving drafts, publishing and throwing drafts away. */
export function useContentActions() {
  const { store, user, toast, lang } = usePortal();
  const refresh = useRefreshWebsite();
  const { byKey, pending } = useContent();
  const fa = lang === "fa";

  /** Keeps a draft; nothing changes on the website until it is published. */
  const saveDraft = useCallback(
    async (key: string, doc: Doc) => {
      const row = byKey.get(key);
      // Back to exactly what is published: no draft is left waiting.
      const draft = row?.published != null && sameDoc(row.published, doc) ? null : (doc as Json);
      const res = row ? await store.update("website_content", row.id, { draft, updated_by: user.id }) : await store.insert("website_content", { id: newId(), key, draft, updated_by: user.id });
      return res.ok;
    },
    [byKey, store, user.id],
  );

  const publish = useCallback(
    async (keys?: readonly string[]) => {
      const rows = pending.filter((r) => !keys || keys.includes(r.key));
      if (!rows.length) return true;
      const at = new Date().toISOString();
      let failed = 0;
      // The layout last, so a new section is saved before the page lists it.
      const ordered = [...rows].sort((a, b) => Number(a.key === LAYOUT_KEY) - Number(b.key === LAYOUT_KEY));
      for (const r of ordered) {
        const res = await store.update("website_content", r.id, { published: r.draft, draft: null, published_at: at, published_by: user.id, updated_by: user.id });
        if (!res.ok) failed += 1;
      }
      const now = await refresh();
      if (failed) toast(fa ? `${failed} بخش منتشر نشد؛ دوباره امتحان کنید` : `${failed} part(s) did not publish; try again`, "error");
      else toast(now ? (fa ? "روی سایت منتشر شد" : "Published on the website") : fa ? "تا ده دقیقه دیگر روی سایت دیده می شود" : "It shows on the website within ten minutes");
      return failed === 0;
    },
    [pending, store, user.id, refresh, toast, fa],
  );

  const discard = useCallback(
    async (keys?: readonly string[]) => {
      for (const r of pending.filter((x) => !keys || keys.includes(x.key))) {
        // A section that was never published goes entirely.
        if (r.published == null) await store.remove("website_content", r.id);
        else await store.update("website_content", r.id, { draft: null, updated_by: user.id });
      }
      toast(fa ? "تغییرهای منتشر نشده کنار گذاشته شد" : "Unpublished changes dropped");
    },
    [pending, store, user.id, toast, fa],
  );

  return { saveDraft, publish, discard };
}
