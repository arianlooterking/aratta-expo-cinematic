import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";

import { officialPosts } from "../src/data/official-posts.ts";
import { PAST_EDITIONS } from "../src/data/past-editions.ts";
import { fromNewsRows, fromOfficialPosts, listItems, mergePosts, NEWS_FALLBACK_IMAGE, paragraphs, postDate, postSlug } from "../src/lib/site-news.ts";

const row = (over = {}) => ({
  slug: "opening-hours",
  kind: "notice",
  title_fa: "ساعت بازدید",
  title_en: null,
  summary_fa: null,
  summary_en: null,
  body_fa: "پاراگراف اول\n\n- یک\n- دو",
  body_en: null,
  image_path: "news/a1.webp",
  pinned: false,
  published_at: "2026-12-28T08:00:00Z",
  ...over,
});

test("official posts are complete in both languages and their pictures exist", () => {
  for (const p of officialPosts) {
    for (const key of ["title_fa", "title_en", "summary_fa", "summary_en", "body_fa", "body_en"]) assert.ok(p[key]?.trim(), `${p.slug} ${key}`);
    assert.ok(existsSync(`public${p.image}`), p.image);
    for (const photo of p.photos ?? []) {
      assert.ok(existsSync(`public${photo.src}`), photo.src);
      assert.ok(photo.alt_fa && photo.alt_en && photo.width > 0 && photo.height > 0, photo.src);
    }
    for (const s of p.sources ?? []) assert.match(s.href, /^(https:\/\/|\/archive\/\d+$|\/downloads\/)/, p.slug);
    assert.match(p.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
});

test("the Jiroft post is pinned until the show is over", () => {
  const before = fromOfficialPosts(officialPosts, "fa", new Date("2026-12-30T10:00:00Z")).find((p) => p.slug === "jimex-1405");
  const after = fromOfficialPosts(officialPosts, "fa", new Date("2027-02-09T10:00:00Z")).find((p) => p.slug === "jimex-1405");
  assert.equal(before.pinned, true);
  assert.equal(after.pinned, false);
  assert.equal(postDate("fa", before.publishedAt), "۱ دی ۱۴۰۵");
});

test("the notice about the new JIMEX dates is first, and gives the reason, both dates and the source", () => {
  const now = new Date("2026-12-31T10:00:00Z");
  for (const lang of ["fa", "en"]) {
    const [first] = mergePosts([], fromOfficialPosts(officialPosts, lang, now));
    assert.equal(first.slug, "jimex-1405-new-dates");
    assert.equal(first.kind, "notice");
    assert.equal(first.pinned, true);
    const text = first.body.join("\n");
    for (const part of lang === "fa" ? ["۱۷", "۱۹ بهمن ۱۴۰۵", "۵ تا ۷ بهمن", "برج میلاد"] : ["6 to Monday 8 February 2027", "25–27 January", "Milad Tower"]) assert.ok(text.includes(part), part);
    assert.ok(first.sources.length);
  }
});

test("every held edition with a poster has its news, dated on the day it happened", () => {
  const posts = fromOfficialPosts(officialPosts, "fa");
  for (const e of PAST_EDITIONS.filter((x) => x.poster)) {
    const post = posts.find((p) => p.edition === e.key);
    assert.ok(post, e.key);
    const day = post.date.slice(0, 10);
    assert.ok(day >= e.startsOn && day <= e.endsOn, `${e.key} ${day}`);
    assert.ok(post.sources.length, e.key);
  }
});

test("a photo that is not Aratta's own names its owner and licence", () => {
  const [post] = officialPosts.filter((p) => p.photos?.length);
  const credit = { fa: "خبرگزاری نمونه، CC BY 4.0", en: "Sample agency, CC BY 4.0", href: "https://creativecommons.org/licenses/by/4.0/" };
  const [shown] = fromOfficialPosts([{ ...post, photos: [{ ...post.photos[0], credit }] }], "fa");
  assert.deepEqual(shown.photos[0].credit, { text: credit.fa, href: credit.href });
});

test("the films of KIMEX 10 are on the site, light enough for a phone, in both reports", () => {
  for (const [slug, first] of [["kimex-10", "opening"], ["kimex-10-closing", "closing"]]) {
    const films = fromOfficialPosts(officialPosts, "fa").find((p) => p.slug === slug).films;
    assert.equal(films.length, 3);
    assert.ok(films[0].src.includes(first), slug);
    for (const f of films) {
      const { size } = statSync(`public${f.src}`);
      assert.ok(size > 1_000_000 && size < 15_000_000, `${f.src} ${size}`);
      assert.ok(statSync(`public${f.poster}`).size < 120_000, f.poster);
      // The index comes first, so playing starts before the whole file has arrived.
      assert.ok(readFileSync(`public${f.src}`).subarray(0, 4096).includes("moov"), f.src);
      assert.ok(f.title && f.seconds > 0);
    }
  }
});

test("no text on the website says an exhibition was put off", () => {
  for (const p of officialPosts) assert.doesNotMatch([p.title_fa, p.summary_fa, p.body_fa].join(" "), /تعویق/, p.slug);
  for (const p of officialPosts) assert.doesNotMatch([p.title_en, p.summary_en, p.body_en].join(" "), /postpon/i, p.slug);
});

test("portal rows become posts; broken rows and foreign pictures are refused", () => {
  const [post] = fromNewsRows([row()], "fa");
  assert.equal(post.image, "/media/website/news/a1.webp");
  assert.equal(post.summary, "پاراگراف اول");
  assert.equal(post.body.length, 2);
  assert.deepEqual(fromNewsRows([row({ slug: null }), row({ title_fa: null }), row({ published_at: null })], "fa"), []);
  for (const bad of ["https://evil.test/x.png", "//evil.test/x.png", "../secret", "a/../../b", "a b.png", null]) {
    assert.equal(fromNewsRows([row({ image_path: bad })], "fa")[0].image, NEWS_FALLBACK_IMAGE);
  }
});

test("a Persian-only post says so on the English page", () => {
  const [post] = fromNewsRows([row()], "en");
  assert.equal(post.untranslated, true);
  assert.equal(post.title, "ساعت بازدید");
  const [both] = fromNewsRows([row({ title_en: "Visiting hours", body_en: "First" })], "en");
  assert.equal(both.untranslated, false);
  assert.equal(both.summary, "First");
});

test("the portal replaces an official post with the same address; pinned comes first", () => {
  const portal = fromNewsRows([row({ slug: "jimex-1405", title_fa: "ویرایش تازه" }), row({ slug: "newer", published_at: "2026-12-29T08:00:00Z" })], "fa");
  const code = ["jimex-1405", "kimex-10"].map((slug) => officialPosts.find((p) => p.slug === slug));
  const official = fromOfficialPosts([...code, { ...code[0], slug: "older", published_at: "2025-01-01T00:00:00Z" }], "fa", new Date("2026-12-30T10:00:00Z"));
  const merged = mergePosts(portal, official);
  assert.deepEqual(merged.map((p) => p.slug), ["older", "newer", "jimex-1405", "kimex-10"]);
  assert.equal(merged[2].title, "ویرایش تازه");
  // Colleagues can rewrite a report in the portal; its photos, sources and day stay.
  const [report] = mergePosts(fromNewsRows([row({ slug: "kimex-10", title_fa: "تازه" })], "fa"), official.filter((p) => p.slug === "kimex-10"));
  assert.equal(report.title, "تازه");
  assert.equal(report.date.slice(0, 10), "2026-10-14");
  assert.ok(report.photos.length && report.sources.length && report.edition === "kimex-10");
});

test("text helpers", () => {
  assert.deepEqual(paragraphs("a\r\n\r\nb\n\n\n c "), ["a", "b", "c"]);
  assert.deepEqual(listItems("- یک\n- دو"), ["یک", "دو"]);
  assert.equal(listItems("- یک\nدو"), null);
  assert.equal(postSlug("JIMEX 1405: Visiting hours!"), "jimex-1405-visiting-hours");
  assert.equal(postSlug("", new Date("2026-12-30T10:00:00Z"), new Set(["news-2026-12-30"])), "news-2026-12-30-2");
});
