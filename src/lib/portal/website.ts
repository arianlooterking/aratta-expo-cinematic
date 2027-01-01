// The website side of the portal: requests visitors send, and news. Pure
// helpers, shared by the screens and the tests.
import { latinDigits, readSummary } from "../registration-form.ts";
import { cleanPhone } from "../website-inquiry.ts";
import type { Company, Insert, WebsiteInquiry } from "./types";
import type { PortalUser } from "./user";

export type InquiryState = "new" | "contacted" | "converted" | "closed" | "spam";

export const inquiryKindLabel: Record<string, { fa: string; en: string }> = {
  booth: { fa: "درخواست غرفه", en: "Booth request" },
  equipment: { fa: "تجهیزات", en: "Equipment" },
  plan: { fa: "پلان سالن", en: "Hall plan" },
  notify: { fa: "خبرم کنید", en: "Notify me" },
  contact: { fa: "پیام", en: "Message" },
};

export const inquiryStateLabel: Record<InquiryState, { fa: string; en: string; tone: "danger" | "info" | "ok" | "neutral" }> = {
  new: { fa: "تازه", en: "New", tone: "danger" },
  contacted: { fa: "تماس گرفته شد", en: "Contacted", tone: "info" },
  converted: { fa: "پرونده فروش", en: "Sales file", tone: "ok" },
  closed: { fa: "بسته", en: "Closed", tone: "neutral" },
  spam: { fa: "هرزنامه", en: "Spam", tone: "neutral" },
};

/** The official registration form, when a request carries one filled in on the website. */
export const inquiryForm = (q: Pick<WebsiteInquiry, "kind" | "message">) => (q.kind === "booth" ? readSummary(q.message) : null);

/** What a request is called in the list; a filled-in form is more than a booth request. */
export const inquiryLabel = (q: Pick<WebsiteInquiry, "kind" | "message">) => (inquiryForm(q) ? { fa: "فرم ثبت نام", en: "Registration form" } : inquiryKindLabel[q.kind]);

/** The same rule the database enforces: managers, editors in marketing, and anyone given the right. */
export function canManageWebsite(user: Pick<PortalUser, "role" | "departments" | "websiteEditor">) {
  if (user.role === "owner" || user.role === "admin" || user.role === "manager") return true;
  if (user.websiteEditor) return true;
  return user.role === "member" && user.departments.includes("marketing");
}

const digits = (v: string | null | undefined) =>
  (v ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\D/g, "");

/** The last ten digits, so 0912…, +98912… and 98912… are one number. */
export function phoneKey(v: string | null | undefined) {
  const d = digits(v);
  return d.length >= 7 ? d.slice(-10) : "";
}

export function nameKey(v: string | null | undefined) {
  return (v ?? "")
    .toLowerCase()
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200f\u200e]/g, " ")
    .replace(/^\s*(?:شرکت|گروه صنعتی|گروه|company|co\.?)\s+/u, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

type CompanyLike = Pick<Company, "id" | "name_fa" | "name_en" | "phone" | "email" | "archived_at">;
type ContactLike = { company_id: string; phone: string | null; email: string | null };

/** The company a request comes from, if it is already on file: by name, then phone, then email. */
export function matchInquiryCompany<C extends CompanyLike>(q: Pick<WebsiteInquiry, "company" | "phone" | "email">, companies: readonly C[], contacts: readonly ContactLike[] = []): C | null {
  const active = companies.filter((c) => !c.archived_at);
  const name = nameKey(q.company);
  if (name.length >= 2) {
    const hit = active.find((c) => nameKey(c.name_fa) === name || nameKey(c.name_en) === name);
    if (hit) return hit;
  }
  const phone = phoneKey(q.phone);
  const email = q.email?.trim().toLowerCase();
  const reach = (r: { phone: string | null; email: string | null }) => (phone !== "" && phoneKey(r.phone) === phone) || (Boolean(email) && r.email?.trim().toLowerCase() === email);
  return active.find(reach) ?? active.find((c) => contacts.some((k) => k.company_id === c.id && reach(k))) ?? null;
}

/** What a request becomes: a company, its contact person and a lead in the sales board. */
export function inquiryRecords(q: WebsiteInquiry, ids: { company: string; contact: string; deal: string }, options: { existing: { id: string } | null; exhibitionId: string; ownerId: string }) {
  const companyId = options.existing?.id ?? ids.company;
  const form = inquiryForm(q)?.values;
  const company: Insert<"companies"> & { id: string } = {
    id: ids.company,
    name_fa: q.company ?? q.full_name,
    kind: "exhibitor",
    phone: q.phone,
    email: q.email,
    owner_id: options.ownerId,
    tags: ["وب‌سایت"],
    // A filled-in form already says all this; nobody has to type it again.
    ...(form
      ? { name_en: form.nameEn || null, national_id: latinDigits(form.nationalId).replace(/\s/g, "") || null, sector: form.activity || null, address: form.address || null, website: form.website || null }
      : {}),
  };
  const contact: Insert<"contacts"> & { id: string } = { id: ids.contact, company_id: companyId, full_name: q.full_name, phone: q.phone, phone_alt: (form && cleanPhone(form.manager ? form.managerMobile : form.ceoMobile)) || null, email: q.email, is_primary: !options.existing };
  const deal: Insert<"deals"> & { id: string } = {
    id: ids.deal,
    exhibition_id: options.exhibitionId,
    company_id: companyId,
    contact_id: ids.contact,
    stage: "lead",
    source: "website",
    owner_id: options.ownerId,
    expected_area_m2: q.area_m2,
    notes: q.message.slice(0, 4000),
  };
  return { company: options.existing ? null : company, contact, deal, companyId };
}

/** New requests first, then by age. */
export function sortInquiries<T extends Pick<WebsiteInquiry, "state" | "created_at">>(rows: readonly T[]) {
  return [...rows].sort((a, b) => Number(b.state === "new") - Number(a.state === "new") || b.created_at.localeCompare(a.created_at));
}

/** A ready reply in the visitor's own mail app or WhatsApp. */
export function replyLinks(q: Pick<WebsiteInquiry, "phone" | "email" | "full_name" | "locale" | "exhibition_name">) {
  const fa = q.locale !== "en";
  const subject = fa ? `پاسخ به درخواست شما - ${q.exhibition_name ?? "اَرَتَ"}` : `Your request - ${q.exhibition_name ?? "Aratta"}`;
  const hello = fa ? `سلام ${q.full_name}،\nدرخواست شما از سایت اَرَتَ به دست ما رسید.\n` : `Hello ${q.full_name},\nWe received your request from the Aratta website.\n`;
  const d = digits(q.phone);
  // Iranian numbers are often written without the country code.
  const international = q.phone?.startsWith("+") ? d : d.startsWith("00") ? d.slice(2) : d.startsWith("0") ? `98${d.slice(1)}` : d;
  return {
    call: q.phone ? `tel:${q.phone}` : null,
    whatsapp: /^989\d{9}$|^(?!98)\d{10,15}$/.test(international) ? `https://wa.me/${international}?text=${encodeURIComponent(hello)}` : null,
    email: q.email ? `mailto:${q.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(hello)}` : null,
  };
}
