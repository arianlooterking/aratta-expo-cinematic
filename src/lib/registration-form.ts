// The official JIMEX 1405 registration form, filled in on the website: what each
// field may hold and where it is written on the printed pages. Pure helpers,
// shared by the form page and the tests. The rates, sizes and limits are the
// ones printed on the form itself (public/downloads/jimex-1405-registration-form.pdf).

import { EMAIL, firstPhone } from "./website-inquiry.ts";

export type FormLang = "fa" | "en";

/** The printed pages are 1240 x 1753 pixels; every position below is in those pixels. */
export const PAGE = { width: 1240, height: 1753, count: 7 } as const;

export const TERMS = {
  /** Smallest stand, in the hall and in the open air (page 2). */
  minArea: 15,
  /** Toman a square metre, space only (page 2). */
  hallRate: 4_500_000,
  openRate: 2_200_000,
  /** Letters that fit on the fascia (page 3). */
  fasciaCells: 18,
  /** Two badges for every 15 m² (page 6), and the lines the form has for them. */
  badgesPer: { area: 15, people: 2 },
  maxBadges: 20,
} as const;

export type Person = { first: string; last: string };

export type FormValues = {
  nameFa: string;
  nameEn: string;
  nationalId: string;
  address: string;
  postalCode: string;
  activity: string;
  phone: string;
  fax: string;
  ceo: string;
  ceoMobile: string;
  manager: string;
  managerMobile: string;
  email: string;
  website: string;
  hallArea: string;
  openArea: string;
  /** Foreign exhibitor, or shows a foreign brand: the form prices these partly in euro. */
  foreign: boolean;
  fasciaFa: string;
  fasciaEn: string;
  people: Person[];
  signer: string;
  signerRole: string;
  /** Persian date, "1405/10/09" in any digits. */
  signedOn: string;
  agreed: boolean;
};

export const emptyForm: FormValues = {
  nameFa: "",
  nameEn: "",
  nationalId: "",
  address: "",
  postalCode: "",
  activity: "",
  phone: "",
  fax: "",
  ceo: "",
  ceoMobile: "",
  manager: "",
  managerMobile: "",
  email: "",
  website: "",
  hallArea: "",
  openArea: "",
  foreign: false,
  fasciaFa: "",
  fasciaEn: "",
  people: [{ first: "", last: "" }],
  signer: "",
  signerRole: "",
  signedOn: "",
  agreed: false,
};

export const latinDigits = (text: string) =>
  text.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
export const persianDigits = (text: string | number) => String(text).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

const digitsOnly = (text: string) => latinDigits(text).replace(/\D/g, "");

/** A number of square metres, or 0 when the field is empty or not a number. */
export function area(text: string) {
  const value = Number.parseFloat(latinDigits(text).replace(/[٫,]/g, "."));
  return Number.isFinite(value) && value > 0 ? Math.min(Math.round(value * 10) / 10, 9999) : 0;
}

export function totals(v: Pick<FormValues, "hallArea" | "openArea" | "foreign">) {
  const hall = area(v.hallArea);
  const open = area(v.openArea);
  const all = Math.round((hall + open) * 10) / 10;
  return {
    hall,
    open,
    all,
    /** Null when the form's own rule needs the office: foreign brands pay partly in euro. */
    toman: v.foreign || !all ? null : Math.round(hall * TERMS.hallRate + open * TERMS.openRate),
    badges: Math.min(TERMS.maxBadges, Math.floor(all / TERMS.badgesPer.area) * TERMS.badgesPer.people),
  };
}

/** The letters in the cells of the fascia: one cell each, a space is an empty cell. */
export function fasciaLetters(text: string) {
  return Array.from(text.replace(/\u200c/g, " ").replace(/\s+/g, " ").trim()).slice(0, TERMS.fasciaCells);
}

/** People with a name, in the order of the form's lines. */
export const namedPeople = (people: readonly Person[]) => people.map((p) => ({ first: p.first.trim(), last: p.last.trim() })).filter((p) => p.first || p.last);

export type StepKey = "company" | "stand" | "fascia" | "people" | "sign" | "finish";
export const STEPS: readonly StepKey[] = ["company", "stand", "fascia", "people", "sign", "finish"];
/** The printed page each step writes on first. */
export const STEP_PAGE: Record<StepKey, number> = { company: 2, stand: 2, fascia: 3, people: 6, sign: 5, finish: 2 };

