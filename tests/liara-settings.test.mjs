import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
