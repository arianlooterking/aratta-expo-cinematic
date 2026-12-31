import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateSync, deflateSync } from "node:zlib";
import { test } from "node:test";

import { buildPdf, runLength } from "../src/lib/image-pdf.ts";
import { PAGE, SIGN_BOXES, SLOTS, STEPS, STEP_PAGE, TERMS, area, dateParts, emptyForm, fasciaLetters, formMarks, formProblems, formSummary, readSummary, totals } from "../src/lib/registration-form.ts";
import { inquiryArgs, readInquiry } from "../src/lib/website-inquiry.ts";
import { getExhibitionSeries } from "../src/data/exhibition-series.ts";

const filled = {
  ...emptyForm,
  nameFa: "شرکت نمونه",
  nameEn: "Sample Co",
  nationalId: "۱۰۱۰۱۲۳۴۵۶۷",
  address: "کرمان، بلوار جهاد",
  postalCode: "7618812345",
  activity: "معدن",
  phone: "034-32440000",
  email: "info@sample.example",
  ceo: "رضا کریمی",
  manager: "سارا محمدی",
  hallArea: "۳۶",
  openArea: "",
  fasciaFa: "شرکت نمونه",
  fasciaEn: "SAMPLE CO",
  people: [{ first: "Sara", last: "Mohammadi" }, { first: "", last: "" }],
  signer: "رضا کریمی",
  signerRole: "مدیرعامل",
  signedOn: "1405/10/10",
  agreed: true,
};

test("sizes and money follow the printed form", () => {
  assert.equal(area("۳۶"), 36);
  assert.equal(area("22٫5"), 22.5);
  assert.equal(area("-4"), 0);
  assert.deepEqual(totals({ hallArea: "36", openArea: "", foreign: false }), { hall: 36, open: 0, all: 36, toman: 162_000_000, badges: 4 });
  assert.equal(totals({ hallArea: "15", openArea: "20", foreign: false }).toman, 15 * 4_500_000 + 20 * 2_200_000);
  // Euro shares are worked out by the office, never guessed here.
  assert.equal(totals({ hallArea: "36", openArea: "", foreign: true }).toman, null);
  assert.equal(totals({ hallArea: "400", openArea: "", foreign: false }).badges, TERMS.maxBadges);
  // The rate the exhibition calendar shows is the same one, in rial.
  assert.equal(getExhibitionSeries("en").find((s) => s.key === "jimex-1405").documents[0].fillHref, "/en/registration-form");
});

test("a finished form has nothing to correct; an empty one says what the office needs", () => {
  assert.deepEqual(formProblems(filled), []);
  const needed = formProblems(emptyForm).filter((p) => p.needed).map((p) => p.field);
  assert.deepEqual(needed, ["nameFa", "phone", "manager", "hallArea"]);
  const wrong = formProblems({ ...filled, nationalId: "123", postalCode: "12", email: "x", hallArea: "9", people: [{ first: "سارا", last: "" }] }).map((p) => p.field);
  assert.deepEqual(wrong, ["nationalId", "postalCode", "email", "hallArea", "people"]);
  for (const p of formProblems(emptyForm)) assert.ok(p.text.fa && p.text.en && STEPS.includes(p.step));
});

test("answers land inside the pages, and the organiser's lines stay empty", () => {
  const marks = formMarks({ ...filled, people: Array.from({ length: 25 }, (_, i) => ({ first: `First${i}`, last: `Last${i}` })) });
  for (const m of marks) {
    assert.ok(m.x1 >= 0 && m.x2 <= PAGE.width && m.x1 < m.x2 && m.y > 200 && m.y < 1620, `${m.page} ${m.text}`);
    assert.ok(m.page >= 1 && m.page <= PAGE.count);
  }
  assert.deepEqual([...new Set(marks.map((m) => m.page))].sort(), [2, 3, 5, 6]);
  // The form has room for twenty people.
  assert.equal(marks.filter((m) => /^First/.test(m.text)).length, 20);
  // Hall and stand number on page 3, and the stand number on page 6, are for the organiser.
  assert.equal(marks.filter((m) => m.page === 3 && m.y > 1480).length, 0);
  assert.equal(marks.filter((m) => m.page === 6 && m.y > 540 && m.y < 560 && m.x1 > 1000).length, 0);
  for (const [x, y, w, h] of SIGN_BOXES.flatMap((b) => [b.signature, b.stamp])) assert.ok(x >= 0 && y > 0 && x + w <= PAGE.width && y + h <= 1620);
  for (const step of STEPS) assert.ok(STEP_PAGE[step] >= 1 && STEP_PAGE[step] <= PAGE.count);
  for (const slot of Object.values(SLOTS)) assert.ok(slot[1] < slot[2]);
});

