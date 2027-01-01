"use client";

import { AlertTriangle, Check, CircleSlash, Inbox, Link2, Mail, Phone, ShieldCheck, UserCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { ACCESS_LIMITS, accessRequestMessages, accessRequestProblem } from "@/lib/platform/access-requests";
import { Constants } from "@/lib/platform/database.types";
import { departmentLabels, roleDescriptions, roleLabels } from "@/lib/platform/labels";
import { date, num, pick, relativeTime } from "@/lib/portal/format";
import { grantableRoles } from "@/lib/portal/team";
import type { AccessRequest, Department, StaffMember, StaffRole, Team } from "@/lib/portal/types";
import { useExhibition } from "../ExhibitionProvider";
import { useCollection, useNow, usePortal } from "../PortalProvider";
import { personName, StaffAvatar } from "../people";
import { Button, Card, Empty, Field, Pill, Segmented, Select, Sheet, Skeleton, Textarea } from "../ui";
import { NotReady } from "../website/NotReady";
import { ChipToggles } from "./InviteSheet";

/** Waiting requests, for the badge in the navigation and on the tab. Admins and owners only. */
export function useAccessRequestCount() {
  const { can } = usePortal();
  const rows = useCollection("access_requests", null, can.admin).rows as AccessRequest[];
  return can.admin ? rows.filter((r) => r.state === "pending").length : 0;
}

const methodLabel = {
  google: { fa: "Google", en: "Google" },
  apple: { fa: "Apple", en: "Apple" },
  email: { fa: "ایمیل و گذرواژه", en: "Email and password" },
} as const;

/** The picture the person chose, or the built-in one they would get. */
function RequestAvatar({ request: r, size }: { request: AccessRequest; size: number }) {
  return <StaffAvatar staff={{ id: r.staff_id ?? r.id, display_name: r.full_name, email: r.email, avatar_url: r.avatar ?? null }} size={size} />;
}

/** The invited colleague a request's email matches, if any. */
function matchFor(request: AccessRequest, staff: readonly StaffMember[]) {
  const email = request.email.toLowerCase();
  return staff.find((s) => s.email.toLowerCase() === email) ?? null;
}

export function AccessRequests() {
  const { lang, user } = usePortal();
  const fa = lang === "fa";
  const x = useExhibition();
  const now = useNow();
  const requests = useCollection("access_requests");
  const settings = useCollection("access_settings");
  const [view, setView] = useState<"pending" | "decided">("pending");
  const [approving, setApproving] = useState<AccessRequest | null>(null);
  const [declining, setDeclining] = useState<AccessRequest | null>(null);

  const rows = requests.rows as AccessRequest[];
  const pending = useMemo(() => rows.filter((r) => r.state === "pending").sort((a, b) => a.created_at.localeCompare(b.created_at)), [rows]);
  const decided = useMemo(
    () => rows.filter((r) => r.state !== "pending").sort((a, b) => (b.decided_at ?? b.updated_at).localeCompare(a.decided_at ?? a.updated_at)),
    [rows],
  );
  const shown = view === "pending" ? pending : decided;
  const open = (settings.rows[0] as { requests_open?: boolean } | undefined)?.requests_open ?? true;

  if (requests.status === "error" && !rows.length) return <NotReady error={requests.error} />;

  return (
    <div className="space-y-4">
      <OpenSwitch open={open} ready={settings.status !== "loading"} owner={user.role === "owner"} />

      <div className="thin-scroll -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <Segmented<"pending" | "decided">
          value={view}
          onChange={setView}
          size="sm"
          options={[
            { value: "pending", label: <Counted label={fa ? "در انتظار" : "Waiting"} count={pending.length} /> },
            { value: "decided", label: <Counted label={fa ? "بررسی‌شده" : "Decided"} count={decided.length} /> },
          ]}
        />
      </div>

      {requests.status === "loading" ? (
        <div className="grid gap-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : !shown.length ? (
        <Card>
          <Empty
            icon={<Inbox className="size-6" />}
            title={view === "pending" ? (fa ? "درخواستی در انتظار نیست" : "No requests waiting") : fa ? "هنوز درخواستی بررسی نشده" : "Nothing decided yet"}
            hint={
              view === "pending"
                ? fa
                  ? "کسانی که از صفحهٔ ورود درخواست دسترسی بدهند، این‌جا می‌آیند."
                  : "People who ask for access from the sign-in page show up here."
                : undefined
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-3">
          {shown.map((r) => (
            <li key={r.id}>
              <RequestCard request={r} match={matchFor(r, x.staff)} now={now} onApprove={() => setApproving(r)} onDecline={() => setDeclining(r)} />
            </li>
          ))}
        </ul>
      )}

      <ApproveSheet request={approving} onClose={() => setApproving(null)} />
      <DeclineSheet request={declining} onClose={() => setDeclining(null)} />
    </div>
  );
}

function Counted({ label, count }: { label: string; count: number }) {
  const { lang } = usePortal();
  return (
    <>
      {label}
      <span className="rounded-md bg-p-sunken px-1.5 text-[11px] tabular-nums text-p-ink-2">{num(lang, count)}</span>
    </>
  );
}

/* ---------------------------------------------------------- Owner switch */

function OpenSwitch({ open, ready, owner }: { open: boolean; ready: boolean; owner: boolean }) {
  const { lang, store, toast } = usePortal();
  const fa = lang === "fa";
  const [busy, setBusy] = useState(false);
  return (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-semibold">{fa ? "پذیرش درخواست دسترسی" : "Allow access requests"}</p>
        <p className="text-xs leading-relaxed text-p-ink-3">
          {open
            ? fa
              ? "افراد بیرون از شرکت می‌توانند از صفحهٔ ورود درخواست دسترسی بدهند."
              : "People outside the company can ask for access from the sign-in page."
            : fa
              ? "ثبت‌نام بسته است. درخواست تازه پذیرفته نمی‌شود."
              : "Registration is closed. No new requests are accepted."}
          {owner ? "" : fa ? " فقط مالک این را تغییر می‌دهد." : " Only an owner can change this."}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={open}
        aria-label={fa ? "پذیرش درخواست دسترسی" : "Allow access requests"}
        disabled={!owner || !ready || busy}
        onClick={async () => {
          setBusy(true);
          const result = await store.setAccessRequestsOpen(!open);
          setBusy(false);
          if (!result.ok) toast(accessRequestMessages[accessRequestProblem({ message: result.error })][lang], "error");
        }}
        className={cn("relative h-6 w-10 shrink-0 self-end rounded-full transition-colors disabled:opacity-50 sm:self-auto", open ? "bg-p-brand" : "bg-p-line-strong")}
      >
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", open ? "start-[1.125rem]" : "start-0.5")} />
      </button>
    </Card>
  );
}

/* ------------------------------------------------------------------ Card */

function RequestCard({
  request: r,
  match,
  now,
  onApprove,
  onDecline,
}: {
  request: AccessRequest;
  match: StaffMember | null;
  now: number | null;
  onApprove: () => void;
  onDecline: () => void;
}) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  const x = useExhibition();
  const decider = r.decided_by ? x.staffById.get(r.decided_by) : null;
  const linkedElsewhere = match?.user_id && match.user_id !== r.user_id;
  // The database refuses to put an unchecked email onto an invited colleague's record.
  const uncheckedInvite = Boolean(match) && !linkedElsewhere && !r.email_verified && r.state === "pending";

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <RequestAvatar request={r} size={44} />
          <div className="min-w-0">
            <p dir="auto" className="truncate text-start text-sm font-semibold">{r.full_name}</p>
            <p className="flex items-center gap-1.5 truncate text-xs text-p-ink-3">
              <Mail className="size-3.5 shrink-0" aria-hidden />
              <bdi dir="ltr" className="truncate">{r.email}</bdi>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone={r.method === "email" ? "neutral" : "info"}>{methodLabel[r.method][lang]}</Pill>
          {r.email_verified ? (
            <Pill tone="ok">
              <ShieldCheck className="size-3.5" aria-hidden />
              {fa ? "ایمیل تأییدشده" : "Email verified"}
            </Pill>
          ) : (
            <Pill tone="warn">
              <AlertTriangle className="size-3.5" aria-hidden />
              {fa ? "ایمیل تأییدنشده" : "Email not verified"}
            </Pill>
          )}
          {r.state === "approved" ? <Pill tone="ok">{fa ? "تأیید شد" : "Approved"}</Pill> : null}
          {r.state === "declined" ? <Pill tone="danger">{fa ? "رد شد" : "Declined"}</Pill> : null}
        </div>
      </div>

      <dl className="grid gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Phone className="size-3.5 shrink-0 text-p-ink-3" aria-hidden />
          <dt className="sr-only">{fa ? "موبایل" : "Mobile"}</dt>
          <dd>
            <a href={`tel:${r.phone}`} className="hover:underline">
              <bdi dir="ltr">{r.phone}</bdi>
            </a>
          </dd>
        </div>
        <div className="min-w-0 truncate text-p-ink-2">
          <dt className="sr-only">{fa ? "شرکت و سمت" : "Company and title"}</dt>
          <dd dir="auto" className="truncate">{[r.company, r.job_title].filter(Boolean).join(" · ") || <span className="text-p-ink-3">{fa ? "شرکت و سمت را ننوشته" : "No company or title given"}</span>}</dd>
        </div>
      </dl>
      {r.note ? <p dir="auto" className="whitespace-pre-line rounded-xl bg-p-surface-2 px-3 py-2 text-[13px] leading-relaxed text-p-ink-2">{r.note}</p> : null}

      {match && r.state === "pending" ? (
        <p className={cn("flex items-start gap-2 rounded-xl px-3 py-2 text-xs leading-relaxed", linkedElsewhere || uncheckedInvite ? "bg-p-danger-soft text-p-danger" : "bg-p-info-soft text-p-info")}>
          <Link2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {linkedElsewhere ? (
              fa ? (
                <>این ایمیل از قبل به حساب <bdi>«{personName(match, lang)}»</bdi> وصل است و این درخواست تأیید نمی‌شود.</>
              ) : (
                <>This email already belongs to <bdi>{personName(match, lang)}</bdi>’s account, so this request can’t be approved.</>
              )
            ) : uncheckedInvite ? (
              fa ? (
                <>
                  همکاری با همین ایمیل دعوت شده است{match.display_name ? <> (<bdi>{match.display_name}</bdi>)</> : null}، ولی ایمیل این درخواست تأیید
                  نشده و تأیید نمی‌شود. برای آن همکار در فهرست کارکنان «گذرواژه شروع» بگذارید.
                </>
              ) : (
                <>
                  A colleague was invited with this email{match.display_name ? <> (<bdi>{match.display_name}</bdi>)</> : null}, but this
                  request’s email isn’t verified, so it can’t be approved. Give that colleague a starting password from the staff list instead.
                </>
              )
            ) : match.display_name ? (
              fa ? (
                <>با همکار دعوت‌شده <bdi>«{match.display_name}»</bdi> یکی است. تأیید، این حساب را به همان پرونده وصل می‌کند.</>
              ) : (
                <>Matches invited colleague <bdi>{match.display_name}</bdi>. Approving links this account to their record.</>
              )
            ) : fa ? (
              "همکاری با همین ایمیل دعوت شده است. تأیید، این حساب را به همان پرونده وصل می‌کند."
            ) : (
              "A colleague was invited with this email. Approving links this account to their record."
            )}
          </span>
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-p-line pt-3">
        <p className="text-xs text-p-ink-3">
          {r.state === "pending"
            ? `${fa ? "درخواست" : "Asked"} ${now ? relativeTime(lang, r.created_at, new Date(now)) : date(lang, r.created_at, "short")}`
            : `${r.state === "approved" ? (fa ? "تأیید" : "Approved") : fa ? "رد" : "Declined"}${decider ? ` ${fa ? "توسط" : "by"} ${personName(decider, lang)}` : ""} · ${date(lang, r.decided_at ?? r.updated_at, "short")}`}
          {r.state === "declined" && r.decline_reason ? ` · ${r.decline_reason}` : ""}
        </p>
        {r.state === "pending" ? (
          <div className="flex gap-2">
            <Button size="sm" tone="ghost" icon={<CircleSlash className="size-4" />} onClick={onDecline}>
              {fa ? "رد" : "Decline"}
            </Button>
            <Button size="sm" tone="primary" icon={<UserCheck className="size-4" />} onClick={onApprove} disabled={Boolean(linkedElsewhere) || uncheckedInvite}>
              {fa ? "تأیید و تعیین نقش" : "Approve"}
            </Button>
          </div>
        ) : r.state === "declined" ? (
          <Button size="sm" icon={<UserCheck className="size-4" />} onClick={onApprove} disabled={Boolean(linkedElsewhere) || uncheckedInvite}>
            {fa ? "تأیید با وجود رد" : "Approve instead"}
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

/* --------------------------------------------------------------- Approve */

function ApproveSheet({ request, onClose }: { request: AccessRequest | null; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={Boolean(request)} onClose={onClose} title={fa ? "تأیید درخواست دسترسی" : "Approve access request"} closeLabel={fa ? "بستن" : "Close"}>
      {request ? <ApproveBody key={request.id} request={request} onClose={onClose} /> : null}
    </Sheet>
  );
}

function ApproveBody({ request, onClose }: { request: AccessRequest; onClose: () => void }) {
  const { lang, store, user, toast } = usePortal();
  const fa = lang === "fa";
  const x = useExhibition();
  const teams = (useCollection("teams").rows as Team[]).filter((t) => !t.archived_at);
  const match = matchFor(request, x.staff);
  const roles = grantableRoles(user.role);
  // Start from what an admin already chose when inviting this colleague.
  const [role, setRole] = useState<StaffRole>(match && roles.includes(match.role) ? match.role : "member");
  const [departments, setDepartments] = useState<Department[]>(match ? [...match.departments] : []);
  const [teamIds, setTeamIds] = useState<string[]>(match ? teams.filter((t) => t.member_ids.includes(match.id)).map((t) => t.id) : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const result = await store.approveAccessRequest(request.id, { role, departments, teamIds });
        setBusy(false);
        if (!result.ok) {
          setError(accessRequestMessages[accessRequestProblem({ message: result.error })][lang]);
          return;
        }
        toast(fa ? `${request.full_name} به سامانه اضافه شد.` : `${request.full_name} now has access.`);
        onClose();
      }}
    >
      <div className="flex items-center gap-3 rounded-2xl bg-p-surface-2 p-3 text-sm">
        <RequestAvatar request={request} size={52} />
        <div className="min-w-0">
          <p className="font-semibold">{request.full_name}</p>
          <p className="text-xs text-p-ink-3">
            <bdi dir="ltr">{request.email}</bdi> · {methodLabel[request.method][lang]}
            {request.email_verified ? "" : ` · ${fa ? "ایمیل تأییدنشده" : "email not verified"}`}
          </p>
          {match ? (
            <p className="mt-1 text-xs text-p-info">
              {fa ? `به پروندهٔ «${personName(match, lang)}» وصل می‌شود.` : `Links to ${personName(match, lang)}'s record.`}
            </p>
          ) : null}
        </div>
      </div>
      <Field label={fa ? "نقش" : "Role"} hint={roleDescriptions[role][lang]}>
        <Select value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
          {roles.map((r) => (
            <option key={r} value={r}>
              {roleLabels[r][lang]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={fa ? "واحدها" : "Departments"} hint={fa ? "کارشناس فروش یا مالی به فاکتورها هم دسترسی دارد." : "Members in Sales or Finance can also work on invoices."}>
        <ChipToggles
          options={Constants.public.Enums.department.map((d) => ({ value: d, label: departmentLabels[d][lang] }))}
          value={departments}
          onChange={(v) => setDepartments(v as Department[])}
          disabled={busy}
        />
      </Field>
      {teams.length ? (
        <Field label={fa ? "تیم‌ها" : "Teams"}>
          <ChipToggles
            options={teams.map((t) => ({ value: t.id, label: pick(lang, t.name_fa, t.name_en), color: t.color }))}
            value={teamIds}
            onChange={setTeamIds}
            disabled={busy}
          />
        </Field>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-p-danger">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button tone="ghost" onClick={onClose}>
          {fa ? "انصراف" : "Cancel"}
        </Button>
        <Button tone="primary" type="submit" disabled={busy} icon={<Check className="size-4" />}>
          {fa ? "تأیید و دادن دسترسی" : "Approve and give access"}
        </Button>
      </div>
    </form>
  );
}

/* --------------------------------------------------------------- Decline */

function DeclineSheet({ request, onClose }: { request: AccessRequest | null; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={Boolean(request)} onClose={onClose} title={fa ? "رد درخواست دسترسی" : "Decline access request"} closeLabel={fa ? "بستن" : "Close"}>
      {request ? <DeclineBody key={request.id} request={request} onClose={onClose} /> : null}
    </Sheet>
  );
}

function DeclineBody({ request, onClose }: { request: AccessRequest; onClose: () => void }) {
  const { lang, store, toast } = usePortal();
  const fa = lang === "fa";
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const result = await store.declineAccessRequest(request.id, reason.trim() || null);
        setBusy(false);
        if (!result.ok) {
          setError(accessRequestMessages[accessRequestProblem({ message: result.error })][lang]);
          return;
        }
        toast(fa ? "درخواست رد شد." : "Request declined.");
        onClose();
      }}
    >
      <p className="text-sm text-p-ink-2">
        {fa ? `درخواست ${request.full_name} رد می‌شود. او دلیل را، اگر بنویسید، در صفحهٔ درخواستش می‌بیند.` : `${request.full_name}'s request will be declined. They see the reason, if you give one, on their request page.`}
      </p>
      <Field label={fa ? "دلیل (اختیاری)" : "Reason (optional)"}>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={ACCESS_LIMITS.declineReason} disabled={busy} />
      </Field>
      {error ? (
        <p role="alert" className="text-sm text-p-danger">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button tone="ghost" onClick={onClose}>
          {fa ? "انصراف" : "Cancel"}
        </Button>
        <Button tone="danger" type="submit" disabled={busy} icon={<CircleSlash className="size-4" />}>
          {fa ? "رد درخواست" : "Decline request"}
        </Button>
      </div>
    </form>
  );
}
