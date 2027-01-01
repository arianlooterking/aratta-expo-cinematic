"use client";

import { CheckCircle2, Database, Loader2, RotateCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { num, sep } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import { countRows, readExisting, saveWorkbook, summariseWorkbook, workbookRows, type ExistingRows, type OpenedWorkbook } from "@/lib/portal/workbook-import";
import { usePortal } from "../PortalProvider";
import { Button } from "../ui";

type Step = "checking" | "ready" | "saving" | "done" | "stopped" | "unreadable";

/** Loads the office's whole exhibitions workbook; shown when that file is chosen. */
export function ImportWorkbook({ book, onClose }: { book: OpenedWorkbook; onClose: () => void }) {
  const { lang, store, user, can } = usePortal();
  const fa = lang === "fa";
  const [have, setHave] = useState<ExistingRows | null>(null);
  const [step, setStep] = useState<Step>("checking");
  const [saved, setSaved] = useState(0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let gone = false;
    void readExisting(store).then((rows) => {
      if (gone) return;
      setHave(rows);
      setStep(rows ? "ready" : "unreadable");
    });
    return () => {
      gone = true;
    };
  }, [store, round]);

  const summary = useMemo(() => summariseWorkbook(book.data), [book]);
  const rows = useMemo(
    () => (have ? workbookRows(book.data, have, { newId, userId: user.id, today: new Date().toISOString().slice(0, 10) }) : null),
    [book, have, user.id],
  );
  const total = rows ? countRows(rows) : 0;

  async function save() {
    if (!rows) return;
    setStep("saving");
    setSaved(0);
    const res = await saveWorkbook(store, rows, setSaved);
    setStep(res.ok ? "done" : "stopped");
  }

  const again = () => {
    setStep("checking");
    setRound((n) => n + 1);
  };

  if (step === "done")
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center" role="status">
        <CheckCircle2 className="size-12 text-p-ok" />
        <p className="text-lg font-bold">{fa ? "همه اطلاعات فایل وارد پرتال شد" : "Everything in the file is in the portal"}</p>
        <p className="max-w-sm text-sm leading-6 text-p-ink-3">
          {fa
            ? `${num(lang, saved)} ردیف ذخیره شد. نمایشگاه را از بالای صفحه عوض کنید تا نقشه، شرکت ها و فاکتورهای آن را ببینید.`
            : `${num(lang, saved)} rows saved. Switch the exhibition at the top to see its plan, companies and invoices.`}
        </p>
        <Button tone="primary" onClick={onClose} className="mt-2">
          {fa ? "دیدن فهرست" : "See the list"}
        </Button>
      </div>
    );

  const counts = rows
    ? [
        [rows.companies.length, fa ? "شرکت" : "companies"],
        [rows.contacts.length, fa ? "مخاطب" : "contacts"],
        [rows.booths.length, fa ? "غرفه" : "booths"],
        [rows.invoices.length, fa ? "فاکتور" : "invoices"],
        [rows.payments.length, fa ? "دریافت" : "payments"],
        [rows.inventory_items.length, fa ? "قلم تجهیزات" : "equipment items"],
        [rows.equipment_orders.length, fa ? "سفارش تجهیزات" : "equipment orders"],
      ].filter(([n]) => n)
    : [];

  return (
    <div className="grid gap-4" data-import-step={step}>
      <div className="grid gap-1">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Database className="size-4 text-p-brand" />
          {fa ? "این فایل کامل نمایشگاه های آراتا است" : "This is Aratta's full exhibitions workbook"}
        </p>
        <p className="text-[13px] leading-6 text-p-ink-3">
          {fa
            ? "فقط چیزهایی که در پرتال نیست اضافه می شود و هیچ اطلاعات ثبت شده ای عوض نمی شود. هر وقت فایل جدیدتر شد، دوباره همین جا وارد کنید."
            : "Only what is missing is added, and nothing on file is changed. When the file is updated, load it here again."}
        </p>
      </div>

      <ul className="grid gap-1.5">
        {summary.map((e) => (
          <li key={e.slug} className="rounded-xl border border-p-line px-3 py-2">
            <span className="block text-sm font-semibold leading-6">{e.name}</span>
            <span className="block text-xs leading-5 text-p-ink-3">
              {[
                e.halls ? `${num(lang, e.halls)} ${fa ? "سالن" : e.halls > 1 ? "halls" : "hall"}` : null,
                e.booths ? `${num(lang, e.booths)} ${fa ? "غرفه" : "booths"}` : null,
                e.companies ? `${num(lang, e.companies)} ${fa ? "شرکت" : "companies"}` : null,
                e.invoices ? `${num(lang, e.invoices)} ${fa ? "فاکتور" : "invoices"}` : null,
                e.equipment ? `${num(lang, e.equipment)} ${fa ? "سفارش تجهیزات" : "equipment orders"}` : null,
              ]
                .filter(Boolean)
                .join(sep(lang))}
            </span>
          </li>
        ))}
      </ul>

      {book.unknown.length ? (
        <p className="rounded-xl bg-p-warn-soft px-3 py-2 text-[13px] leading-6 text-p-warn">
          {fa ? "این برگه ها جدید هستند و خوانده نمی شوند: " : "These sheets are new and are not read: "}
          {book.unknown.join(fa ? "، " : ", ")}
        </p>
      ) : null}

      {step === "unreadable" || step === "stopped" ? (
        <div role="alert" className="grid gap-2 rounded-xl bg-p-danger-soft px-3 py-2 text-sm leading-6 text-p-danger">
          <p>
            {step === "stopped"
              ? fa
                ? `بعد از ${num(lang, saved)} ردیف متوقف شد. آن ردیف ها ذخیره شده اند و با ادامه، فقط بقیه اضافه می شود.`
                : `It stopped after ${num(lang, saved)} rows. Those are saved, and going on adds only the rest.`
              : fa
                ? "اطلاعات فعلی پرتال خوانده نشد. اینترنت را بررسی کنید."
                : "The portal's current data couldn't be read. Check the connection."}
          </p>
          <Button size="sm" icon={<RotateCw className="size-4" />} onClick={again} className="justify-self-start">
            {fa ? "ادامه" : "Go on"}
          </Button>
        </div>
      ) : null}

      {step === "checking" ? (
        <p className="flex items-center gap-2 text-sm text-p-ink-3">
          <Loader2 className="size-4 animate-spin" />
          {fa ? "در حال مقایسه با اطلاعات پرتال…" : "Comparing with the portal…"}
        </p>
      ) : null}

      {step === "saving" ? (
        <div className="grid gap-2" role="status">
          <div className="h-2 overflow-hidden rounded-full bg-p-sunken">
            <div className="h-full rounded-full bg-p-brand transition-[width] duration-300" style={{ width: `${total ? Math.round((saved / total) * 100) : 0}%` }} />
          </div>
          <p className="text-[13px] text-p-ink-3">
            {fa ? `${num(lang, saved)} از ${num(lang, total)} ردیف ذخیره شد. این صفحه را باز نگه دارید.` : `${num(lang, saved)} of ${num(lang, total)} rows saved. Keep this page open.`}
          </p>
        </div>
      ) : null}

      {step === "ready" ? (
        !can.admin ? (
          <p className="rounded-xl bg-p-warn-soft px-3 py-2 text-sm text-p-warn">{fa ? "وارد کردن فایل کامل فقط با دسترسی مدیر سیستم ممکن است." : "Only an admin can load the full workbook."}</p>
        ) : total ? (
          <div className="grid gap-2">
            <p className="text-[13px] leading-6 text-p-ink-2">
              {fa ? "اضافه می شود: " : "To be added: "}
              {counts.map(([n, label]) => `${num(lang, n as number)} ${label}`).join(sep(lang))}
            </p>
            <Button tone="primary" size="lg" onClick={() => void save()}>
              {fa ? "ورود همه به پرتال" : "Load everything"}
            </Button>
          </div>
        ) : (
          <p className="rounded-xl bg-p-ok-soft px-3 py-2 text-sm text-p-ok">{fa ? "همه اطلاعات این فایل از قبل در پرتال هست." : "Everything in this file is already in the portal."}</p>
        )
      ) : null}
    </div>
  );
}
