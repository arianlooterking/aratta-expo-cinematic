"use client";

import { Play } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import "@/app/films.css";
import type { SiteFilm } from "@/data/films";

function length(seconds: number, fa: boolean) {
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return fa ? text.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : text;
}

/**
 * Upright films side by side; phones swipe through them. Until one is tapped only its
 * picture is loaded, and starting one stops the other.
 */
export function Films({ films, lang }: { films: readonly SiteFilm[]; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const player = useRef<HTMLVideoElement | null>(null);

  const start = (src: string) => {
    // Phones only allow sound when playing starts within the tap itself.
    flushSync(() => {
      setFailed(null);
      setPlaying(src);
    });
    player.current?.focus({ preventScroll: true });
    player.current?.play().catch(() => {
      // The controls are there to start it by hand.
    });
  };

  return (
    <ul className="films">
      {films.map((film) => (
        <li key={film.src}>
          <div className="films__frame on-photo">
            {playing === film.src ? (
              <video
                ref={player}
                src={film.src}
                poster={film.poster}
                aria-label={film.title}
                controls
                playsInline
                preload="auto"
                onEnded={() => setPlaying(null)}
                onError={() => {
                  setPlaying(null);
                  setFailed(film.src);
                }}
              />
            ) : (
              <button type="button" onClick={() => start(film.src)} aria-label={fa ? `پخش فیلم: ${film.title}` : `Play the film: ${film.title}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={film.poster} alt="" width={540} height={960} loading="lazy" decoding="async" />
                <span className="films__play" aria-hidden="true">
                  <Play size={26} fill="currentColor" />
                </span>
                <span className="films__length" aria-hidden="true">
                  {length(film.seconds, fa)}
                </span>
              </button>
            )}
          </div>
          <p className="mt-3 font-black leading-7 text-ink">{film.title}</p>
          {failed === film.src ? (
            <p role="alert" className="text-sm leading-6 text-ink-66">
              {fa ? "فیلم باز نشد. اینترنت را بررسی کنید و دوباره بزنید." : "The film didn't open. Check your connection and tap again."}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
