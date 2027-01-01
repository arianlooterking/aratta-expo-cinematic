"use client";

import { useMemo } from "react";
import { homeFeed, type Area } from "@/lib/portal/home-feed";
import { stockByItem } from "@/lib/portal/stock";
import type { EquipmentOrder } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { useCollection, useNow, usePortal } from "../PortalProvider";
import { useAccessRequestCount } from "../team/AccessRequests";
import { useNewInquiryCount } from "../website/useWebsite";

/** Everything that waits or is being done in the sections this person may see. */
export function useHomeFeed(seen: readonly Area[], own: readonly Area[]) {
  const { lang } = usePortal();
  const x = useExhibition();
  const now = useNow();
  const newRequests = useNewInquiryCount();
  const accessRequests = useAccessRequestCount();
  // The store room is shared by all exhibitions; only its own crew needs the sum.
  const counts = own.includes("equipment");
  const allOrders = useCollection("equipment_orders", null, counts);
  const stock = useMemo(() => (counts && allOrders.status !== "loading" ? stockByItem(x.items, allOrders.rows as EquipmentOrder[]) : undefined), [counts, allOrders, x.items]);
  return useMemo(
    () =>
      now && x.exhibition
        ? homeFeed(
            {
              lang,
              currency: x.exhibition.currency,
              phase: x.phase,
              startsOn: x.exhibition.starts_on,
              booths: x.booths,
              deals: x.deals,
              companies: x.companyById,
              orders: x.orders,
              items: x.itemById,
              problems: x.openProblems,
              tasks: x.tasks,
              stock,
              invoices: x.invoices,
              invoiceBalance: (id) => x.invoiceTotalsById.get(id)?.balance ?? 0,
              payments: x.payments,
              newRequests,
              accessRequests,
            },
            seen,
            new Date(now),
          )
        : [],
    [lang, x, now, stock, newRequests, accessRequests, seen],
  );
}
