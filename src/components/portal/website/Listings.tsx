"use client";

import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { useExhibition } from "../ExhibitionProvider";
import { NewExhibitionSheet } from "../NewExhibitionSheet";
import { useNow, usePortal } from "../PortalProvider";
import { Button, Card, Empty, SectionTitle } from "../ui";
import { ListingCard } from "./ListingCard";
import { useSetListing } from "./useWebsite";

export function Listings() {
  const { lang, can } = usePortal();
  const fa = lang === "fa";
  const { exhibitions } = useExhibition();
  const setListing = useSetListing();
  const now = useNow();
  const [creating, setCreating] = useState(false);
  const today = now ? new Date(now).toISOString().slice(0, 10) : "";
  const shown = exhibitions
    .filter((e) => e.status !== "archived" && (!e.ends_on || e.ends_on >= today || e.website_listed))
    .sort((a, b) => (a.starts_on ?? "9999").localeCompare(b.starts_on ?? "9999"));
  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        title={fa ? "نمایشگاه های روی سایت" : "Exhibitions on the website"}
        hint={
          fa
            ? "نام، تاریخ و محل از خود نمایشگاه خوانده می شود. با رسیدن روز پایان، سایت آن را به «تازه برگزار شده» می برد."
            : "Name, dates and place come from the exhibition itself. After its last day the website moves it to “Recently held”."
        }
        action={
          can.manage ? (
            <Button size="sm" icon={<CalendarPlus className="size-4" />} onClick={() => setCreating(true)}>
              {fa ? "نمایشگاه تازه" : "New exhibition"}
            </Button>
          ) : null
        }
      />
      {shown.length ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {shown.map((e) => (
            <ListingCard key={e.id} e={e} lang={lang} editable={can.manage} onChange={(patch) => setListing(e, patch)} />
          ))}
        </ul>
      ) : (
        <Empty
          icon={<CalendarPlus className="size-5" />}
          title={fa ? "هنوز نمایشگاهی ساخته نشده است" : "No exhibitions yet"}
          hint={fa ? "پس از ساختن نمایشگاه، با یک کلید در سایت نمایش داده می شود." : "Create one, then show it on the website with a single switch."}
        />
      )}
      {!can.manage ? <p className="mt-3 text-xs text-p-ink-3">{fa ? "فقط مدیران می توانند این ها را تغییر دهند." : "Only managers can change these."}</p> : null}
      <NewExhibitionSheet open={creating} onClose={() => setCreating(false)} />
    </Card>
  );
}
