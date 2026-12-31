"use client";

import { Camera, Check, Loader2, UserRoundPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { avatarLetter, avatarPhoto, avatarPreset } from "@/lib/portal/avatar";
import { DEMO_STAFF_ID } from "@/lib/portal/demo-seed";
import { copyGooglePhoto, squarePhoto } from "@/lib/portal/image";
import type { StaffMember } from "@/lib/portal/types";
import { AVATAR_PRESETS, AvatarArt } from "../avatar-art";
import { useExhibition } from "./ExhibitionProvider";
import { usePortal } from "./PortalProvider";
import { Button, Sheet } from "./ui";

/* --------------------------------------------------------------- Avatars */

type Person = Pick<StaffMember, "id" | "display_name" | "email" | "avatar_url"> | null | undefined;

export function personName(p: Person, lang: "fa" | "en") {
  if (!p) return lang === "fa" ? "همکار سابق" : "Former colleague";
  if (p.id === DEMO_STAFF_ID && lang === "en") return "You (demo owner)";
  return p.display_name ?? p.email;
}

/** A name that fits a small label: someone who hasn't signed in yet shows the start of their email. */
export function shortName(p: Person, lang: "fa" | "en") {
  if (!p || p.display_name || p.id === DEMO_STAFF_ID) return personName(p, lang);
  return p.email.split("@")[0];
}

/** A staff member as a round picture: their photo, the illustration they chose, or the first letter of their name. */
export function StaffAvatar({ staff, size = 24, className, ring }: { staff: Person; size?: number; className?: string; ring?: boolean }) {
  const { lang } = usePortal();
  const photo = avatarPhoto(staff?.avatar_url);
  const preset = avatarPreset(staff?.avatar_url);
  return (
    <span
      className={cn("inline-grid shrink-0 overflow-hidden rounded-full bg-p-sunken align-middle", ring && "ring-2 ring-p-surface", className)}
      style={{ width: size, height: size }}
      title={personName(staff, lang)}
      role="img"
      aria-label={personName(staff, lang)}
    >
      {!staff ? (
        <svg viewBox="0 0 64 64" aria-hidden>
          <circle cx="32" cy="32" r="32" fill="currentColor" opacity=".12" />
          <circle cx="32" cy="27" r="11" fill="currentColor" opacity=".25" />
          <path d="M11 60c2-11 10-17 21-17s19 6 21 17z" fill="currentColor" opacity=".25" />
        </svg>
      ) : photo ? (
        // Uploaded photos are small and come from our own storage.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : preset !== null ? (
        <AvatarArt preset={preset} className="size-full" />
      ) : (
        <Letter person={staff} size={size} />
      )}
    </span>
  );
}

function Letter({ person, size }: { person: NonNullable<Person>; size: number }) {
  const { letter, hue } = avatarLetter(person);
  return (
    <span aria-hidden className="grid size-full place-items-center font-bold leading-none" style={{ background: `hsl(${hue} 42% 88%)`, color: `hsl(${hue} 48% 26%)`, fontSize: Math.round(size * 0.46) }}>
      {letter}
    </span>
  );
}

/** Several people as overlapping circles, with a +N for the rest. */
export function AvatarStack({ ids, size = 24, max = 3, className }: { ids: readonly string[]; size?: number; max?: number; className?: string }) {
  const { lang } = usePortal();
  const x = useExhibition();
  const shown = ids.slice(0, max);
  const rest = ids.length - shown.length;
  return (
    <span className={cn("inline-flex items-center", className)} title={ids.map((id) => personName(x.staffById.get(id), lang)).join("، ")}>
      {shown.map((id, i) => (
        <StaffAvatar key={id} staff={x.staffById.get(id)} size={size} ring className={i ? "-ms-1.5" : undefined} />
      ))}
      {rest > 0 ? (
        <span className="-ms-1.5 grid shrink-0 place-items-center rounded-full bg-p-sunken text-[10px] font-bold text-p-ink-2 ring-2 ring-p-surface" style={{ width: size, height: size }}>
          +{rest}
        </span>
      ) : null}
    </span>
  );
}

/** Names next to their faces, for "who delivered" and "managed by" lines. */
export function PeopleLine({ ids, empty, size = 22 }: { ids: readonly string[]; empty?: string; size?: number }) {
  const { lang } = usePortal();
  const x = useExhibition();
  if (!ids.length) return <span className="text-xs text-p-ink-3">{empty ?? "—"}</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <AvatarStack ids={ids} size={size} />
      <span className="min-w-0 truncate text-xs font-medium text-p-ink-2">{ids.map((id) => personName(x.staffById.get(id), lang)).join("، ")}</span>
    </span>
  );
}