type Text = Record<FormLang, string>;
export type FormProblem = { field: keyof FormValues; step: StepKey; /** Needed before it can be sent to the office. */ needed: boolean; text: Text };

const LATIN = /^[A-Za-z][A-Za-z .'-]*$/;

export function formProblems(v: FormValues): FormProblem[] {
  const out: FormProblem[] = [];
  const add = (field: keyof FormValues, step: StepKey, needed: boolean, fa: string, en: string) => out.push({ field, step, needed, text: { fa, en } });
  const filled = (text: string) => text.trim().length > 1;
  const t = totals(v);

  if (!filled(v.nameFa)) add("nameFa", "company", true, "نام شرکت را بنویسید.", "Enter the company name.");
  if (!v.nationalId.trim()) add("nationalId", "company", false, "شناسهٔ ملی شرکت خالی است.", "The company's national ID is empty.");
  else if (digitsOnly(v.nationalId).length !== 11) add("nationalId", "company", false, "شناسهٔ ملی شرکت ۱۱ رقم دارد.", "A company national ID has 11 digits.");
  if (!filled(v.address)) add("address", "company", false, "نشانی دفتر مرکزی خالی است.", "The head office address is empty.");
  if (v.postalCode.trim() && digitsOnly(v.postalCode).length !== 10) add("postalCode", "company", false, "کد پستی ۱۰ رقم دارد.", "A postal code has 10 digits.");
  if (!firstPhone(v.phone)) add("phone", "company", true, "شمارهٔ تلفن شرکت را کامل بنویسید.", "Enter the company's full phone number.");
  for (const field of ["ceoMobile", "managerMobile"] as const) {
    const n = digitsOnly(v[field]);
    if (v[field].trim() && (n.length < 10 || n.length > 15)) add(field, "company", false, "شمارهٔ همراه کامل نیست.", "The mobile number is not complete.");
  }
  if (!filled(v.manager) && !filled(v.ceo)) add("manager", "company", true, "نام مسئول غرفه یا مدیرعامل را بنویسید.", "Enter the stand manager's or the chief executive's name.");
  if (v.email.trim() && !EMAIL.test(v.email.trim())) add("email", "company", true, "نشانی ایمیل درست نیست.", "The email address is not right.");

  if (!t.all) add("hallArea", "stand", true, "متراژ غرفه را بنویسید.", "Enter the stand area.");
  if (t.hall && t.hall < TERMS.minArea) add("hallArea", "stand", true, "حداقل متراژ در سالن ۱۵ متر مربع است.", "The smallest stand in the hall is 15 m².");
  if (t.open && t.open < TERMS.minArea) add("openArea", "stand", true, "حداقل متراژ در فضای باز ۱۵ متر مربع است.", "The smallest stand in the open air is 15 m².");

  if (!fasciaLetters(v.fasciaFa).length) add("fasciaFa", "fascia", false, "نام روی سردر خالی است.", "The name for the fascia is empty.");

  const people = namedPeople(v.people);
  if (!people.length) add("people", "people", false, "نام کسی برای کارت شناسایی نوشته نشده است.", "No one is listed for a badge yet.");
  if (people.some((p) => (p.first && !LATIN.test(p.first)) || (p.last && !LATIN.test(p.last)))) add("people", "people", false, "نام‌های کارت شناسایی باید لاتین باشند.", "Badge names must be in Latin letters.");
  if (t.badges && people.length > t.badges) add("people", "people", false, "تعداد نام‌ها از سهم کارت این متراژ بیشتر است.", "There are more names than badges for this area.");

  if (!filled(v.signer)) add("signer", "sign", false, "نام امضاکننده خالی است.", "The signatory's name is empty.");
  if (!v.agreed) add("agreed", "sign", false, "متن تعهد هنوز تأیید نشده است.", "The declaration has not been accepted yet.");
  return out;
}

/** The three parts of a Persian date, for the page that has a slot for each. */
export function dateParts(text: string) {
  const parts = latinDigits(text).split(/\D+/).filter(Boolean);
  return parts.length === 3 ? { year: parts[0], month: parts[1], day: parts[2] } : null;
}

export type Mark = {
  page: number;
  text: string;
  /** The space the writing may take, in page pixels, and its baseline. */
  x1: number;
  x2: number;
  y: number;
  size: number;
  align?: "right" | "left" | "center";
  dir?: "rtl" | "ltr";
  /** May wrap onto a second line above the baseline. */
  wrap?: boolean;
};

type Slot = readonly [page: number, x1: number, x2: number, y: number];

/** The line on the printed pages where each answer goes, for the writing and for the marker that follows the cursor. */
export const SLOTS: Partial<Record<keyof FormValues, Slot>> = {
  nameFa: [2, 376, 758, 391],
  nameEn: [2, 376, 758, 391],
  nationalId: [2, 52, 210, 391],
  address: [2, 580, 1030, 437],
  postalCode: [2, 56, 492, 437],
  activity: [2, 698, 1076, 483],
  phone: [2, 393, 638, 483],
  fax: [2, 56, 324, 483],
  ceo: [2, 902, 1076, 528],
  ceoMobile: [2, 621, 794, 528],
  manager: [2, 317, 470, 528],
  managerMobile: [2, 55, 208, 528],
  email: [2, 588, 1042, 574],
  website: [2, 54, 487, 574],
  hallArea: [2, 888, 1098, 679],
  openArea: [2, 888, 1098, 679],
  fasciaFa: [3, 30, 1208, 1043],
  fasciaEn: [3, 30, 1208, 1234],
  signer: [2, 589, 748, 1538],
  signerRole: [3, 800, 1145, 1428],
  signedOn: [2, 1014, 1142, 1538],
};

/** Where every answer is written on the printed pages. Lines left for the organiser stay empty. */
export function formMarks(v: FormValues): Mark[] {
  const marks: Mark[] = [];
  const t = totals(v);
  const name = v.nameFa.trim();
  const put = (page: number, text: string, x1: number, x2: number, y: number, more: Partial<Mark> = {}) => {
    const value = text.trim();
    if (value) marks.push({ page, text: value, x1, x2, y, size: 21, align: "center", dir: "rtl", ...more });
  };
  const at = (field: keyof FormValues, text: string, more?: Partial<Mark>) => {
    const slot = SLOTS[field];
    if (slot) put(slot[0], text, slot[1], slot[2], slot[3], more);
  };
  const number = (text: string) => persianDigits(text.trim());
  const ltr = { dir: "ltr" as const };

  // Page 2: the company, the stand and the declaration.
  at("nameFa", [name, v.nameEn.trim()].filter(Boolean).join(" / "));
  at("nationalId", number(v.nationalId), ltr);
  at("address", persianDigits(v.address), { wrap: true, size: 20 });
  at("postalCode", number(v.postalCode), ltr);
  at("activity", v.activity, { size: 20 });
  at("phone", number(v.phone), ltr);
  at("fax", number(v.fax), ltr);
  at("ceo", v.ceo, { size: 20 });
  at("ceoMobile", number(v.ceoMobile), { ...ltr, size: 20 });
  at("manager", v.manager, { size: 20 });
  at("managerMobile", number(v.managerMobile), { ...ltr, size: 20 });
  at("email", v.email, ltr);
  at("website", v.website, ltr);
  const metres = (n: number) => persianDigits(n).replace(".", "٫");
  at("hallArea", t.hall && t.open ? `${metres(t.hall)} سالن + ${metres(t.open)} فضای باز` : t.open ? `${metres(t.open)} (فضای باز)` : t.hall ? `${metres(t.hall)} (سالن)` : "", { size: 19 });
  put(2, t.toman ? persianDigits(t.toman.toLocaleString("en-US")).replace(/,/g, "٬") : "", 607, 787, 679, { ...ltr, size: 19 });

  if (v.agreed) {
    put(2, v.signer, 1012, 1123, 1464, { size: 17 });
    put(2, name, 628, 763, 1464, { size: 17 });
  }
  at("signedOn", number(v.signedOn), { ...ltr, size: 17 });
  at("signer", v.signer, { size: 17 });

  // Page 3: the fascia.
  put(3, name, 110, 985, 779, { align: "right" });
  put(3, number(v.phone), 640, 1095, 835, { ...ltr, align: "right" });
  put(3, number(v.fax), 110, 552, 835, { ...ltr, align: "right" });
  const cell = (1208 - 30) / TERMS.fasciaCells;
  fasciaLetters(v.fasciaFa).forEach((letter, i) => put(3, letter, 1208 - (i + 1) * cell, 1208 - i * cell, 1043, { size: 40 }));
  fasciaLetters(v.fasciaEn).forEach((letter, i) => put(3, letter, 30 + i * cell, 30 + (i + 1) * cell, 1234, { ...ltr, size: 40 }));
  const applicant = [v.signer.trim(), v.signerRole.trim()].filter(Boolean).join("، ");
  at("signerRole", applicant, { align: "right" });
  put(3, number(v.signedOn), 560, 770, 1428, ltr);

  // Page 5: Iranian companies that pay in rial.
  if (v.agreed && !v.foreign) {
    put(5, v.signer, 835, 1018, 1099);
    put(5, name, 430, 700, 1099);
    const date = dateParts(v.signedOn);
    if (date) {
      put(5, persianDigits(date.day), 948, 984, 1417, ltr);
      put(5, persianDigits(date.month), 893, 938, 1417, ltr);
      put(5, persianDigits(date.year), 845, 885, 1417, { ...ltr, size: 19 });
    }
  }

  // Page 6: badges.
  put(6, name, 565, 840, 521, { size: 18 });
  put(6, t.all ? `${metres(t.all)} م۲` : "", 230, 301, 521, { size: 17 });
  put(6, number(v.phone), 307, 718, 551, { ...ltr, size: 18 });
  put(6, number(v.fax), 668, 1130, 580, { ...ltr, size: 18 });
  put(6, applicant, 183, 419, 580, { size: 18 });
  put(6, number(v.signedOn), 944, 1130, 610, { ...ltr, size: 18 });
  const top = [963, 1015, 1068, 1120, 1173];
  const bottom = [1338, 1390, 1443, 1495, 1548];
  const blocks = [
    { first: [883, 1099], last: [637, 883], rows: top },
    { first: [323, 540], last: [77, 323], rows: top },
    { first: [879, 1096], last: [633, 879], rows: bottom },
    { first: [320, 536], last: [74, 320], rows: bottom },
  ];
  namedPeople(v.people)
    .slice(0, TERMS.maxBadges)
    .forEach((person, i) => {
      const block = blocks[Math.floor(i / 5)];
      const y = block.rows[i % 5] - 18;
      put(6, person.first, block.first[0] + 8, block.first[1] - 8, y, ltr);
      put(6, person.last, block.last[0] + 8, block.last[1] - 8, y, ltr);
    });
  return marks;
}

/** Boxes for the signature and the company stamp, on the pages that ask for them. */
export const SIGN_BOXES: ReadonlyArray<{ page: number; signature: [number, number, number, number]; stamp: [number, number, number, number]; rialOnly?: boolean }> = [
  { page: 2, signature: [360, 1488, 150, 88], stamp: [258, 1494, 90, 90] },
  { page: 3, signature: [150, 1392, 190, 92], stamp: [60, 1378, 118, 118] },
  { page: 5, signature: [498, 1430, 200, 100], stamp: [186, 1428, 140, 140], rialOnly: true },
  { page: 6, signature: [700, 590, 130, 54], stamp: [592, 588, 68, 68] },
];

/** The labels of the summary, one answer to a line, so the portal can read the form back from it. */
const LABELS = {
  nameFa: { fa: "نام شرکت", en: "Company" },
  nameEn: { fa: "نام انگلیسی شرکت", en: "Company in English" },
  nationalId: { fa: "شناسهٔ ملی", en: "National ID" },
  activity: { fa: "زمینهٔ فعالیت", en: "Field of activity" },
  address: { fa: "نشانی", en: "Address" },
  postalCode: { fa: "کد پستی", en: "Postal code" },
  phone: { fa: "تلفن", en: "Phone" },
  fax: { fa: "فکس", en: "Fax" },
  email: { fa: "ایمیل", en: "Email" },
  website: { fa: "وب‌سایت", en: "Website" },
  manager: { fa: "مسئول غرفه", en: "Stand manager" },
  managerMobile: { fa: "همراه مسئول غرفه", en: "Stand manager's mobile" },
  ceo: { fa: "مدیرعامل", en: "Chief executive" },
  ceoMobile: { fa: "همراه مدیرعامل", en: "Chief executive's mobile" },
  hallArea: { fa: "سالن سرپوشیده (متر مربع)", en: "Covered hall (m²)" },
  openArea: { fa: "فضای باز (متر مربع)", en: "Open air (m²)" },
  fasciaFa: { fa: "سردر فارسی", en: "Fascia in Persian" },
  fasciaEn: { fa: "سردر لاتین", en: "Fascia in Latin letters" },
  signer: { fa: "امضاکننده", en: "Signatory" },
  signerRole: { fa: "سمت امضاکننده", en: "Signatory's position" },
  signedOn: { fa: "تاریخ فرم", en: "Date on the form" },
} as const satisfies Partial<Record<keyof FormValues, Text>>;
type Line = keyof typeof LABELS;

const HEADING: Text = { fa: "فرم ثبت‌نام ", en: "Registration form, " };
const FOREIGN: Text = { fa: "شرکت یا برند خارجی: محاسبهٔ ارزی و ریالی با شرکت اَرَتَ", en: "Foreign company or brand: euro and rial share to be worked out by Aratta" };
const AGREED: Text = { fa: "متن تعهد فرم را پذیرفته است.", en: "Has accepted the form's declaration." };
/** Between a first and a last name on a badge line. */
const NAME_GAP = " · ";

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Everything on the form as text, for the office inbox or an email. `readSummary` turns it back into the form. */
export function formSummary(lang: FormLang, v: FormValues, exhibition: string) {
  const fa = lang === "fa";
  const t = totals(v);
  const n = (value: number) => (fa ? value.toLocaleString("fa-IR") : value.toLocaleString("en-US"));
  const metres = (value: number) => (fa ? persianDigits(value).replace(".", "٫") : String(value));
  const line = (key: Line, value: string = v[key]) => (oneLine(value) ? `${LABELS[key][lang]}: ${oneLine(value)}` : null);
  const people = namedPeople(v.people);
  const lines = [
    `${HEADING[lang]}${oneLine(exhibition)}`,
    "",
    ...(["nameFa", "nameEn", "nationalId", "activity", "address", "postalCode", "phone", "fax", "email", "website"] as const).map((key) => line(key)),
    "",
    ...(["manager", "managerMobile", "ceo", "ceoMobile"] as const).map((key) => line(key)),
    "",
    t.hall ? line("hallArea", metres(t.hall)) : null,
    t.open ? line("openArea", metres(t.open)) : null,
    t.toman ? (fa ? `جمع با نرخ چاپ‌شده در فرم: ${n(t.toman)} تومان` : `Total at the form's printed rate: ${n(t.toman)} toman`) : null,
    v.foreign ? FOREIGN[lang] : null,
    "",
    line("fasciaFa", fasciaLetters(v.fasciaFa).join("")),
    line("fasciaEn", fasciaLetters(v.fasciaEn).join("")),
    "",
    people.length ? (fa ? `کارت شناسایی (${n(people.length)} نفر):` : `Badges (${people.length}):`) : null,
    ...people.map((p) => `- ${oneLine(p.first)}${NAME_GAP}${oneLine(p.last)}`),
    "",
    ...(["signer", "signerRole", "signedOn"] as const).map((key) => line(key)),
    v.agreed ? AGREED[lang] : null,
    "",
    fa ? "این فرم درخواست است و به معنی رزرو یا تخصیص غرفه نیست." : "This form is a request, not a booking or a stand allocation.",
  ];
  return lines
    .filter((l): l is string => l !== null)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, 5900);
}

