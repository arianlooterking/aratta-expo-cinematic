import assert from "node:assert/strict";
import test from "node:test";
import { isLastingError, mergeReload } from "../src/lib/portal/store.ts";

const row = (id, v) => ({ id, v });
const plain = (rows) => rows.map((r) => `${r.id}:${r.v}`).sort();

test("a reload takes the server's copy and drops rows deleted elsewhere", () => {
  const a = row("a", 1);
  const b = row("b", 1);
  assert.deepEqual(plain(mergeReload([a, b], [a, b], [row("a", 2), row("c", 1)])), ["a:2", "c:1"]);
});

test("what changed on this device during the reload is kept", () => {
  const a = row("a", 1);
  const b = row("b", 1);
  const edited = row("a", 9);
  const added = row("n", 1);
  // "a" was edited, "n" added and "b" deleted here while the copy travelled.
  assert.deepEqual(plain(mergeReload([a, b], [edited, added], [row("a", 1), row("b", 1)])), ["a:9", "n:1"]);
});

test("the first load keeps live rows that arrived before it finished", () => {
  assert.deepEqual(plain(mergeReload([], [row("x", 5)], [row("x", 1), row("y", 1)])), ["x:5", "y:1"]);
});

test("a missing table or no access is not retried, a dropped connection is", () => {
  assert.equal(isLastingError("Could not find the table 'public.website_posts' in the schema cache"), true);
  assert.equal(isLastingError("not-permitted"), true);
  assert.equal(isLastingError("offline"), false);
  assert.equal(isLastingError("JWT expired"), false);
});
