import assert from "node:assert/strict";
import { test } from "node:test";

import { cleanPhone, firstPhone, inquiryArgs, inquiryProblem, readInquiry } from "../src/lib/website-inquiry.ts";

const body = (over = {}) => ({ kind: "booth", locale: "fa", name: " سارا  احمدی ", company: "پارس", email: "", phone: "۰۹۱۲ ۱۲۳ ۴۵۶۷", exhibition: "جیمکس", area: 24, message: "درخواست", ...over });

test("a request is cleaned up before it is sent on", () => {
  const r = readInquiry(body());
  assert.equal(r.ok, true);
  assert.equal(r.value.name, "سارا احمدی");
  assert.equal(r.value.phone, "09121234567");
  assert.deepEqual(inquiryArgs(r.value), { p_kind: "booth", p_full_name: "سارا احمدی", p_message: "درخواست", p_phone: "09121234567", p_email: null, p_company: "پارس", p_exhibition: "جیمکس", p_area_m2: 24, p_locale: "fa" });
});

test("incomplete requests say what is missing", () => {
  const problem = (over) => readInquiry(body(over)).problem;
  assert.equal(problem({ name: "س" }), "name");
  assert.equal(problem({ phone: "12" }), "phone");
  assert.equal(problem({ phone: "", email: "a@b" }), "email");
  assert.equal(problem({ phone: "", email: "" }), "reach");
  assert.equal(problem({ message: " " }), "text");
  assert.equal(problem({ kind: "pay" }), "text");
  assert.equal(problem({ website: "http://spam.test" }), "trap");
  for (const junk of [null, 5, "x", []]) assert.equal(readInquiry(junk).ok, false);
  assert.equal(readInquiry(body({ area: 1e9 })).value.area, null);
  assert.equal(readInquiry(body({ message: "x".repeat(9000) })).value.message.length, 6000);
});

test("phones in any digits are accepted", () => {
  assert.equal(cleanPhone("+98 (912) 123-4567"), "+989121234567");
  assert.equal(cleanPhone("٠٩١٢"), "0912");
});

test("a line with two numbers or an extension gives one the office can call", () => {
  assert.equal(firstPhone("۰۳۴-۳۲۴۴۰۰۰۰ داخلی ۲"), "03432440000");
  assert.equal(firstPhone("034-32440000 / 0913 123 4567"), "03432440000");
  assert.equal(firstPhone("03432440000 09131234567"), "03432440000");
  assert.equal(firstPhone("تلفن: +98 (912) 123-4567"), "+989121234567");
  assert.equal(firstPhone("۲"), "");
  assert.equal(firstPhone("نمی‌دانم"), "");
});

test("database refusals map to reasons, a missing function to the email route", () => {
  assert.equal(inquiryProblem(400, { message: "inquiry:later" }), "later");
  assert.equal(inquiryProblem(404, { code: "PGRST202" }), "unavailable");
  assert.equal(inquiryProblem(503, null), "unavailable");
  assert.equal(inquiryProblem(400, { message: "relation secret" }), "unknown");
});
