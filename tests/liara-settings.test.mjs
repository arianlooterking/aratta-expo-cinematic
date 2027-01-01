import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const settings = JSON.parse(readFileSync(new URL("../liara.json", import.meta.url), "utf8"));

test("Liara accepts the settings file when it publishes from GitHub", () => {
  // Published from GitHub, Liara reads the file as it is: a plain string here is refused.
  assert.ok(Array.isArray(settings.healthCheck.command));
  assert.ok(settings.healthCheck.command.every((part) => typeof part === "string" && !part.includes(" ")));
  assert.equal(settings.port, 3000);
});

test("the settings file leaves the app's own variables alone", () => {
  // "envs" would replace every variable entered in Liara's console, keys included.
  for (const field of ["app", "platform", "envs"]) assert.equal(field in settings, false, field);
});

test("pictures left out at Liara are shown nowhere", () => {
  const root = new URL("../", import.meta.url);
  const list = /const unused = (\[[^\]]+\])/.exec(readFileSync(new URL("scripts/build.mjs", root), "utf8"));
  const folders = JSON.parse(list[1]).map((dir) => dir.replace("public", ""));
  assert.ok(folders.length > 0);
  for (const entry of readdirSync(new URL("src/", root), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.(tsx?|css|json|mjs)$/.test(entry.name)) continue;
    const text = readFileSync(`${entry.parentPath}/${entry.name}`, "utf8");
    for (const dir of folders) assert.doesNotMatch(text, new RegExp(`["'\`(=]${dir}/`), `${entry.name} uses ${dir}/`);
  }
});

test("Liara can install without the tools for the other builds", () => {
  // NPM_CONFIG_OMIT=dev is set there; what the Next build needs has to be a real dependency.
  const { dependencies } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const name of ["next", "typescript", "tailwindcss", "@tailwindcss/postcss", "@types/node", "@types/react", "@types/react-dom"]) assert.ok(dependencies[name], name);
});
