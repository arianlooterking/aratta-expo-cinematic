"use client";

import { CheckCircle2, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { openCompanyFile } from "@/lib/portal/company-import";
import { num, sep } from "@/lib/portal/format";
import { equipmentCategoryLabel } from "@/lib/portal/labels";
import { matchItems, readItemList, type ItemRow } from "@/lib/portal/stock";
import { newId } from "@/lib/portal/store";
import type { InventoryItem } from "@/lib/portal/types";
import { usePortal } from "../PortalProvider";
import { Button, Sheet } from "../ui";

const MAX_BYTES = 15 * 1024 * 1024;

/** An equipment list from Excel or CSV: new items are added, counts of known ones are brought up to date. */
export function ImportItems({ open, items, onClose }: { open: boolean; items: readonly InventoryItem[]; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={open} onClose={onClose} wide closeLabel={fa ? "بستن" : "Close"} title={fa ? "ورود تجهیزات از اکسل" : "Import equipment from Excel"}>
      {open ? <Body items={items} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Body({ items, onClose }: { items: readonly InventoryItem[]; onClose: () => void }) {
  const { lang, store } = usePortal();
  const fa = lang === "fa";
  const picker = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ItemRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [state, setState] = useState<"idle" | "reading" | "saving" | "done">("idle");
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState({ added: 0, changed: 0 });
  const { fresh, known } = useMemo(() => matchItems(rows, items), [rows, items]);

  async function read(file: File | null | undefined) {
    if (!file) return;
    setProblem("");
    setRows([]);
    if (file.size > MAX_BYTES) return setProblem(fa ? "حجم فایل باید کمتر از ۱۵ مگابایت باشد." : "Use a file smaller than 15 MB.");
    setState("reading");
    try {
      const found = readItemList(await openCompanyFile(file));
      setRows(found);
      setFileName(file.name);
      if (!found.length) setProblem(fa ? "ستون نام و تعداد پیدا نشد. ردیف اول باید عنوان ستون ها باشد: نام، کد، دسته، موجودی." : "No name and count columns found. The first row should hold titles: name, code, category, stock.");
    } catch {
      setProblem(fa ? "فایل باز نشد. فایل ‎.xlsx یا ‎.csv بدون رمز انتخاب کنید." : "The file didn't open. Choose an .xlsx or .csv file without a password.");
    }
    setState("idle");
  }

  async function save() {
    setState("saving");
    const added = await store.insertMany(
      "inventory_items",
      fresh.map((r) => {
        const id = newId();
        return {
          id,
          sku: `item-${id.slice(0, 8)}`,
          item_code: r.item_code,
          name_fa: r.name_fa,
          name_en: r.name_en,
          category: r.category,
          unit_fa: r.unit_fa ?? "عدد",
          on_hand: r.on_hand ?? 0,
          rental_rate: r.rental_rate,
          low_stock_threshold: r.low_stock_threshold ?? 0,
        };
      }),
    );
    const changed = added.ok ? (await Promise.all(known.map((k) => store.update("inventory_items", k.item.id, k.patch)))).filter((r) => r.ok).length : 0;
    setResult({ added: added.saved, changed });
    setState(added.ok && changed === known.length ? "done" : "idle");
  }

  if (state === "done")
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <CheckCircle2 className="size-12 text-p-ok" />
        <p className="text-lg font-bold">{fa ? `${num(lang, result.added)} قلم اضافه و ${num(lang, result.changed)} قلم به روز شد` : `${result.added} items added, ${result.changed} updated`}</p>
        <Button tone="primary" onClick={onClose} className="mt-2">
          {fa ? "دیدن انبار" : "See the store room"}
        </Button>
      </div>
    );

  return (
    <div className="grid gap-4">
      <input ref={picker} type="file" hidden accept=".xlsx,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
      <button
        type="button"
        onClick={() => picker.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void read(e.dataTransfer.files[0]); }}
        className={cn("grid place-items-center gap-2 rounded-2xl border border-dashed border-p-line-strong bg-p-surface-2 px-4 text-center transition-colors hover:border-p-brand", rows.length ? "py-4" : "py-10")}
      >
        {state === "reading" ? <Loader2 className="size-7 animate-spin text-p-brand" /> : rows.length ? <FileSpreadsheet className="size-6 text-p-brand" /> : <Upload className="size-7 text-p-ink-3" />}
        <span className="text-sm font-semibold">{rows.length ? fileName : fa ? "فایل اکسل یا CSV انبار را انتخاب کنید" : "Choose the store list, Excel or CSV"}</span>
        <span className="text-[13px] text-p-ink-3">{fa ? "ستون ها: نام، کد، دسته، موجودی، حد هشدار، اجاره. فقط نام و یکی دیگر لازم است." : "Columns: name, code, category, stock, warning level, rent. Name and one more are enough."}</span>
      </button>
      {problem ? <p role="alert" className="rounded-xl bg-p-danger-soft px-3 py-2 text-sm leading-6 text-p-danger">{problem}</p> : null}
      {rows.length ? (
        <>
          <p className="text-sm text-p-ink-2">
            {fa
              ? `${num(lang, fresh.length)} قلم تازه، ${num(lang, known.length)} قلم با عدد جدید، ${num(lang, rows.length - fresh.length - known.length)} قلم بدون تغییر.`
              : `${fresh.length} new, ${known.length} with new numbers, ${rows.length - fresh.length - known.length} unchanged.`}
          </p>
          <ul className="thin-scroll max-h-72 divide-y divide-p-line overflow-y-auto rounded-2xl border border-p-line text-sm">
            {[...fresh.map((row) => ({ row, before: null as number | null })), ...known.map((k) => ({ row: k.row, before: k.item.on_hand }))].map(({ row, before }) => (
              <li key={row.name_fa} className="flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{row.name_fa}</span>
                  <span className="block text-xs text-p-ink-3">{[equipmentCategoryLabel[row.category][lang], row.item_code].filter(Boolean).join(sep(lang))}</span>
                </span>
                <span className="tabular shrink-0 text-p-ink-2">
                  {before !== null && row.on_hand !== null && before !== row.on_hand ? <s className="me-2 text-p-ink-3">{num(lang, before)}</s> : null}
                  {row.on_hand === null ? "—" : num(lang, row.on_hand)}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <Button tone="primary" disabled={state !== "idle" || !(fresh.length + known.length)} icon={state === "saving" ? <Loader2 className="size-4 animate-spin" /> : undefined} onClick={() => void save()}>
              {fa ? "ورود به انبار" : "Save to the store room"}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
