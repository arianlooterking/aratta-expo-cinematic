import assert from "node:assert/strict";
import { test } from "node:test";

import { canManageWebsite, inquiryRecords, matchInquiryCompany, nameKey, phoneKey, replyLinks, sortInquiries } from "../src/lib/portal/website.ts";

const inquiry = (over = {}) => ({
  id: "q1",
  kind: "booth",
  locale: "fa",
  full_name: "سارا احمدی",
  company: "شرکت فولاد كرمان",
  phone: "+989121234567",
  email: null,
  exhibition_name: "جیمکس ۱۴۰۵",
  exhibition_id: null,
  area_m2: 24,
  message: "متن",
  state: "new",
  assignee_id: null,
  created_at: "2026-12-30T08:00:00Z",
  ...over,
});
const company = (over = {}) => ({ id: "c1", name_fa: "فولاد کرمان", name_en: "Kerman Steel", phone: null, email: null, archived_at: null, ...over });

test("a known company is found by name, phone or email", () => {
  assert.equal(nameKey("شرکت فولاد‌ كرمان"), "فولاد کرمان");
  assert.equal(phoneKey("۰۹۱۲ ۱۲۳ ۴۵۶۷"), phoneKey("+98 912 123 4567"));
  assert.equal(matchInquiryCompany(inquiry(), [company()])?.id, "c1");
  assert.equal(matchInquiryCompany(inquiry({ company: "kerman steel" }), [company()])?.id, "c1");
  assert.equal(matchInquiryCompany(inquiry({ company: "دیگر" }), [company({ phone: "09121234567" })])?.id, "c1");
  assert.equal(matchInquiryCompany(inquiry({ company: null }), [company()], [{ company_id: "c1", phone: "09121234567", email: null }])?.id, "c1");
  assert.equal(matchInquiryCompany(inquiry({ company: null, phone: null, email: "A@b.test" }), [company({ email: "a@B.test" })])?.id, "c1");
  assert.equal(matchInquiryCompany(inquiry({ company: "دیگر" }), [company()]), null);
  assert.equal(matchInquiryCompany(inquiry(), [company({ archived_at: "2026-01-01" })]), null);
  assert.equal(matchInquiryCompany(inquiry({ company: null, phone: null }), [company()]), null, "empty details never match empty records");
});

test("a request becomes a company, a contact and a lead, or joins the company on file", () => {
  const ids = { company: "nc", contact: "nk", deal: "nd" };
  const fresh = inquiryRecords(inquiry(), ids, { existing: null, exhibitionId: "e1", ownerId: "s1" });
  assert.equal(fresh.company.name_fa, "شرکت فولاد كرمان");
  assert.equal(fresh.deal.company_id, "nc");
  assert.deepEqual([fresh.deal.stage, fresh.deal.source, fresh.deal.expected_area_m2, fresh.deal.exhibition_id], ["lead", "website", 24, "e1"]);
  const known = inquiryRecords(inquiry(), ids, { existing: { id: "c1" }, exhibitionId: "e1", ownerId: "s1" });
  assert.equal(known.company, null);
  assert.equal(known.contact.company_id, "c1");
  assert.equal(known.contact.is_primary, false);
});

test("reply links use the visitor's language and an international number", () => {
  assert.match(replyLinks(inquiry({ phone: "09121234567" })).whatsapp, /^https:\/\/wa\.me\/989121234567\?/);
  assert.match(replyLinks(inquiry({ phone: "+905551112233" })).whatsapp, /wa\.me\/905551112233/);
  assert.equal(replyLinks(inquiry({ phone: "03432450000" })).whatsapp, null, "a landline has no WhatsApp");
  assert.equal(replyLinks(inquiry({ phone: null })).call, null);
  assert.match(decodeURIComponent(replyLinks(inquiry({ email: "a@b.test", locale: "en", full_name: "Sara" })).email), /Hello Sara/);
});

test("publishing follows the database rule", () => {
  assert.equal(canManageWebsite({ role: "manager", departments: [] }), true);
  assert.equal(canManageWebsite({ role: "member", departments: ["marketing"] }), true);
  assert.equal(canManageWebsite({ role: "member", departments: ["sales"] }), false);
  assert.equal(canManageWebsite({ role: "viewer", departments: ["marketing"] }), false);
});

test("new requests come first", () => {
  const rows = [inquiry({ id: "a", state: "contacted", created_at: "2026-12-30" }), inquiry({ id: "b", created_at: "2026-12-28" }), inquiry({ id: "c", created_at: "2026-12-29" })];
  assert.deepEqual(sortInquiries(rows).map((q) => q.id), ["c", "b", "a"]);
});
