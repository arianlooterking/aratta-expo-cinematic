"use client";

import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { drawPage, type Extras } from "@/lib/form-canvas";
import { PAGE, SLOTS, persianDigits, type FormValues } from "@/lib/registration-form";

type Props = { lang: "fa" | "en"; values: FormValues; extras: Extras; page: number; onPage: (page: number) => void; field: keyof FormValues | null };

/** The official page with the answers on it, redrawn a moment after each change. */
export function FormSheet({ lang, values, extras, page, field }: Omit<Props, "onPage">) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"waiting" | "ready" | "failed">("waiting");
  const drawn = useRef(false);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () => {
        if (!canvas.current) return;
        drawPage(canvas.current, page, values, extras, () => live).then(
          () => {
            drawn.current = true;
            if (live) setState("ready");
          },
          () => live && setState("failed"),
        );
      },
      drawn.current ? 90 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [values, extras, page]);

  const slot = field ? SLOTS[field] : undefined;
  const fa = lang === "fa";
  return (
    <div className="rf-sheet" data-state={state}>
      <canvas ref={canvas} width={PAGE.width} height={PAGE.height} role="img" aria-label={fa ? `صفحهٔ ${persianDigits(page)} فرم رسمی با پاسخ‌ها` : `Page ${page} of the official form with the answers`} />
      {slot && slot[0] === page ? (
        <span
          className="rf-mark"
          aria-hidden="true"
          style={{ left: `${((slot[1] - 6) / PAGE.width) * 100}%`, width: `${((slot[2] - slot[1] + 12) / PAGE.width) * 100}%`, top: `${((slot[3] - (slot[0] === 3 && slot[3] < 1300 ? 56 : 27)) / PAGE.height) * 100}%`, height: `${((slot[0] === 3 && slot[3] < 1300 ? 80 : 38) / PAGE.height) * 100}%` }}
        />
      ) : null}
      {state === "failed" ? <p className="rf-sheet__note">{fa ? "تصویر این صفحه نرسید. پاسخ‌ها سر جایشان است؛ کمی بعد دوباره باز کنید." : "This page's picture did not arrive. The answers are safe; open it again in a moment."}</p> : null}
    </div>
  );
}

function Pager({ lang, page, onPage }: Pick<Props, "lang" | "page" | "onPage">) {
  const fa = lang === "fa";
  const Previous = fa ? ChevronRight : ChevronLeft;
  const Next = fa ? ChevronLeft : ChevronRight;
  return (
    <div className="flex items-center gap-1">
      <button type="button" className="rf-round" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label={fa ? "صفحهٔ قبل" : "Previous page"}>
        <Previous size={18} />
      </button>
      <span className="min-w-24 text-center text-sm font-bold text-ink-82" aria-live="polite">
        {fa ? `صفحهٔ ${persianDigits(page)} از ${persianDigits(PAGE.count)}` : `Page ${page} of ${PAGE.count}`}
      </span>
      <button type="button" className="rf-round" onClick={() => onPage(page + 1)} disabled={page >= PAGE.count} aria-label={fa ? "صفحهٔ بعد" : "Next page"}>
        <Next size={18} />
      </button>
    </div>
  );
}

export function FormPreview({ dialog, ...props }: Props & { dialog: RefObject<HTMLDialogElement | null> }) {
  const { lang, page, onPage } = props;
  const fa = lang === "fa";
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const watch = new MutationObserver(() => setOpen(d.open));
    watch.observe(d, { attributes: true, attributeFilter: ["open"] });
    return () => watch.disconnect();
  }, [dialog]);
  return (
    <>
      <aside className="rf-side" aria-label={fa ? "پیش‌نمایش فرم" : "Form preview"}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <Pager lang={lang} page={page} onPage={onPage} />
          <button type="button" className="rf-round" onClick={() => dialog.current?.showModal()} aria-label={fa ? "بزرگ‌نمایی" : "Enlarge"}>
            <Maximize2 size={17} />
          </button>
        </div>
        <button type="button" className="block w-full cursor-zoom-in text-start" onClick={() => dialog.current?.showModal()} tabIndex={-1} aria-hidden="true">
          <FormSheet {...props} />
        </button>
      </aside>
      <dialog ref={dialog} className="rf-dialog" aria-label={fa ? "پیش‌نمایش فرم" : "Form preview"} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div className="rf-dialog__bar">
          <Pager lang={lang} page={page} onPage={onPage} />
          <button type="button" className="rf-round" onClick={() => dialog.current?.close()} aria-label={fa ? "بستن" : "Close"}>
            <X size={19} />
          </button>
        </div>
        <div className="rf-dialog__body">{open ? <FormSheet {...props} field={null} /> : null}</div>
      </dialog>
    </>
  );
}
