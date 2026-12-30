// Access requests from people outside the company: the form rules (the same
// as access_request_clean and access_request_sign_up in
// supabase/migrations/20261112140000_access_requests.sql) and how a refusal
// from the database reads. Pure functions so they can be tested in Node.

export const ACCESS_LIMITS = {
  email: 254,
  passwordMin: 10,
  /** bcrypt reads at most 72 bytes. */
  passwordBytes: 72,
  name: 120,
  company: 160,
  jobTitle: 120,
  note: 1000,
  declineReason: 500,
} as const;

export type AccessRequestProblem =
  | "email"
  | "password_short"
  | "password_long"
  | "name"
  | "phone"
  | "too_long"
  | "closed"
  | "later"
  | "staff"
  | "decided"
  | "picture"
  | "email_taken"
  | "unverified_invite"
  | "two_sign_ins"
  | "sign_in"
  | "owner_only"
  | "not_permitted"
  | "offline"
  | "unknown";

const CODES = new Set<AccessRequestProblem>([
  "email",
  "password_short",
  "password_long",
  "name",
  "phone",
  "too_long",
  "closed",
  "later",
  "staff",
  "decided",
  "picture",
  "email_taken",
  "unverified_invite",
  "two_sign_ins",
  "sign_in",
]);

/** Turns an error from the access_request_* functions into a reason a screen can explain. */
export function accessRequestProblem(error: unknown): AccessRequestProblem {
  const failure = (error ?? {}) as { message?: unknown; name?: unknown; code?: unknown };
  const message = typeof failure.message === "string" ? failure.message : "";
  const code = message.match(/access_request:([a-z_]+)/)?.[1] as AccessRequestProblem | undefined;
  if (code && CODES.has(code)) return code;
  if (/Only an owner/i.test(message)) return "owner_only";
  if (/Only admins|permission denied|42501/i.test(message) || failure.code === "42501") return "not_permitted";
  if (failure.name === "AuthRetryableFetchError" || /failed to fetch|networkerror|fetch failed|load failed/i.test(message)) return "offline";
  return "unknown";
}

/** Persian and Arabic digits, spaces, dashes and brackets out; what the database stores. */
export function cleanPhone(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\s().-]/g, "");
}

export type RequestProfile = {
  fullName: string;
  phone: string;
  company?: string;
  jobTitle?: string;
  note?: string;
};

/** First problem with the profile fields, or null. Mirrors access_request_clean. */
export function profileProblem(profile: RequestProfile): AccessRequestProblem | null {
  const name = profile.fullName.trim().replace(/\s+/g, " ");
  if (!name) return "name";
  if (!/^\+?[0-9]{7,15}$/.test(cleanPhone(profile.phone))) return "phone";
  if (
    name.length > ACCESS_LIMITS.name ||
    (profile.company ?? "").trim().length > ACCESS_LIMITS.company ||
    (profile.jobTitle ?? "").trim().length > ACCESS_LIMITS.jobTitle ||
    (profile.note ?? "").trim().length > ACCESS_LIMITS.note
  ) {
    return "too_long";
  }
  return null;
}

/** First problem with a self-registration, or null. Mirrors access_request_sign_up. */
export function signUpProblem(form: RequestProfile & { email: string; password: string }): AccessRequestProblem | null {
  const email = form.email.trim();
  if (email.length > ACCESS_LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "email";
  if (form.password.length < ACCESS_LIMITS.passwordMin) return "password_short";
  if (new TextEncoder().encode(form.password).length > ACCESS_LIMITS.passwordBytes) return "password_long";
  return profileProblem(form);
}

/** What each refusal says, in both languages. */
export const accessRequestMessages: Record<AccessRequestProblem, { fa: string; en: string }> = {
  email: { fa: "ایمیل معتبر نیست.", en: "That email address isn’t valid." },
  password_short: { fa: "گذرواژه باید دست‌کم ۱۰ نویسه باشد.", en: "The password needs at least 10 characters." },
  password_long: { fa: "گذرواژه بیش از اندازه بلند است.", en: "That password is too long." },
  name: { fa: "نام و نام خانوادگی را بنویسید.", en: "Enter your full name." },
  phone: { fa: "شمارهٔ موبایل معتبر نیست.", en: "That mobile number isn’t valid." },
  too_long: { fa: "یکی از بخش‌ها بیش از اندازه بلند است.", en: "One of the fields is too long." },
  closed: { fa: "ثبت‌نام فعلاً بسته است.", en: "Registration is closed right now." },
  later: { fa: "درخواست‌های زیادی رسیده است. کمی بعد دوباره تلاش کنید.", en: "Too many requests right now. Please try again later." },
  staff: { fa: "این حساب از قبل دسترسی دارد.", en: "This account already has access." },
  decided: { fa: "این درخواست بررسی شده و دیگر تغییر نمی‌کند.", en: "This request has been decided and can’t be changed." },
  picture: { fa: "تصویر ذخیره نشد. دوباره انتخابش کنید.", en: "The picture wasn’t saved. Please choose it again." },
  email_taken: { fa: "این ایمیل به حساب دیگری وصل است.", en: "This email belongs to another account." },
  unverified_invite: {
    fa: "ایمیل این درخواست تأیید نشده و با ایمیل یک همکار دعوت‌شده یکی است. برای آن همکار در فهرست کارکنان «گذرواژه شروع» بگذارید.",
    en: "This email isn’t verified and matches an invited colleague. Give that colleague a starting password from the staff list instead.",
  },
  two_sign_ins: {
    fa: "این حساب دو راه ورود دارد، گذرواژه و گوگل یا اپل، که شاید مال دو نفر باشد. درخواست را رد کنید و این فرد را با «دعوت» و گذرواژه شروع اضافه کنید.",
    en: "This account has two ways in, a password and Google or Apple, which may belong to two people. Decline it and add the person through Invite with a starting password.",
  },
  sign_in: { fa: "دوباره وارد شوید.", en: "Please sign in again." },
  owner_only: { fa: "فقط مالک می‌تواند دسترسی مالک بدهد.", en: "Only an owner can grant owner access." },
  not_permitted: { fa: "اجازهٔ این کار را ندارید.", en: "You don’t have permission to do that." },
  offline: { fa: "اتصال برقرار نشد. اینترنت را بررسی کنید.", en: "Couldn’t connect. Check your internet." },
  unknown: { fa: "کار انجام نشد. دوباره تلاش کنید.", en: "That didn’t work. Please try again." },
};

export type AccessRequestState = "pending" | "approved" | "declined";
export type AccessRequestMethod = "google" | "apple" | "email";

/** Which screen a signed-in person without staff access sees. */
export function requestStep(input: {
  request: { state: AccessRequestState } | null;
  staffStatus: "invited" | "active" | "suspended" | null;
  editing?: boolean;
}): "profile" | "waiting" | "declined" | "inactive" {
  if (input.staffStatus === "suspended") return "inactive";
  if (!input.request) return "profile";
  if (input.request.state === "pending") return input.editing ? "profile" : "waiting";
  if (input.request.state === "declined") return "declined";
  // Approved, but the staff record was removed or is not active.
  return "inactive";
}
