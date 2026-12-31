// The reviewed reading plan for the office's "CRM of Exhibitions" workbook.
import { EXTRA, isArattaWorkbook, keyOf, KNOWN, LISTED } from "./names.mjs";
import { proposePlan } from "./plan.mjs";

/** The reviewed plan for this workbook; new sheets are reported, not guessed. */
export function arattaPlan(workbook) {
  const guess = proposePlan(workbook);
  const unknown = [];
  const sheets = guess.sheets.map((s) => {
    const use = KNOWN.get(keyOf(s.sheet));
    if (use) return { sheet: s.sheet, hall: null, ...use };
    if (s.kind !== "skip") unknown.push(s.sheet);
    return { ...s, kind: "skip", exhibition: null };
  });
  const used = new Set(sheets.map((s) => s.exhibition).filter(Boolean));
  return {
    ...guess,
    exhibitions: [...LISTED, ...EXTRA].filter((e) => used.has(e.slug)),
    sheets,
    unknown,
  };
}

export { isArattaWorkbook };