/** The filled-in form inside a website request, or null when the request is something else. Visitors write this text, so it is only ever data. */
export function readSummary(message: string): { lang: FormLang; exhibition: string; values: FormValues } | null {
  const rows = message.split(/\r?\n/);
  const lang = (["fa", "en"] as const).find((l) => rows[0].startsWith(HEADING[l]));
  if (!lang) return null;
  const byLabel = new Map((Object.keys(LABELS) as Line[]).map((key) => [LABELS[key][lang] as string, key]));
  const values: FormValues = { ...emptyForm, people: [] };
  for (const raw of rows.slice(1)) {
    const row = raw.trim();
    if (row === FOREIGN[lang]) values.foreign = true;
    else if (row === AGREED[lang]) values.agreed = true;
    else if (row.startsWith("- ")) {
      const [first, ...last] = raw.trimStart().slice(2).split(NAME_GAP.trim());
      if (values.people.length < TERMS.maxBadges) values.people.push({ first: first.trim().slice(0, 40), last: last.join(" ").trim().slice(0, 40) });
    } else {
      const colon = row.indexOf(": ");
      const key = colon > 0 ? byLabel.get(row.slice(0, colon)) : undefined;
      if (key && !values[key]) values[key] = row.slice(colon + 2).slice(0, 160);
    }
  }
  // A request that only begins like the form has nothing to print.
  if (!values.nameFa || !(values.hallArea || values.openArea)) return null;
  if (!values.people.length) values.people = emptyForm.people;
  return { lang, exhibition: rows[0].slice(HEADING[lang].length).trim(), values };
}
