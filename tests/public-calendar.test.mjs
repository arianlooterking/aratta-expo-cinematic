import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import { test } from "node:test";

import {
  calendarStatus,
  dateRange,
  daysToOpen,
  fromWebsiteRows,
  googleCalendarHref,
  interestMailto,
  mergeCalendar,
  openingExhibition,
  recentlyHeld,
  toCards,
  toIcs,
  weekdayRange,
} from "../src/lib/public-calendar.ts";
import { getExhibitionSeries } from "../src/data/exhibition-series.ts";
import { boothRequestDraft, equipmentRequestDraft, validateContact } from "../src/lib/public-requests.ts";

const now = new Date("2026-11-03T10:00:00Z");
const row = (over = {}) => ({
  id: "1",
  slug: "kimex-10",
  name_fa: "دهمین نمایشگاه معدن",
  name_en: "10th Kerman Mining Exhibition",
  edition: 10,
  year_label: null,
  venue_fa: "محل دائمی",
  venue_en: "Kerman Fairground",
  city_fa: "کرمان",
  city_en: "Kerman",
  starts_on: "2027-05-10",
  ends_on: "2027-05-13",
  status: "selling",
  color: "#c8a25a",
  registration_open: true,
  website_summary_fa: null,
  website_summary_en: "Mining and machinery.",
  ...over,
});

const recurring = (lang) => getExhibitionSeries(lang).filter((s) => !s.startsOn);

test("only the announced edition has dates; the other series say so", () => {
  for (const lang of ["fa", "en"]) {
    const series = getExhibitionSeries(lang);
    assert.deepEqual(series.filter((s) => s.startsOn).map((s) => [s.key, s.startsOn, s.endsOn]), [["jimex-1405", "2027-02-06", "2027-02-08"]]);
    assert.ok(series.every((s) => s.sourceHref?.startsWith(`/${lang}/`)));
    assert.equal(recurring(lang).length, 3);
    for (const s of recurring(lang)) assert.ok(s.lastEdition);
    const kimex = series.find((s) => s.key === "kimex");
    // KIMEX 10 was held in Rafsanjan in October 2026; the 11th has no dates yet.
    assert.equal(calendarStatus(kimex, now), "dates-tba");
    assert.equal(kimex.notice, undefined);
    assert.match(kimex.lastEdition, lang === "fa" ? /رفسنجان/ : /Rafsanjan/);
    assert.equal(calendarStatus({ ...kimex, postponed: true }, now), "postponed");
    assert.equal(calendarStatus(recurring(lang)[1], now), "dates-tba");
  }
});

test("an announced edition replaces itself: open, live, then recently held", () => {
  const jimex = getExhibitionSeries("en").find((s) => s.key === "jimex-1405");
  assert.equal(calendarStatus(jimex, new Date("2026-12-30T10:00:00Z")), "registration-open");
  assert.equal(calendarStatus(jimex, new Date("2027-02-07T10:00:00Z")), "live");
  const after = new Date("2027-02-09T10:00:00Z");
  assert.equal(calendarStatus(jimex, after), "past");
  assert.deepEqual(recentlyHeld(getExhibitionSeries("en"), after).map((e) => e.key), ["jimex-1405"]);
  assert.deepEqual(recentlyHeld(getExhibitionSeries("en"), new Date("2028-06-01T10:00:00Z")), []);
});

test("the Jiroft edition carries its poster and form, with true file sizes", async () => {
  for (const lang of ["fa", "en"]) {
    const jimex = getExhibitionSeries(lang).find((s) => s.key === "jimex-1405");
    assert.equal(dateRange(lang, jimex.startsOn, jimex.endsOn), lang === "fa" ? "۱۷ تا ۱۹ بهمن ۱۴۰۵" : "6–8 February 2027");
    for (const doc of jimex.documents) {
      const { size } = await stat(`public${doc.href}`);
      const said = doc.size.endsWith("MB") ? Number.parseFloat(doc.size) * 1_000_000 : Number.parseFloat(doc.size) * 1000;
      assert.ok(Math.abs(size - said) / size < 0.05, `${doc.fileName} is ${size} bytes`);
    }
    assert.ok((await stat(`public${jimex.poster.src}`)).size > 0);
    assert.ok((await stat(`public${jimex.image}`)).size > 0);
  }
});

test("the next dated exhibition with a poster opens the home page, and leaves when it is over", () => {
  const at = (day) => openingExhibition(toCards(getExhibitionSeries("fa"), "fa", "https://example.test/fa/exhibitions", new Date(`${day}T08:00:00Z`)));
  assert.equal(at("2026-12-30").key, "jimex-1405");
  assert.equal(at("2026-12-30").shortName, "جیمکس ۱۴۰۵");
  assert.equal(at("2026-12-30").daysToOpen, 38);
  assert.equal(at("2027-02-07").status, "live");
  assert.equal(at("2027-02-10"), null);
  assert.equal(weekdayRange("fa", "2027-02-06", "2027-02-08"), "شنبه تا دوشنبه");
  assert.equal(weekdayRange("en", "2027-02-06", "2027-02-08"), "Saturday to Monday");
  assert.equal(weekdayRange("en", "2027-02-06", null), "Saturday");
});

test("a portal listing replaces the same edition kept in the code", () => {
  const portal = fromWebsiteRows([row({ slug: "jimex-2", city_fa: "جیرفت", city_en: "Jiroft", starts_on: "2027-02-06", ends_on: "2027-02-08" })], "en", now);
  const merged = mergeCalendar(portal, getExhibitionSeries("en"));
  const keys = merged.map((e) => e.key);
  assert.ok(keys.includes("jimex-2"));
  assert.ok(!keys.includes("jimex-1405"));
  // The poster and the form stay with the edition the portal took over.
  const listed = merged.find((e) => e.key === "jimex-2");
  assert.equal(listed.seriesKey, "jimex-1405");
  assert.equal(listed.documents.length, 2);
  assert.ok(listed.poster);
  assert.equal(listed.shortName, "JIMEX 1405");
  assert.equal(listed.phones.length, 2);
  assert.ok(listed.stand);
});

