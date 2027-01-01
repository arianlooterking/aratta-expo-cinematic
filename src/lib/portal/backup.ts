// A copy of the portal's records as one zip: every table as JSON (exact) and
// as CSV (opens in Excel). Made in the admin's browser with their own rights.
import type { AnyRow } from "./store.ts";
import type { PortalTable } from "./types";

/** Everything the office would need to carry on. Chats, passwords and pictures are not records. */
export const BACKUP_TABLES = [
  "exhibitions",
  "halls",
  "hall_features",
  "booths",
  "companies",
  "contacts",
  "deals",
  "activities",
  "invoices",
  "invoice_lines",
  "payments",
  "expenses",
  "inventory_items",
  "equipment_orders",
  "tasks",
  "task_comments",
  "problems",
  "staff_members",
  "teams",
  "website_inquiries",
  "website_posts",
  "website_content",
  "website_content_versions",
  "website_media",
  "learning_progress",
  "recognitions",
] as const satisfies readonly PortalTable[];

/** Tables added after launch: until the database has them, a copy without them is still whole. */
const ADDED_LATER = new Set<PortalTable>(["expenses", "learning_progress", "recognitions", "website_content", "website_content_versions", "website_media"]);

/** Excel runs a cell that starts like a formula, and visitors write into some of these. */
function cell(value: unknown) {
  if (value === null || value === undefined) return "";
  let text = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !/^[+-][\d\s().-]*$/.test(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: readonly AnyRow[]) {
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return `\ufeff${[columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n")}\r\n`;
}

export type BackupReport = { files: Record<string, string>; counts: Array<[PortalTable, number]>; missing: PortalTable[] };

export async function collectBackup(read: (table: PortalTable) => Promise<readonly AnyRow[]>, now = new Date()): Promise<BackupReport> {
  const files: Record<string, string> = {};
  const counts: BackupReport["counts"] = [];
  const missing: PortalTable[] = [];
  const got = await Promise.all(BACKUP_TABLES.map(async (t) => [t, await read(t).catch(() => null)] as const));
  for (const [table, rows] of got) {
    if (!rows) {
      if (!ADDED_LATER.has(table)) missing.push(table);
      continue;
    }
    counts.push([table, rows.length]);
    files[`json/${table}.json`] = JSON.stringify(rows, null, 1);
    if (rows.length) files[`csv/${table}.csv`] = toCsv(rows);
  }
  files["about.json"] = JSON.stringify({ made_at: now.toISOString(), rows: Object.fromEntries(counts), could_not_be_read: missing, not_included: ["chat", "notifications", "passwords", "pictures", "change history"] }, null, 1);
  return { files, counts, missing };
}

/** Where a computer remembers when it last saved a backup, and when it was told "next week". */
export const BACKUP_TAKEN_KEY = "aratta.portal.backup.taken";
export const BACKUP_LATER_KEY = "aratta.portal.backup.later";
const WEEK = 7 * 86_400_000;

/** A backup is due a week after the last one from this computer, and a week after "next week". */
export function backupDue(taken: string, later: string, now: number) {
  const last = Math.max(Date.parse(taken) || 0, Date.parse(later) || 0);
  return now > 0 && now - last >= WEEK;
}
