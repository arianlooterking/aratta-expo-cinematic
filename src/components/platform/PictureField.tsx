"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import type { Lang } from "@/lib/lang";
import type { PictureChoice } from "@/lib/platform/pictures";
import { avatarPhoto, avatarPreset } from "@/lib/portal/avatar";
import { copyGooglePhoto, squarePhoto } from "@/lib/portal/image";
import { AVATAR_PRESETS, AvatarArt } from "../avatar-art";

const copy = {
  fa: {
    label: "تصویر شما",
    hint: "یکی را انتخاب کنید یا عکس خودتان را بگذارید. بعداً هم عوض می‌شود.",
    upload: "بارگذاری عکس",
    google: "عکس حساب گوگل من",
    preset: (n: number) => `تصویر ${n.toLocaleString("fa-IR")}`,
    unreadable: "این عکس باز نشد. یک عکس JPG یا PNG انتخاب کنید.",
    googleFailed: "عکس گوگل دریافت نشد. عکسی بارگذاری کنید یا یکی از تصویرها را بردارید.",
  },
  en: {
    label: "Your picture",
    hint: "Pick one or use your own photo. You can change it later.",
    upload: "Upload a photo",
    google: "Use my Google picture",
    preset: (n: number) => `Picture ${n}`,
    unreadable: "That photo couldn’t be opened. Choose a JPG or PNG.",
    googleFailed: "Google’s picture didn’t arrive. Upload a photo or pick one of these.",
  },
} as const;

const actionClass =
  "inline-flex h-10 items-center gap-2 rounded-xl border border-[#10211d]/15 bg-white px-3 text-sm font-semibold transition hover:bg-[#10211d]/5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198ba0]";

/** The picture step on the access request form: built-in ones, a photo, or the Google picture. */
export function PictureField({
  lang,
  value,
  onChange,
  googlePhoto,
  saved,
  disabled,
}: {
  lang: Lang;
  value: PictureChoice | null;
  onChange: (choice: PictureChoice) => void;
  googlePhoto?: string | null;
  /** What the request already holds, when it is being edited. */
  saved?: string | null;
  disabled: boolean;
}) {
  const t = copy[lang];
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photo = value ? (value.kind === "photo" ? value.preview : null) : avatarPhoto(saved);
  const preset = value ? (value.kind === "preset" ? value.preset : null) : saved?.startsWith("preset:") ? avatarPreset({ id: "", avatar_url: saved }) : null;

  async function take(work: Promise<File>, failure: string) {
    setBusy(true);
    setError(null);
    try {
      const file = await work;
      onChange({ kind: "photo", file, preview: URL.createObjectURL(file) });
    } catch {
      setError(failure);
    }
    setBusy(false);
  }

  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="text-sm font-semibold">{t.label}</legend>
      <div className="flex items-center gap-4">
        <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#10211d]/5 text-[#65726d] ring-1 ring-[#10211d]/10">
          {busy ? (
            <Loader2 aria-hidden className="size-6 animate-spin" />
          ) : photo ? (
            // A small picture from this device or our own storage.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="size-full object-cover" />
          ) : preset !== null ? (
            <AvatarArt preset={preset} className="size-full" />
          ) : (
            <Camera aria-hidden className="size-7" />
          )}
        </span>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={actionClass} disabled={busy} onClick={() => input.current?.click()}>
              <Camera aria-hidden className="size-4" />
              {t.upload}
            </button>
            {googlePhoto ? (
              <button type="button" className={actionClass} disabled={busy} onClick={() => void take(copyGooglePhoto(googlePhoto), t.googleFailed)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={googlePhoto} alt="" referrerPolicy="no-referrer" className="size-6 rounded-full bg-[#10211d]/10 object-cover" />
                {t.google}
              </button>
            ) : null}
          </div>
          <p className="text-xs leading-relaxed text-[#65726d]">{t.hint}</p>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void take(squarePhoto(file), t.unreadable);
        }}
      />
      <ul className="grid grid-cols-8 gap-1.5 sm:gap-2">
        {AVATAR_PRESETS.map((_, i) => (
          <li key={i}>
            <button
              type="button"
              aria-pressed={preset === i}
              aria-label={t.preset(i + 1)}
              onClick={() => {
                setError(null);
                onChange({ kind: "preset", preset: i });
              }}
              className={`block aspect-square w-full rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198ba0] ${preset === i ? "ring-2 ring-[#0e5d4c] ring-offset-2 ring-offset-[#fbfbf7]" : "hover:scale-105"}`}
            >
              <AvatarArt preset={i} className="size-full" />
            </button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
