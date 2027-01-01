"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "@/app/held-editions.css";
import type { SitePhoto } from "@/lib/site-news";

const digits = (value: number, fa: boolean) => (fa ? value.toLocaleString("fa-IR") : String(value));

/** The photos of a news post; each opens large, with the arrow keys and buttons to move between them. `rail` lays them in one row, for a scroller. */
export function PhotoGallery({ photos, lang, rail = false }: { photos: readonly SitePhoto[]; lang: "fa" | "en"; rail?: boolean }) {
  const fa = lang === "fa";
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement | null>(null);
  const isOpen = open !== null;
  const photo = open === null ? null : photos[open];

  useEffect(() => {
    if (!isOpen) return;
    const box = dialog.current;
    const back = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box?.showModal();
    return () => {
      box?.close();
      document.body.style.overflow = overflow;
      back?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  // Upright photos keep their shape; a mix of shapes is cropped to one.
  const upright = photos.every((p) => p.height > p.width);

  const move = (step: number) => setOpen((now) => (now === null ? null : (now + step + photos.length) % photos.length));

  return (
    <>
      <ul className={rail ? "media-rail__set" : "grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3"}>
        {photos.map((p, i) => (
          <li key={p.src} className="min-w-0">
            <button type="button" onClick={() => setOpen(i)} className="group block w-full text-start" aria-label={fa ? `بزرگ‌نمایی عکس: ${p.alt}` : `Enlarge the photo: ${p.alt}`}>
              <span className={`on-photo relative block overflow-hidden rounded-2xl border border-ink/12 ${rail ? "media-rail__photo" : upright ? "aspect-[4/5]" : "aspect-[3/2]"}`}>
                <Image src={p.src} alt="" fill unoptimized sizes="(min-width: 1024px) 18rem, 50vw" className="object-cover transition duration-500 group-hover:scale-[1.04]" />
              </span>
              <span className={`mt-2 block text-ink-60 ${rail ? "line-clamp-2 text-xs leading-6" : "text-xs leading-6 sm:text-sm"}`}>{p.alt}</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="held__viewer"
        dir={fa ? "rtl" : "ltr"}
        aria-label={photo?.alt}
        onCancel={(event) => {
          event.preventDefault();
          setOpen(null);
        }}
        onClick={(event) => event.target === event.currentTarget && setOpen(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(fa ? 1 : -1);
          if (event.key === "ArrowRight") move(fa ? -1 : 1);
        }}
      >
        {photo ? (
          <div>
            <div className="held__stage on-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={photo.src} src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
              <p className="min-w-0 flex-1 basis-60 leading-8 text-ink-80">
                {photo.alt}
                {photo.credit ? (
                  <span className="block text-xs text-ink-55">
                    {fa ? "عکس: " : "Photo: "}
                    {photo.credit.text}
                  </span>
                ) : null}
              </p>
              <span className="text-sm font-bold text-ink-55">
                {fa ? `${digits((open ?? 0) + 1, true)} از ${digits(photos.length, true)}` : `${(open ?? 0) + 1} of ${photos.length}`}
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={() => move(-1)} className="held__key" aria-label={fa ? "عکس قبلی" : "Previous photo"}>
                  {fa ? <ChevronRight size={20} aria-hidden="true" /> : <ChevronLeft size={20} aria-hidden="true" />}
                </button>
                <button type="button" onClick={() => move(1)} className="held__key" aria-label={fa ? "عکس بعدی" : "Next photo"}>
                  {fa ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}
                </button>
                <button type="button" autoFocus onClick={() => setOpen(null)} className="held__key" aria-label={fa ? "بستن" : "Close"}>
                  <X size={19} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
