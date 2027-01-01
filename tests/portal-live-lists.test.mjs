import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { cutsAfter } from "../src/lib/portal/id-ranges.ts";
import { LiveStore } from "../src/lib/portal/live-store.ts";

/** Stands in for the Supabase client: at most 1,000 rows per request, like the real one. */
function fakeDatabase(rows, { onPage, fail } = {}) {
  const asked = [];
  let open = 0;
  let most = 0;
  const from = (table) => {
    const q = { table, after: null, to: null, limit: 1000, eq: null };
    const query = {
      select: () => query,
      order: (column) => ((q.order = column), query),
      limit: (n) => ((q.limit = Math.min(n, 1000)), query),
      gt: (column, value) => ((q.after = value), query),
      lte: (column, value) => ((q.to = value), query),
      eq: (column, value) => ((q.eq = [column, value]), query),
      then: (resolve) => {
        asked.push(q);
        if (fail?.(asked.length)) return void setTimeout(resolve, 5, { data: null, error: { message: "Failed to fetch" } });
        const data = rows
          .filter((r) => (q.after === null || r.id > q.after) && (q.to === null || r.id <= q.to) && (!q.eq || r[q.eq[0]] === q.eq[1]))
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .slice(0, q.limit);
        onPage?.(asked.length, rows);
        // Answers come later, so requests sent together are open together.
        open += 1;
        most = Math.max(most, open);
        setTimeout(() => {
          open -= 1;
          resolve({ data, error: null });
        }, 5);
      },
    };
    return query;
  };
  return { client: { from }, asked, together: () => most };
}

const id = (n) => `id-${String(n).padStart(6, "0")}`;
const companies = (n) => Array.from({ length: n }, (_, i) => ({ id: id(i), name_fa: `شرکت ${i}` }));

test("a list longer than one page arrives whole, each row once", async () => {
  for (const [size, pages] of [
    [0, 1],
    [999, 1],
    [1000, 2],
    [3831, 4],
  ]) {
    const db = fakeDatabase(companies(size));
    const rows = await new LiveStore(() => db.client).list("companies");
    assert.equal(rows.length, size);
    assert.equal(new Set(rows.map((r) => r.id)).size, size);
    assert.equal(db.asked.length, pages, `${size} rows`);
  }
});

test("no row is skipped when a colleague deletes one while the list loads", async () => {
  const db = fakeDatabase(companies(2500), {
    onPage: (page, rows) => {
      if (page === 1) rows.splice(0, 5);
    },
  });
  const rows = await new LiveStore(() => db.client).list("companies");
  assert.ok(rows.some((r) => r.id === id(1000)), "the first row of the second page is there");
  assert.equal(rows.length, 2500);
});

/** A made-up id that is spread as evenly as the real ones. */
const uuid = (n) => createHash("md5").update(`row ${n}`).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
const rowsWithRealIds = (n) => Array.from({ length: n }, (_, i) => ({ id: uuid(i), name_fa: `شرکت ${i}` }));

test("with real ids the pages after the first are fetched side by side", async () => {
  for (const size of [0, 40, 1000, 1001, 1900, 3831, 12000]) {
    const db = fakeDatabase(rowsWithRealIds(size));
    const rows = await new LiveStore(() => db.client).list("companies");
    assert.equal(rows.length, size, `${size} rows`);
    assert.equal(new Set(rows.map((r) => r.id)).size, size);
    assert.deepEqual(rows.map((r) => r.id), rows.map((r) => r.id).sort(), "in id order");
    assert.ok(db.together() <= 4, "never more than four at once");
    if (size === 3831) {
      assert.equal(db.together(), 4);
      assert.ok(db.asked.length <= 6, `${db.asked.length} requests`);
    }
  }
});

test("a list with a failed page counts as not loaded", async () => {
  const db = fakeDatabase(rowsWithRealIds(3831), { fail: (n) => n === 3 });
  assert.equal(await new LiveStore(() => db.client).list("companies"), null);
});

test("ids that are not UUIDs, or a short rest, stay in one range", () => {
  assert.deepEqual(cutsAfter("id-000999", 1000), []);
  assert.deepEqual(cutsAfter("f0000000-0000-4000-8000-000000000000", 1000), []);
  const cuts = cutsAfter("40000000-0000-4000-8000-000000000000", 1000);
  assert.equal(cuts.length, 3);
  assert.deepEqual([...cuts].sort(), cuts);
  assert.ok(cuts.every((c) => c > "40000000-0000-4000-8000-000000000000"));
});
