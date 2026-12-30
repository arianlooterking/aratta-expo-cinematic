import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { test } from "node:test";

import { askForHeroMotion, heroStaysStill } from "../src/lib/hero-motion.ts";
import { heroMode, isSoftwareRenderer, STILL_COUNT, stillForChapter, stillPath } from "../src/lib/hero-mode.ts";

const good = { webgl: true, softwareGl: false, reducedMotion: false, effectiveType: "4g", memory: 8, cores: 8 };

test("the 3D hall goes to devices that can draw it, pictures to the rest", () => {
  assert.equal(heroMode(good), "3d");
  // Browsers that don't say anything about the device still get the 3D hall.
  assert.equal(heroMode({ webgl: true, softwareGl: false, reducedMotion: false }), "3d");
  assert.equal(heroMode({ ...good, effectiveType: "3g" }), "3d");
  for (const limit of [{ webgl: false }, { softwareGl: true }, { reducedMotion: true }, { saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }, { memory: 2 }, { cores: 2 }]) {
    assert.equal(heroMode({ ...good, ...limit }), "stills", JSON.stringify(limit));
  }
});

test("a visitor whose system asks for less motion can still ask for the build, for this visit", () => {
  const kept = new Map();
  let less = false;
  globalThis.window = {
    matchMedia: () => ({ matches: less }),
    sessionStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) },
  };
  try {
    assert.equal(heroStaysStill(), false);
    less = true;
    assert.equal(heroStaysStill(), true);
    askForHeroMotion();
    assert.equal(heroStaysStill(), false);
    assert.equal(kept.size, 1);
  } finally {
    delete globalThis.window;
  }
});

test("a drawing processor is told apart from a graphics card", () => {
  assert.equal(isSoftwareRenderer("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)"), true);
  assert.equal(isSoftwareRenderer("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)"), true);
  assert.equal(isSoftwareRenderer("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)"), false);
  assert.equal(isSoftwareRenderer("Apple GPU"), false);
  assert.equal(isSoftwareRenderer(null), false);
});

test("every chapter has its picture in both languages, themes and shapes, and none is heavy", async () => {
  assert.equal(stillForChapter(-1), 0);
  assert.equal(stillForChapter(8), STILL_COUNT - 1);
  assert.equal(stillForChapter(99), STILL_COUNT - 1);
  const dir = new URL("../public/", import.meta.url);
  const wanted = [];
  for (const lang of ["fa", "en"]) for (const theme of ["dark", "light"]) for (const form of ["desktop", "mobile"])
    for (let i = 0; i < STILL_COUNT; i += 1) wanted.push(stillPath(lang, theme, form, i));
  for (const path of wanted) {
    const { size } = await stat(new URL(`.${path}`, dir));
    assert.ok(size > 5_000 && size < (path.includes("-mobile-") ? 60_000 : 120_000), `${path}: ${size}`);
  }
  assert.equal((await readdir(new URL("hero-stills/", dir))).length, wanted.length);
});

test("fonts ship with the site, so building and reading it needs no foreign server", async () => {
  const shell = await readFile(new URL("../src/components/DocumentShell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(shell, /next\/font\/google/);
  const files = await readdir(new URL("../src/fonts/", import.meta.url));
  assert.ok(files.some((f) => /vazirmatn.*\.woff2$/i.test(f)) && files.some((f) => /geist.*\.woff2$/i.test(f)));
  assert.ok(files.includes("LICENSE-vazirmatn.txt") && files.includes("LICENSE-geist.txt"));
});
