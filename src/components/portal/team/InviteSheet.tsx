"use client";

import { Check, Mail, UserPlus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { Constants } from "@/lib/platform/database.types";
import { departmentLabels, roleDescriptions, roleLabels } from "@/lib/platform/labels";
import { pick } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import { grantableRoles, isEmail, isGoogleMail, newStartingPassword, passwordProblem } from "@/lib/portal/team";
import type { Department, StaffRole, Team } from "@/lib/portal/types";
import { useCollection, usePortal } from "../PortalProvider";
import { Button, Field, Input, Select, Sheet } from "../ui";
import { CopyInvite, inviteMailto } from "./shared";
import { SignInDetails, StartingPasswordField } from "./StartingPassword";

/** `password` is null for a Google mailbox (none needed), or when it could not be set. */
type Done = { email: string; name: string | null; password: string | null; google: boolean };

export function InviteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = usePortal();
  const fa = lang === "fa";
  return (
    <Sheet open={open} onClose={onClose} title={fa ? "دعوت همکار" : "Invite a colleague"} closeLabel={fa ? "بستن" : "Close"}>
      {open ? <InviteBody onClose={onClose} /> : null}
    </Sheet>
  );
}

function InviteBody({ onClose }: { onClose: () => void }) {
  const { lang, store, user, mode } = usePortal();
  const fa = lang === "fa";
  const teams = (useCollection("teams").rows as Team[]).filter((t) => !t.archived_at);
  const roles = grantableRoles(user.role);
  const [email, setEmail] = useState("");
  // A Gmail address signs in with Google, so a password is only made when asked for.
  const [alsoPassword, setAlsoPassword] = useState(false);
  const google = isGoogleMail(email);
  const needsPassword = !google || alsoPassword;
  const [role, setRole] = useState<StaffRole>("member");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [password, setPassword] = useState(newStartingPassword);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  if (done) {
    return (
      <div className="grid gap-4">
        <div className="flex items-start gap-3 rounded-2xl bg-p-ok-soft p-4 text-p-ok">
          <Check className="mt-0.5 size-5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold">{fa ? "همکار اضافه شد" : "Colleague added"}</p>
            <p className="mt-1 text-p-ink-2">
              {done.password
                ? fa
                  ? `${done.name ?? done.email} می تواند همین حالا وارد شود. سامانه خودش ایمیلی نمی فرستد؛ مشخصات زیر را برایش بفرستید.`
                  : `${done.name ?? done.email} can sign in right away. The portal doesn't send email itself, so send them the details below.`
                : done.google
                  ? fa
                    ? `${done.name ?? done.email} می تواند همین حالا با دکمه «ادامه با Google» وارد شود، بدون گذرواژه. سامانه خودش پیامی نمی فرستد؛ پیام آماده را کپی کنید و برایش بفرستید.`
                    : `${done.name ?? done.email} can sign in right away with “Continue with Google”, no password needed. The portal doesn't send messages itself, so copy the ready one and send it.`
                  : fa
                    ? `${done.name ?? done.email} اضافه شد، ولی گذرواژه شروع ذخیره نشد. از صفحه همین همکار در «تیم و کارکنان» برایش گذرواژه بگذارید.`
                    : `${done.name ?? done.email} was added, but the starting password wasn't saved. Set one from their page in Team and staff.`}
            </p>
          </div>
        </div>
        {done.password ? <SignInDetails email={done.email} password={done.password} /> : null}
        {mode === "demo" && !done.password ? (
          <p className="rounded-xl bg-p-surface-2 px-3 py-2 text-xs text-p-ink-3">
            {fa ? "در حالت نمایشی این دعوت فقط در همین مرورگر ذخیره می شود." : "In the demo, this invite is saved in this browser only."}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <a
            href={inviteMailto(lang, done.email, done.name, user.name)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-p-line bg-p-surface px-3.5 text-sm font-medium text-p-ink-2 hover:border-p-line-strong"
          >
            <Mail className="size-4" />
            {fa ? "نوشتن ایمیل دعوت" : "Write the invite email"}
          </a>
          <CopyInvite email={done.email} name={done.name} />
        </div>
        <div className="flex justify-end gap-2 border-t border-p-line pt-3">
          <Button
            tone="ghost"
            onClick={() => {
              setDone(null);
              setEmail("");
              setAlsoPassword(false);
              setDepartments([]);
              setTeamIds([]);
              setPassword(newStartingPassword());
            }}
          >
            {fa ? "دعوت نفر بعدی" : "Invite someone else"}
          </Button>
          <Button tone="primary" onClick={onClose}>
            {fa ? "تمام" : "Done"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const address = email.trim().toLowerCase();
        if (!isEmail(address)) {
          setError(fa ? "ایمیل معتبر نیست." : "That email address isn't valid.");
          return;
        }
        if (needsPassword && passwordProblem(password)) {
          setError(fa ? "گذرواژه شروع باید دست کم ۸ نویسه باشد." : "The starting password needs at least 8 characters.");
          return;
        }
        setError(null);
        setBusy(true);
        const id = newId();
        const name = String(form.get("display_name") ?? "").trim() || null;
        const result = await store.insert("staff_members", {
          id,
          email: address,
          display_name: name,
          job_title: String(form.get("job_title") ?? "").trim() || null,
          role,
          departments,
          status: "invited",
          invited_by: user.id,
        });
        if (result.ok) {
          for (const teamId of teamIds) {
            const team = teams.find((t) => t.id === teamId);
            if (team) await store.update("teams", team.id, { member_ids: [...team.member_ids, id] });
          }
          const saved = needsPassword && (await store.setStaffPassword(id, password)).ok;
          setDone({ email: address, name, password: saved ? password : null, google });
        }
        setBusy(false);
      }}
    >
      <p className="text-sm text-p-ink-3">
        {fa
          ? "هر کس را این جا اضافه کنید از قبل تایید شده است: با همین ایمیل وارد می شود و درخواست جدا لازم ندارد."
          : "Anyone you add here is approved in advance: they sign in with this email and don't have to ask for access."}
      </p>
      <Field label={fa ? "ایمیل" : "Email"}>
        <Input name="email" type="email" required dir="ltr" autoComplete="off" placeholder="name@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={fa ? "نام" : "Name"}>
          <Input name="display_name" autoComplete="off" />
        </Field>
        <Field label={fa ? "سمت" : "Job title"}>
          <Input name="job_title" autoComplete="off" />
        </Field>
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
        />
      </Field>
      {teams.length ? (
        <Field label={fa ? "تیم ها" : "Teams"}>
          <ChipToggles
            options={teams.map((t) => ({ value: t.id, label: pick(lang, t.name_fa, t.name_en), color: t.color }))}
            value={teamIds}
            onChange={setTeamIds}
          />
        </Field>
      ) : null}
      {needsPassword ? (
        <StartingPasswordField value={password} onChange={setPassword} disabled={busy} />
      ) : (
        <div className="grid gap-1 rounded-xl bg-p-ok-soft px-3 py-2.5 text-[13px] leading-6 text-p-ink-2">
          <p>{fa ? "با دکمه «ادامه با Google» و همین جیمیل وارد می شود و گذرواژه لازم ندارد." : "They sign in with “Continue with Google” and this Gmail address. No password needed."}</p>
          <button type="button" onClick={() => setAlsoPassword(true)} className="justify-self-start text-xs font-medium text-p-brand hover:underline">
            {fa ? "گذرواژه شروع هم می خواهم" : "Make a starting password as well"}
          </button>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-sm text-p-danger">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button tone="ghost" onClick={onClose}>
          {fa ? "انصراف" : "Cancel"}
        </Button>
        <Button tone="primary" type="submit" disabled={busy} icon={<UserPlus className="size-4" />}>
          {fa ? "افزودن همکار" : "Add colleague"}
        </Button>
      </div>
    </form>
  );
}

/** Pick several options as pills. */
export function ChipToggles({
  options,
  value,
  onChange,
  disabled,
}: {
  options: Array<{ value: string; label: string; color?: string }>;
  value: readonly string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50",
              on ? "border-p-brand bg-p-brand-soft text-p-brand" : "border-p-line text-p-ink-2 hover:border-p-line-strong",
            )}
          >
            {o.color ? <span className="size-2 rounded-full" style={{ background: o.color }} aria-hidden /> : on ? <Check className="size-3.5" /> : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
