"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Recognition, StaffMember } from "@/lib/portal/types";
import { usePortal } from "../PortalProvider";
import { shortName } from "../people";
import { Button, Field, Sheet, Textarea } from "../ui";
import { RECOGNITION } from "./Medal";

/** A manager thanks a colleague, in a sentence that says for what. */
export function ThankSheet({ open, person, onClose }: { open: boolean; person: StaffMember; onClose: () => void }) {
  const { lang, home, toast } = usePortal();
  const fa = lang === "fa";
  const [kind, setKind] = useState<Recognition["kind"]>("thanks");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const name = shortName(person, lang);
  const save = async () => {
    setBusy(true);
    const res = await home.store.insert("recognitions", { id: crypto.randomUUID(), staff_id: person.id, given_by: home.user.id, kind, note: note.trim(), created_at: new Date().toISOString() });
    setBusy(false);
    if (!res.ok) return;
    setNote("");
    setKind("thanks");
    toast(fa ? `ثبت شد و ${name} خبردار شد` : `Saved, and ${name} was told`);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={fa ? `قدردانی از ${name}` : `Thank ${name}`}
      closeLabel={fa ? "بستن" : "Close"}
      footer={
        <>
          <Button tone="ghost" onClick={onClose}>{fa ? "انصراف" : "Cancel"}</Button>
          <Button tone="primary" disabled={busy || note.trim().length < 3} onClick={() => void save()}>{fa ? "ثبت قدردانی" : "Send thanks"}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={fa ? "برای چه" : "For what"}>
          {(Object.entries(RECOGNITION) as Array<[Recognition["kind"], { fa: string; en: string }]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={kind === key}
              onClick={() => setKind(key)}
              className={cn("h-10 rounded-full border px-4 text-sm font-medium", kind === key ? "border-p-gold bg-p-gold-soft text-p-gold" : "border-p-line text-p-ink-2 hover:border-p-line-strong")}
            >
              {label[lang]}
            </button>
          ))}
        </div>
        <Field label={fa ? "چه کار خوبی کرد؟" : "What did they do well?"} hint={fa ? "دقیق بنویسید. این جمله در کارنامه اش می ماند و فقط او و مدیران می بینند." : "Be specific. It stays in their record; only they and managers see it."}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} rows={4} placeholder={fa ? "مثلا: تحویل سالن را یک روز زودتر و بدون کسری تمام کرد." : "For example: finished the hall handover a day early with nothing missing."} />
        </Field>
      </div>
    </Sheet>
  );
}