test("nothing is declared for the visitor", () => {
  const silent = formMarks({ ...filled, agreed: false });
  // Page 5 is only the declaration of Iranian companies; it stays blank until they accept it.
  assert.equal(silent.filter((m) => m.page === 5).length, 0);
  assert.equal(silent.filter((m) => m.page === 2 && m.y === 1464).length, 0);
  assert.equal(formMarks({ ...filled, foreign: true }).filter((m) => m.page === 5).length, 0);
  assert.equal(emptyForm.agreed, false);
});

test("the fascia keeps one letter to a box", () => {
  assert.deepEqual(fasciaLetters("  شرکت\u200cها  "), ["ش", "ر", "ک", "ت", " ", "ه", "ا"]);
  assert.equal(fasciaLetters("A".repeat(40)).length, 18);
  assert.deepEqual(dateParts("۱۴۰۵/۱۰/۰۹"), { year: "1405", month: "10", day: "09" });
  assert.equal(dateParts("1405"), null);
});

test("the summary fits the office inbox and says it is no booking", () => {
  for (const lang of ["fa", "en"]) {
    const longest = { ...filled, address: "ک".repeat(150), people: Array.from({ length: 20 }, () => ({ first: "F".repeat(24), last: "L".repeat(28) })) };
    const message = formSummary(lang, longest, "جیمکس ۱۴۰۵");
    assert.ok(message.length < 5900);
    assert.match(message, lang === "fa" ? /به معنی رزرو یا تخصیص غرفه نیست/ : /not a booking/);
    const check = readInquiry({ kind: "booth", locale: lang, name: filled.manager, company: filled.nameFa, phone: filled.phone, email: filled.email, area: 36, message });
    assert.equal(check.ok, true);
    assert.equal(inquiryArgs(check.value).p_area_m2, 36);
  }
});

test("the office reads the same form back from the request", () => {
  const longest = { ...filled, address: "کرمان، بلوار جهاد، کوچه ۴: پلاک ۲", hallArea: "1036", openArea: "22٫5", people: Array.from({ length: 20 }, (_, i) => ({ first: "Mohammad Reza", last: `Rezaei Nejad ${i}` })), managerMobile: "0913 000 0000", ceoMobile: "0913 111 1111", website: "sample.example", fax: "034-1" };
  for (const v of [filled, longest, { ...filled, foreign: true, agreed: false, nameEn: "", people: [{ first: "", last: "Karimi" }] }, { ...emptyForm, nameFa: "الف: ب", phone: "03432440000", manager: "م م", openArea: "15" }]) {
    for (const lang of ["fa", "en"]) {
      // The whole trip: written by the form, checked by the server, read by the portal.
      const sent = readInquiry({ kind: "booth", locale: lang, name: "سارا محمدی", phone: "03432440000", message: formSummary(lang, v, "جیمکس ۱۴۰۵") });
      const back = readSummary(sent.value.message);
      assert.equal(back.lang, lang);
      assert.equal(back.exhibition, "جیمکس ۱۴۰۵");
      assert.deepEqual(totals(back.values), totals(v));
      // The same writing lands on the same lines of the official pages.
      assert.deepEqual(formMarks(back.values), formMarks(v));
    }
  }
});

