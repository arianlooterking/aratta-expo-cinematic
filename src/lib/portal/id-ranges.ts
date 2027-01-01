/**
 * Where to cut a long list so that its pages can be fetched side by side.
 *
 * Ids are random UUIDs, so they lie evenly over the whole range: the last id of
 * a full first page tells how much of the range 1,000 rows take, and so how
 * many rows are left. A wrong guess costs a little time, never a row, because
 * every range is read to its end.
 */
const SPAN = 2 ** 32;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The ids between the ranges that follow `last`; empty when one range will do. */
export function cutsAfter(last: string, page: number, most = 4): string[] {
  if (!UUID.test(last)) return [];
  const at = parseInt(last.slice(0, 8), 16);
  const left = (page * (SPAN - at)) / (at + 1);
  // Ranges a little smaller than a page, so that most take one request.
  const ranges = Math.min(most, Math.ceil(left / (page * 0.85)));
  const step = (SPAN - at) / Math.max(1, ranges);
  return Array.from({ length: Math.max(0, ranges - 1) }, (_, i) => `${Math.floor(at + step * (i + 1)).toString(16).padStart(8, "0")}-0000-0000-0000-000000000000`);
}
