import assert from "node:assert/strict";
import { test } from "node:test";

import { LiveStore } from "../src/lib/portal/live-store.ts";

/** Stands in for the Supabase client: at most 1,000 rows per request, like the real one. */
function fakeDatabase(rows, { onPage } = {}) {
  const asked = [];
  const from = (table) => {
    const q = { table, after: null, limit: 1000, eq: null };
    const query = {
      select: () => query,
      order: (column) => ((q.order = column), query),
      limit: (n) => ((q.limit = Math.min(n, 1000)), query),
      gt: (column, value) => ((q.after = value), query),
      eq: (column, value) => ((q.eq = [column, value]), query),
      then: (resolve) => {
        asked.push(q);
        const data = rows
          .filter((r) => (q.after === null || r.id > q.after) && (!q.eq || r[q.eq[0]] === q.eq[1]))
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .slice(0, q.limit);
        onPage?.(asked.length, rows);
        resolve({ data, error: null });
      },
    };
    return query;
  };
  return { client: { from }, asked };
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
