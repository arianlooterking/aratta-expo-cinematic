"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Archive, BriefcaseBusiness, Check, ChevronDown, ChevronLeft, ChevronRight, Inbox, Mail, MessageCircle, Phone, ShieldAlert, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { firstPhone } from "@/lib/website-inquiry";
import { num, pick, relativeTime } from "@/lib/portal/format";
import { newId } from "@/lib/portal/store";
import type { Company, Contact, Deal, WebsiteInquiry } from "@/lib/portal/types";
import { inquiryForm, inquiryLabel, inquiryRecords, inquiryStateLabel, matchInquiryCompany, replyLinks, sortInquiries, type InquiryState } from "@/lib/portal/website";
import { useExhibition } from "../ExhibitionProvider";
import { personName, StaffAvatar } from "../people";
import { useCollection, usePortal } from "../PortalProvider";
import { Button, Card, Empty, Field, Pill, Segmented, Select, Sheet, Skeleton, Textarea } from "../ui";
import { FilledForm } from "./FilledForm";
import { NotReady } from "./NotReady";

type View = "open" | "mine" | "done";
const isOpen = (q: WebsiteInquiry) => q.state === "new" || q.state === "contacted";

export function Inquiries({ openId }: { openId: string | null }) {
  const { lang, user } = usePortal();
  const fa = lang === "fa";
  const { staffById } = useExhibition();
  const { rows, status, error } = useCollection("website_inquiries");
  const inquiries = rows as readonly WebsiteInquiry[];
  const [view, setView] = useState<View>("open");
  const router = useRouter();
  const pathname = usePathname();
  const list = useMemo(
    () => sortInquiries(inquiries.filter((q) => (view === "done" ? !isOpen(q) : isOpen(q) && (view === "open" || q.assignee_id === user.id)))),
    [inquiries, view, user.id],
  );
  const selected = inquiries.find((q) => q.id === openId) ?? null;
  const show = (id: string | null) => router.replace(id ? `${pathname}?inquiry=${id}` : pathname, { scroll: false });
  const Go = fa ? ChevronLeft : ChevronRight;

  if (status === "loading" && !inquiries.length) return <Skeleton className="h-72" />;
  if (status === "error") return <NotReady error={error} note={fa ? "تا آن زمان فرم های سایت با ایمیل کار می کنند." : "Until then the website's forms work by email."} />;
  return (
    <>
      <Segmented<View>
        size="sm"
        value={view}
        onChange={setView}
        options={[
          { value: "open", label: `${fa ? "در انتظار پاسخ" : "To answer"} ${num(lang, inquiries.filter(isOpen).length)}` },
          { value: "mine", label: fa ? "سپرده به من" : "Mine" },
          { value: "done", label: fa ? "انجام شده" : "Done" },
        ]}
      />
      <Card className="overflow-hidden">
        {list.length ? (
          <ul className="divide-y divide-p-line">
            {list.map((q) => {
              const state = inquiryStateLabel[q.state as InquiryState];
              const assignee = q.assignee_id ? staffById.get(q.assignee_id) : null;
              return (
                <li key={q.id}>
                  <button type="button" onClick={() => show(q.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-start transition-colors hover:bg-p-surface-2">
                    <span className={cn("size-2 shrink-0 rounded-full", q.state === "new" ? "bg-p-danger" : "bg-p-line-strong")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={cn("truncate text-[15px]", q.state === "new" ? "font-bold" : "font-medium")}>{q.company ?? q.full_name}</span>
                        <Pill tone="gold">{inquiryLabel(q)[lang]}</Pill>
                        {q.state !== "new" ? <Pill tone={state.tone}>{state[lang]}</Pill> : null}
                      </span>
                      <span dir="auto" className="mt-1 block truncate text-[13px] text-p-ink-3">
                        {[q.company ? q.full_name : null, q.exhibition_name, q.area_m2 ? `${num(lang, q.area_m2)} ${fa ? "متر" : "m²"}` : null].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {assignee ? <StaffAvatar staff={assignee} size={26} /> : null}
                    <span className="shrink-0 text-xs text-p-ink-3">{relativeTime(lang, q.created_at)}</span>
                    <Go className="size-4 shrink-0 text-p-ink-3" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty
            icon={<Inbox className="size-5" />}
            title={view === "done" ? (fa ? "هنوز درخواستی بسته نشده است" : "Nothing finished yet") : fa ? "درخواستی در انتظار نیست" : "Nothing is waiting"}
            hint={fa ? "درخواست غرفه، تجهیزات، پلان و پیام های سایت همین جا می رسد و به تیم فروش خبر داده می شود." : "Booth, equipment, plan and contact requests from the website arrive here, and the sales team is told."}
          />
        )}
      </Card>
      <Sheet open={Boolean(selected)} onClose={() => show(null)} wide closeLabel={fa ? "بستن" : "Close"} title={selected ? (selected.company ?? selected.full_name) : ""}>
        {selected ? <InquiryDetail key={selected.id} q={selected} onClose={() => show(null)} /> : null}
      </Sheet>
    </>
  );
}

function InquiryDetail({ q, onClose }: { q: WebsiteInquiry; onClose: () => void }) {
  const { lang, store, toast, user, can } = usePortal();
  const fa = lang === "fa";
  const x = useExhibition();
  const contacts = useCollection("contacts").rows as Contact[];
  const [note, setNote] = useState(q.staff_note ?? "");
  const [busy, setBusy] = useState(false);
  const [exhibitionId, setExhibitionId] = useState(q.exhibition_id ?? x.exhibition?.id ?? "");
  const deals = useCollection("deals", { column: "exhibition_id", value: exhibitionId }, Boolean(exhibitionId)).rows as Deal[];
  // Kept for the open request, so its pages are not redrawn on every change around them.
  const form = useMemo(() => inquiryForm({ kind: q.kind, message: q.message })?.values ?? null, [q.kind, q.message]);
  const mobile = form ? firstPhone(form.managerMobile) || firstPhone(form.ceoMobile) : "";
  // The company's line is often a landline; the mobile on the form is the one WhatsApp knows.
  const links = { ...replyLinks(q), ...(mobile ? { whatsapp: replyLinks({ ...q, phone: mobile }).whatsapp } : {}) };
  const existing = matchInquiryCompany(q, x.companies as Company[], contacts);
  const state = inquiryStateLabel[q.state as InquiryState];
  const linkStyle = "inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-p-line bg-p-surface px-3 text-sm font-medium hover:border-p-line-strong";

  const patch = (fields: Parameters<typeof store.update<"website_inquiries">>[2]) => store.update("website_inquiries", q.id, fields);
  const move = async (next: InquiryState, done?: string) => {
    const res = await patch({ state: next, handled_by: next === "new" ? null : user.id, handled_at: next === "new" ? null : new Date().toISOString(), ...(q.assignee_id || next === "spam" ? {} : { assignee_id: user.id }) });
    if (res.ok && done) toast(done);
    return res.ok;
  };
  // Calling or writing is the answer: the request moves on by itself.
  const answered = () => {
    if (q.state === "new" && can.edit) void move("contacted");
  };

  async function toSalesFile() {
    if (!exhibitionId) return;
    setBusy(true);
    const ownerId = q.assignee_id ?? user.id;
    const made = inquiryRecords(q, { company: newId(), contact: newId(), deal: newId() }, { existing, exhibitionId, ownerId });
    let ok = true;
    if (made.company) ok = (await store.insert("companies", made.company)).ok;
    // The person who wrote may already be a contact of this company.
    const known = contacts.find((c) => c.company_id === made.companyId && c.full_name.trim() === q.full_name.trim());
    if (ok && !known) ok = (await store.insert("contacts", made.contact)).ok;
    const open = deals.find((d) => d.company_id === made.companyId);
    let dealId = open?.id ?? null;
    if (ok && !open) {
      const res = await store.insert("deals", { ...made.deal, contact_id: known?.id ?? made.contact.id });
      ok = res.ok;
      dealId = made.deal.id;
    }
    if (ok) {
      ok = (await patch({ state: "converted", company_id: made.companyId, deal_id: dealId, exhibition_id: exhibitionId, assignee_id: ownerId, handled_by: user.id, handled_at: new Date().toISOString() })).ok;
    }
    setBusy(false);
    if (ok) toast(open ? (fa ? "به پرونده فروش موجود وصل شد" : "Linked to the open sales file") : fa ? "پرونده فروش ساخته شد" : "Sales file created");
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-p-ink-3">
        <Pill tone="gold">{inquiryLabel(q)[lang]}</Pill>
        <Pill tone={state.tone}>{state[lang]}</Pill>
        <span>{relativeTime(lang, q.created_at)}</span>
        <span dir="ltr" className="font-medium tracking-wider">
          {q.id.slice(0, 8).toUpperCase()}
        </span>
      </div>
      <div>
        <p className="text-lg font-bold">{q.full_name}</p>
        <p className="mt-0.5 text-sm text-p-ink-2">
          {[q.phone, mobile === q.phone ? null : mobile, q.email].filter(Boolean).map((v, i) => (
            <span key={v}>
              {i ? " · " : ""}
              <bdi dir="ltr">{v}</bdi>
            </span>
          ))}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {links.call ? (
            <a href={links.call} onClick={answered} className={linkStyle}>
              <Phone className="size-4" />
              {fa ? "تماس" : "Call"}
            </a>
          ) : null}
          {links.whatsapp ? (
            <a href={links.whatsapp} target="_blank" rel="noreferrer" onClick={answered} className={linkStyle}>
              <MessageCircle className="size-4" />
              WhatsApp
            </a>
          ) : null}
          {links.email ? (
            <a href={links.email} onClick={answered} className={linkStyle}>
              <Mail className="size-4" />
              {fa ? "ایمیل" : "Email"}
            </a>
          ) : null}
        </div>
      </div>

      {form ? <FilledForm values={form} reference={q.id.slice(0, 8).toUpperCase()} /> : null}
      <details open={!form} className="group rounded-2xl bg-p-sunken">
        <summary className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 text-sm font-medium", !form && "hidden")}>
          {fa ? "پاسخ ها به صورت متن" : "The answers as text"}
          <ChevronDown className="size-4 text-p-ink-3 transition-transform group-open:rotate-180" />
        </summary>
        <p dir="auto" className={cn("whitespace-pre-wrap break-words px-4 pb-4 text-sm leading-7", form ? "pt-1" : "max-h-72 overflow-y-auto pt-4")}>
          {q.message}
        </p>
      </details>

      {can.edit && q.state !== "converted" ? (
        <div className="grid gap-3 rounded-2xl border border-p-line p-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold">
              <BriefcaseBusiness className="size-4 text-p-brand" />
              {fa ? "ادامه در فروش" : "Continue in sales"}
            </p>
            <p className="mt-1 text-[13px] leading-6 text-p-ink-3">
              {existing
                ? fa
                  ? `این شرکت در فهرست هست: ${pick(lang, existing.name_fa, existing.name_en)}. پرونده فروش برای همان ساخته می شود.`
                  : `Already on file: ${pick(lang, existing.name_fa, existing.name_en)}. The sales file is made for that company.`
                : fa
                  ? "شرکت، مخاطب و پرونده فروش با همین اطلاعات ساخته می شود."
                  : "Creates the company, its contact and a sales file from these details."}
            </p>
          </div>
          {x.exhibitions.length ? (
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Select value={exhibitionId} onChange={(e) => setExhibitionId(e.target.value)} aria-label={fa ? "نمایشگاه" : "Exhibition"} className="h-11">
                {x.exhibitions.map((e) => (
                  <option key={e.id} value={e.id}>
                    {pick(lang, e.name_fa, e.name_en)}
                  </option>
                ))}
              </Select>
              <Button tone="primary" className="h-11" disabled={busy || !exhibitionId} onClick={toSalesFile}>
                {fa ? "ساخت پرونده فروش" : "Create sales file"}
              </Button>
            </div>
          ) : (
            <p className="text-[13px] text-p-warn">{fa ? "اول یک نمایشگاه بسازید تا پرونده فروش به آن وصل شود." : "Create an exhibition first, so the sales file has a place."}</p>
          )}
        </div>
      ) : null}
      {q.company_id ? (
        <Link href={`/${lang}/staff/crm/${q.company_id}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-p-brand-soft text-sm font-semibold text-p-brand">
          <BriefcaseBusiness className="size-4" />
          {fa ? "باز کردن شرکت و پرونده فروش" : "Open the company and its sales file"}
        </Link>
      ) : null}

      {can.edit ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={fa ? "مسئول پاسخ" : "Who answers"}>
            <Select value={q.assignee_id ?? ""} onChange={(e) => void patch({ assignee_id: e.target.value || null })} className="h-11">
              <option value="">{fa ? "هنوز کسی نیست" : "Nobody yet"}</option>
              {x.staff
                .filter((s) => s.status === "active" || s.id === q.assignee_id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {personName(s, lang)}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label={fa ? "یادداشت داخلی" : "Internal note"}>
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => note.trim() !== (q.staff_note ?? "") && void patch({ staff_note: note.trim() || null })}
              placeholder={fa ? "مثلا: شنبه دوباره تماس بگیرید" : "e.g. call again on Saturday"}
            />
          </Field>
        </div>
      ) : null}

      {can.edit ? (
        <div className="flex flex-wrap gap-2 border-t border-p-line pt-4">
          {q.state === "new" ? (
            <Button icon={<Check className="size-4" />} onClick={() => void move("contacted")}>
              {fa ? "تماس گرفته شد" : "Mark contacted"}
            </Button>
          ) : null}
          {isOpen(q) ? (
            <>
              <Button icon={<Archive className="size-4" />} onClick={async () => (await move("closed", fa ? "بسته شد" : "Closed")) && onClose()}>
                {fa ? "بستن بدون فروش" : "Close without a sale"}
              </Button>
              <Button tone="ghost" icon={<ShieldAlert className="size-4" />} onClick={async () => (await move("spam", fa ? "به هرزنامه رفت" : "Moved to spam")) && onClose()}>
                {fa ? "هرزنامه" : "Spam"}
              </Button>
            </>
          ) : q.state !== "converted" ? (
            <Button icon={<Undo2 className="size-4" />} onClick={() => void move("contacted")}>
              {fa ? "باز کردن دوباره" : "Open again"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
