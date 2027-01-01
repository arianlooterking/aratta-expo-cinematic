// Which exhibition each sheet of the office's "CRM of Exhibitions" workbook
// belongs to. The hall drawings carry the edition in their banner; the lists
// were matched by the dates, companies and booth codes they share with them.
import { normalizeText } from "./normalize.mjs";

/** Exhibitions the public site does not list; the others are matched by slug. */
export const EXTRA = [
  { slug: "simex-1402", name_fa: "نمایشگاه معدن سیرجان", year_label: "1402" },
  { slug: "sice-6", name_fa: "ششمین نمایشگاه زنجیره تامین مس، فولاد و انرژی کرمان", year_label: "1404" },
  { slug: "hormozgan-steel", name_fa: "نمایشگاه فولاد هرمزگان", year_label: null },
  { slug: "idex-kerman", name_fa: "نمایشگاه آیدکس کرمان", year_label: null },
  { slug: "conference-1402", name_fa: "همایش", year_label: "1402" },
];
export const LISTED = [
  { slug: "kimex-8", name_fa: "هشتمین نمایشگاه معدن کرمان (کیمکس ۸)", year_label: "1403" },
  { slug: "kimex-9", name_fa: "نهمین نمایشگاه معدن کرمان (کیمکس ۹)", year_label: "1404" },
  { slug: "kimex-10", name_fa: "دهمین نمایشگاه معدن کرمان (کیمکس ۱۰)", year_label: "1405" },
  { slug: "sice-4", name_fa: "چهارمین نمایشگاه زنجیره تامین فولاد و مس", year_label: "1402" },
  { slug: "sice-5", name_fa: "پنجمین نمایشگاه زنجیره تامین فولاد و مس", year_label: "1403" },
  { slug: "simex-2024", name_fa: "نمایشگاه معدن سیرجان (سیمکس)", year_label: "1403" },
];

const KHAJOO = "سالن خواجوی کرمانی";
const MES = "سالن مس";
const BASTANI = "سالن باستانی پاریزی";

const hall = (exhibition, name, more) => ({ kind: "hall_map", exhibition, hall: name, ...more });
const list = (kind, exhibition, more) => ({ kind, exhibition, ...more });
const skip = (reason) => ({ kind: "skip", exhibition: null, reason });
const COPY = skip("Copy of the final drawing");
const DRAFT = skip("Earlier drawing of the same hall");

