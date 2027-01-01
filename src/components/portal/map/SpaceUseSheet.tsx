"use client";

import {
  CalendarDays,
  Check,
  Coffee,
  Cross,
  Gift,
  Handshake,
  HeartHandshake,
  Info,
  Landmark,
  Megaphone,
  MoonStar,
  Newspaper,
  Package,
  Presentation,
  ShieldCheck,
  Shapes,
  Star,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { MAX_SPACE_NAME, SPACE_USES, SPACE_USE_KEYS, spaceGroupLabel, spaceUse, writeSpaceUse, type SpaceGroup, type SpaceUseKey } from "@/lib/portal/space-use";
import type { Booth, Patch } from "@/lib/portal/types";
import { usePortal } from "../PortalProvider";
import { Button, Field, Input, Sheet } from "../ui";

export const SPACE_ICONS: Record<SpaceUseKey, LucideIcon> = {
  office: CalendarDays,
  reception: UserRoundCheck,
  info: Info,
  meeting: Handshake,
  talks: Presentation,
  press: Newspaper,
  catering: Coffee,
  prayer: MoonStar,
  firstaid: Cross,
  security: ShieldCheck,
  store: Package,
  other: Shapes,
  ngo: HeartHandshake,
  official: Landmark,
  media: Megaphone,
  sponsor: Star,
  guest: Gift,
};

const GROUPS: Array<{ group: SpaceGroup; hint: { fa: string; en: string } }> = [
  { group: "own", hint: { fa: "ستاد و بخش هایی که خودمان اداره می کنیم", en: "The office and sections we run ourselves" } },
  { group: "gift", hint: { fa: "به دیگران می دهیم و پولی نمی گیریم", en: "Given to others, and nobody pays" } },
];

/** Says what a space that isn't for sale is used for: one of our own sections, or a stand given free of charge. */
export function SpaceUseSheet({ booth, open, onClose, onUpdate }: { booth: Booth; open: boolean; onClose: () => void; onUpdate: (patch: Patch<"booths">) => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      closeLabel={fa ? "بستن" : "Close"}
      title={
        <span>
          {fa ? "فضای " : "What is space "}
          <bdi dir="ltr">{booth.code}</bdi>
          {fa ? " برای چیست؟" : " for?"}
        </span>
      }
    >
      <UseForm key={`${booth.id}${booth.zone ?? ""}`} booth={booth} onClose={onClose} onUpdate={onUpdate} />
    </Sheet>
  );
}

function UseForm({ booth, onClose, onUpdate }: { booth: Booth; onClose: () => void; onUpdate: (patch: Patch<"booths">) => void }) {
  const { lang, toast } = usePortal();
  const fa = lang === "fa";
  const now = spaceUse(booth);
  const [key, setKey] = useState<SpaceUseKey | null>(now?.key ?? null);
  const [name, setName] = useState(now?.name ?? "");
  const gift = key ? SPACE_USES[key].group === "gift" : false;
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!key) return;
        onUpdate({ status: "blocked", zone: writeSpaceUse(key, name) });
        toast(fa ? `فضای ${booth.code}: ${name.trim() || SPACE_USES[key].fa}` : `Space ${booth.code}: ${name.trim() || SPACE_USES[key].en}`);
        onClose();
      }}
    >
      {GROUPS.map(({ group, hint }) => (
        <section key={group} className="grid gap-2" data-tone={group}>
          <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold">
            <span className="flex items-center gap-2">
              <span className="swatch" />
              {spaceGroupLabel[group][lang]}
            </span>
            <span className="text-xs font-normal text-p-ink-3">{hint[lang]}</span>
          </h3>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={spaceGroupLabel[group][lang]}>
            {SPACE_USE_KEYS.filter((k) => SPACE_USES[k].group === group).map((k) => {
              const Icon = SPACE_ICONS[k];
              const on = key === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-tone={group}
                  onClick={() => setKey(k)}
                  className={cn(
                    "flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-2 text-start text-[13px] font-medium leading-5 transition-colors",
                    on ? "tone-pill border-transparent" : "border-p-line bg-p-surface text-p-ink-2 hover:border-p-line-strong",
                  )}
                >
                  {on ? <Check className="size-4 shrink-0" /> : <Icon className="size-4 shrink-0 opacity-70" />}
                  {SPACE_USES[k][lang]}
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <Field
        label={gift ? (fa ? "نام کسی که فضا را می گیرد" : "Who gets it") : fa ? "نام روی نقشه (اختیاری)" : "Name on the map (optional)"}
        hint={fa ? "همین نام روی نقشه نوشته می شود." : "This name is written on the map."}
      >
        <Input value={name} maxLength={MAX_SPACE_NAME} onChange={(e) => setName(e.target.value)} placeholder={gift ? (fa ? "مثلاً نام خیریه" : "For example the charity's name") : ""} />
      </Field>
      <Button type="submit" tone="primary" size="lg" className="w-full" disabled={!key}>
        {fa ? "ثبت روی نقشه" : "Save on the map"}
      </Button>
    </form>
  );
}