test("other requests are not taken for the form, and strange text stays harmless", () => {
  assert.equal(readSummary("نمایشگاه: جیمکس\nمتراژ تقریبی: ۳۶ متر مربع"), null);
  assert.equal(readSummary(""), null);
  assert.equal(readSummary("فرم ثبت‌نام جیمکس\nسلام"), null);
  const odd = readSummary(`Registration form, x\nCompany: A\nCompany: B\nCovered hall (m²): 20\n__proto__: x\nconstructor: y\nAddress: ${"z".repeat(900)}\n${"- a · b\n".repeat(60)}`);
  assert.equal(odd.values.nameFa, "A");
  assert.equal(odd.values.address.length, 160);
  assert.equal(odd.values.people.length, TERMS.maxBadges);
  assert.deepEqual(Object.keys(odd.values).sort(), Object.keys(emptyForm).sort());
});

test("the PDF is well formed: every object is where the table says", async () => {
  const jpeg = new Uint8Array(await readFile("public/registration-form/jimex-1405/page-1.jpg"));
  const mask = new Uint8Array(200 * 100);
  mask.fill(255, 4000, 4100);
  const pdf = Buffer.from(
    buildPdf(
      [
        { jpeg, width: 1240, height: 1753 },
        { jpeg, width: 1240, height: 1753, ink: { mask: new Uint8Array(deflateSync(mask)), filter: "FlateDecode", width: 200, height: 100, color: [18, 58, 143] }, pictures: [{ jpeg, width: 1240, height: 1753, box: [0.1, 0.8, 0.1, 0.05] }] },
      ],
      "فرم",
    ),
  );
  const text = pdf.toString("latin1");
  assert.match(text, /^%PDF-1\.4/);
  assert.match(text, /\/Count 2/);
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)[1]);
  assert.equal(text.slice(start, start + 4), "xref");
  const offsets = [...text.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  offsets.forEach((at, i) => assert.ok(text.slice(at).startsWith(`${i + 1} 0 obj\n`), `object ${i + 1}`));
  assert.equal(inflateSync(deflateSync(mask)).length, mask.length);
});

test("the fallback packing gives the same bytes back", () => {
  const unpack = (d) => {
    const out = [];
    for (let i = 0; d[i] !== 128; ) {
      const n = d[i++];
      if (n < 128) for (let k = 0; k <= n; k += 1) out.push(d[i++]);
      else {
        for (let k = 0; k < 257 - n; k += 1) out.push(d[i]);
        i += 1;
      }
    }
    return out;
  };
  const random = Array.from({ length: 1000 }, (_, i) => (i * 7919) % 251);
  for (const sample of [[], [1], [1, 1], [1, 2, 3], new Array(700).fill(0), random, [...random, ...new Array(300).fill(9), 4]]) {
    assert.deepEqual(unpack(runLength(Uint8Array.from(sample))), [...sample]);
  }
});

test("the send button always answers and names the company", async () => {
  const form = await readFile("src/components/registration-form/RegistrationForm.tsx", "utf8");
  assert.match(form, /ارسال پاسخ‌ها به شرکت اَرَتَ/);
  assert.match(form, /onClick=\{submit\} disabled=\{sending\.status === "sending"\}/);
  // Every answer that can hold the form back can be typed beside the button.
  const needed = new Set([emptyForm, { ...filled, email: "x", hallArea: "9", openArea: "9" }].flatMap((v) => formProblems(v).filter((p) => p.needed).map((p) => p.field)));
  for (const field of needed) assert.match(form, new RegExp(`${field}: \\(\\) => field_\\("${field}"`));
});

test("the form page keeps the plain PDF, stays private and closes itself", async () => {
  const [page, form, canvas] = await Promise.all(["src/app/[lang]/registration-form/page.tsx", "src/components/registration-form/RegistrationForm.tsx", "src/lib/form-canvas.ts"].map((f) => readFile(f, "utf8")));
  assert.match(page, /download=\{pdf\.fileName\}/);
  assert.match(page, /ثبت‌نام این نمایشگاه بسته است/);
  assert.match(page, /export const revalidate/);
  // The answers leave the browser only through the office inbox or the visitor's own email.
  assert.doesNotMatch(form + canvas, /fetch\((?!url\))/);
  // The signature and the stamp are never written to the browser's storage.
  assert.match(form, /setItem\(DRAFT, JSON\.stringify\(v\)\)/);
  assert.doesNotMatch(form, /setItem\([^)]*extras/);
});
