"use client";

import { CalendarClock } from "lucide-react";
import { useState } from "react";
import { dayTime, fromLocal, localDayKey, localTimeKey, num } from "@/lib/portal/format";
import type { EquipmentOrder } from "@/lib/portal/types";
import { DatePicker } from "./DatePicker";
import { usePortal } from "./PortalProvider";
import { Button, Select } from "./ui";

type Due = "delivery_due_at" | "pickup_due_at";
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

/** The earliest time set on these lines, or null. */
export function dueOf(orders: readonly EquipmentOrder[], field: Due) {
  let first: string | null = null;
  for (const o of orders) if (o[field] && (!first || o[field]! < first)) first = o[field];
  return first;
}

/** When a booth's furniture should be there and when it goes back. One time for the whole list. */
export function HandoverTimes({ orders }: { orders: readonly EquipmentOrder[] }) {
  const { lang, can, store, toast } = usePortal();
  const fa = lang === "fa";
  const [open, setOpen] = useState(false);
  const live = orders.filter((o) => o.stage !== "cancelled" && o.stage !== "collected");
  if (!live.length) return null;
  const delivery = dueOf(live, "delivery_due_at");
  const pickup = dueOf(live, "pickup_due_at");

  async function save(field: Due, at: string | null) {
    const results = await Promise.all(live.filter((o) => o[field] !== at).map((o) => store.update("equipment_orders", o.id, { [field]: at })));
    if (results.some((r) => !r.ok)) toast(fa ? "ذخیره نشد. دوباره امتحان کنید." : "Not saved. Try again.", "error");
    else toast(fa ? `زمان برای ${num(lang, live.length)} قلم ثبت شد` : `Time set for ${live.length} lines`);
  }

  const fields: Array<{ field: Due; label: string; at: string | null; hour: string }> = [
    { field: "delivery_due_at", label: fa ? "تحویل به غرفه" : "Deliver by", at: delivery, hour: "09:00" },
    { field: "pickup_due_at", label: fa ? "جمع آوری" : "Collect by", at: pickup, hour: "18:00" },
  ];

  return (
    <section className="grid gap-3 rounded-2xl border border-p-line p-3">
      <div className="flex items-start gap-2">
        <CalendarClock className="mt-0.5 size-4 shrink-0 text-p-brand" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{fa ? "زمان تحویل و جمع آوری" : "Delivery and collection times"}</p>
          {fields.map(({ field, label, at }) => (
            <p key={field} className="mt-0.5 text-xs leading-5 text-p-ink-3">
              {label}: {at ? dayTime(lang, at) : fa ? "مشخص نشده" : "not set"}
            </p>
          ))}
        </div>
        {can.edit ? (
          <Button size="sm" tone="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? (fa ? "بستن" : "Close") : fa ? "تعیین زمان" : "Set times"}
          </Button>
        ) : null}
      </div>
      {open && can.edit
        ? fields.map(({ field, label, at, hour }) => {
            const time = at ? localTimeKey(at) : hour;
            return (
              <div key={field} className="grid gap-1.5">
                <span className="text-xs font-medium text-p-ink-2">{label}</span>
                <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
                  <DatePicker value={at ? localDayKey(at) : null} onChange={(day) => void save(field, day ? fromLocal(day, time) : null)} aria-label={fa ? `روز ${label}` : `${label}, day`} />
                  <Select value={time} disabled={!at} onChange={(e) => at && void save(field, fromLocal(localDayKey(at), e.target.value))} aria-label={fa ? `ساعت ${label}` : `${label}, time`}>
                    {(HOURS.includes(time) ? HOURS : [time, ...HOURS]).map((h) => (
                      <option key={h} value={h}>
                        {fa ? h.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : h}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            );
          })
        : null}
    </section>
  );
}
