"use client";

import { Archive, ArchiveRestore, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { num, pick, sep } from "@/lib/portal/format";
import { equipmentStageLabel } from "@/lib/portal/i18n";
import { equipmentCategoryLabel } from "@/lib/portal/labels";
import { guessItemCategory, type Stock } from "@/lib/portal/stock";
import { newId } from "@/lib/portal/store";
import type { EquipmentOrder, InventoryItem } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { MoneyInput, parseDigits } from "../fields";
import { useCollection, usePortal } from "../PortalProvider";
import { Button, Field, Input, Pill, Select, Sheet, Textarea } from "../ui";

type Category = InventoryItem["category"];

/** One item: its details, its counts, and every booth it stands in or is promised to. */
export function ItemSheet({ open, item, stock, orders, onClose }: { open: boolean; item: InventoryItem | null; stock: Stock | null; orders: readonly EquipmentOrder[]; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={open} onClose={onClose} wide closeLabel={fa ? "بستن" : "Close"} title={item ? pick(lang, item.name_fa, item.name_en) : fa ? "قلم جدید در انبار" : "New item"}>
      {open ? (
        <div className="grid gap-6">
          <ItemForm key={item?.id ?? "new"} item={item} used={item ? orders.some((o) => o.item_id === item.id) : false} onClose={onClose} />
          {item && stock ? <Whereabouts item={item} orders={orders} /> : null}
        </div>
      ) : null}
    </Sheet>
  );
}

function ItemForm({ item, used, onClose }: { item: InventoryItem | null; used: boolean; onClose: () => void }) {
  const { lang, store, toast, can } = usePortal();
  const fa = lang === "fa";
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [rate, setRate] = useState<number | null>(item?.rental_rate ?? null);
  const [category, setCategory] = useState<Category | "">(item?.category ?? "");
  const [name, setName] = useState(item?.name_fa ?? "");
  const locked = !can.edit;

  async function save(form: HTMLFormElement) {
    const f = new FormData(form);
    const text = (k: string) => String(f.get(k) ?? "").trim() || null;
    const count = (k: string) => Math.max(0, Math.round(Number(parseDigits(String(f.get(k) ?? "")).replace(/[^\d.]/g, "")) || 0));
    const name_fa = name.trim();
    if (!name_fa) return;
    const fields = {
      name_fa,
      name_en: text("name_en"),
      item_code: text("item_code"),
      category: category || guessItemCategory(name_fa, text("name_en")),
      unit_fa: text("unit_fa") ?? "عدد",
      unit_en: item?.unit_en ?? "unit",
      on_hand: count("on_hand"),
      low_stock_threshold: count("low_stock_threshold"),
      rental_rate: rate,
      returnable: f.get("returnable") === "on",
      notes: text("notes"),
    };
    setBusy(true);
    const id = newId();
    const res = item ? await store.update("inventory_items", item.id, fields) : await store.insert("inventory_items", { ...fields, id, sku: `item-${id.slice(0, 8)}` });
    setBusy(false);
    if (!res.ok) return;
    toast(fa ? "ذخیره شد" : "Saved");
    onClose();
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save(e.currentTarget);
      }}
    >
      <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-2">
        <Field label={fa ? "نام" : "Persian name"}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required dir="auto" />
        </Field>
        <Field label={fa ? "نام انگلیسی" : "English name"}>
          <Input name="name_en" defaultValue={item?.name_en ?? ""} dir="ltr" />
        </Field>
        <Field label={fa ? "دسته" : "Category"}>
          <Select value={category || guessItemCategory(name)} onChange={(e) => setCategory(e.target.value as Category)}>
            {(Object.keys(equipmentCategoryLabel) as Category[]).map((c) => (
              <option key={c} value={c}>
                {equipmentCategoryLabel[c][lang]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={fa ? "کد انبار" : "Store code"}>
          <Input name="item_code" defaultValue={item?.item_code ?? ""} dir="ltr" className="text-end" />
        </Field>
        <Field label={fa ? "موجودی کل" : "In stock"} hint={fa ? "همه عددهایی که دارید، چه در انبار چه در غرفه ها" : "Everything you own, in the store or at booths"}>
          <Input name="on_hand" defaultValue={String(item?.on_hand ?? "")} inputMode="numeric" dir="ltr" className="tabular text-end" required />
        </Field>
        <Field label={fa ? "حد هشدار" : "Warning level"} hint={fa ? "وقتی تعداد آزاد به این عدد برسد، «رو به اتمام» می شود" : "Marked as low once this many are left free"}>
          <Input name="low_stock_threshold" defaultValue={String(item?.low_stock_threshold ?? "")} inputMode="numeric" dir="ltr" className="tabular text-end" />
        </Field>
        <Field label={fa ? "اجاره هر عدد برای نمایشگاه (ریال)" : "Rent each, per exhibition (rial)"}>
          <MoneyInput value={rate} onChange={setRate} />
        </Field>
        <Field label={fa ? "واحد" : "Unit"}>
          <Input name="unit_fa" defaultValue={item?.unit_fa ?? "عدد"} />
        </Field>
        <Field label={fa ? "یادداشت" : "Notes"} className="sm:col-span-2">
          <Textarea name="notes" defaultValue={item?.notes ?? ""} dir="auto" />
        </Field>
        <label className="flex min-h-10 items-center gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" name="returnable" defaultChecked={item?.returnable ?? true} className="size-4 accent-[var(--p-brand)]" />
          {fa ? "بعد از نمایشگاه از غرفه برمی گردد" : "Comes back from the booth after the exhibition"}
        </label>
      </fieldset>
      {locked ? null : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {item && !used && can.manage ? (
            <Button
              tone={sure ? "danger" : "ghost"}
              icon={<Trash2 className="size-4" />}
              disabled={busy}
              onClick={async () => {
                if (!sure) return setSure(true);
                setBusy(true);
                const res = await store.remove("inventory_items", item.id);
                setBusy(false);
                if (res.ok) onClose();
              }}
            >
              {sure ? (fa ? "بله، حذف شود" : "Yes, delete it") : fa ? "حذف" : "Delete"}
            </Button>
          ) : null}
          {item ? (
            <Button
              tone="ghost"
              disabled={busy}
              icon={item.archived_at ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              onClick={async () => {
                const res = await store.update("inventory_items", item.id, { archived_at: item.archived_at ? null : new Date().toISOString() });
                if (res.ok) onClose();
              }}
            >
              {item.archived_at ? (fa ? "بازگرداندن از بایگانی" : "Restore") : fa ? "بایگانی" : "Archive"}
            </Button>
          ) : null}
          <span className="flex-1" />
          <Button tone="primary" type="submit" icon={<Save className="size-4" />} disabled={busy}>
            {fa ? "ذخیره" : "Save"}
          </Button>
        </div>
      )}
    </form>
  );
}

/** Which exhibitions and companies have it, the running one first. */
function Whereabouts({ item, orders }: { item: InventoryItem; orders: readonly EquipmentOrder[] }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const x = useExhibition();
  const deals = useCollection("deals");
  const booths = useCollection("booths");
  const [limit, setLimit] = useState(12);

  const groups = useMemo(() => {
    const dealById = new Map(deals.rows.map((d) => [d.id, d]));
    const boothById = new Map(booths.rows.map((b) => [b.id, b]));
    const by = new Map<string, { pieces: number; rows: Array<{ order: EquipmentOrder; company: string; companyId: string | null; booth: string }> }>();
    for (const o of orders) {
      if (o.item_id !== item.id || o.stage === "cancelled") continue;
      const g = by.get(o.exhibition_id) ?? { pieces: 0, rows: [] };
      const company = x.companyById.get(dealById.get(o.deal_id ?? "")?.company_id ?? "");
      g.pieces += o.quantity;
      g.rows.push({ order: o, company: company ? pick(lang, company.name_fa, company.name_en) : "", companyId: company?.id ?? null, booth: boothById.get(o.booth_id ?? "")?.code ?? "" });
      by.set(o.exhibition_id, g);
    }
    // The provider lists exhibitions newest first.
    return x.exhibitions.flatMap((e) => {
      const g = by.get(e.id);
      return g ? [{ exhibition: e, pieces: g.pieces, rows: g.rows.sort((a, b) => b.order.quantity - a.order.quantity) }] : [];
    });
  }, [orders, item.id, deals.rows, booths.rows, x.companyById, x.exhibitions, lang]);

  return (
    <section className="grid gap-3 border-t border-p-line pt-5">
      <h3 className="text-[15px] font-semibold">{fa ? "کجا رفته است" : "Where it goes"}</h3>
      {groups.length === 0 ? <p className="text-sm text-p-ink-3">{fa ? "هنوز برای غرفه ای ثبت نشده است." : "Not on any booth yet."}</p> : null}
      {groups.map((g, index) => (
        <details key={g.exhibition.id} open={index === 0} className="rounded-2xl border border-p-line">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
            <span className="size-2 shrink-0 rounded-full" style={{ background: g.exhibition.color }} />
            <span className="min-w-0 flex-1 text-pretty text-sm font-medium">{pick(lang, g.exhibition.name_fa, g.exhibition.name_en)}</span>
            <span className="tabular shrink-0 text-xs text-p-ink-3">{fa ? `${num(lang, g.pieces)} عدد، ${num(lang, g.rows.length)} شرکت` : `${g.pieces} pcs · ${g.rows.length} companies`}</span>
          </summary>
          <ul className="divide-y divide-p-line border-t border-p-line">
            {g.rows.slice(0, limit).map(({ order, company, companyId, booth }) => (
              <li key={order.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  {companyId ? (
                    <Link href={`/${lang}/staff/crm/${companyId}`} className="font-medium hover:text-p-brand">
                      {company}
                    </Link>
                  ) : (
                    <span className="text-p-ink-3">{fa ? "بدون شرکت" : "No company"}</span>
                  )}
                  {booth ? <span className="text-xs text-p-ink-3">{`${sep(lang)}${fa ? "غرفه" : "booth"} ${booth}`}</span> : null}
                </span>
                <Pill tone={order.stage === "issue" ? "danger" : order.stage === "collected" ? "neutral" : "info"}>{equipmentStageLabel[order.stage][lang]}</Pill>
                <span className="tabular w-10 text-end font-semibold">{num(lang, order.quantity)}</span>
              </li>
            ))}
          </ul>
          {g.rows.length > limit ? (
            <div className="border-t border-p-line p-2 text-center">
              <Button size="sm" tone="ghost" onClick={() => setLimit((l) => l + 50)}>
                {fa ? `نمایش بیشتر (${num(lang, g.rows.length - limit)} مانده)` : `Show more (${g.rows.length - limit} left)`}
              </Button>
            </div>
          ) : null}
        </details>
      ))}
    </section>
  );
}
