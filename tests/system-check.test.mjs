import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import { checkHealth, readSignIn, tableExists } from "../src/lib/platform/health.ts";
import { BACKUP_TABLES, collectBackup, toCsv } from "../src/lib/portal/backup.ts";

const probe = (status, body = null) => ({ ok: status < 400, status, body, ms: 5 });

test("a table counts as missing only when the database says so", () => {
  assert.equal(tableExists(probe(200, [])), true);
  assert.equal(tableExists(probe(401, { code: "42501" })), true);
  assert.equal(tableExists(probe(404, { code: "PGRST205" })), false);
  assert.equal(tableExists(probe(503)), null);
  assert.equal(tableExists(null), null);
});

test("sign-in settings are read from the public answer", () => {
  assert.deepEqual(readSignIn(probe(200, { external: { email: true, google: true, apple: false }, disable_signup: false })), { email: true, google: true, apple: false, signUps: true });
  assert.deepEqual(readSignIn(probe(200, { external: { email: true }, disable_signup: true })), { email: true, google: false, apple: false, signUps: false });
  assert.equal(readSignIn(probe(500)), null);
});

test("the whole check, against a database without the update and one that is silent", async (t) => {
  const asked = [];
  const server = createServer((req, res) => {
    asked.push([req.method, req.url]);
    const reply = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    if (req.url.startsWith("/rest/v1/website_exhibitions")) return reply(200, []);
    if (req.url === "/auth/v1/settings") return reply(200, { external: { email: true, google: true }, disable_signup: false });
    if (req.url.startsWith("/rest/")) return reply(404, { code: "PGRST205" });
    return reply(404, { code: "NOT_FOUND" });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const h = await checkHealth({ url: `http://127.0.0.1:${server.address().port}/`, publishableKey: "public" });
  assert.equal(h.database.answers, true);
  assert.equal(h.signIn.google, true);
  assert.deepEqual(h.parts, { accessRequests: false, websiteRequests: false, websiteNews: false, pictures: false });
  assert.equal(h.phoneAlerts, false);
  assert.ok(asked.every(([method]) => method === "GET"));

  const silent = createServer(() => {});
  await new Promise((r) => silent.listen(0, "127.0.0.1", r));
  t.after(() => {
    silent.closeAllConnections();
    silent.close();
  });
  const s = await checkHealth({ url: `http://127.0.0.1:${silent.address().port}`, publishableKey: "public" }, 150);
  assert.deepEqual(s, { database: { answers: false, ms: null }, signIn: null, parts: { accessRequests: null, websiteRequests: null, websiteNews: null, pictures: null }, phoneAlerts: null });
  assert.equal((await checkHealth(null)).database, null);
});

test("the backup keeps every row, names what it couldn't read, and defuses formulas", async () => {
  const rows = { companies: [{ id: "1", name_fa: 'شرکت "نمونه"، یک', phone: "+98 34 000", notes: "=HYPERLINK(1)\nدو" }, { id: "2", name_fa: "دو", extra: { a: 1 } }] };
  const made = await collectBackup(async (t) => {
    if (t === "website_posts") throw new Error("missing");
    return rows[t] ?? [];
  }, new Date("2026-12-30T00:00:00Z"));
  assert.deepEqual(made.missing, ["website_posts"]);
  assert.equal(made.counts.length, BACKUP_TABLES.length - 1);
  assert.deepEqual(JSON.parse(made.files["json/companies.json"]), rows.companies);
  assert.equal(JSON.parse(made.files["about.json"]).could_not_be_read[0], "website_posts");
  const csv = toCsv(rows.companies);
  assert.ok(csv.startsWith("\ufeffid,name_fa,phone,notes,extra\r\n"));
  assert.ok(csv.includes('"شرکت ""نمونه""، یک",+98 34 000,"\'=HYPERLINK(1)\nدو"'));
  assert.ok(!made.files["csv/exhibitions.csv"]);
});
