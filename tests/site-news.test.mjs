import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

import { officialPosts } from "../src/data/official-posts.ts";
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
  const official = fromOfficialPosts([...officialPosts, { ...officialPosts[0], slug: "older", published_at: "2025-01-01T00:00:00Z" }], "fa", new Date("2026-12-30T10:00:00Z"));
  const merged = mergePosts(portal, official);
  assert.deepEqual(merged.map((p) => p.slug), ["older", "kimex-10", "newer", "jimex-1405"]);
  assert.equal(merged.at(-1).title, "ویرایش تازه");
});

test("text helpers", () => {
  assert.deepEqual(paragraphs("a\r\n\r\nb\n\n\n c "), ["a", "b", "c"]);
  assert.deepEqual(listItems("- یک\n- دو"), ["یک", "دو"]);
  assert.equal(listItems("- یک\nدو"), null);
  assert.equal(postSlug("JIMEX 1405: Visiting hours!"), "jimex-1405-visiting-hours");
  assert.equal(postSlug("", new Date("2026-12-30T10:00:00Z"), new Set(["news-2026-12-30"])), "news-2026-12-30-2");
});
