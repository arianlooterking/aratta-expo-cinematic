import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("AI plan reading trusts the portal sign-in, not a header anyone can send", () => {
  const route = read("src/app/api/staff/plan-reconstruction/route.ts");
  assert.doesNotMatch(route, /headers\.get\(["']oai-authenticated-user-email["']\)/);
  assert.match(route, /getStaffSession\(\)/);
  assert.match(route, /hasRole\(session\.staff, "member"\)/);
});

test("every page refuses to be shown inside another site's frame", () => {
  const config = read("next.config.ts");
  assert.match(config, /source: "\/:path\*", headers: safety/);
  assert.match(config, /frame-ancestors 'self'/);
  assert.match(config, /X-Content-Type-Options/);
  assert.match(config, /Strict-Transport-Security/);
});

test("an approved agent change checks the person and the key again", () => {
  const run = read("src/lib/agents/run.ts");
  const approved = run.slice(run.indexOf("export async function runApproved"));
  assert.match(approved, /expires_at/);
  assert.match(approved, /status !== "active"/);
  assert.match(approved, /toolsFor\(agent\.scopes\)/);
});

test("the admin content token is compared in constant time", () => {
  assert.match(read("src/app/api/admin/content/route.ts"), /timingSafeEqual/);
});
