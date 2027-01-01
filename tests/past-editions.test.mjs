import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { test } from "node:test";

import { EDITION_FAMILIES, PAST_EDITIONS, heldEditions, latestEdition } from "../src/data/past-editions.ts";
import { getExhibitionSeries } from "../src/data/exhibition-series.ts";
import { officialPosts } from "../src/data/official-posts.ts";

const legacy = JSON.parse(await readFile("src/data/legacy-content.json", "utf8"));
const archiveIds = new Set(legacy.entries.map((e) => String(e.id)));

test("the held exhibitions run from newest to oldest, each once", () => {
  assert.equal(PAST_EDITIONS.length, 12);
  assert.equal(new Set(PAST_EDITIONS.map((e) => e.key)).size, 12);
  assert.equal(PAST_EDITIONS[0].key, "kimex-10");
  for (const [i, e] of PAST_EDITIONS.entries()) {
    assert.ok(e.startsOn <= e.endsOn, e.key);
    if (i) assert.ok(PAST_EDITIONS[i - 1].startsOn >= e.startsOn, e.key);
    assert.ok(EDITION_FAMILIES.some((f) => f.key === e.family), e.key);
  }
});

test("KIMEX 10 is shown as held in Rafsanjan, with the poster that prints those days", () => {
  for (const lang of ["fa", "en"]) {
    const kimex = heldEditions(lang)[0];
    assert.match(kimex.city, lang === "fa" ? /رفسنجان/ : /Rafsanjan/);
    assert.match(kimex.dateText, lang === "fa" ? /۲۲ تا ۲۵ مهر ۱۴۰۵/ : /14–17 October 2026/);
    // Not the first poster, which printed August and Kerman.
    assert.equal(kimex.poster.large, "/posters/kimex-10-rafsanjan.webp");
  }
  assert.ok(officialPosts.some((p) => p.slug === "kimex-10"));
});

test("Persian and English tell the same about every edition", () => {
  const [fa, en] = ["fa", "en"].map(heldEditions);
  assert.deepEqual(fa.map((e) => e.key), en.map((e) => e.key));
  for (const [i, e] of fa.entries()) {
    assert.match(e.name, /[\u0600-\u06ff]/);
    assert.doesNotMatch(en[i].name + en[i].city + en[i].venue + en[i].dateText, /[\u0600-\u06ff]/, e.key);
    assert.equal(e.facts?.length ?? 0, en[i].facts?.length ?? 0, e.key);
  }
});

test("every poster is on the site in both sizes and every report exists", async () => {
  for (const e of PAST_EDITIONS) {
    const id = /^\/archive\/(\d+)$/.exec(e.report)?.[1];
    assert.ok(id ? archiveIds.has(id) : e.report === "/archive" || officialPosts.some((p) => `/news/${p.slug}` === e.report), e.report);
    for (const doc of e.documents ?? []) assert.ok((await stat(`public${doc.href}`)).size > 10_000, doc.href);
    if (!e.poster) continue;
    const [small, large] = await Promise.all(["-420", ""].map((s) => stat(`public/posters/${e.poster.file}${s}.webp`)));
    assert.ok(small.size > 5_000 && small.size < 90_000, `${e.key} ${small.size}`);
    assert.ok(large.size > small.size && large.size < 700_000, `${e.key} ${large.size}`);
  }
});

test("the latest exhibition is KIMEX 10 with its poster, films and figures, until the next one closes", () => {
  for (const lang of ["fa", "en"]) {
    const now = latestEdition(lang);
    assert.equal(now.key, "kimex-10");
    assert.equal(now.companies, 66);
    assert.equal(now.days, 4);
    assert.equal(now.films.length, 3);
    assert.ok(now.poster?.large);

    const jimex = getExhibitionSeries(lang).find((e) => e.startsOn === "2027-02-06");
    assert.ok(jimex?.poster, "the next exhibition has a poster");
    assert.equal(jimex.terms?.length, 3);
    const after = latestEdition(lang, [jimex]);
    assert.equal(after.name, jimex.name);
    assert.equal(after.poster.large, jimex.poster.src);
    assert.equal(after.days, 3);
    // A closed edition without a poster, or an older one, never takes the place.
    assert.equal(latestEdition(lang, [{ ...jimex, poster: undefined }]).key, "kimex-10");
    assert.equal(latestEdition(lang, [{ ...jimex, startsOn: "2020-01-01", endsOn: "2020-01-03" }]).key, "kimex-10");
  }
});

test("the retired phone number is nowhere in the texts", async () => {
  for (const file of ["src/data/past-editions.ts", "src/data/official-posts.ts", "src/data/aratta-content.ts", "src/lib/registration-form.ts"]) {
    assert.doesNotMatch(await readFile(file, "utf8"), /91015910|۹۱۰۱۵۹۱۰/, file);
  }
});
