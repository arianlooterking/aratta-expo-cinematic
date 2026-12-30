"use client";

import { useCallback } from "react";
import type { Exhibition, WebsiteInquiry } from "@/lib/portal/types";
import { useCollection, usePortal } from "../PortalProvider";

/** Requests nobody has looked at yet, for the badge in the menu. */
export function useNewInquiryCount() {
  const { can } = usePortal();
  const rows = useCollection("website_inquiries", null, can.edit).rows as WebsiteInquiry[];
  return can.edit ? rows.filter((r) => r.state === "new").length : 0;
}

/** Asks the public website to show the change now; it would follow within ten minutes anyway. */
export function useRefreshWebsite() {
  const { mode } = usePortal();
  return useCallback(async () => {
    if (mode !== "live") return true;
    try {
      return (await fetch("/api/website/refresh", { method: "POST" })).ok;
    } catch {
      return false;
    }
  }, [mode]);
}

export type ListingPatch = Partial<Pick<Exhibition, "website_listed" | "registration_open" | "website_summary_fa" | "website_summary_en">>;

export function useSetListing() {
  const { store, toast, lang } = usePortal();
  const refresh = useRefreshWebsite();
  const fa = lang === "fa";
  return useCallback(
    async (e: Exhibition, patch: ListingPatch) => {
      const res = await store.update("exhibitions", e.id, patch);
      if (!res.ok) return;
      const now = await refresh();
      if (patch.website_listed === undefined) return;
      if (patch.website_listed) toast(now ? (fa ? "در سایت نمایش داده شد" : "Shown on the website") : fa ? "تا ده دقیقه دیگر در سایت نمایش داده می شود" : "It appears on the website within ten minutes");
      else toast(fa ? "از سایت برداشته شد" : "Removed from the website");
    },
    [store, toast, refresh, fa],
  );
}