test("calendar status follows the dates and the inquiry switch", () => {
  const base = { startsOn: "2027-05-10", endsOn: "2027-05-13", registrationOpen: false };
  assert.equal(calendarStatus(base, now), "scheduled");
  assert.equal(calendarStatus({ ...base, registrationOpen: true }, now), "registration-open");
  assert.equal(calendarStatus(base, new Date("2027-05-11T08:00:00Z")), "live");
  assert.equal(calendarStatus(base, new Date("2027-05-14T08:00:00Z")), "past");
  assert.equal(daysToOpen("2026-11-10", now), 7);
});

test("website rows become calendar entries; past and archived ones are dropped", () => {
  const rows = [row(), row({ slug: "old", starts_on: "2026-01-01", ends_on: "2026-01-04" }), row({ slug: "arch", status: "archived" }), row({ slug: null })];
  const en = fromWebsiteRows(rows, "en", now);
  assert.deepEqual(en.map((e) => e.key), ["kimex-10"]);
  assert.equal(en[0].name, "10th Kerman Mining Exhibition");
  assert.equal(en[0].summary, "Mining and machinery.");
  const fa = fromWebsiteRows(rows, "fa", now);
  assert.equal(fa[0].name, "دهمین نمایشگاه معدن");
  assert.equal(fa[0].city, "کرمان");
});

test("merged calendar puts dated editions first by opening day, then the series", () => {
  const live = fromWebsiteRows([row({ slug: "b", starts_on: "2027-06-01", ends_on: "2027-06-02" }), row({ slug: "a" })], "en", now);
  const merged = mergeCalendar(live, getExhibitionSeries("en"));
  assert.deepEqual(merged.slice(0, 3).map((e) => e.key), ["jimex-1405", "a", "b"]);
  assert.equal(merged.length, 6);
});

test("calendar files and links are valid all-day events", () => {
  const [e] = fromWebsiteRows([row()], "en", now);
  const ics = toIcs(e, "https://example.test/en/exhibitions", now);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270510/);
  assert.match(ics, /DTEND;VALUE=DATE:20270514/);
  assert.match(ics, /\r\n/);
  assert.match(googleCalendarHref(e), /dates=20270510%2F20270514/);
  assert.equal(toIcs(recurring("en")[0], "x"), null);
});

test("interest emails go to the office and depend on the status", () => {
  const [open] = fromWebsiteRows([row()], "en", now);
  assert.match(interestMailto("en", open, now), /^mailto:info@arattaexpo\.ir\?subject=Booth%20inquiry/);
  const tba = recurring("fa")[1];
  assert.match(decodeURIComponent(interestMailto("fa", tba, now)), /اطلاع از زمان برگزاری/);
});

test("date ranges read naturally in both languages", () => {
  assert.equal(dateRange("en", "2027-05-10", "2027-05-13"), "10–13 May 2027");
  assert.match(dateRange("fa", "2027-05-10", "2027-05-13"), /اردیبهشت ۱۴۰۶/);
});

test("cards hide past entries and carry everything the page needs", () => {
  const items = mergeCalendar(fromWebsiteRows([row()], "en", now), recurring("en"));
  const cards = toCards(items, "en", "https://example.test/en/exhibitions", now);
  assert.equal(cards[0].status, "registration-open");
  assert.equal(cards[0].daysToOpen, 188);
  assert.ok(cards[0].icsHref.startsWith("data:text/calendar"));
  assert.equal(cards[1].icsHref, null);
});

test("booth and equipment requests say what they are and are not", () => {
  const contact = { name: "Sara Ahmadi", company: "Pars Mining", email: "sara@pars.test", phone: "09120000000" };
  assert.deepEqual(validateContact(contact), []);
  assert.deepEqual(validateContact({ ...contact, email: "nope", phone: "12" }), ["email", "phone"]);
  assert.deepEqual(validateContact({ ...contact, email: "" }), []);
  assert.deepEqual(validateContact({ ...contact, phone: "" }), []);
  assert.deepEqual(validateContact({ ...contact, email: "", phone: "" }), ["email", "phone"]);
  const booth = boothRequestDraft("en", { ...contact, exhibition: "KIMEX", sector: "Machinery", boothType: "shell", area: 24, position: "corner", extras: ["furniture", "power"], notes: "" });
  assert.match(booth.mailto, /^mailto:info@arattaexpo\.ir\?subject=Booth%20request/);
  assert.match(booth.body, /Shell scheme/);
  assert.match(booth.body, /24 m²/);
  assert.match(booth.body, /not a confirmed booth allocation/);
  const fa = boothRequestDraft("fa", { ...contact, exhibition: "KIMEX", sector: "", boothType: "space", area: 18, position: "any", extras: [], notes: "" });
  assert.match(fa.body, /۱۸ متر مربع/);
  const eq = equipmentRequestDraft("en", { ...contact, exhibition: "KIMEX", booth: "A12", deliveryDay: "", notes: "", lines: [{ id: "tv-55", label: "55-inch TV", qty: 2 }, { id: "x", label: "Chair", qty: 0 }] });
  assert.equal(eq.pieces, 2);
  assert.match(eq.body, /- 55-inch TV: 2/);
  assert.doesNotMatch(eq.body, /Chair/);
});
