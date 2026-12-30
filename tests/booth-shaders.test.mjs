import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";

// The desktop tier renders into a float buffer and blurs it for the bloom. One
// invalid pixel (NaN) is then spread into a screen-sized black block. Software
// rendering does not produce such pixels where real graphics drivers do, so
// these rules are checked in the source rather than in a screenshot.
const dir = new URL("../src/components/booth3d/", import.meta.url);
const files = (await readdir(dir)).filter((name) => name.endsWith(".ts"));
const sources = Object.fromEntries(await Promise.all(files.map(async (name) => [name, await readFile(new URL(name, dir), "utf8")])));

test("shaders never raise a possibly negative value to a power", () => {
  for (const [name, source] of Object.entries(sources)) {
    for (const [index, line] of source.split("\n").entries()) {
      if (line.trim().startsWith("//")) continue;
      const calls = [...line.matchAll(/(?<![.\w])pow\(/g)];
      for (const call of calls) {
        const rest = line.slice(call.index);
        assert.match(rest, /^pow\(\s*max\(/, `${name}:${index + 1} uses pow() without max() on its base: use x * x, or pow(max(x, 0.0001), e)`);
      }
    }
  }
});

test("the bloom is fed through the guard pass", () => {
  const scene = sources["booth-scene.ts"];
  const guard = scene.indexOf("composer.addPass(guard)");
  const bloom = scene.indexOf("composer.addPass(bloom)");
  assert.ok(guard > 0, "the guard pass is added to the composer");
  assert.ok(guard < bloom, "the guard pass runs before the bloom");
  assert.match(scene, /float safe\(float v\) \{ return v > 0\.0 \? min\(v, 64\.0\) : 0\.0; \}/);
});

test("contact shadows and floor reflections run before the guard, and are let go with the rest", () => {
  const scene = sources["booth-scene.ts"];
  const grounding = scene.indexOf("composer.addPass(grounding)");
  assert.ok(grounding > 0, "the grounding pass is added to the composer");
  assert.ok(grounding < scene.indexOf("composer.addPass(guard)"), "the guard still sees every pixel that reaches the bloom");
  const drop = scene.slice(scene.indexOf("const dropComposer"), scene.indexOf("if (tier === \"high\") buildComposer()"));
  assert.match(drop, /grounding\?\.dispose\(\)/);
  // Every texture the pass draws into is released again.
  const pass = sources["grounding.ts"];
  const targets = [...pass.matchAll(/(\w+) = (?:new THREE\.WebGLRenderTarget|target\()/g)].map((m) => m[1]).filter((n) => n !== "target");
  const dispose = pass.slice(pass.indexOf("dispose()"));
  assert.ok(targets.length > 0);
  for (const name of targets) assert.match(dispose, new RegExp(`${name}`), `${name} is disposed`);
});

test("a slow computer loses pixels and reflections before it loses the picture", () => {
  const scene = sources["booth-scene.ts"];
  const step = scene.slice(scene.indexOf("const stepDown"), scene.indexOf("const rig = createCameraRig"));
  const order = ["renderer.setPixelRatio(1.25)", "grounding.enabled = false", 'tier = "mid"', 'tier = "low"'].map((part) => step.indexOf(part));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), order.join(" "));
});

test("the dark hall keeps its original blue aisle carpet", () => {
  // #27405e over the light grey pile texture (#dcdcdc) gives the original #203650.
  assert.match(sources["materials.ts"], /export const AISLE = \{ dark: "#27405e", light: "#8e1820" \}/);
});