/* ---------------------------------------------------------------- Picker */

/**
 * Choose one or more colleagues. The order they are ticked in is kept: the first is the lead.
 * Opens as a dialog on desktop and a bottom sheet on phones.
 */
export function PeoplePicker({
  open,
  onClose,
  value,
  onSave,
  title,
  hint,
  saveLabel,
  extra,
  requireOne,
}: {
  open: boolean;
  onClose: () => void;
  value: readonly string[];
  onSave: (ids: string[]) => void;
  title: string;
  hint?: string;
  saveLabel?: string;
  /** Shown under the list, for example a time field. */
  extra?: React.ReactNode;
  /** A record that must name somebody: saving needs at least one person. */
  requireOne?: boolean;
}) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={open} onClose={onClose} closeLabel={fa ? "بستن" : "Close"} title={title}>
      {open ? <PickerBody value={value} onSave={onSave} onClose={onClose} hint={hint} saveLabel={saveLabel} extra={extra} requireOne={requireOne} /> : null}
    </Sheet>
  );
}

function PickerBody({
  value,
  onSave,
  onClose,
  hint,
  saveLabel,
  extra,
  requireOne,
}: {
  value: readonly string[];
  onSave: (ids: string[]) => void;
  onClose: () => void;
  hint?: string;
  saveLabel?: string;
  extra?: React.ReactNode;
  requireOne?: boolean;
}) {
  const { lang, user } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const [picked, setPicked] = useState<string[]>([...value]);
  const people = x.staff
    .filter((s) => s.status !== "suspended" || picked.includes(s.id))
    .sort((a, b) => (a.id === user.id ? -1 : b.id === user.id ? 1 : personName(a, lang).localeCompare(personName(b, lang), "fa")));
  const toggle = (id: string) => setPicked((list) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id]));
  return (
    <div className="grid gap-3">
      {hint ? <p className="text-sm text-p-ink-3">{hint}</p> : null}
      <ul className="grid max-h-[50dvh] gap-1 overflow-y-auto">
        {people.map((s) => {
          const on = picked.includes(s.id);
          const order = picked.indexOf(s.id);
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => toggle(s.id)}
                aria-pressed={on}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition-colors",
                  on ? "border-p-brand bg-p-brand-soft/50" : "border-transparent hover:bg-p-sunken",
                )}
              >
                <StaffAvatar staff={s} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {personName(s, lang)}
                    {s.id === user.id && s.id !== DEMO_STAFF_ID ? <span className="ms-1 text-xs font-normal text-p-ink-3">{fa ? "(خودم)" : "(me)"}</span> : null}
                  </span>
                  {s.job_title ? <span className="block truncate text-xs text-p-ink-3">{s.job_title}</span> : null}
                </span>
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 text-[11px] font-bold", on ? "border-p-brand bg-p-brand text-p-brand-ink" : "border-p-line-strong")}>
                  {on ? picked.length > 1 ? (order + 1).toLocaleString(fa ? "fa-IR" : "en-US") : <Check className="size-3.5" /> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {extra}
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setPicked([])} className="text-xs text-p-ink-3 hover:text-p-danger" disabled={!picked.length}>
          {fa ? "پاک کردن همه" : "Clear all"}
        </button>
        <div className="flex gap-2">
          <Button tone="ghost" onClick={onClose}>
            {fa ? "انصراف" : "Cancel"}
          </Button>
          <Button
            tone="primary"
            icon={<UserRoundPlus className="size-4" />}
            disabled={requireOne && !picked.length}
            onClick={() => {
              onSave(picked);
              onClose();
            }}
          >
            {saveLabel ?? (fa ? "ذخیره" : "Save")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Tap the faces of the colleagues who get something: the quick way inside a form. */
export function PeopleChips({ people, value, onChange }: { people: readonly StaffMember[]; value: readonly string[]; onChange: (ids: string[]) => void }) {
  const { lang, user } = usePortal();
  const fa = lang === "fa";
  const sorted = [...people].sort((a, b) => (a.id === user.id ? -1 : b.id === user.id ? 1 : shortName(a, lang).localeCompare(shortName(b, lang), "fa")));
  return (
    <div className="thin-scroll flex max-h-64 flex-wrap gap-1.5 overflow-y-auto" role="group">
      {sorted.map((s) => {
        const on = value.includes(s.id);
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            title={s.job_title ? `${personName(s, lang)} · ${s.job_title}` : personName(s, lang)}
            onClick={() => onChange(on ? value.filter((id) => id !== s.id) : [...value, s.id])}
            className={cn(
              "inline-flex h-10 max-w-full items-center gap-2 rounded-full border ps-1 pe-3 text-[13px] font-medium transition-colors",
              on ? "border-p-brand bg-p-brand text-p-brand-ink" : "border-p-line bg-p-surface text-p-ink-2 hover:border-p-line-strong",
            )}
          >
            <StaffAvatar staff={s} size={30} />
            <bdi className="truncate">{s.id === user.id ? (fa ? "خودم" : "Me") : shortName(s, lang)}</bdi>
            {on ? <Check className="size-3.5 shrink-0" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------- Avatar chooser */

/** The profile picture chooser: a photo, the Google picture, or one of the built-in set. */
export function AvatarChooser({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, user, store, toast } = usePortal();
  const x = useExhibition();
  const fa = lang === "fa";
  const me = x.staffById.get(user.id) ?? null;
  const photo = avatarPhoto(me?.avatar_url);
  const current = me && !photo ? avatarPreset(me.avatar_url) : null;
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void store.myGooglePhoto().then((url) => alive && setGoogle(url));
    return () => {
      alive = false;
    };
  }, [open, store]);

  async function take(work: Promise<File>, failure: string) {
    setBusy(true);
    const file = await work.catch(() => null);
    const res = file ? await store.uploadMyPhoto(user.id, file) : null;
    setBusy(false);
    if (res?.ok) toast(fa ? "تصویر شما عوض شد" : "Picture updated");
    else toast(res ? (fa ? "عکس بارگذاری نشد. دوباره تلاش کنید." : "The photo didn't upload. Try again.") : failure, "error");
  }

  return (
    <Sheet open={open} onClose={onClose} closeLabel={fa ? "بستن" : "Close"} title={fa ? "تصویر شما" : "Your picture"}>
      <div className="grid gap-5">
        <div className="flex items-center gap-4">
          <span className="relative shrink-0">
            <StaffAvatar staff={me} size={88} />
            {busy ? (
              <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white">
                <Loader2 className="size-6 animate-spin" aria-hidden />
              </span>
            ) : null}
          </span>
          <div className="min-w-0 space-y-2">
            <p className="text-sm text-p-ink-3">{fa ? "همکاران شما را با این تصویر روی غرفه ها، کارها و تحویل ها می بینند." : "Colleagues see it on booths, tasks and handovers."}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" tone="primary" icon={<Camera className="size-4" />} disabled={busy} onClick={() => input.current?.click()}>
                {fa ? "بارگذاری عکس" : "Upload a photo"}
              </Button>
              {google ? (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => void take(copyGooglePhoto(google), fa ? "عکس گوگل دریافت نشد." : "Google's picture didn't arrive.")}
                  // eslint-disable-next-line @next/next/no-img-element
                  icon={<img src={google} alt="" referrerPolicy="no-referrer" className="size-5 rounded-full object-cover" />}
                >
                  {fa ? "عکس حساب گوگل من" : "My Google picture"}
                </Button>
              ) : null}
            </div>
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
            if (file) void take(squarePhoto(file), fa ? "این عکس باز نشد. یک عکس JPG یا PNG انتخاب کنید." : "That photo couldn't be opened. Choose a JPG or PNG.");
          }}
        />
        <div className="grid gap-3">
          <p className="text-xs font-medium text-p-ink-3">{fa ? "یا یکی از این ها" : "Or one of these"}</p>
          <ul className="grid grid-cols-4 gap-3 sm:grid-cols-8">
            {AVATAR_PRESETS.map((_, i) => (
              <li key={i}>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={current === i && Boolean(me?.avatar_url)}
                  aria-label={fa ? `تصویر ${i + 1}` : `Picture ${i + 1}`}
                  onClick={async () => {
                    const res = await store.setMyAvatar(user.id, `preset:${i}`);
                    if (res.ok) toast(fa ? "تصویر شما عوض شد" : "Picture updated");
                  }}
                  className={cn("block aspect-square w-full rounded-full p-0.5 transition", current === i ? "ring-2 ring-p-brand ring-offset-2 ring-offset-p-surface" : "hover:scale-105")}
                >
                  <AvatarArt preset={i} className="size-full" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Sheet>
  );
}
