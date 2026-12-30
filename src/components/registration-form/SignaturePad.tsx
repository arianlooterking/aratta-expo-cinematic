"use client";

import { Eraser, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { readStamp, strokePath, type Stamp, type Strokes } from "@/lib/form-canvas";

/** A place to sign with a finger, a pen or the mouse. */
export function SignaturePad({ lang, value, onChange }: { lang: "fa" | "en"; value: Strokes; onChange: (value: Strokes) => void }) {
  const fa = lang === "fa";
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<Strokes | null>(null);

  const paint = (strokes: Strokes) => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const { clientWidth: w, clientHeight: h } = c;
    if (c.width !== Math.round(w * ratio)) {
      c.width = Math.round(w * ratio);
      c.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "rgb(18,58,143)";
    strokePath(ctx, strokes, 2.4);
  };
  useEffect(() => paint(value), [value]);

  const point = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const box = e.currentTarget.getBoundingClientRect();
    return [Math.round((e.clientX - box.left) * 10) / 10, Math.round((e.clientY - box.top) * 10) / 10];
  };
  const finish = () => {
    if (!drawing.current) return;
    onChange(drawing.current);
    drawing.current = null;
  };
  return (
    <div>
      <div className="relative">
        <canvas
          ref={canvas}
          className="rf-pad"
          role="img"
          aria-label={fa ? "جای امضا" : "Signature area"}
          onPointerDown={(e) => {
            if (e.button) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = [...value, [point(e)]];
            paint(drawing.current);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            drawing.current.at(-1)!.push(point(e));
            paint(drawing.current);
          }}
          onPointerUp={finish}
          onPointerCancel={finish}
        />
        {value.length === 0 ? <span className="rf-pad__hint">{fa ? "اینجا با انگشت، قلم یا ماوس امضا کنید" : "Sign here with a finger, a pen or the mouse"}</span> : null}
      </div>
      {value.length ? (
        <button type="button" onClick={() => onChange([])} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
          <Eraser size={16} />
          {fa ? "پاک کردن امضا" : "Clear the signature"}
        </button>
      ) : null}
    </div>
  );
}

/** A picture of the company stamp, put on the form's stamp places. */
export function StampPicker({ lang, value, onChange }: { lang: "fa" | "en"; value: Stamp | null; onChange: (value: Stamp | null) => void }) {
  const fa = lang === "fa";
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            onChange(await readStamp(file));
            setFailed(false);
          } catch {
            setFailed(true);
          }
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-ink/16 px-4 text-sm font-bold text-ink hover:border-ink/30">
          <ImagePlus size={18} />
          {value ? (fa ? "تغییر تصویر مهر" : "Change the stamp picture") : fa ? "افزودن تصویر مهر شرکت" : "Add a picture of the company stamp"}
        </button>
        {value ? (
          <button type="button" onClick={() => onChange(null)} className="inline-flex min-h-12 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
            <X size={16} />
            {fa ? "برداشتن مهر" : "Remove the stamp"}
          </button>
        ) : null}
      </div>
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
          {fa ? "این فایل باز نشد. یک عکس JPG یا PNG انتخاب کنید." : "That file could not be opened. Choose a JPG or PNG picture."}
        </p>
      ) : null}
    </div>
  );
}
