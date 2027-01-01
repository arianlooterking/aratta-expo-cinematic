import { readFile, stat } from "node:fs/promises";
import { legacyRedirectUrl } from "../src/lib/legacy-redirects.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { execFileSync } from "node:child_process";

const content = await readFile(new URL("../src/data/aratta-content.ts", import.meta.url), "utf8");
const rootPage = await readFile(new URL("../src/app/(default)/page.tsx", import.meta.url), "utf8");
const rootLayout = await readFile(new URL("../src/components/DocumentShell.tsx", import.meta.url), "utf8");
const languageLayout = await readFile(new URL("../src/app/[lang]/layout.tsx", import.meta.url), "utf8");
const langPage = await readFile(new URL("../src/app/[lang]/page.tsx", import.meta.url), "utf8");
const routedPage = await readFile(new URL("../src/app/[lang]/[page]/page.tsx", import.meta.url), "utf8");
const brandAssets = await readFile(new URL("../src/lib/brand-assets.ts", import.meta.url), "utf8");
const seo = await readFile(new URL("../src/lib/seo.ts", import.meta.url), "utf8");
const covers = await Promise.all(["site", "staff", "assistant", "access"].flatMap((name) => ["fa", "en"].map((lang) => stat(new URL(`../public/og/${name}-${lang}.jpg`, import.meta.url)))));
const siteChrome = await readFile(new URL("../src/components/SiteChrome.tsx", import.meta.url), "utf8");
const mapPanel = await readFile(new URL("../src/components/GoogleMapPanel.tsx", import.meta.url), "utf8");
const boothHero = await readFile(new URL("../src/components/BoothBuildHero.tsx", import.meta.url), "utf8");
const homeSections = await readFile(new URL("../src/components/HomeSections.tsx", import.meta.url), "utf8");
const upcomingExhibitions = await readFile(new URL("../src/components/UpcomingExhibitions.tsx", import.meta.url), "utf8");
const earlierEditions = await readFile(new URL("../src/components/EarlierEditions.tsx", import.meta.url), "utf8");
const blogCards = await readFile(new URL("../src/components/BlogCards.tsx", import.meta.url), "utf8");
const blogPage = await readFile(new URL("../src/app/[lang]/blog/page.tsx", import.meta.url), "utf8");
const blogArticlePage = await readFile(new URL("../src/app/[lang]/blog/[slug]/page.tsx", import.meta.url), "utf8");
const galleryLightbox = await readFile(new URL("../src/components/GalleryLightbox.tsx", import.meta.url), "utf8");
const adminPanel = await readFile(new URL("../src/components/AdminPanel.tsx", import.meta.url), "utf8");
const staffPortal = await readFile(new URL("../src/components/staff/StaffPortal.tsx", import.meta.url), "utf8");
const adminApi = await readFile(new URL("../src/app/api/admin/content/route.ts", import.meta.url), "utf8");
const adminPage = await readFile(new URL("../src/app/(default)/admin/page.tsx", import.meta.url), "utf8");
const robots = await readFile(new URL("../src/app/robots.ts", import.meta.url), "utf8");
const sitemap = await readFile(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");
const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");
const envExample = await readFile(new URL("../.env.example", import.meta.url), "utf8");
const nextConfig = await readFile(new URL("../next.config.ts", import.meta.url), "utf8");
const globalStyles = await readFile(new URL("../src/app/globals.css", import.meta.url), "utf8");
const animatedTabs = await readFile(
  new URL("../src/components/AnimatedTabs.tsx", import.meta.url),
  "utf8",
);
const aboutExperience = await readFile(
  new URL("../src/components/AboutExperience.tsx", import.meta.url),
  "utf8",
);

test("published exhibitions are explicitly archived", () => {
  assert.match(content, /type ExhibitionStatus = "archived"/);
  assert.doesNotMatch(content, /status:\s*"upcoming"/);
  assert.equal((content.match(/status:\s*"archived"/g) ?? []).length, 6);
  for (const cover of [
    "mining-machinery-archive.webp",
    "steel-copper-energy-archive.webp",
    "mineral-production-archive.webp",
  ]) {
    assert.match(content, new RegExp(cover));
  }
});

test("bilingual navigation preserves all current public tabs", () => {
  for (const id of [
    "home",
    "about",
    "exhibitions",
    "plans",
    "registration",
    "forms",
    "equipment",
    "participants",
    "news",
    "industry-news",
    "blog",
    "gallery",
    "contact",
  ]) {
    assert.match(content, new RegExp(`id: "${id}"`));
  }
});

test("root route opens Persian by default", () => {
  assert.match(rootPage, /redirect\("\/fa"\)/);
  assert.doesNotMatch(rootPage, /redirect\("\/en"\)/);
  // Vazirmatn ships with the project: Persian script and Latin letters, joined in the stylesheet.
  assert.match(rootLayout, /import \{ geistSans, persianLatin, persianScript \} from "@\/fonts"/);
  assert.match(globalStyles, /--font-persian: var\(--font-persian-script\), var\(--font-persian-latin\)/);
});

test("language routes own the document language and direction", () => {
  assert.match(languageLayout, /<DocumentShell lang=\{lang\}>/);
  assert.match(rootLayout, /lang=\{lang\}/);
  assert.match(rootLayout, /dir=\{lang === "fa" \? "rtl" : "ltr"\}/);
});

test("hero stage captions use polished bilingual production copy", () => {
  // The company does both: it runs exhibitions and it builds stands.
  assert.match(content, /برگزارکنندهٔ نمایشگاه، سازندهٔ غرفه/);
  assert.match(content, /We run exhibitions\. We build stands\./);
  assert.match(content, /هر غرفه با یک پرسش آغاز می‌شود/);
  assert.match(content, /نمایشگاه با ما، غرفه هم با ما/);
  // Texts Arian turned down on 30 December 2026.
  assert.doesNotMatch(content, /تابلوی معلق نام شما را/);
  assert.match(content, /scrollHint/);
  assert.match(content, /finale:/);
});

test("hero build chapters stay in Persian and English parity, in the real build order", () => {
  const blocks = [...content.matchAll(/stages: \[([\s\S]*?)\n    \],/g)].map((m) => [...m[1].matchAll(/label: "([^"]+)"/g)].map((l) => l[1]));
  assert.equal(blocks.length, 2);
  const [fa, en] = blocks;
  assert.equal(fa.length, 8);
  assert.equal(en.length, 8);
  assert.deepEqual(en, ["Plot", "Rigging", "Floor", "Structure", "Walls", "Light", "Brand", "Hosting"]);
  assert.deepEqual(fa, ["زمین", "آویز", "کف", "سازه", "دیوار", "نور", "هویت", "میزبانی"]);
});

test("link previews use localized professional metadata and a cover small enough for messengers", () => {
  assert.match(seo, /https:\/\/arattaexpo\.arianai\.chatgpt\.site/);
  assert.match(seo, /\/og\/\$\{cover\}-\$\{lang\}\.jpg/);
  assert.match(seo, /width: 1200, height: 630/);
  assert.match(seo, /شرکت توسعه تجارت اَرَتَ \| برگزاری نمایشگاه و ساخت غرفه/);
  assert.match(seo, /Aratta Expo \| Exhibitions and Exhibition Stands/);
  assert.match(rootLayout, /metadataBase: new URL\(siteUrl\)/);
  assert.match(langPage, /twitter:\s*\{/);
  assert.match(routedPage, /socialCover\("site", rawLang\)/);
  for (const cover of covers) assert.ok(cover.size > 20_000 && cover.size < 300_000);
});

test("separate hosts can set canonical URLs without changing the Sites default", () => {
  const moduleUrl = new URL("../src/lib/seo.ts", import.meta.url).href;
  const evaluateUrl = (url) => execFileSync(process.execPath, [
    "--input-type=module", "-e",
    `import { siteUrl } from ${JSON.stringify(moduleUrl)}; process.stdout.write(siteUrl);`,
  ], { encoding: "utf8", env: { ...process.env, NEXT_PUBLIC_SITE_URL: url } });

  assert.equal(evaluateUrl(""), "https://arattaexpo.arianai.chatgpt.site");
  assert.equal(evaluateUrl("https://arattaexpo.netlify.app/"), "https://arattaexpo.netlify.app");
});

test("the old website's addresses of the official files lead to the same files here", async () => {
  // arattaexpo.ir is this site now, so an old link must never end on a missing page.
  for (const path of ["2025/07/kimex-2025-v7.pdf", "2025/07/لیست-مشارکت-کنندگان-kimex2025-V7.pdf", "2023/12/تجهیزات-scaled.jpg"]) {
    const target = legacyRedirectUrl(new URL(`https://arattaexpo.ir/wp-content/uploads/${path}`));
    assert.ok(target, path);
    assert.ok((await stat(new URL(`../public${target.pathname}`, import.meta.url))).size > 10_000, path);
  }
  for (const file of ["jimex-1405-registration-form.pdf", "kimex-2025-participation-form.pdf", "kimex-2025-participants-list.pdf"]) {
    assert.match(content, new RegExp(`/downloads/${file}`));
  }
});

test("contact uses real Google Maps data", () => {
  assert.match(content, /8322%2BPQ5/);
  assert.match(content, /maps\.google\.com\/maps/);
  assert.match(content, /google\.com\/maps\/dir/);
  assert.match(mapPanel, /min-h-\[560px\]/);
  assert.match(mapPanel, /min-h-\[520px\]/);
  assert.match(mapPanel, /transparent_72%/);
});

test("equipment rental route alias stays live", () => {
  assert.match(routedPage, /"equipment-rental"/);
  assert.match(routedPage, /page === "equipment-rental" \? "equipment" : page/);
});

test("official brand assets are wired into chrome and map", () => {
  assert.match(brandAssets, /brand-v3\/aratta-logo-official-tight\.png/);
  assert.match(brandAssets, /brand-v3\/aratta-icon-512\.png/);
  assert.match(siteChrome, /getBrandAssets\(content\.lang\)/);
  assert.match(mapPanel, /src=\{brand\.pin\}/);
});

test("landing hero builds a real 3D booth while the visitor scrolls", async () => {
  const dir = new URL("../src/components/booth3d/", import.meta.url);
  const modules = ["booth-scene", "core", "materials", "hall", "rigging", "floor", "structure", "walls", "light", "identity", "furniture", "camera"];
  const sources = Object.fromEntries(await Promise.all(modules.map(async (name) => [name, await readFile(new URL(`${name}.ts`, dir), "utf8")])));
  const scene = Object.values(sources).join("\n");
  const timeline = await readFile(new URL("timeline.ts", dir), "utf8");
  // Eight chapters in the real build order, one timeline shared by the scene and the copy.
  assert.match(timeline, /CHAPTER_STARTS = \[0, 0\.11, 0\.22, 0\.33, 0\.44, 0\.55, 0\.66, 0\.77\]/);
  assert.match(timeline, /FINALE_AT = 0\.9/);
  for (const part of ["tape", "plan", "truss", "fixtures", "chains", "rigRise", "pedestals", "panels", "finish", "columns", "deck", "balustrade", "deckLift", "stair", "towerFrames", "frames", "cladding", "slats", "glass", "power", "ledLines", "lightboxes", "spots", "ledTiles", "mark", "sign", "counter", "vitrines", "plants"]) {
    assert.match(timeline, new RegExp(`\\b${part}: \\[`));
  }
  // Rigging comes before the floor, the deck is lifted after its balustrade is fitted.
  const start = (name) => Number(timeline.match(new RegExp(`\\b${name}: \\[([0-9.]+)`))[1]);
  assert.ok(start("rigRise") < start("pedestals"));
  assert.ok(start("balustrade") < start("deckLift"));
  assert.ok(start("frames") < start("power") && start("spots") < start("ledTiles") && start("ledTiles") < start("counter"));
  assert.match(sources["booth-scene"], /from "three"/);
  assert.match(scene, /LOGO_RECTS/);
  assert.match(scene, /drawLogo/);
  assert.match(scene, /اَرَتَ/);
  assert.match(scene, /InstancedMesh/);
  assert.match(scene, /RoundedBoxGeometry/);
  assert.match(sources["booth-scene"], /setPixelRatio\(Math\.min/);
  assert.match(sources["booth-scene"], /shadowMap\.enabled = !compact/);
  assert.match(sources["booth-scene"], /UnrealBloomPass/);
  assert.match(sources["booth-scene"], /PMREMGenerator/);
  assert.match(sources["booth-scene"], /setTarget\(progress, immediate\)/);
  assert.match(sources["booth-scene"], /setActive\(value\)/);
  assert.match(sources.materials, /transmission|MeshPhysicalMaterial/);
  // The production minifier breaks a destructuring assignment onto existing fields
  // ("[a.x, a.y] = [1, 2]") and the whole 3D chunk then fails to load. Assign plainly.
  assert.doesNotMatch(scene, /^\s*(?:if \(.*\)\s*)?\[[\w.,\s]+\]\s*=\s*\[/m);
  // The 3D code loads on demand. Rendered stills stand in for it from the first moment, and stay without WebGL.
  assert.match(boothHero, /import\("@\/components\/booth3d\/booth-scene"\)/);
  assert.match(boothHero, /<HeroStill key=\{tone\}[^>]*index=\{0\}[^>]*opening/);
  assert.match(boothHero, /fetchPriority=\{first \? "high" : "auto"\}/);
  assert.match(boothHero, /heroMode\(device\) === "3d"/);
  assert.match(boothHero, /ScrollTrigger\.create/);
  assert.match(boothHero, /sticky top-0 h-\[100svh\]/);
  assert.match(boothHero, /h-\[1000svh\]/);
  // Slow-motion playback: the shown progress is speed limited (with a catch-up for long flicks) and the copy follows it.
  assert.match(sources.camera, /export const PLAYBACK = \{ speed: 0\.05,/);
  assert.match(sources["booth-scene"], /playbackStep\(play, target/);
  assert.match(boothHero, /onFrame: paint/);
  // LED cabinets light with their slice of the picture as they lock in.
  assert.match(timeline, /ledTiles: \[0\.664, 0\.716\]/);
  assert.match(sources.identity, /float since = uP - vTile\.z;/);
  // The LED wall plays a calm brand reel drawn once into textures, with text from the site content.
  const reel = await readFile(new URL("reel.ts", dir), "utf8");
  assert.match(reel, /export function buildReel/);
  assert.match(reel, /export const REEL_LOOP = 30;/);
  assert.match(reel, /export function shortName/);
  // Photos of Aratta's own exhibitions, downscaled copies, loaded after the first frame.
  for (const name of ["mining-machinery", "steel-copper-energy", "mineral-production"]) {
    for (const size of [1024, 640]) {
      const photo = await stat(new URL(`../public/booth-reel/${name}-${size}.jpg`, import.meta.url));
      assert.ok(photo.size < 125_000, `${name}-${size}.jpg is ${photo.size} bytes`);
    }
  }
  assert.match(sources["booth-scene"], /loadReel/);
  assert.match(sources.identity, /buildReel\(ctx/);
  assert.match(boothHero, /import type \{ SiteContent \} from "@\/data\/aratta-content"/);
  assert.match(boothHero, /events: contentRef\.current\.exhibitions\.items\.map\(\(item\) => item\.title\)/);
  assert.match(boothHero, /title: contentRef\.current\.hero\.title/);
  // No canvas is redrawn or uploaded in the frame loop: only uniforms change.
  assert.doesNotMatch(reel, /needsUpdate\s*=\s*true/);
  assert.doesNotMatch(sources.identity, /needsUpdate\s*=\s*true/);
  assert.match(sources["booth-scene"], /reel\(t: number \| null\)/);
  // One calm crane move: no idle sway, a measurable path.
  assert.doesNotMatch(sources.camera, /Math\.sin\(time/);
  assert.match(sources.camera, /export function pathStats/);
  assert.match(sources["booth-scene"], /pathStats\(/);
  assert.match(timeline, /CAMERA_KEYS: Array<\{ at: number; azimuth: number; distance: number; height: number; target: Vec3 \}>/);
  assert.match(boothHero, /grid-cols-8/);
  assert.match(boothHero, /data-mobile-hero-card/);
  assert.match(boothHero, /data-hero-loader/);
  // Nothing moves on its own for visitors whose system asks for less motion, and a button keeps the hero still.
  assert.match(boothHero, /finePointer && !prefersLessMotion\(\)/);
  assert.match(boothHero, /setHeroStill\(true\)/);
  assert.match(boothHero, /reducedMotion: heroStaysStill\(\)/);
  assert.match(await readFile(new URL("../src/lib/hero-motion.ts", import.meta.url), "utf8"), /prefers-reduced-motion: reduce/);
  assert.match(boothHero, /hero-stage-copy/);
  assert.match(boothHero, /className="sr-only"/);
  assert.match(globalStyles, /@keyframes hero-loader-scan/);
  assert.match(globalStyles, /@keyframes hero-stage-copy-in/);
  assert.match(globalStyles, /\.booth3d__chapter/);
  assert.match(globalStyles, /@media \(prefers-reduced-motion: reduce\)/);
});

test("the next exhibition opens the home page, before the build", async () => {
  const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
  const [hero, opening, page] = await Promise.all([read("src/components/BoothBuildHero.tsx"), read("src/components/ExhibitionOpening.tsx"), read("src/components/HomePage.tsx")]);
  assert.match(page, /next=\{openingExhibition\(upcoming\.items\)\}/);
  // The poster comes first in the page, then the build's scroll length.
  assert.ok(hero.indexOf("<ExhibitionOpening item={next}") < hero.indexOf("booth3d__track h-[1000svh]"));
  // Poster, form, booth request and news are real links; nothing is typed into the component.
  assert.match(opening, /href=\{form\.href\} download=\{form\.fileName\}/);
  assert.match(opening, /registration\?for=\$\{encodeURIComponent\(item\.key\)\}#booth-request/);
  assert.match(opening, /item\.phones\.map/);
  assert.doesNotMatch(opening, /جیمکس|JIMEX 1405|\b09\d{9}/);
  for (const name of ["jimex-1405-poster-640", "jimex-1405-poster-1240", "jimex-1405-form-320", "hall-dark-desktop", "hall-dark-mobile", "hall-light-desktop", "hall-light-mobile"]) {
    const file = await stat(new URL(`../public/next-exhibition/${name}.webp`, import.meta.url));
    assert.ok(file.size > 2_000 && file.size < 320_000, `${name}: ${file.size}`);
  }
});

test("hero sequence ships responsive 4K assets and keeps generated masters outside public", async () => {
  assert.match(nextConfig, /unoptimized:\s*true/);
  for (let stage = 1; stage <= 6; stage += 1) {
    const number = String(stage).padStart(2, "0");
    const desktopWeb = await sharp(
      fileURLToPath(new URL(`../public/hero-v6/desktop/stage-${number}.webp`, import.meta.url)),
    ).metadata();
    const mobileWeb = await sharp(
      fileURLToPath(new URL(`../public/hero-v6/mobile/stage-${number}.webp`, import.meta.url)),
    ).metadata();
    const desktopMaster = await sharp(
      fileURLToPath(
        new URL(`../assets/hero-v6-sources/desktop/stage-${number}.png`, import.meta.url),
      ),
      { limitInputPixels: false },
    ).metadata();
    const mobileMaster = await sharp(
      fileURLToPath(
        new URL(`../assets/hero-v6-sources/mobile/stage-${number}.png`, import.meta.url),
      ),
      { limitInputPixels: false },
    ).metadata();

    assert.deepEqual([desktopWeb.width, desktopWeb.height], [3840, 2160]);
    assert.deepEqual([mobileWeb.width, mobileWeb.height], [2160, 3840]);
    assert.deepEqual([desktopMaster.width, desktopMaster.height], [1672, 941]);
    assert.deepEqual([mobileMaster.width, mobileMaster.height], [941, 1672]);
  }

  const finalDesktop = await sharp(
    fileURLToPath(new URL("../public/hero-v6/desktop/stage-06.webp", import.meta.url)),
  ).metadata();
  const finalMobile = await sharp(
    fileURLToPath(new URL("../public/hero-v6/mobile/stage-06.webp", import.meta.url)),
  ).metadata();
  const finalDesktopMaster = await sharp(
    fileURLToPath(
      new URL(
        "../assets/hero-v6-sources/desktop/stage-06.png",
        import.meta.url,
      ),
    ),
    { limitInputPixels: false },
  ).metadata();
  const finalMobileMaster = await sharp(
    fileURLToPath(
      new URL(
        "../assets/hero-v6-sources/mobile/stage-06.png",
        import.meta.url,
      ),
    ),
    { limitInputPixels: false },
  ).metadata();

  // The hero's own pictures are plain files too, one shape for phones and one for wide screens.
  assert.match(boothHero, /srcSet=\{stillPath\(lang, theme, "mobile", index\)\}/);
  assert.match(boothHero, /src=\{stillPath\(lang, theme, "desktop", index\)\}/);
  assert.doesNotMatch(boothHero, /next\/image/);
  assert.match(animatedTabs, /unoptimized/);
  assert.match(aboutExperience, /unoptimized/);
  assert.match(routedPage, /unoptimized/);
  assert.match(upcomingExhibitions, /src=\{item\.image\}[\s\S]*?unoptimized/);
  assert.match(galleryLightbox, /unoptimized/);
  assert.match(mapPanel, /unoptimized/);
  assert.match(siteChrome, /unoptimized/);
  assert.deepEqual([finalDesktop.width, finalDesktop.height], [3840, 2160]);
  assert.deepEqual([finalMobile.width, finalMobile.height], [2160, 3840]);
  assert.deepEqual([finalDesktopMaster.width, finalDesktopMaster.height], [1672, 941]);
  assert.deepEqual([finalMobileMaster.width, finalMobileMaster.height], [941, 1672]);
});

test("both languages use the supplied official Aratta logo system", async () => {
  const tab = await sharp(
    fileURLToPath(new URL("../public/brand-v3/aratta-icon-512.png", import.meta.url)),
  ).metadata();
  assert.deepEqual([tab.width, tab.height], [512, 512]);
  // One official artwork for both languages; the older v2 marks are no longer used for the site logo.
  assert.doesNotMatch(brandAssets, /brand-v2\//);
  assert.match(brandAssets, /fa: official,\s*en: official/);
  assert.match(siteChrome, />\s*Aratta Expo\s*</);
  assert.match(brandAssets, /logo: "\/brand-v3\/aratta-logo-official-tight\.png"/);
  assert.match(siteChrome, /getBrandAssets|brandAssets/);
  assert.doesNotMatch(boothHero, /brand-v2\/aratta-logo-en-horizontal\.png/);
});

test("landing page does not render the duplicate build-stage showcase", () => {
  assert.doesNotMatch(homeSections, /BuildStageShowcase/);
});

test("related industry news is a dedicated bilingual public section", () => {
  assert.match(content, /relatedTitle/);
  assert.match(content, /relatedItems/);
  assert.match(content, /معدن، فولاد، مس و زنجیرهٔ تأمین/);
  assert.match(content, /Mining, steel, copper and supply chain/);
  assert.match(routedPage, /"industry-news"/);
  assert.match(routedPage, /RelatedNewsPage/);
  assert.match(homeSections, /RelatedNewsSection/);
  assert.match(homeSections, /href=\{`\/\$\{content\.lang\}\/industry-news`\}/);
});

test("admin panel exists but production writes require server configuration", () => {
  assert.match(adminPage, /robots:\s*\{\s*index:\s*false/);
  assert.match(adminPanel, /Save local draft/);
  assert.match(adminPanel, /Raw selected-language JSON/);
  assert.match(adminPanel, /Publish through backend/);
  assert.match(adminPanel, /const Root = embedded \? "section" : "main"/);
  assert.match(adminPanel, /type="password"/);
  assert.match(adminApi, /ADMIN_WRITE_TOKEN/);
  assert.match(adminApi, /ADMIN_CONTENT_WEBHOOK_URL/);
  assert.match(adminApi, /ADMIN_BACKEND_NOT_CONFIGURED/);
  assert.match(readme, /Admin Publish Backend/);
  assert.match(envExample, /ADMIN_WRITE_TOKEN=/);
  assert.match(envExample, /ADMIN_CONTENT_WEBHOOK_URL=/);
  assert.doesNotMatch(adminPanel, /Production content updated successfully/);
});

test("bilingual blog publishes safe public routes and remains editable from staff", () => {
  assert.equal((content.match(/slug: "exhibition-booth-readiness-checklist"/g) ?? []).length, 2);
  assert.equal((content.match(/slug: "equipment-logistics-without-shortages"/g) ?? []).length, 2);
  assert.equal((content.match(/slug: "from-lead-to-booth-handover"/g) ?? []).length, 2);
  assert.match(content, /getPublishedBlogPosts/);
  assert.match(content, /post\.status === "published"/);
  assert.match(homeSections, /<BlogSection content=\{content\}/);
  assert.match(blogCards, /href=\{`\/\$\{content\.lang\}\/blog\/\$\{post\.slug\}`\}/);
  assert.match(blogPage, /getPublishedBlogPosts/);
  assert.match(blogArticlePage, /getPublishedBlogPost/);
  assert.match(blogArticlePage, /notFound\(\)/);
  assert.match(adminPanel, /function BlogEditor/);
  assert.match(adminPanel, /Publication status/);
  assert.match(adminPanel, /status: "draft"/);
  assert.match(staffPortal, /<AdminPanel embedded initialLang=\{locale\}/);
  assert.match(adminApi, /lowercase URL-safe slug/);
  assert.match(sitemap, /getPublishedBlogPosts/);
});

test("staff content studio exposes structured controls for every public content group", () => {
  for (const field of [
    "next.news.kicker",
    "next.exhibitions.kicker",
    "next.gallery.kicker",
    "next.contact.kicker",
    "next.contact.addressLabel",
    "next.contact.emailLabel",
    "next.contact.phoneLabel",
    "next.contact.mapLabel",
    "next.blog.emptyLabel",
    "next.blog.readMoreLabel",
    "next.blog.featuredLabel",
  ]) {
    assert.match(adminPanel, new RegExp(field.replaceAll(".", "\\.")));
  }
  assert.match(adminPanel, /function makeDownload/);
  assert.match(adminPanel, /category: value as typeof item\.category/);
  assert.match(adminPanel, /confirmMessage/);
  assert.match(adminPanel, /window\.confirm\(confirmMessage\)/);
});

test("robots and sitemap handle admin and public pages correctly", () => {
  for (const privateRoute of ["/admin", "/api/admin", "/staff", "/*/staff"]) {
    assert.match(robots, new RegExp(privateRoute.replace(/[/*]/g, "\\$&")));
  }
  assert.match(sitemap, /"industry-news"/);
  assert.match(sitemap, /"plans"/);
  assert.match(sitemap, /"blog"/);
  assert.match(sitemap, /siteUrl/);
});

test("about section is an animated capability experience", () => {
  assert.match(homeSections, /AboutExperience/);
  assert.match(aboutExperience, /motion\./);
  assert.match(aboutExperience, /boothStageFrames/);
  assert.match(aboutExperience, /mobileBoothStageFrames/);
  for (const route of ["exhibitions", "equipment", "participants"]) {
    assert.match(aboutExperience, new RegExp(route));
  }
});

test("operating system section uses stage imagery and real route links", () => {
  assert.match(animatedTabs, /boothStageFrames/);
  for (const route of ["exhibitions", "forms", "equipment", "gallery"]) {
    assert.match(animatedTabs, new RegExp(`route: "${route}"`));
  }
  assert.match(animatedTabs, /href=\{`\/\$\{content\.lang\}\/\$\{activeMeta\.route\}`\}/);
});

test("the hall around the stand is designed and built in the background", async () => {
  const dir = new URL("../src/components/booth3d/", import.meta.url);
  const read = (name) => readFile(new URL(`${name}.ts`, dir), "utf8");
  const [architecture, neighbours, surroundings, theme, scene, hall] = await Promise.all(["hall-architecture", "neighbours", "surroundings-timeline", "theme", "booth-scene", "hall"].map(read));
  // A vaulted hall with a glazed back wall, a gallery, ring lights and banners.
  for (const part of ["curtain wall", "mezzanine", "wayfinding", "ring lights", "banners"]) assert.match(architecture, new RegExp(part, "i"));
  // Five unbranded neighbours, two of them round, each with its own build windows.
  for (const stand of ["rotunda", "portal", "ribbon", "pergola", "dome"]) {
    assert.match(neighbours, new RegExp(`\\b${stand}\\b`));
    assert.match(surroundings, new RegExp(`${stand}: \\{`));
  }
  assert.match(neighbours, /TorusGeometry/);
  assert.match(scene, /buildHallArchitecture\(ctx\)/);
  assert.match(scene, /buildNeighbours\(ctx\)/);
  // A live theme switch (dark default, light opening day with a red carpet).
  assert.match(theme, /"dark" \| "light"/);
  assert.match(scene, /setTheme\(theme\)/);
  assert.match(hall, /AISLE\.light/);
  const sources = [architecture, neighbours, surroundings, theme].join("\n");
  assert.doesNotMatch(sources, /^\s*(?:if \(.*\)\s*)?\[[\w.,\s]+\]\s*=\s*\[/m);
});

test("right under the next exhibition stands the latest one held, in the same card, then the ones before it", async () => {
  assert.match(upcomingExhibitions, /<FeaturedCard[\s\S]*\{latestCard\}\s*<EarlierEditions latest=\{latest\}[\s\S]*<WaitingRow/);
  const latestCard = await readFile(new URL("../src/components/LatestEdition.tsx", import.meta.url), "utf8");
  for (const shared of ["featured-event", "lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1fr)]", "<PosterStage poster="]) {
    assert.ok(upcomingExhibitions.includes(shared) && latestCard.includes(shared), shared);
  }
  assert.match(earlierEditions, /<PosterStage\s+card/);

  const { heldEditions, latestEdition } = await import("../src/data/past-editions.ts");
  const { nextEdition } = await import("../src/lib/public-calendar.ts");
  const { getExhibitionSeries } = await import("../src/data/exhibition-series.ts");
  for (const lang of ["fa", "en"]) {
    const latest = latestEdition(lang);
    const older = heldEditions(lang).filter((e) => e.poster && e.startsOn < latest.startsOn).slice(0, 4);
    assert.deepEqual([latest, ...older].map((e) => e.key), ["kimex-10", "kimex-9", "sice-5", "simex-2024", "kimex-8"]);
    // Its card says when the next KIMEX is, also when the portal lists that one under a name of its own.
    const series = getExhibitionSeries(lang);
    assert.equal(nextEdition(latest, series)?.key, "kimex");
    assert.equal(nextEdition(latest, series.map((e) => ({ ...e, key: `portal-${e.key}`, seriesKey: e.key })))?.key, "portal-kimex");
    assert.equal(nextEdition(latest, series.filter((e) => e.startsOn)), undefined);
  }
});
