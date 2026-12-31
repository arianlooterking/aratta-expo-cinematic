"use client";

import { Check, CircleAlert, Download, Loader2, Minus, RefreshCw, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { tableRows } from "@/lib/assistant/store-rows";
import type { Health } from "@/lib/platform/health";
import { isNativeApp } from "@/lib/native/app";
import { BACKUP_TAKEN_KEY, collectBackup, type BackupReport } from "@/lib/portal/backup";
import { num, relativeTime } from "@/lib/portal/format";
import { downloadBlob, PageHeader } from "../crm/shared";
import { usePersistentState, usePortal } from "../PortalProvider";
import { Button, Card, Empty } from "../ui";

export type SystemFacts = {
  version: string;
  health: Health;
  assistant: boolean;
  assistantBackup: boolean;
  outsideAgents: boolean;
  planReading: boolean;
  address: string | null;
};

const noop = () => () => {};
type State = "ok" | "off" | "down";
type Line = { key: string; state: State; name: string; text: string };

export function SystemCheck({ facts }: { facts: SystemFacts | null }) {
  const { lang, can, store, mode, toast } = usePortal();
  const fa = lang === "fa";
  const router = useRouter();
  const [checking, startCheck] = useTransition();
  const [saving, setSaving] = useState(false);
  const [report, setReport] = useState<BackupReport | null>(null);
  const [taken, setTaken] = usePersistentState<string>(BACKUP_TAKEN_KEY, "");
  const inApp = useSyncExternalStore(noop, isNativeApp, () => false);

  if (!facts || !can.admin)
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Card>
          <Empty icon={<ShieldCheck className="size-5" />} title={fa ? "این صفحه برای مدیر سامانه است" : "This page is for administrators"} />
        </Card>
      </div>
    );

  const groups = lines(facts, fa);
  const all = groups.flatMap((g) => g.lines);
  const down = all.filter((l) => l.state === "down").length;

  async function backup() {
    setSaving(true);
    try {
      const made = await collectBackup((t) => tableRows(store, t));
      setReport(made);
      if (!made.counts.length) return;
      const { strToU8, zipSync } = await import("fflate");
      const zip = zipSync(Object.fromEntries(Object.entries(made.files).map(([name, text]) => [name, strToU8(text)])));
      downloadBlob(`aratta-backup-${new Date().toISOString().slice(0, 10)}.zip`, new Blob([zip as BlobPart], { type: "application/zip" }));
      // A copy with a part missing doesn't count as this week's backup.
      if (!made.missing.length) setTaken(new Date().toISOString());
    } catch {
      toast(fa ? "فایل ساخته نشد. دوباره امتحان کنید." : "The file wasn't made. Try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  const rows = report?.counts.reduce((n, [, c]) => n + c, 0) ?? 0;
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6 lg:py-7" data-system={down ? "down" : "ok"}>
      <PageHeader
        eyebrow={fa ? "تیم و سازمان" : "Team and setup"}
        title={fa ? "وضعیت سامانه" : "System check"}
        hint={
          mode === "demo"
            ? fa
              ? "این نسخه نمونه است و پایگاه داده ندارد."
              : "This is the demo. It has no database."
            : down
              ? fa
                ? `${num(lang, down)} بخش پاسخ نمی دهد.`
                : `${down} ${down === 1 ? "part isn't" : "parts aren't"} answering.`
              : fa
                ? "پایگاه داده و ورود پاسخ می دهند."
                : "The database and sign-in are answering."
        }
        actions={
          <Button icon={<RefreshCw className={checking ? "size-4 animate-spin" : "size-4"} />} disabled={checking} onClick={() => startCheck(() => router.refresh())}>
            {fa ? "بررسی دوباره" : "Check again"}
          </Button>
        }
      />

      {groups.map((g) => (
        <Card key={g.title} className="overflow-hidden">
          <h2 className="border-b border-p-line px-4 py-3 text-[15px] font-semibold">{g.title}</h2>
          <ul className="divide-y divide-p-line">
            {g.lines.map((l) => (
              <li key={l.key} className="flex gap-3 px-4 py-3" data-check={l.key} data-state={l.state}>
                <span className="grid size-6 shrink-0 place-items-center">
                  {l.state === "ok" ? (
                    <Check className="size-5 text-p-ok" aria-label={fa ? "وصل" : "Working"} />
                  ) : l.state === "down" ? (
                    <CircleAlert className="size-5 text-p-danger" aria-label={fa ? "بی پاسخ" : "Not answering"} />
                  ) : (
                    <Minus className="size-4 text-p-ink-3" aria-label={fa ? "خاموش" : "Off"} />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{l.name}</p>
                  <p className="mt-0.5 text-[13px] leading-6 text-p-ink-2 [overflow-wrap:anywhere]">{l.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}

      <Card className="scroll-mt-20 p-4" id="backup">
        <h2 className="text-[15px] font-semibold">{fa ? "نسخه پشتیبان" : "Backup copy"}</h2>
        <p className="mt-1 text-[13px] leading-6 text-p-ink-2">
          {fa
            ? "شرکت ها، فروش، غرفه ها، مالی، انبار، کارها و خبرهای سایت در یک فایل، قابل باز شدن در اکسل. گفتگوها، رمزها و عکس ها در آن نیستند. اطلاعات مشتریان در این فایل است، پس جای امنی نگهش دارید. هفته ای یک بار و پیش از هر تغییر بزرگ بگیرید."
            : "Companies, sales, booths, finance, stock, tasks and website news in one file that opens in Excel. Chats, passwords and pictures are not in it. It holds customer details, so keep it somewhere safe. Take one every week and before any big change."}
        </p>
        <Button className="mt-3" tone="primary" disabled={saving || inApp} onClick={() => void backup()} icon={saving ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}>
          {fa ? "دریافت نسخه پشتیبان" : "Download a backup"}
        </Button>
        {taken && !report ? <p className="mt-2 text-[13px] text-p-ink-3">{fa ? "آخرین نسخه از این رایانه:" : "Last one from this computer:"} {relativeTime(lang, taken)}</p> : null}
        {inApp ? <p className="mt-2 text-[13px] text-p-ink-3">{fa ? "این فایل را از مرورگر رایانه بگیرید." : "Download it from a browser on a computer."}</p> : null}
        {report ? (
          <p role="status" className={report.missing.length ? "mt-3 text-[13px] text-p-danger" : "mt-3 text-[13px] text-p-ink-2"}>
            {fa ? `${num(lang, rows)} ردیف از ${num(lang, report.counts.length)} بخش.` : `${rows} rows from ${report.counts.length} parts.`}
            {report.missing.length ? ` ${fa ? "این بخش ها خوانده نشد:" : "These parts couldn't be read:"} ${report.missing.join(", ")}` : ""}
          </p>
        ) : null}
      </Card>
      <p className="text-xs text-p-ink-3">
        {fa ? "نسخه" : "Version"} <span dir="ltr">{facts.version.slice(0, 12)}</span>
      </p>
    </div>
  );
}

function lines(f: SystemFacts, fa: boolean): Array<{ title: string; lines: Line[] }> {
  const { database, signIn, parts, phoneAlerts } = f.health;
  const line = (key: string, state: State, faName: string, enName: string, faText: string, enText: string): Line => ({ key, state, name: fa ? faName : enName, text: fa ? faText : enText });
  const unknown = ["پاسخی نرسید.", "No answer came back."] as const;
  /** A part that comes with the database update. */
  const part = (key: string, has: boolean | null, faName: string, enName: string, faOk: string, enOk: string): Line =>
    has === null
      ? line(key, database ? "down" : "off", faName, enName, ...unknown)
      : has
        ? line(key, "ok", faName, enName, faOk, enOk)
        : line(key, "off", faName, enName, "با به روزرسانی پایگاه داده فعال می شود. فایل آن را در Supabase، بخش SQL Editor اجرا کنید.", "Comes with the database update. Run its file in Supabase, SQL Editor.");
  const google = (on: boolean, faName: string, enName: string, key: string) =>
    line(key, on ? "ok" : "off", faName, enName, on ? "دکمه اش در صفحه ورود دیده می شود." : "در Supabase خاموش است: Authentication، بخش Providers.", on ? "Turned on in Supabase." : "Off in Supabase: Authentication, Providers.");

  const out: Array<{ title: string; lines: Line[] }> = [];
  if (database)
    out.push({
      title: fa ? "پایگاه داده و ورود" : "Database and sign-in",
      lines: [
        database.answers
          ? line("database", "ok", "پایگاه داده", "Database", `در ${num("fa", database.ms ?? 0)} میلی ثانیه پاسخ داد.`, `Answered in ${database.ms ?? 0} ms.`)
          : line("database", "down", "پایگاه داده", "Database", "پاسخ نمی دهد. اگر اینترنت بین الملل وصل است، در Supabase ببینید پروژه متوقف نشده باشد.", "Not answering. If the international internet works, check in Supabase that the project isn't paused."),
        ...(signIn
          ? [
              line("email", signIn.email ? "ok" : "off", "ورود با ایمیل و رمز", "Email and password", signIn.email ? "روشن است." : "در Supabase خاموش است.", signIn.email ? "On." : "Off in Supabase."),
              google(signIn.google, "ورود با گوگل", "Google sign-in", "google"),
              google(signIn.apple, "ورود با اپل", "Apple sign-in", "apple"),
            ]
          : [line("sign-in", "down", "سرویس ورود", "Sign-in service", ...unknown)]),
        part("access", parts.accessRequests, "درخواست دسترسی همکاران", "Access requests from colleagues", "وصل است. مدیر در صفحه همکاران تایید می کند.", "Connected. An administrator approves them on the Team page."),
        part("pictures", parts.pictures, "تصویر کارکنان و اعلان درخواست تازه", "Profile pictures and new request alerts", "بارگذاری عکس کار می کند و مدیران از هر درخواست باخبر می شوند.", "Photos can be uploaded, and administrators hear about every request."),
      ],
    });
  out.push({
    title: fa ? "سایت عمومی" : "Public website",
    lines: [
      line("address", f.address ? "ok" : "off", "نشانی سایت", "Website address", f.address ?? "هنوز تنظیم نشده است.", f.address ?? "Not set yet."),
      ...(database
        ? [
            part("requests", parts.websiteRequests, "درخواست های بازدیدکنندگان", "Requests from visitors", "مستقیم به پورتال می رسند.", "They arrive in the portal."),
            part("news", parts.websiteNews, "خبرهای سایت", "Website news", "از پورتال منتشر می شوند.", "Published from the portal."),
          ]
        : []),
    ],
  });
  out.push({
    title: fa ? "سرویس های جانبی" : "Extra services",
    lines: [
      f.assistant
        ? line("assistant", "ok", "دستیار هوشمند", "AI assistant", f.assistantBackup ? "سرویس اصلی و پشتیبان تنظیم شده اند." : "تنظیم شده است. سرویس پشتیبان ندارد.", f.assistantBackup ? "Set up, with a second service." : "Set up, without a second service.")
        : line("assistant", "off", "دستیار هوشمند", "AI assistant", "سرویس هوش مصنوعی انتخاب و تنظیم نشده است. راهنما: docs/assistant.md", "No AI service is set up. Guide: docs/assistant.md"),
      ...(database
        ? [
            phoneAlerts
              ? line("push", "ok", "هشدار روی گوشی", "Alerts on phones", "فرستنده نصب است.", "The sender is installed.")
              : line("push", "off", "هشدار روی گوشی", "Alerts on phones", "فرستنده نصب نیست. اعلان ها داخل پورتال می رسند. راهنما: docs/mobile-apps.md", "The sender isn't installed. Alerts still arrive inside the portal. Guide: docs/mobile-apps.md"),
          ]
        : []),
      line("agents", f.outsideAgents ? "ok" : "off", "دستیارهای بیرونی", "Outside AI agents", f.outsideAgents ? "کلید سرور تنظیم شده است." : "کلید سرور تنظیم نشده است. راهنما: docs/ai-agents.md", f.outsideAgents ? "The server key is set." : "The server key isn't set. Guide: docs/ai-agents.md"),
      line("plans", f.planReading ? "ok" : "off", "خواندن خودکار نقشه سالن", "Automatic hall plan reading", f.planReading ? "کلید تنظیم شده است." : "تنظیم نشده است. سالن ها دستی وارد می شوند.", f.planReading ? "The key is set." : "Not set. Halls are added by hand."),
    ],
  });
  return out;
}
