import assert from "node:assert/strict";
import { test } from "node:test";

import { cleanCell, companyKey, fieldFor, hasCompanyColumn, importRows, parseCsv, phonesIn, planSheet, readCompanies, splitKnown } from "../src/lib/portal/company-import.ts";
import { companyKey as workbookKey } from "../scripts/workbook/normalize.mjs";

test("column titles are recognised in Persian and English", () => {
  const cases = { "نام شرکت": "company", "اسامی شرکت ها": "company", "Company": "company", "اسم رابط": "contact", "مدیر عامل": "contact", "تلفن همراه": "phone", "شماره تماس": "phone", "Mobile": "phone", "حوزه فعالیت": "sector", "آدرس": "address", "ایمیل": "email", "نام انگلیسی شرکت": "name_en", "سمت": "job_title", "توضیحات": "notes", "شناسه ملی": "national_id", "ردیف": null, "": null };
  for (const [title, field] of Object.entries(cases)) assert.equal(fieldFor(title), field, title);
});

test("the title row is found under a banner and rows become companies with contacts", () => {
  const plan = planSheet({
    name: "CRM",
    rows: [
      ["لیست شرکت های معدنی ۱۴۰۵"],
      ["ردیف", "نام شرکت", "اسم رابط", "شماره تماس", "حوزه فعالیت", "شهر"],
      [1, "شركت فولاد كرمان", "علی رضایی ۰۹۱۳۱۲۳۴۵۶۷", null, "فولاد", "کرمان"],
      [2, "فولاد کرمان", "مریم کریمی", 9131112233, null, null],
      [3, "معدن‌یار", null, "034-32450000 / 09120000000", null, "جیرفت"],
      [null, "جمع", null, null, null, null],
      [null, null, null, null, null, null],
    ],
  });
  assert.equal(plan.headerRow, 1);
  assert.equal(hasCompanyColumn(plan), true);
  const companies = readCompanies([plan]);
  assert.equal(companies.length, 2);
  const steel = companies[0];
  assert.equal(steel.name, "شرکت فولاد کرمان");
  assert.equal(steel.fields.phone, "09131234567");
  assert.deepEqual(steel.contacts.map((c) => [c.full_name, c.phone]), [["علی رضایی", "09131234567"], ["مریم کریمی", "09131112233"]]);
  assert.equal(companies[1].fields.phone, "03432450000");
  const { companies: rows, contacts } = importRows(companies, (() => { let n = 0; return () => `id${n++}`; })(), "me");
  assert.equal(rows[0].import_key, `company:${steel.key}`);
  assert.equal(contacts[0].company_id, rows[0].id);
  assert.deepEqual(contacts.map((c) => c.is_primary), [true, false]);
});

test("companies already on file are left alone, archived ones too", () => {
  const found = readCompanies([planSheet({ name: "x", rows: [["Company", "نام انگلیسی"], ["شرکت الف"], ["ب جدید", "Beta Co"], ["پ تازه"]] })]);
  const { fresh, known } = splitKnown(found, [{ name_fa: "الف", name_en: null, import_key: null }, { name_fa: "بتا", name_en: "beta co", import_key: null }]);
  assert.deepEqual(fresh.map((f) => f.name), ["پ تازه"]);
  assert.equal(known, 2);
});

test("a list without a company column says so", () => {
  assert.equal(hasCompanyColumn(planSheet({ name: "x", rows: [["a", "b"], ["1", "2"]] })), false);
});

test("the key matches the office workbook import", () => {
  for (const name of ["شرکت فولاد كرمان", "معدن‌یار (سهامی)", "Aratta Expo Co."]) assert.equal(companyKey(name), workbookKey(name));
});

test("csv files in the usual dialects are read", () => {
  assert.deepEqual(parseCsv('\ufeffنام شرکت;تلفن\r\n"الف; ب";021\r\n'), [["نام شرکت", "تلفن"], ["الف; ب", "021"]]);
  assert.deepEqual(parseCsv('a,b\n"x ""y""\nz",2'), [["a", "b"], ['x "y"\nz', "2"]]);
  assert.equal(cleanCell(new Date("nope")), "");
  assert.deepEqual(phonesIn("+98 912 123 4567 - 021 8888 7777"), ["09121234567", "02188887777"]);
  assert.deepEqual(phonesIn("09121234567 09131234567"), ["09121234567", "09131234567"]);
  assert.deepEqual(phonesIn("0912 123 4567"), ["09121234567"]);
});
