import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { DemoStore } from "../src/lib/portal/demo-store.ts";
import { demoSeed } from "../src/lib/portal/demo-seed.ts";
import {
  applyAreas,
  AREAS,
  BLOCKS,
  BLOCK_TYPES,
  BUILT_IN_SECTIONS,
  blockEntry,
  cleanDoc,
  DEFAULT_LAYOUT,
  emptyBlock,
  gaps,
  homeGuides,
  jsonForScript,
  mediaPaths,
  mediaUrl,
  moveEntry,
  normalizeLayout,
  parseKey,
  placeEntry,
  safeLink,
  sameDoc,
  setHidden,
  showBlock,
  siteFromRows,
  visibleSections,
} from "../src/lib/website-content.ts";

const A = "3f8a2c1e-4b5d-4e6f-8a9b-0c1d2e3f4a5b";
const B = "9b1c2d3e-4f50-4617-8a9b-0c1d2e3f4a5c";

// A small stand-in for the site's texts: only what the helpers read.
const base = (lang) => ({
  lang,
  dir: lang === "fa" ? "rtl" : "ltr",
  hero: { title: `T-${lang}`, subtitle: "S", primary: "P", secondary: "Q", scrollHint: "H", stages: [1, 2, 3].map((i) => ({ label: `L${i}`, title: `T${i}`, body: `B${i}` })), finale: { kicker: "k", title: "t", body: "b" }, metrics: [{ value: "1", label: "one" }] },
  about: { kicker: "k", title: "t", body: "b", proof: ["a", "b"] },
  services: { kicker: "k", title: "t", items: [{ title: "s1", body: "b1" }] },
  registration: { kicker: "k", title: "t", body: "b" },
  gallery: { kicker: "k", title: "t", items: [{ src: "/gallery/a.jpg", alt: "a", caption: "c" }] },
  contact: { kicker: "k", title: "t", address: "addr", phones: ["034"] },
});

test("every field of every section has both languages and sane limits", () => {
  const specs = [...Object.values(AREAS), ...Object.values(BLOCKS)];
  const check = (f) => {
    assert.ok(f.label.fa && f.label.en, f.key);
    if (f.kind === "text") assert.ok(f.max > 0 && f.max <= 5000, f.key);
    if (f.kind === "list") f.fields.forEach(check);
  };
  for (const s of specs) {
    assert.ok(s.label.fa && s.label.en && s.hint.fa && s.hint.en);
    s.fields.forEach(check);
  }
  for (const t of BLOCK_TYPES) assert.equal(emptyBlock(t).type, t);
});

test("keys are recognised and nothing else", () => {
  assert.deepEqual(parseKey("layout"), { kind: "layout" });
  assert.deepEqual(parseKey("area.hero"), { kind: "area", area: "hero" });
  assert.deepEqual(parseKey(`block.${A}`), { kind: "block", id: A });
  for (const k of ["area.nope", "block.12", "layout2", "area.__proto__"]) assert.equal(parseKey(k), null, k);
});

test("a saved layout is repaired: unknown and repeated entries go, missing built-in sections come back in place", () => {
  const l = normalizeLayout({ order: ["faq", "about", "nope", "about", blockEntry(A), blockEntry(B)], hidden: ["faq", "nope", blockEntry(B)] }, [A]);
  assert.equal(l.order.length, BUILT_IN_SECTIONS.length + 1);
  assert.ok(!l.order.includes(blockEntry(B)) && l.order.includes(blockEntry(A)));
  assert.deepEqual(l.hidden, ["faq"]);
  // "about" was moved up front: the sections before it in the code stay before it.
  assert.ok(l.order.indexOf("held") < l.order.indexOf("about") && l.order[0] === "faq");
  assert.deepEqual(normalizeLayout(null), DEFAULT_LAYOUT);
  assert.deepEqual(normalizeLayout({ order: "x", hidden: 3 }), DEFAULT_LAYOUT);
});

test("sections move, are placed and hidden", () => {
  const l = DEFAULT_LAYOUT;
  assert.equal(moveEntry(l, l.order[0], -1), l);
  const down = moveEntry(l, l.order[0], 1);
  assert.deepEqual(down.order.slice(0, 2), [l.order[1], l.order[0]]);
  assert.equal(placeEntry(l, "contact", 0).order[0], "contact");
  assert.deepEqual(setHidden(setHidden(l, "faq", true), "faq", false).hidden, []);
});

test("links and media paths that could harm visitors are refused", () => {
  for (const bad of ["javascript:alert(1)", "//evil.example", "data:text/html,x", " https://x y", "vbscript:x"]) assert.equal(safeLink(bad), "", bad);
  for (const good of ["/fa/registration", "https://arattaexpo.ir/x", "mailto:info@arattaexpo.ir", "tel:+98 34 1234", "#contact"]) assert.equal(safeLink(good), good, good);
  assert.equal(mediaUrl("media/a.webp"), "/media/website/media/a.webp");
  assert.equal(mediaUrl("/gallery/a.jpg"), "/gallery/a.jpg");
  for (const bad of ["../x", "https://evil/x.jpg", "//evil/x", "media/../../x", "a b.jpg"]) assert.equal(mediaUrl(bad), null, bad);
});

