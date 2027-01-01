"use client";

import { Download, Expand, X } from "lucide-react";
import { useRef, type RefObject } from "react";
import "@/app/poster.css";
import type { PublicExhibition } from "@/lib/public-calendar";

/** `small` is a lighter copy whose file name ends in its width, such as "-420.webp". */
type Poster = NonNullable<PublicExhibition["poster"]> & { small?: string };

/** The web copies of a poster, or the file itself when it has none. */
export function posterFiles(poster: Poster) {
  const width = /-(\d+)\.webp$/.exec(poster.small ?? "")?.[1];
  if (width) return { small: poster.small!, large: poster.src, srcSet: `${poster.small} ${width}w, ${poster.src} ${poster.width}w` };
  const small = poster.web ? `${poster.web}-640.webp` : poster.src;
  const large = poster.web ? `${poster.web}-1240.webp` : poster.src;
  return { small, large, srcSet: poster.web ? `${small} 640w, ${large} 1240w` : undefined };
}

export const posterAlt = (name: string, fa: boolean) => (fa ? `پوستر رسمی ${name}` : `Official poster of the ${name} (in Persian)`);

/** The poster at full size, with its download. Opened by whoever holds the ref. */
export function PosterViewer({ viewer, poster, alt, lang }: { viewer: RefObject<HTMLDialogElement | null>; poster: Poster; alt: string; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const { large } = posterFiles(poster);
  return (
    <dialog ref={viewer} className="poster-view" aria-label={alt} onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
      <div className="poster-view__bar">
        <a href={poster.src} download className="poster-view__button">
          <Download size={17} aria-hidden="true" />
          {fa ? "دانلود پوستر" : "Download the poster"}
        </a>
        <button type="button" className="poster-view__button" onClick={() => viewer.current?.close()}>
          <X size={17} aria-hidden="true" />
          {fa ? "بستن" : "Close"}
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={large} alt={alt} width={1240} height={Math.round((1240 * poster.height) / poster.width)} loading="lazy" />
    </dialog>
  );
}

/** The whole official poster in a lit frame, on a soft copy of its own colours. `card` is the smaller one, where posters of different shapes stand in a row. */
export function PosterStage({ poster, name, lang, card = false }: { poster: Poster; name: string; lang: "fa" | "en"; card?: boolean }) {
  const fa = lang === "fa";
  const viewer = useRef<HTMLDialogElement>(null);
  const alt = posterAlt(name, fa);
  const { small, srcSet } = posterFiles(poster);
  return (
    <div className={`poster-stage on-photo ${card ? "poster-stage--card" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="poster-stage__glow" src={small} alt="" aria-hidden="true" width={640} height={905} loading="lazy" decoding="async" />
      <button type="button" className="poster-stage__open" onClick={() => viewer.current?.showModal()} aria-label={fa ? `بزرگ‌نمایی ${alt}` : `Enlarge: ${alt}`}>
        <span className="poster-stage__frame">
          <span className="poster-stage__print">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={small} srcSet={srcSet} sizes={card ? "17rem" : "(min-width: 1024px) 24rem, 78vw"} alt="" width={poster.width} height={poster.height} loading="lazy" decoding="async" />
          </span>
        </span>
        <span className="poster-stage__hint" aria-hidden="true">
          <Expand size={15} />
          {card ? null : fa ? "دیدن پوستر در اندازهٔ کامل" : "See the poster full size"}
        </span>
      </button>
      <PosterViewer viewer={viewer} poster={poster} alt={alt} lang={lang} />
    </div>
  );
}
