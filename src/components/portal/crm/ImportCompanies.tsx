"use client";

import { CheckCircle2, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { hasCompanyColumn, IMPORT_FIELDS, importFieldLabel, importRows, openCompanyFile, planSheet, readCompanies, sheetNames, splitKnown, type ImportField, type SheetPlan } from "@/lib/portal/company-import";
import { num } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import { isOfficeWorkbook, openWorkbook, type OpenedWorkbook } from "@/lib/portal/workbook-import";
import { useExhibition } from "../ExhibitionProvider";
import { usePortal } from "../PortalProvider";
import { Button, Pill, Select, Sheet } from "../ui";
import { ImportWorkbook } from "./ImportWorkbook";

const MAX_BYTES = 15 * 1024 * 1024;

export function ImportCompanies({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={open} onClose={onClose} wide closeLabel={fa ? "بستن" : "Close"} title={fa ? "ورود شرکت ها از اکسل" : "Import companies from Excel"}>
      {open ? <ImportBody onClose={onClose} /> : null}
    </Sheet>
  );
}

function ImportBody({ onClose }: { onClose: () => void }) {
  const { lang, store, user } = usePortal();
  const fa = lang === "fa";
  const { companies } = useExhibition();
  const picker = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [plans, setPlans] = useState<SheetPlan[]>([]);
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [state, setState] = useState<"idle" | "reading" | "saving" | "done">("idle");
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const [result, setResult] = useState({ companies: 0, contacts: 0 });
  const [book, setBook] = useState<OpenedWorkbook | null>(null);

  const chosen = useMemo(() => plans.filter((p, i) => !off.has(i) && hasCompanyColumn(p)), [plans, off]);
  const found = useMemo(() => readCompanies(chosen), [chosen]);
  const { fresh, known } = useMemo(() => splitKnown(found, companies), [found, companies]);

  async function read(file: File | null | undefined) {
    if (!file) return;
    setProblem("");
    if (file.size > MAX_BYTES) return setProblem(fa ? "حجم فایل باید کمتر از ۱۵ مگابایت باشد." : "Use a file smaller than 15 MB.");
    setState("reading");
    try {
      if (isOfficeWorkbook(await sheetNames(file))) {
        setBook(await openWorkbook(file));
        return setState("idle");
      }
      const next = (await openCompanyFile(file)).filter((s) => s.rows.length > 1).map(planSheet);
      setPlans(next);
      setOff(new Set());
      setFileName(file.name);
      if (!next.length) setProblem(fa ? "این فایل خالی است." : "This file is empty.");
    } catch (e) {
      setProblem(
        e instanceof Error && e.message === "format"
          ? fa
            ? "فقط فایل ‎.xlsx یا ‎.csv. فایل قدیمی ‎.xls را در اکسل باز کنید و با قالب ‎.xlsx ذخیره کنید."
            : "Use an .xlsx or .csv file. Open an old .xls in Excel and save it as .xlsx."
          : fa
            ? "فایل باز نشد. مطمئن شوید رمز ندارد و دوباره امتحان کنید."
            : "The file didn't open. Make sure it has no password and try again.",
      );
    }
    setState("idle");
  }

  const setField = (sheet: number, column: number, field: ImportField | "") =>
    setPlans((list) =>
      list.map((p, i) =>
        i !== sheet
          ? p
          : {
              ...p,
              columns: p.columns.map((c) => (c.index === column ? { ...c, field: field || null } : field && field !== "phone" && c.field === field ? { ...c, field: null } : c)),
            },
      ),
    );

  async function save() {
    setState("saving");
    const rows = importRows(fresh, newId, user.id);
    const first = await store.insertMany("companies", rows.companies);
    let people = 0;
    if (first.saved) {
      // Only contacts whose company was saved.
      const saved = new Set(rows.companies.slice(0, first.saved).map((c) => c.id));
      people = (await store.insertMany("contacts", rows.contacts.filter((c) => saved.has(c.company_id)))).saved;
    }
    setResult({ companies: first.saved, contacts: people });
    setState(first.ok ? "done" : "idle");
  }

  if (state === "done")
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <CheckCircle2 className="size-12 text-p-ok" />
        <p className="text-lg font-bold">{fa ? `${num(lang, result.companies)} شرکت و ${num(lang, result.contacts)} مخاطب اضافه شد` : `${result.companies} companies and ${result.contacts} contacts added`}</p>
        <p className="max-w-sm text-sm text-p-ink-3">{fa ? "هر شرکت را می توانید در پیگیری فروش وارد کنید تا پرونده فروش بگیرد." : "Add any of them to the sales board to start a sales file."}</p>
        <Button tone="primary" onClick={onClose} className="mt-2">
          {fa ? "دیدن فهرست" : "See the list"}
        </Button>
      </div>
    );

  if (book) return <ImportWorkbook book={book} onClose={onClose} />;

  return (
    <div className="grid gap-4">
      <input ref={picker} type="file" hidden accept=".xlsx,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
      <button
        type="button"
        onClick={() => picker.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]); }}
        className={cn("grid place-items-center gap-2 rounded-2xl border border-dashed px-4 text-center transition-colors", plans.length ? "py-4" : "py-10", over ? "border-p-brand bg-p-brand-soft" : "border-p-line-strong bg-p-surface-2 hover:border-p-brand")}
      >
        {state === "reading" ? <Loader2 className="size-7 animate-spin text-p-brand" /> : plans.length ? <FileSpreadsheet className="size-6 text-p-brand" /> : <Upload className="size-7 text-p-ink-3" />}
        <span className="text-sm font-semibold">{plans.length ? fileName : fa ? "فایل اکسل یا CSV را انتخاب کنید" : "Choose an Excel or CSV file"}</span>
        <span className="text-[13px] text-p-ink-3">
          {plans.length ? (fa ? "برای عوض کردن فایل بزنید" : "Tap to choose another file") : fa ? "یک ستون نام شرکت کافی است. فایل روی همین دستگاه خوانده می شود." : "One company name column is enough. The file is read on this device."}
        </span>
      </button>
      {problem ? <p role="alert" className="rounded-xl bg-p-danger-soft px-3 py-2 text-sm leading-6 text-p-danger">{problem}</p> : null}

      {plans.map((plan, i) => {
        const usable = hasCompanyColumn(plan);
        const on = usable && !off.has(i);
        return (
          <details key={`${plan.name}-${i}`} open={!usable && plans.length === 1} className="rounded-2xl border border-p-line">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
              <input
                type="checkbox"
                checked={on}
                disabled={!usable}
                aria-label={plan.name}
                className="size-5 shrink-0 accent-[var(--p-brand)]"
                onClick={(e) => e.stopPropagation()}
                onChange={() =>
                  setOff((s) => {
                    const next = new Set(s);
                    if (next.has(i)) next.delete(i);
                    else next.add(i);
                    return next;
                  })
                }
              />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold" dir="auto">{plan.name}</span>
              {usable ? <Pill tone={on ? "ok" : "neutral"}>{num(lang, readCompanies([plan]).length)} {fa ? "شرکت" : "companies"}</Pill> : <Pill tone="warn">{fa ? "ستون نام شرکت؟" : "Company column?"}</Pill>}
              <span className="text-xs font-medium text-p-brand">{fa ? "ستون ها" : "Columns"}</span>
            </summary>
            <div className="grid gap-2 border-t border-p-line p-4 sm:grid-cols-2">
              {!usable ? <p className="text-[13px] leading-6 text-p-warn sm:col-span-2">{fa ? "ستونی را که نام شرکت در آن است مشخص کنید." : "Say which column holds the company name."}</p> : null}
              {plan.columns.slice(0, 40).map((c) => (
                <label key={c.index} className="flex items-center gap-2 text-[13px]">
                  <span className="min-w-0 flex-1 truncate" dir="auto">{c.title || `${fa ? "ستون" : "Column"} ${num(lang, c.index + 1)}`}</span>
                  <Select compact value={c.field ?? ""} onChange={(e) => setField(i, c.index, e.target.value as ImportField | "")} className="h-10 w-36 shrink-0">
                    <option value="">{fa ? "نادیده بگیر" : "Ignore"}</option>
                    {IMPORT_FIELDS.map((f) => (
                      <option key={f} value={f}>{importFieldLabel[f][lang]}</option>
                    ))}
                  </Select>
                </label>
              ))}
            </div>
          </details>
        );
      })}

      {found.length ? (
        <div className="grid gap-3 rounded-2xl bg-p-sunken p-4">
          <p className="text-sm font-semibold">
            {fa ? `${num(lang, fresh.length)} شرکت تازه` : `${fresh.length} new companies`}
            {known ? <span className="font-normal text-p-ink-3">{fa ? `؛ ${num(lang, known)} شرکت از قبل هست و دست نمی خورد` : `; ${known} already on file and left as they are`}</span> : null}
          </p>
          <ul className="grid gap-1.5 text-[13px]">
            {fresh.slice(0, 6).map((c) => (
              <li key={c.key} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium" dir="auto">{c.name}</span>
                <span className="text-p-ink-3" dir="auto">{[c.contacts[0]?.full_name, c.fields.phone, c.fields.city].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
            {fresh.length > 6 ? <li className="text-p-ink-3">{fa ? `و ${num(lang, fresh.length - 6)} شرکت دیگر` : `and ${fresh.length - 6} more`}</li> : null}
          </ul>
        </div>
      ) : null}

      <div className="flex justify-end gap-2 border-t border-p-line pt-4">
        <Button tone="ghost" onClick={onClose}>{fa ? "انصراف" : "Cancel"}</Button>
        <Button tone="primary" disabled={!fresh.length || state !== "idle"} icon={state === "saving" ? <Loader2 className="size-4 animate-spin" /> : null} onClick={() => void save()}>
          {fresh.length ? (fa ? `افزودن ${num(lang, fresh.length)} شرکت` : `Add ${fresh.length} companies`) : fa ? "افزودن" : "Add"}
        </Button>
      </div>
    </div>
  );
}
