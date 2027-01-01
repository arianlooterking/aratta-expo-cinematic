import assert from "node:assert/strict";
import { createServer } from "node:http";
import { afterEach, test } from "node:test";

import { DatabaseQuiet, databaseAnswered, databaseIsQuiet, isUnreachable, patientFetch, withinPatience } from "../src/lib/supabase/patience.ts";

afterEach(() => databaseAnswered());

test("a database call that never answers gives up, and the next one answers at once", async () => {
  await assert.rejects(withinPatience(new Promise(() => {}), 20), DatabaseQuiet);
  assert.equal(databaseIsQuiet(), true);
  // Later requests don't wait again, and the pause ends by itself.
  const started = Date.now();
  await assert.rejects(patientFetch("http://127.0.0.1:9/never-called"), DatabaseQuiet);
  assert.ok(Date.now() - started < 200);
  assert.equal(databaseIsQuiet(Date.now() + 6000), false);
});

test("an answer, even an error answer, keeps the database counted as reachable", async (t) => {
  const server = createServer((_, response) => response.writeHead(401).end("{}"));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const response = await patientFetch(`http://127.0.0.1:${server.address().port}/`);
  assert.equal(response.status, 401);
  assert.equal(databaseIsQuiet(), false);
  assert.equal(await withinPatience(Promise.resolve("ok")), "ok");
});

test("a refused connection is not treated as silence", async () => {
  await assert.rejects(patientFetch("http://127.0.0.1:9/"));
  assert.equal(databaseIsQuiet(), false);
});

test("only a missing answer counts as unreachable, never a refused sign-in", () => {
  assert.equal(isUnreachable(new DatabaseQuiet()), true);
  assert.equal(isUnreachable({ name: "AuthRetryableFetchError", status: 0, message: "" }), true);
  assert.equal(isUnreachable({ message: "TypeError: fetch failed" }), true);
  assert.equal(isUnreachable({ status: 503, message: "" }), true);
  assert.equal(isUnreachable({ name: "AuthSessionMissingError", status: 400, message: "Auth session missing!" }), false);
  assert.equal(isUnreachable({ name: "AuthApiError", status: 401, message: "invalid JWT" }), false);
  assert.equal(isUnreachable(null), false);
});