test("cleaning keeps only allowed fields, cut to size", () => {
  const doc = cleanDoc(AREAS.services.fields, {
    title: { fa: "x".repeat(500), en: 5 },
    evil: "<script>",
    items: Array.from({ length: 20 }, () => ({ title: { fa: "a", en: "b" }, extra: 1 })),
  });
  assert.equal(doc.title.fa.length, 160);
  assert.equal(doc.title.en, "");
  assert.ok(!("evil" in doc));
  assert.equal(doc.items.length, 8);
  assert.ok(!("extra" in doc.items[0]));
  const gallery = cleanDoc(AREAS.gallery.fields, { items: [{ media: { src: "media/f.mp4", kind: "video" } }, { media: { src: "media/p.webp", kind: "image" } }] });
  assert.equal(gallery.items[0].media, null, "a film is not a gallery picture");
  assert.equal(gallery.items[1].media.src, "media/p.webp");
});

test("changes lay over the code's texts; an empty language falls back, the 3D steps keep their number", () => {
  const areas = {
    hero: { title: { fa: "عنوان تازه", en: "" }, stages: [{ title: { fa: "گام", en: "Step" } }, {}, {}, {}, {}], metrics: [{ value: { fa: "۵", en: "5" }, label: { fa: "شرکت", en: "companies" } }] },
    services: { items: [] },
    contact: { phones: [{ number: { fa: "۰۳۴", en: "034" } }] },
  };
  const fa = applyAreas(base("fa"), areas);
  const en = applyAreas(base("en"), areas);
  assert.equal(fa.hero.title, "عنوان تازه");
  assert.equal(en.hero.title, "عنوان تازه", "no English written: the Persian shows rather than nothing");
  assert.equal(fa.hero.stages.length, 3);
  assert.equal(en.hero.stages[0].title, "Step");
  assert.equal(en.hero.stages[1].title, "T2");
  assert.deepEqual(en.hero.metrics, [{ value: "5", label: "companies" }]);
  assert.equal(fa.services.items[0].title, "s1", "an emptied list keeps the code's items");
  assert.deepEqual(en.contact.phones, ["034"]);
  assert.deepEqual(applyAreas(base("fa"), {}), base("fa"));
});

test("journey steps and questions can be reordered and rewritten", () => {
  const guides = homeGuides("en", { journey: [{ kicker: { fa: "ا", en: "A" }, title: { fa: "ت", en: "T" }, body: { fa: "م", en: "B" } }], faq: [] }, {
    journey: { title: { fa: "مسیر", en: "Path" }, steps: [{ kicker: { fa: "۲", en: "2" }, title: { fa: "دوم", en: "Second" }, body: { fa: "", en: "" } }, { kicker: { fa: "۱", en: "1" }, title: { fa: "اول", en: "First" }, body: { fa: "", en: "" } }] },
  });
  assert.equal(guides.journey.title, "Path");
  assert.deepEqual(guides.journey.steps.map((s) => s.title), ["Second", "First"]);
  assert.equal(guides.faq.items.length, 0);
  assert.equal(guides.news.title, "News and notices");
});

test("visitors see published copies, the preview sees drafts", () => {
  const rows = [
    { key: "area.hero", published: { title: { fa: "منتشر", en: "Live" } }, draft: { title: { fa: "پیش", en: "Draft" } } },
    { key: `block.${A}`, published: null, draft: { type: "text", title: { fa: "تازه", en: "New" } } },
    { key: "layout", published: { order: ["faq"], hidden: [] }, draft: { order: [blockEntry(A), "faq"], hidden: ["contact"] } },
    { key: "nonsense", published: { x: 1 } },
  ];
  const live = siteFromRows(rows);
  assert.equal(live.areas.hero.title.en, "Live");
  assert.deepEqual(Object.keys(live.blocks), []);
  assert.deepEqual(live.layout.hidden, []);
  assert.equal(live.layout.order.length, BUILT_IN_SECTIONS.length);
  const draft = siteFromRows(rows, "draft");
  assert.equal(draft.areas.hero.title.en, "Draft");
  const shown = visibleSections(draft, "en");
  assert.equal(shown[0].kind, "block");
  assert.equal(shown[0].block.title, "New");
  assert.ok(!shown.some((s) => s.kind === "built-in" && s.key === "contact"));
});

