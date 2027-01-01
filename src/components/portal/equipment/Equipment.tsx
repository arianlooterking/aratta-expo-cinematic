"use client";

import { Archive, ArchiveRestore, Armchair, Check, Download, FileSpreadsheet, ListChecks, Minus, Plus, Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { toCsv } from "@/lib/portal/finance";
import { num, pick, sep } from "@/lib/portal/format";
import { equipmentCategoryLabel } from "@/lib/portal/labels";
import { stockByItem, type Stock } from "@/lib/portal/stock";
import type { InventoryItem } from "@/lib/portal/types";
import { downloadText, PageHeader } from "../crm/shared";
import { useCollection, usePortal } from "../PortalProvider";
import { normalizeSearch } from "../SearchPalette";
import { Button, Card, Empty, IconButton, Pill, Segmented, Select, Skeleton } from "../ui";
import { ImportItems } from "./ImportItems";
import { ItemSheet } from "./ItemSheet";

type View = "all" | "out" | "low" | "short" | "archived";
type Category = InventoryItem["category"];
const EMPTY_STOCK: Stock = { waiting: 0, out: 0, free: 0, state: "ok" };

/** The store room: every item, how many there are, how many are out, and what runs short. */
export function Equipment() {
  // The search window can open another item while this page is already on screen.
  const item = useSearchParams().get("item");
  return <StoreRoom key={item ?? ""} item={item} />;
}

function StoreRoom({ item }: { item: string | null }) {
  const { lang, can, store, toast } = usePortal();
  const fa = lang === "fa";
  const items = useCollection("inventory_items");
  const orders = useCollection("equipment_orders");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const [category, setCategory] = useState<Category | "">("");
  const [openId, setOpenId] = useState<string | null>(item);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);

  const live = useMemo(() => items.rows.filter((i) => !i.archived_at), [items.rows]);
  const stock = useMemo(() => stockByItem(items.rows, orders.rows), [items.rows, orders.rows]);
  const of = (i: InventoryItem) => stock.get(i.id) ?? EMPTY_STOCK;

  const totals = useMemo(() => {
    const t = { pieces: 0, out: 0, waiting: 0, free: 0, low: 0, short: 0 };
    for (const i of live) {
      const s = stock.get(i.id);
      if (!s) continue;
      t.pieces += i.on_hand;
      t.out += s.out;
      t.waiting += s.waiting;
      t.free += Math.max(0, s.free);
      if (s.state === "low") t.low++;
      if (s.state === "short") t.short++;
    }
    return t;
  }, [live, stock]);

  const q = normalizeSearch(query);
  const shown = useMemo(
    () =>
      items.rows
        .filter((i) => {
          const s = stock.get(i.id) ?? EMPTY_STOCK;
          if (Boolean(i.archived_at) !== (view === "archived")) return false;
          if (category && i.category !== category) return false;
          if (view === "out" && !(s.out + s.waiting)) return false;
          if (view === "low" && s.state === "ok") return false;
          if (view === "short" && s.state !== "short") return false;
          return !q || normalizeSearch(`${i.name_fa} ${i.name_en ?? ""} ${i.item_code ?? ""} ${equipmentCategoryLabel[i.category].fa} ${equipmentCategoryLabel[i.category].en} ${i.notes ?? ""}`).includes(q);
        })
        .sort((a, b) => a.category.localeCompare(b.category) || a.name_fa.localeCompare(b.name_fa, "fa")),
    [items.rows, stock, view, category, q],
  );
  const categories = useMemo(() => {
    const count = new Map<Category, number>();
    for (const i of live) count.set(i.category, (count.get(i.category) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]);
  }, [live]);

  const ready = items.status !== "loading" && orders.status !== "loading";
  const open = openId ? items.rows.find((i) => i.id === openId) : undefined;

  /** Add to or take from the store room. The newest count wins, so two people can count at once. */
  async function shift(item: InventoryItem, by: number) {
    const fresh = (store.findRow("inventory_items", item.id) as InventoryItem | undefined) ?? item;
    const next = Math.max(0, fresh.on_hand + by);
    if (next !== fresh.on_hand) await store.update("inventory_items", item.id, { on_hand: next });
  }

  async function each(patch: (item: InventoryItem) => Partial<InventoryItem>) {
    if (!picked?.size) return;
    const chosen = items.rows.filter((i) => picked.has(i.id));
    const results = await Promise.all(chosen.map((i) => store.update("inventory_items", i.id, patch(i))));
    const saved = results.filter((r) => r.ok).length;
    if (saved) toast(fa ? `${num(lang, saved)} قلم ذخیره شد` : `${saved} items saved`);
    setPicked(null);
  }

  const exportCsv = () =>
    downloadText(
      `equipment-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv([
        fa
          ? ["کد", "نام", "نام انگلیسی", "دسته", "واحد", "موجودی کل", "در غرفه ها", "در نوبت تحویل", "آزاد", "حد هشدار", "اجاره هر عدد", "برگشتی", "یادداشت"]
          : ["Code", "Name", "English name", "Category", "Unit", "In stock", "At booths", "To deliver", "Free", "Warning level", "Rent each", "Returnable", "Notes"],
        ...shown.map((i) => {
          const s = of(i);
          return [i.item_code, i.name_fa, i.name_en, equipmentCategoryLabel[i.category][lang], fa ? i.unit_fa : i.unit_en, i.on_hand, s.out, s.waiting, s.free, i.low_stock_threshold, i.rental_rate, i.returnable ? (fa ? "بله" : "yes") : fa ? "خیر" : "no", i.notes];
        }),
      ]),
      "text/csv",
    );

  const toggle = (id: string) =>
    setPicked((set) => {
      const next = new Set(set ?? []);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const statCards: Array<{ view: View; label: string; value: number; tone: string; hint: string }> = [
    { view: "all", label: fa ? "کل موجودی" : "In stock", value: totals.pieces, tone: "text-p-ink", hint: fa ? `${num(lang, live.length)} قلم` : `${live.length} items` },
    { view: "out", label: fa ? "در غرفه ها" : "At booths", value: totals.out, tone: "text-p-info", hint: fa ? `${num(lang, totals.waiting)} عدد در نوبت تحویل` : `${num(lang, totals.waiting)} to deliver` },
    { view: "low", label: fa ? "آزاد در انبار" : "Free", value: totals.free, tone: "text-p-ok", hint: fa ? `${num(lang, totals.low)} قلم رو به اتمام` : `${totals.low} running low` },
    { view: "short", label: fa ? "کسری" : "Short", value: totals.short, tone: totals.short ? "text-p-danger" : "text-p-ink-3", hint: fa ? "بیشتر از موجودی قول داده شده" : "Promised more than in stock" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6 lg:py-7">
      <PageHeader
        title={fa ? "تجهیزات و انبار" : "Equipment"}
        hint={fa ? "هر چه در انبار دارید، چه تعداد در غرفه هاست و چه چیزی کم می آید." : "Everything in the store room, how many are at booths, and what runs short."}
        actions={
          <>
            <Button icon={<Download className="size-4" />} onClick={exportCsv} disabled={!shown.length} className="hidden sm:inline-flex">
              {fa ? "خروجی اکسل" : "Export CSV"}
            </Button>
            {can.edit ? (
              <Button icon={<FileSpreadsheet className="size-4" />} onClick={() => setImporting(true)}>
                {fa ? "ورود از اکسل" : "Import Excel"}
              </Button>
            ) : null}
            {can.edit ? (
              <Button tone="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
                {fa ? "قلم جدید" : "New item"}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" data-tour="equipment-stats">
        {statCards.map((c) => (
          <button
            key={c.view}
            type="button"
            aria-pressed={view === c.view}
            onClick={() => setView((v) => (v === c.view ? "all" : c.view))}
            className={cn("rounded-2xl border bg-p-surface px-4 py-3 text-start shadow-[var(--p-shadow)] transition-colors", view === c.view && c.view !== "all" ? "border-p-brand" : "border-p-line hover:border-p-line-strong")}
          >
            <span className="block text-[13px] text-p-ink-3">{c.label}</span>
            <span className={cn("tabular mt-0.5 block text-2xl font-bold", c.tone)}>{ready ? num(lang, c.value) : "…"}</span>
            <span className="mt-0.5 block text-xs text-p-ink-3">{ready ? c.hint : " "}</span>
          </button>
        ))}
      </div>

      <Card className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3" data-tour="equipment-filters">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-p-ink-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={fa ? "نام، کد یا نوع تجهیز" : "Name, code or type"}
            className="h-11 w-full rounded-xl border border-p-line bg-p-surface-2 ps-9 pe-3 text-sm outline-none focus:border-p-brand"
            aria-label={fa ? "جستجوی تجهیزات" : "Search equipment"}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="scroll-fade thin-scroll -mx-1 w-full min-w-0 overflow-x-auto px-1 sm:w-auto">
            <Segmented
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: "all", label: fa ? "همه" : "All" },
                { value: "out", label: fa ? "در حال استفاده" : "In use" },
                { value: "low", label: fa ? "رو به اتمام" : "Running low" },
                { value: "short", label: fa ? "کسری" : "Short" },
                { value: "archived", label: fa ? "بایگانی" : "Archived" },
              ]}
            />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value as Category | "")} compact aria-label={fa ? "دسته" : "Category"}>
            <option value="">{fa ? "همه دسته ها" : "All categories"}</option>
            {categories.map(([c, count]) => (
              <option key={c} value={c}>
                {`${equipmentCategoryLabel[c][lang]} (${num(lang, count)})`}
              </option>
            ))}
          </Select>
          <span className="flex-1" />
          {can.edit && shown.length ? (
            <Button size="sm" tone="ghost" icon={picked ? <X className="size-4" /> : <ListChecks className="size-4" />} onClick={() => setPicked(picked ? null : new Set())}>
              {picked ? (fa ? "پایان انتخاب" : "Stop selecting") : fa ? "انتخاب گروهی" : "Select several"}
            </Button>
          ) : null}
        </div>
        {picked ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-p-line pt-3">
            <span className="text-sm font-medium">{fa ? `${num(lang, picked.size)} قلم انتخاب شده` : `${picked.size} selected`}</span>
            <Button size="sm" tone="ghost" onClick={() => setPicked(new Set(picked.size === shown.length ? [] : shown.map((i) => i.id)))}>
              {picked.size === shown.length ? (fa ? "هیچ کدام" : "None") : fa ? "همه این فهرست" : "All in this list"}
            </Button>
            <span className="flex-1" />
            <Select compact value="" disabled={!picked.size} aria-label={fa ? "تغییر دسته" : "Change category"} onChange={(e) => { const c = e.target.value as Category; if (c) void each(() => ({ category: c })); }}>
              <option value="">{fa ? "تغییر دسته…" : "Change category…"}</option>
              {(Object.keys(equipmentCategoryLabel) as Category[]).map((c) => (
                <option key={c} value={c}>
                  {equipmentCategoryLabel[c][lang]}
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              disabled={!picked.size}
              icon={view === "archived" ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              onClick={() => void each(() => ({ archived_at: view === "archived" ? null : new Date().toISOString() }))}
            >
              {view === "archived" ? (fa ? "بازگرداندن" : "Restore") : fa ? "بایگانی" : "Archive"}
            </Button>
          </div>
        ) : null}
      </Card>

      {!ready ? (
        <div className="grid gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <Card>
          <Empty
            icon={<Armchair className="size-6" />}
            title={items.rows.length ? (fa ? "قلمی با این مشخصات نیست" : "No item matches") : fa ? "هنوز تجهیزی ثبت نشده" : "No equipment yet"}
            hint={
              items.rows.length
                ? fa
                  ? "جستجو یا فیلترها را عوض کنید."
                  : "Change the search or the filters."
                : fa
                  ? "فهرست انبار را از اکسل بیاورید یا اولین قلم را دستی ثبت کنید."
                  : "Bring the store list from Excel, or add the first item by hand."
            }
            action={
              can.edit && !items.rows.length ? (
                <Button tone="primary" icon={<FileSpreadsheet className="size-4" />} onClick={() => setImporting(true)}>
                  {fa ? "ورود از اکسل" : "Import Excel"}
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <Card className="@container overflow-hidden p-0" data-tour="equipment-list">
          <div aria-hidden className="hidden grid-cols-[minmax(0,1fr)_8rem_4.5rem_5.5rem_4rem_7rem] gap-3 border-b border-p-line bg-p-surface-2 px-4 py-2.5 text-xs font-medium text-p-ink-3 @2xl:grid">
            <span>{fa ? "تجهیز" : "Item"}</span>
            <span className="text-center">{fa ? "موجودی کل" : "In stock"}</span>
            <span className="text-end">{fa ? "در غرفه ها" : "At booths"}</span>
            <span className="text-end">{fa ? "در نوبت تحویل" : "To deliver"}</span>
            <span className="text-end">{fa ? "آزاد" : "Free"}</span>
            <span className="text-end">{fa ? "اجاره هر عدد" : "Rent each"}</span>
          </div>
          <ul className="divide-y divide-p-line">
            {shown.map((i) => (
              <ItemRow
                key={i.id}
                item={i}
                stock={of(i)}
                picked={picked ? picked.has(i.id) : null}
                onOpen={() => (picked ? toggle(i.id) : setOpenId(i.id))}
                onShift={can.edit && !i.archived_at ? (by) => void shift(i, by) : undefined}
              />
            ))}
          </ul>
        </Card>
      )}

      <ItemSheet open={creating || Boolean(open)} item={creating ? null : (open ?? null)} stock={open ? of(open) : null} orders={orders.rows} onClose={() => { setCreating(false); setOpenId(null); }} />
      <ImportItems open={importing} items={items.rows} onClose={() => setImporting(false)} />
    </div>
  );
}

function ItemRow({ item, stock, picked, onOpen, onShift }: { item: InventoryItem; stock: Stock; picked: boolean | null; onOpen: () => void; onShift?: (by: number) => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const name = pick(lang, item.name_fa, item.name_en);
  const counter = (
    <span className="flex items-center justify-center gap-1">
      {onShift ? (
        <IconButton size="sm" tone="ghost" label={fa ? `یکی کم از ${name}` : `One less ${name}`} disabled={!item.on_hand} onClick={() => onShift(-1)}>
          <Minus className="size-4" />
        </IconButton>
      ) : null}
      <span className="tabular min-w-9 text-center text-[15px] font-bold">{num(lang, item.on_hand)}</span>
      {onShift ? (
        <IconButton size="sm" tone="ghost" label={fa ? `یکی بیشتر به ${name}` : `One more ${name}`} onClick={() => onShift(1)}>
          <Plus className="size-4" />
        </IconButton>
      ) : null}
    </span>
  );
  const free = (
    <span className={cn("tabular font-semibold", stock.state === "short" ? "text-p-danger" : stock.state === "low" ? "text-p-warn" : "text-p-ok")}>
      <bdi>{num(lang, stock.free)}</bdi>
    </span>
  );
  return (
    <li className={cn("flex items-center gap-3 px-3 py-2.5 @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_8rem_4.5rem_5.5rem_4rem_7rem] @2xl:px-4", picked ? "bg-p-brand-soft" : "hover:bg-p-surface-2")}>
      <button type="button" onClick={onOpen} aria-pressed={picked ?? undefined} className="flex min-w-0 flex-1 items-center gap-3 text-start">
        {picked === null ? null : (
          <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", picked ? "border-p-brand bg-p-brand text-p-brand-ink" : "border-p-line-strong")}>{picked ? <Check className="size-3.5" /> : null}</span>
        )}
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-pretty text-sm font-semibold">{name}</span>
            {stock.state === "short" ? <Pill tone="danger">{fa ? "کسری" : "Short"}</Pill> : stock.state === "low" ? <Pill tone="warn">{fa ? "رو به اتمام" : "Low"}</Pill> : null}
          </span>
          <span className="block text-xs text-p-ink-3">
            {[equipmentCategoryLabel[item.category][lang], item.item_code ? `${fa ? "کد" : "code"} ${item.item_code}` : null, item.returnable ? null : fa ? "مصرفی" : "consumable"].filter(Boolean).join(sep(lang))}
          </span>
          <span className="mt-0.5 block text-xs text-p-ink-2 @2xl:hidden">
            {fa ? "آزاد" : "Free"} {free}
            {stock.out ? `${sep(lang)}${fa ? "در غرفه ها" : "at booths"} ${num(lang, stock.out)}` : ""}
            {stock.waiting ? `${sep(lang)}${fa ? "در نوبت" : "to deliver"} ${num(lang, stock.waiting)}` : ""}
          </span>
        </span>
      </button>
      {counter}
      <span className="tabular hidden text-end text-sm text-p-ink-2 @2xl:block">{stock.out ? num(lang, stock.out) : "—"}</span>
      <span className="tabular hidden text-end text-sm text-p-ink-2 @2xl:block">{stock.waiting ? num(lang, stock.waiting) : "—"}</span>
      <span className="hidden text-end text-sm @2xl:block">{free}</span>
      <span className="tabular hidden text-end text-sm text-p-ink-2 @2xl:block">{item.rental_rate ? num(lang, item.rental_rate) : "—"}</span>
    </li>
  );
}
