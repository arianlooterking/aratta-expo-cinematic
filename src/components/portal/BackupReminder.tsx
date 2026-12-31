"use client";

import { DatabaseBackup, X } from "lucide-react";
import Link from "next/link";
import { BACKUP_LATER_KEY, BACKUP_TAKEN_KEY, backupDue } from "@/lib/portal/backup";
import { relativeTime } from "@/lib/portal/format";
import { useExhibition } from "./ExhibitionProvider";
import { useNow, usePersistentState, usePortal } from "./PortalProvider";
import { IconButton } from "./ui";

/**
 * Once a week, for administrators at a computer: the database plan keeps no
 * backups of its own, so the copy they download is the only one.
 */
export function BackupReminder() {
  const { lang, can, mode } = usePortal();
  const x = useExhibition();
  const now = useNow();
  const [taken] = usePersistentState<string>(BACKUP_TAKEN_KEY, "");
  const [later, setLater] = usePersistentState<string>(BACKUP_LATER_KEY, "");
  const fa = lang === "fa";
  if (mode !== "live" || !can.admin || !x.companies.length || !backupDue(taken, later, now)) return null;
  return (
    <div className="hidden items-center gap-3 rounded-2xl border border-p-line bg-p-surface px-4 py-3 lg:flex" data-backup-reminder>
      <DatabaseBackup className="size-5 shrink-0 text-p-brand" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-semibold">{fa ? "نسخه پشتیبان این هفته را بگیرید." : "Take this week's backup."}</span>{" "}
        <span className="text-p-ink-3">
          {taken
            ? fa
              ? `آخرین نسخه از این رایانه: ${relativeTime(lang, taken, new Date(now))}`
              : `Last one from this computer: ${relativeTime(lang, taken, new Date(now))}`
            : fa
              ? "هنوز از این رایانه نسخه ای گرفته نشده."
              : "None has been taken from this computer yet."}
        </span>
      </p>
      <Link href={`/${lang}/staff/system#backup`} className="shrink-0 text-sm font-semibold text-p-brand hover:underline">
        {fa ? "دریافت نسخه پشتیبان" : "Download a backup"}
      </Link>
      <IconButton label={fa ? "هفته بعد یادآوری کن" : "Remind me next week"} onClick={() => setLater(new Date(now).toISOString())}>
        <X className="size-4" />
      </IconButton>
    </div>
  );
}
