"use client";

import { Check, Copy, Crown, ShieldCheck, ShieldHalf, UserRound, Eye } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { departmentLabels, roleLabels, staffStatusLabels } from "@/lib/platform/labels";
import { pick } from "@/lib/portal/format";
import { isGoogleMail } from "@/lib/portal/team";
import type { Department, StaffMember, StaffRole, Team } from "@/lib/portal/types";
import { usePortal } from "../PortalProvider";
import { Button, Pill } from "../ui";

export const roleIcon: Record<StaffRole, typeof Crown> = {
  owner: Crown,
  admin: ShieldCheck,
  manager: ShieldHalf,
  member: UserRound,
  viewer: Eye,
};

const roleTone: Record<StaffRole, "gold" | "violet" | "info" | "brand" | "neutral"> = {
  owner: "gold",
  admin: "violet",
  manager: "info",
  member: "brand",
  viewer: "neutral",
};

export function RolePill({ role, className }: { role: StaffRole; className?: string }) {
  const { lang } = usePortal();
  const Icon = roleIcon[role];
  return (
    <Pill tone={roleTone[role]} className={className}>
      <Icon className="size-3.5" aria-hidden />
      {roleLabels[role][lang]}
    </Pill>
  );
}

export function StatusPill({ status }: { status: StaffMember["status"] }) {
  const { lang } = usePortal();
  const tone = status === "active" ? "ok" : status === "invited" ? "warn" : "danger";
  return (
    <Pill tone={tone}>
      <span className={cn("size-1.5 rounded-full", status === "active" ? "bg-p-ok" : status === "invited" ? "bg-p-warn" : "bg-p-danger")} aria-hidden />
      {staffStatusLabels[status][lang]}
    </Pill>
  );
}

export function DepartmentChips({ departments }: { departments: readonly Department[] }) {
  const { lang } = usePortal();
  if (!departments.length) return <span className="text-xs text-p-ink-3">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {departments.map((d) => (
        <span key={d} className="rounded-md bg-p-sunken px-1.5 py-0.5 text-[11px] font-medium text-p-ink-2">
          {departmentLabels[d][lang]}
        </span>
      ))}
    </span>
  );
}

export function TeamChip({ team, lead, className }: { team: Pick<Team, "name_fa" | "name_en" | "color">; lead?: boolean; className?: string }) {
  const { lang } = usePortal();
  return (
    <span
      className={cn("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border border-p-line bg-p-surface px-2 text-xs font-medium text-p-ink-2", className)}
    >
      <span className="size-2 rounded-full" style={{ background: team.color }} aria-hidden />
      {pick(lang, team.name_fa, team.name_en)}
      {lead ? <span className="text-[10px] font-semibold text-p-gold">{lang === "fa" ? "سرپرست" : "Lead"}</span> : null}
    </span>
  );
}

/** A number with a caption, for the summary strips. */
export function Stat({ label, value, tone, hint }: { label: string; value: string; tone?: "warn" | "danger" | "ok"; hint?: string }) {
  return (
    <div className="rounded-2xl border border-p-line bg-p-surface px-4 py-3 shadow-[var(--p-shadow)]">
      <div className="text-xs text-p-ink-3">{label}</div>
      <div className={cn("mt-0.5 text-2xl font-bold tabular-nums", tone === "warn" && "text-p-warn", tone === "danger" && "text-p-danger", tone === "ok" && "text-p-ok")}>{value}</div>
      {hint ? <div className="mt-0.5 truncate text-[11px] text-p-ink-3">{hint}</div> : null}
    </div>
  );
}

/** The sign-in page a new colleague should open. */
export function signInUrl(lang: "fa" | "en") {
  if (typeof window === "undefined") return `/${lang}/staff/sign-in`;
  return `${window.location.origin}/${lang}/staff/sign-in`;
}

/** What to send a colleague who has been let in: the link and how to get in with this email. */
export function inviteMessage(lang: "fa" | "en", email: string, name: string | null, inviter: string) {
  const link = signInUrl(lang);
  const google = isGoogleMail(email);
  if (lang === "fa")
    return `سلام${name ? ` ${name}` : ""}،\n\nدسترسی شما به پورتال کارکنان اَرَتَ آماده است. این نشانی را باز کنید:\n${link}\n\n${
      google
        ? `دکمه «ادامه با Google» را بزنید و همین حساب را انتخاب کنید: ${email}\nگذرواژه لازم نیست. بار اول نام، شماره و تصویرتان را می گذارید و وارد می شوید.`
        : `با همین ایمیل (${email}) و گذرواژه شروعی که جداگانه برایتان می فرستم وارد شوید. بعد از اولین ورود، گذرواژه خودتان را انتخاب می کنید.`
    }\n\n${inviter}`;
  return `Hi${name ? ` ${name}` : ""},\n\nYour access to the Aratta staff portal is ready. Open this link:\n${link}\n\n${
    google
      ? `Press “Continue with Google” and choose this account: ${email}\nYou don't need a password. The first time, you add your name, number and picture, and you're in.`
      : `Sign in with this email (${email}) and the starting password I'm sending you separately. After your first sign-in you choose your own password.`
  }\n\n${inviter}`;
}

/** An email draft in the person's own mail app. Nothing is sent by the portal. */
export function inviteMailto(lang: "fa" | "en", email: string, name: string | null, inviter: string) {
  const subject = lang === "fa" ? "دعوت به پورتال کارکنان اَرَتَ" : "Your invitation to the Aratta staff portal";
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(inviteMessage(lang, email, name, inviter))}`;
}

/** Copies the ready message, to paste into WhatsApp, Telegram or anywhere else. */
export function CopyInvite({ email, name, size }: { email: string; name: string | null; size?: "sm" | "md" }) {
  const { lang, user, toast } = usePortal();
  const fa = lang === "fa";
  const [copied, setCopied] = useState(false);
  const icon = size === "sm" ? "size-3.5" : "size-4";
  return (
    <Button
      size={size}
      tone="primary"
      icon={copied ? <Check className={icon} /> : <Copy className={icon} />}
      onClick={async () => {
        const text = inviteMessage(lang, email, name, user.name);
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        } catch {
          toast(text);
        }
      }}
    >
      {copied ? (fa ? "کپی شد" : "Copied") : fa ? "کپی پیام دعوت" : "Copy the invitation"}
    </Button>
  );
}
