import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { applyChange } from "../src/lib/platform/live-merge.ts";
import { portalCover, portalLinkPreview } from "../src/lib/platform/link-preview.ts";
import { redirectToPath, safeNextPath } from "../src/lib/platform/redirects.ts";

const rows = [
  { id: "a", code: "K1", status: "available" },
  { id: "b", code: "K2", status: "reserved" },
];

test("realtime insert appends a new row", () => {
  const next = applyChange(rows, { eventType: "INSERT", new: { id: "c", code: "K3", status: "available" }, old: {} });
  assert.deepEqual(next.map((r) => r.id), ["a", "b", "c"]);
  assert.equal(rows.length, 2, "input is not mutated");
});

test("realtime update merges into the existing row", () => {
  const next = applyChange(rows, { eventType: "UPDATE", new: { id: "a", status: "paid" }, old: { id: "a" } });
  assert.deepEqual(next[0], { id: "a", code: "K1", status: "paid" });
});

test("realtime update for an unseen row inserts it", () => {
  const next = applyChange(rows, { eventType: "UPDATE", new: { id: "z", code: "Z1", status: "held" }, old: {} });
  assert.equal(next.length, 3);
});

test("realtime delete removes by id", () => {
  const next = applyChange(rows, { eventType: "DELETE", new: {}, old: { id: "b" } });
  assert.deepEqual(next.map((r) => r.id), ["a"]);
});

test("sign-in redirects stay on this site", () => {
  assert.equal(safeNextPath("/en/staff/team", "/fa/staff"), "/en/staff/team");
  assert.equal(safeNextPath("//evil.example", "/fa/staff"), "/fa/staff");
  assert.equal(safeNextPath("https://evil.example", "/fa/staff"), "/fa/staff");
  assert.equal(safeNextPath("/\\evil.example", "/fa/staff"), "/fa/staff");
  assert.equal(safeNextPath(null, "/fa/staff"), "/fa/staff");
  assert.equal(safeNextPath("/\t/evil.example", "/fa/staff"), "/fa/staff", "browsers drop the tab");
  assert.equal(safeNextPath("/.//evil.example", "/fa/staff"), "/fa/staff", "browsers drop the dot");
  assert.equal(safeNextPath("/fa/staff/map?q=1#hall", "/fa/staff"), "/fa/staff/map?q=1#hall");
  assert.equal(safeNextPath("/fa/staff/crm?q=مس", "/fa/staff"), "/fa/staff/crm?q=%D9%85%D8%B3", "a header holds no Persian letters");
});

test("a redirect names only the path, never the address the server listens on", async () => {
  const answer = redirectToPath("/fa/staff/request");
  assert.equal(answer.status, 307);
  assert.equal(answer.headers.get("location"), "/fa/staff/request");
  assert.equal(redirectToPath("/fa/staff/sign-in", 303).status, 303);

  // Behind Liara's front server nextUrl.origin is https://0.0.0.0:3000. A
  // Google sign-in ended there on 30 December 2026.
  for (const route of ["callback", "sign-out"]) {
    const source = await readFile(new URL(`../src/app/auth/${route}/route.ts`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /\borigin\b|NextResponse\.redirect|new URL\(/, route);
    assert.match(source, /redirectToPath\(/, route);
  }
});

test("a portal link shows the cover of the page it leads to, also from the sign-in page", async () => {
  assert.equal(portalCover("/fa/staff/assistant"), "assistant");
  assert.equal(portalCover("/en/staff/team?tab=requests"), "access");
  for (const path of ["/fa/staff", "/fa/staff/map", "/fa/staff/teamwork", "/fa/staff/assistants"]) assert.equal(portalCover(path), "staff", path);
  for (const lang of ["fa", "en"]) {
    const seen = ["", "/assistant", "/team"].map((page) => portalLinkPreview(lang, `/${lang}/staff${page}`));
    assert.equal(new Set(seen.map((m) => m.openGraph.title)).size, 3);
    assert.deepEqual(seen.map((m) => m.openGraph.images[0].url), ["staff", "assistant", "access"].map((n) => `/og/${n}-${lang}.jpg`));
  }
  const signIn = await readFile(new URL("../src/app/[lang]/staff/sign-in/page.tsx", import.meta.url), "utf8");
  assert.match(signIn, /portalLinkPreview\(lang, safeNextPath\(next/);
  assert.match(signIn, /index: false/);
});