const SHEETS = {
  // KIMEX 8, 1403
  "سالن خواجوی کرمانی معدن": hall("kimex-8", KHAJOO),
  "سالن مس معدن": hall("kimex-8", MES),
  "سالن باستانی پاریزی معدن": hall("kimex-8", BASTANI),
  "پیش فاکتور معدن": list("invoices", "kimex-8", { vat: 0.09 }),
  "غرفه سازی و کف نمایشگاه معدن": list("booth_build", "kimex-8"),
  "تجهیزات نمایشگاه معدن 1403": list("equipment_matrix", "kimex-8"),
  "اسامی شرکت کنندگان معدن 1403-14": list("contacts", "kimex-8", { stage: "contacted" }),
  // Steel and copper 4, 1402
  "مس فولاد": hall("sice-4", MES),
  "سالن خواجوی کرمانی فولاد": hall("sice-4", KHAJOO),
  "سالن باستانی پاریزی فولاد": hall("sice-4", BASTANI),
  "پیش فاکتور فولاد": list("invoices", "sice-4", { vat: 0.09 }),
  "غرفه سازی و کف": list("booth_build", "sice-4", { vat: 0.09 }),
  // Steel and copper 5, 1403
  "نمایشگاه زنجیره مس و فولاد - سا": hall("sice-5", MES),
  Sheet91: hall("sice-5", BASTANI),
  Sheet92: hall("sice-5", KHAJOO),
  Sheet66: DRAFT,
  Sheet67: DRAFT,
  "پیش فاکتور های 1403 فولاد کامل": list("invoices", "sice-5"),
  "غرفه سازی نمایشگاه زنجیره مس و": list("booth_build", "sice-5"),
  "تجهیزات نمایشگاه فولاد1403": list("equipment_matrix", "sice-5"),
  // KIMEX 9, 1404
  "سالن خواجوی کرمانی 1404": hall("kimex-9", KHAJOO),
  "سالن مس معدن 1404": hall("kimex-9", MES),
  "سالن باستانی پاریزی معدن 1404": hall("kimex-9", BASTANI),
  "پیش فاکتور نمایشگاه معدن 1404": list("invoices", "kimex-9"),
  "غرفه سازی نمایشگاه معدن 1404": list("booth_build", "kimex-9"),
  "تجهیزات اسپیسی ها": list("equipment_list", "kimex-9"),
  "تجهیزات غرفه سازی ها": list("equipment_list", "kimex-9"),
  "ضمانت تخلیه": list("guarantees", "kimex-9"),
  // KIMEX 10, 1405: planned for Kerman, held in Rafsanjan
  "نمایشگاهه معدن کرمان 1405": hall("kimex-10", "سالن نمایشگاه رفسنجان", { cancelled: ["P43", "P45"] }),
  "پیش فاکتور معدن 1405": list("invoices", "kimex-10"),
  "سالن خواجوی کرمانی 1405": DRAFT,
  "سالن باستانی پاریزی معدن 1405": DRAFT,
  "سالن مس معدن 1405": DRAFT,
  "کف سازی": COPY,
  "تجهیزات رزرو شده": COPY,
  "پارتیشن": COPY,
  "غرفه سازی": COPY,
  // Sirjan, 1403 and the one billed with the 1402 rate
  "پیش فاکتور های نمایشگاه سیرجان": list("invoices", "simex-2024"),
  "غرفه سازی معدن سیرجان 1403": list("booth_build", "simex-2024"),
  "پیش فاکتورهای نمایشگاه سیرجان 1": list("invoices", "simex-2024", { contactsOnly: true, stage: "proposal" }),
  "تجهیزات سیرجان": list("equipment_matrix", "simex-2024"),
  "معدن سیرجان": hall("simex-1402", "سالن نمایشگاه سیرجان"),
  "پیش فاکتور نمایشگاه سیرجان": list("invoices", "simex-1402", { vat: 0.09 }),
  "لیست شرکت های معدن سیرجان": list("contacts", "simex-1402"),
  // The rest
  "سالن باستانی پاریزی فولاد 1404": hall("sice-6", BASTANI),
  "سالن خواجوی کرمانی فولاد 1404": hall("sice-6", KHAJOO),
  "فولاد هرمزگان": hall("hormozgan-steel", "سالن فولاد هرمزگان"),
  "تجهیزات نمایشگاه آیدکس کرمان": list("equipment_matrix", "idex-kerman"),
  "پیش فاکتور همایش": list("invoices", "conference-1402", { vat: 0.09 }),
  "نمایشگاه جیرفت 1405": skip("Already in the portal; its booths are changed there"),
  "لیست پرواز": skip("Guest flights have no page in the portal yet"),
  Sheet88: skip("Empty sheet"),
  // Phone books and follow-ups that belong to no single exhibition
  CRM: list("crm", null),
  "crmمعدن": list("crm", null, { tag: "معدن" }),
  "crmشیرینی شکلات": list("crm", null, { tag: "شیرینی و شکلات" }),
  "crm نمایشگاه خودرو": list("crm", null, { tag: "خودرو" }),
  "کارگاه اموزشی": skip("People booked on a workshop, not companies"),
  "اسامی شرکت کنندگان": list("contacts", null),
  "CRM سامانه پیامکی": list("contacts", null, { tag: "پیامک" }),
};

export const keyOf = (name) => normalizeText(name).toLowerCase();
export const KNOWN = new Map(Object.entries(SHEETS).map(([name, use]) => [keyOf(name), use]));

/** Enough familiar sheets that this must be the office's own workbook. */
export function isArattaWorkbook(sheetNames) {
  return sheetNames.filter((n) => KNOWN.has(keyOf(n))).length >= 8;
}