test("an added section with nothing to show stays off the page", () => {
  assert.equal(showBlock(A, emptyBlock("text"), "fa"), null);
  assert.equal(showBlock(A, { type: "media", title: { fa: "فیلم", en: "Film" } }, "fa"), null);
  assert.equal(showBlock(A, { type: "nope" }, "fa"), null);
  const t = showBlock(A, { type: "timeline", title: { fa: "تاریخچه", en: "History" }, hue: "ruby", items: [{ date: { fa: "۱۳۹۰", en: "2011" }, title: { fa: "آغاز", en: "Start" } }, {}] }, "en");
  assert.equal(t.items.length, 1);
  assert.equal(t.hue, "ruby");
  const cta = showBlock(A, { type: "cta", title: { fa: "ثبت نام", en: "Register" }, buttonLabel: { fa: "فرم", en: "Form" }, buttonLink: "javascript:alert(1)" }, "en");
  assert.deepEqual(cta.buttons, [], "a button with an unsafe link is dropped");
  const film = showBlock(A, { type: "media", media: { src: "media/a.mp4", kind: "video", poster: "media/a-poster.webp", alt: { fa: "افتتاحیه", en: "Opening" } } }, "en");
  assert.deepEqual([film.media.src, film.media.poster, film.media.alt], ["/media/website/media/a.mp4", "/media/website/media/a-poster.webp", "Opening"]);
});

test("missing translations and required pictures are pointed out before publishing", () => {
  const g = gaps(BLOCKS.media.fields, { title: { fa: "عنوان", en: "" }, media: null });
  assert.deepEqual(g.map((x) => x.missing).sort(), ["en", "media"]);
  assert.deepEqual(gaps(BLOCKS.cta.fields, { title: { fa: "", en: "" } }).map((x) => x.missing), ["both"]);
  assert.deepEqual(gaps(AREAS.faq.fields, { items: [{ q: { fa: "پ", en: "" }, a: { fa: "پ", en: "A" } }] }), [{ field: AREAS.faq.fields[3].fields[0].label, item: 0, missing: "en" }]);
});

test("the files a section uses are found, so they are not deleted while shown", () => {
  const used = mediaPaths({ media: { src: "media/a.mp4", kind: "video", poster: "media/a-p.webp" }, items: [{ media: { src: "media/b.webp", kind: "image" } }] });
  assert.deepEqual([...used].sort(), ["media/a-p.webp", "media/a.mp4", "media/b.webp"]);
  assert.ok(sameDoc({ a: 1, b: [1, { c: 2, d: 3 }] }, { b: [1, { d: 3, c: 2 }], a: 1 }));
  assert.ok(!sameDoc({ a: 1 }, { a: 2 }));
});

test("the demo keeps a version each time something is published, not when a draft is saved", async () => {
  const store = new DemoStore(() => demoSeed(), { keep: false });
  const id = crypto.randomUUID();
  await store.insert("website_content", { id, key: "area.hero", draft: { title: { fa: "ا", en: "a" } } });
  await store.update("website_content", id, { published: { title: { fa: "ا", en: "a" } }, draft: null, published_at: new Date().toISOString() });
  await store.update("website_content", id, { draft: { title: { fa: "ب", en: "b" } } });
  await store.update("website_content", id, { published: { title: { fa: "ب", en: "b" } }, draft: null, published_at: new Date().toISOString() });
  const versions = await store.list("website_content_versions");
  assert.equal(versions.length, 2);
  assert.deepEqual(versions.map((v) => v.data.title.en).sort(), ["a", "b"]);
});

test("the home page follows the saved layout and the preview stays private", async () => {
  const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
  const [sections, preview, source, refresh, migration] = await Promise.all([read("src/components/HomeSections.tsx"), read("src/app/[lang]/preview/page.tsx"), read("src/lib/website-content-source.ts"), read("src/app/api/website/refresh/route.ts"), read("supabase/migrations/20270101180000_website_content.sql")]);
  assert.match(sections, /sections\.map\(/);
  assert.match(preview, /robots: \{ index: false, follow: false \}/);
  assert.match(preview, /getStaffSession\(\)/);
  assert.match(source, /website_live_content\?select=key,published/);
  assert.match(refresh, /revalidateTag\("website-content"/);
  assert.match(migration, /grant select on public\.website_live_content to anon, authenticated;/);
  assert.doesNotMatch(migration, /grant (?:select|insert|update|delete)[^;]* on public\.website_(?:content|media|content_versions) to anon/);
});

test("an address an editor writes cannot close the structured-data script", async () => {
  const content = applyAreas(base("fa"), { contact: { address: { fa: "</script><script>alert(1)</script>", en: "x" } } });
  const out = jsonForScript({ streetAddress: content.contact.address });
  assert.ok(!out.includes("<"), out);
  assert.equal(JSON.parse(out).streetAddress, "</script><script>alert(1)</script>");
  const page = await readFile(new URL("../src/components/HomePage.tsx", import.meta.url), "utf8");
  assert.match(page, /__html: jsonForScript\(structuredData\)/);
  assert.doesNotMatch(page, /JSON\.stringify\(structuredData\)/);
});
