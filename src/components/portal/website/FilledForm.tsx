"use client";

import { ChevronLeft, ChevronRight, Download, ExternalLink, LoaderCircle } from "lucide-react";
import { useState } from "react";
import "@/app/registration-form.css";
import { FormSheet } from "@/components/registration-form/FormPreview";
import { makePdf, type Extras } from "@/lib/form-canvas";
import { isNativeApp } from "@/lib/native/app";
import { num } from "@/lib/portal/format";
import { PAGE, type FormValues } from "@/lib/registration-form";
import { saveFile } from "../crm/shared";
import { usePortal } from "../PortalProvider";
import { Button } from "../ui";

// The signature and the stamp never leave the visitor's own browser.
const unsigned: Extras = { signature: [], stamp: null };

/** The registration form a company filled in on the website, on the official pages. */
export function FilledForm({ values, reference }: { values: FormValues; reference: string }) {
  const { lang, toast } = usePortal();
  const fa = lang === "fa";
  const [page, setPage] = useState(2);
  const [busy, setBusy] = useState<"open" | "save" | null>(null);
  const Previous = fa ? ChevronRight : ChevronLeft;
  const Next = fa ? ChevronLeft : ChevronRight;

  async function withPdf(kind: "open" | "save", deliver: (pdf: Blob) => void | Promise<void>) {
    if (busy) return;
    setBusy(kind);
    try {
      await deliver(await makePdf(values, unsigned, `${fa ? "فرم ثبت‌نام" : "Registration form"}, ${values.nameFa}`));
      return true;
    } catch {
      toast(fa ? "فایل ساخته نشد. دوباره بزنید." : "The file could not be made. Try again.", "error");
    } finally {
      setBusy(null);
    }
  }
  const open = () => {
    // Opened at once, so the browser does not take it for a pop-up.
    const tab = window.open("", "_blank");
    void withPdf("open", (pdf) => {
      const url = URL.createObjectURL(pdf);
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 600_000);
    }).then((ok) => (ok ? undefined : tab?.close()));
  };

  return (
    <section className="grid gap-3" aria-label={fa ? "فرم ثبت نام پرشده" : "The filled-in form"}>
      <div className="flex flex-wrap gap-2">
        <Button tone="primary" className="h-11 flex-1" disabled={Boolean(busy)} icon={busy === "save" ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />} onClick={() => void withPdf("save", (pdf) => saveFile(`registration-form-${reference}.pdf`, pdf))}>
          {fa ? "دریافت فرم پرشده (PDF)" : "Get the filled-in form (PDF)"}
        </Button>
        {isNativeApp() ? null : (
          <Button className="h-11 flex-1" disabled={Boolean(busy)} icon={busy === "open" ? <LoaderCircle className="size-4 animate-spin" /> : <ExternalLink className="size-4" />} onClick={open}>
            {fa ? "باز کردن برای چاپ" : "Open to print"}
          </Button>
        )}
      </div>
      <p className="text-[13px] leading-6 text-p-ink-3">
        {fa ? "همان هفت صفحه فرم رسمی با پاسخ های شرکت. امضا و مهر در آن نیست؛ نسخه مهر و امضاشده را شرکت جدا تحویل می دهد." : "The seven pages of the official form with the company's answers. It carries no signature or stamp; the company hands in the signed copy separately."}
      </p>
      <div className="flex items-center justify-center gap-2">
        <Button aria-label={fa ? "صفحه قبل" : "Previous page"} className="size-11 px-0" disabled={page <= 1} onClick={() => setPage(page - 1)} icon={<Previous className="size-4" />} />
        <span className="min-w-28 text-center text-sm font-medium" aria-live="polite">
          {fa ? `صفحه ${num(lang, page)} از ${num(lang, PAGE.count)}` : `Page ${page} of ${PAGE.count}`}
        </span>
        <Button aria-label={fa ? "صفحه بعد" : "Next page"} className="size-11 px-0" disabled={page >= PAGE.count} onClick={() => setPage(page + 1)} icon={<Next className="size-4" />} />
      </div>
      <FormSheet lang={lang} values={values} extras={unsigned} page={page} field={null} />
    </section>
  );
}
