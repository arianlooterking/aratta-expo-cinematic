// Requests from the website to the staff portal: checks shared by the form,
// the route handler and the tests. The database checks everything again.

export const INQUIRY_KINDS = ["booth", "equipment", "plan", "notify", "contact"] as const;
export type InquiryKind = (typeof INQUIRY_KINDS)[number];

export type InquiryPayload = {
  kind: InquiryKind;
  locale: "fa" | "en";
  name: string;
  company: string;
  email: string;
  phone: string;
  exhibition: string;
  area: number | null;
  message: string;
};

export type InquiryProblem = "name" | "reach" | "phone" | "email" | "text" | "later" | "unavailable" | "offline" | "unknown";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\u0000/g, "").trim().slice(0, max) : "");

export function latinDigits(value: string) {
  return value.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** A phone number as the database keeps it: digits with an optional +, or "" when empty. */
export function cleanPhone(value: string) {
  return latinDigits(value).replace(/[\s().-]/g, "");
}

/** What the database accepts as an email address. */
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The first full number in a line that may hold two numbers or an extension, or "" when there is none. */
export function firstPhone(value: string) {
  const parts = latinDigits(value).split(/[^\d+()\s.-]+/);
  return [...parts, ...parts.flatMap((p) => p.trim().split(/\s+/))].map(cleanPhone).find((p) => /^\+?\d{8,15}$/.test(p)) ?? "";
}

export type InquiryCheck = { ok: true; value: InquiryPayload } | { ok: false; problem: InquiryProblem } | { ok: false; problem: "trap" };

/** Reads an untrusted request body. "trap" means the hidden field was filled in, as only bots do. */
export function readInquiry(body: unknown): InquiryCheck {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (text(b.website, 200)) return { ok: false, problem: "trap" };
  const kind = INQUIRY_KINDS.find((k) => k === b.kind);
  const value: InquiryPayload = {
    kind: kind ?? "contact",
    locale: b.locale === "en" ? "en" : "fa",
    name: text(b.name, 120).replace(/\s+/g, " "),
    company: text(b.company, 160).replace(/\s+/g, " "),
    email: text(b.email, 254).toLowerCase(),
    phone: cleanPhone(text(b.phone, 40)),
    exhibition: text(b.exhibition, 300).replace(/\s+/g, " "),
    area: typeof b.area === "number" && Number.isFinite(b.area) && b.area >= 1 && b.area <= 5000 ? Math.round(b.area * 100) / 100 : null,
    message: text(b.message, 6000),
  };
  if (!kind) return { ok: false, problem: "text" };
  if (value.name.length < 2) return { ok: false, problem: "name" };
  if (value.phone && !/^\+?\d{7,15}$/.test(value.phone)) return { ok: false, problem: "phone" };
  if (value.email && !EMAIL.test(value.email)) return { ok: false, problem: "email" };
  if (!value.phone && !value.email) return { ok: false, problem: "reach" };
  if (!value.message) return { ok: false, problem: "text" };
  return { ok: true, value };
}

/** The arguments of public.submit_website_inquiry. */
export function inquiryArgs(v: InquiryPayload) {
  return {
    p_kind: v.kind,
    p_full_name: v.name,
    p_message: v.message,
    p_phone: v.phone || null,
    p_email: v.email || null,
    p_company: v.company || null,
    p_exhibition: v.exhibition || null,
    p_area_m2: v.area,
    p_locale: v.locale,
  };
}

/** Turns a database refusal into a reason the form can explain. */
export function inquiryProblem(status: number, body: unknown): InquiryProblem {
  const b = (body && typeof body === "object" ? body : {}) as { message?: unknown; code?: unknown };
  const code = /^inquiry:(\w+)$/.exec(typeof b.message === "string" ? b.message : "")?.[1];
  if (code === "name" || code === "reach" || code === "phone" || code === "email" || code === "text" || code === "later") return code;
  // PGRST202: the function is not there yet; 401/403/5xx: the database is not reachable for visitors.
  if (status === 404 || b.code === "PGRST202" || status === 401 || status === 403 || status >= 500) return "unavailable";
  return "unknown";
}

export const inquiryMessages: Record<InquiryProblem, { fa: string; en: string }> = {
  name: { fa: "نام و نام خانوادگی را وارد کنید.", en: "Enter your full name." },
  reach: { fa: "شماره تماس یا ایمیل را وارد کنید تا بتوانیم پاسخ دهیم.", en: "Enter a phone number or an email so we can answer." },
  phone: { fa: "شماره تماس درست نیست.", en: "That phone number doesn't look right." },
  email: { fa: "ایمیل درست نیست.", en: "That email doesn't look right." },
  text: { fa: "متن درخواست را کامل کنید.", en: "Complete the text of your request." },
  later: { fa: "چند درخواست پشت سر هم رسیده است. کمی بعد دوباره بفرستید یا تماس بگیرید.", en: "Several requests arrived in a row. Try again a little later, or call us." },
  unavailable: { fa: "ارسال مستقیم الان در دسترس نیست. لطفاً با ایمیل بفرستید یا تماس بگیرید.", en: "Direct sending isn't available right now. Please use the email option or call us." },
  offline: { fa: "اتصال برقرار نشد. اینترنت را بررسی کنید؛ متن شما پاک نشده است.", en: "Couldn't connect. Check your internet; your text is still here." },
  unknown: { fa: "ارسال نشد. دوباره تلاش کنید یا با ایمیل بفرستید.", en: "That didn't send. Try again, or use the email option." },
};
