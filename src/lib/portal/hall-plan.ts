// A ready hall plan in one file: halls with their booths, columns and doors, in
// metres. A manager opens it when creating an exhibition or adding a hall, so a
// drawn plan arrives complete. The file is read in the browser and never sent
// anywhere; company names in it stay in the portal.
import type { Database } from "../platform/database.types.ts";
import type { PortalStore } from "./store.ts";

type Tables = Database["public"]["Tables"];
type BoothStatus = Database["public"]["Enums"]["booth_status"];
type FeatureKind = Database["public"]["Enums"]["feature_kind"];

export type PlanBooth = {
  code: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  /** Corner points in metres from the hall's top-left corner, for a booth that isn't a rectangle. */
  outline: Array<[number, number]> | null;
  /** The area written on the drawing, when it differs from width × depth. */
  area_m2: number | null;
  open_sides: number;
  status: BoothStatus;
  notes: string | null;
};

export type PlanFeature = { kind: FeatureKind; label_fa: string | null; label_en: string | null; x: number; y: number; width: number; depth: number };

export type PlanHall = { name_fa: string; name_en: string; width_m: number; depth_m: number; booths: PlanBooth[]; features: PlanFeature[] };

export type HallPlan = { halls: PlanHall[]; note: string };

export const HALL_PLAN_FORMAT = "aratta-hall-plan";
export const MAX_PLAN_BYTES = 2 * 1024 * 1024;
const MAX_ITEMS = 1000;

const STATUSES: readonly BoothStatus[] = ["available", "held", "reserved", "contracted", "paid", "blocked"];
const KINDS: readonly FeatureKind[] = ["column", "wall", "door", "entrance", "loading", "aisle", "zone", "stage", "service", "utility", "label"];

export type PlanProblem = "not-a-plan" | "empty" | "too-many" | "broken";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const metre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : Number.NaN);
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((i) => i && typeof i === "object") : []);

/** A rectangle inside the hall, or null. */
function box(v: Record<string, unknown>, hall: { width_m: number; depth_m: number }) {
  const r = { x: metre(v.x), y: metre(v.y), width: metre(v.width), depth: metre(v.depth) };
  if (Object.values(r).some(Number.isNaN) || r.width <= 0 || r.depth <= 0 || r.x < 0 || r.y < 0) return null;
  if (r.x + r.width > hall.width_m + 0.01 || r.y + r.depth > hall.depth_m + 0.01) return null;
  return r;
}

function outline(v: unknown, r: { x: number; y: number; width: number; depth: number }): Array<[number, number]> | null | undefined {
  if (v == null) return null;
  if (!Array.isArray(v) || v.length < 4 || v.length > 40) return undefined;
  const points = v.map((p) => (Array.isArray(p) && p.length === 2 ? ([metre(p[0]), metre(p[1])] as [number, number]) : null));
  const inside = points.every((p) => p && p[0] >= r.x - 0.01 && p[0] <= r.x + r.width + 0.01 && p[1] >= r.y - 0.01 && p[1] <= r.y + r.depth + 0.01);
  return inside ? (points as Array<[number, number]>) : undefined;
}

/** Reads a plan file. Anything that doesn't fit refuses the whole file, so no half plan is ever saved. */
export function parseHallPlan(source: string): { ok: true; plan: HallPlan } | { ok: false; problem: PlanProblem } {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(source.replace(/^\uFEFF/, "")) as Record<string, unknown>;
  } catch {
    return { ok: false, problem: "not-a-plan" };
  }
  if (!raw || typeof raw !== "object" || raw.format !== HALL_PLAN_FORMAT || raw.version !== 1) return { ok: false, problem: "not-a-plan" };
  const halls: PlanHall[] = [];
  for (const h of list(raw.halls)) {
    const size = { width_m: metre(h.width_m), depth_m: metre(h.depth_m) };
    const name = text(h.name_fa, 80);
    if (!name || !(size.width_m > 0 && size.width_m <= 2000) || !(size.depth_m > 0 && size.depth_m <= 2000)) return { ok: false, problem: "broken" };
    const rawBooths = list(h.booths);
    const rawFeatures = list(h.features);
    if (rawBooths.length + rawFeatures.length > MAX_ITEMS) return { ok: false, problem: "too-many" };
    const codes = new Set<string>();
    const booths: PlanBooth[] = [];
    for (const b of rawBooths) {
      const r = box(b, size);
      const code = text(b.code, 24);
      const shape = r ? outline(b.outline, r) : undefined;
      if (!r || !code || codes.has(code) || shape === undefined) return { ok: false, problem: "broken" };
      codes.add(code);
      const area = metre(b.area_m2);
      booths.push({
        code,
        ...r,
        outline: shape,
        area_m2: area > 0 ? area : null,
        open_sides: Number.isInteger(b.open_sides) && Number(b.open_sides) >= 0 && Number(b.open_sides) <= 4 ? Number(b.open_sides) : 1,
        status: STATUSES.includes(b.status as BoothStatus) ? (b.status as BoothStatus) : "available",
        notes: text(b.notes, 500) || null,
      });
    }
    const features: PlanFeature[] = [];
    for (const f of rawFeatures) {
      const r = box(f, size);
      if (!r || !KINDS.includes(f.kind as FeatureKind)) return { ok: false, problem: "broken" };
      features.push({ kind: f.kind as FeatureKind, label_fa: text(f.label_fa, 80) || null, label_en: text(f.label_en, 80) || null, ...r });
    }
    halls.push({ name_fa: name, name_en: text(h.name_en, 80), ...size, booths, features });
  }
  if (!halls.length) return { ok: false, problem: "empty" };
  if (halls.length > 40) return { ok: false, problem: "too-many" };
  return { ok: true, plan: { halls, note: text(raw.note, 600) } };
}

/**
 * The booths and features of a hall as database rows. A shape is stored as
 * shares (0..1) of the booth's own box, so moving or resizing the booth on the
 * map keeps it in step.
 */
export function planRows(hall: PlanHall, to: { hallId: string; exhibitionId: string }, newId: () => string) {
  const share = (n: number) => Math.round(n * 10_000) / 10_000;
  const booths: Array<Tables["booths"]["Insert"] & { id: string }> = hall.booths.map((b) => {
    const drawn = Math.round(b.width * b.depth * 100) / 100;
    const area = b.area_m2 ?? (b.outline ? polygonArea(b.outline) : drawn);
    return {
      id: newId(),
      hall_id: to.hallId,
      exhibition_id: to.exhibitionId,
      code: b.code,
      x: b.x,
      y: b.y,
      width: b.width,
      depth: b.depth,
      polygon: b.outline ? b.outline.map(([x, y]) => [share((x - b.x) / b.width), share((y - b.y) / b.depth)]) : null,
      area_m2: area,
      area_is_manual: area !== drawn,
      open_sides: b.open_sides,
      status: b.status,
      notes: b.notes,
    };
  });
  const features: Array<Tables["hall_features"]["Insert"] & { id: string }> = hall.features.map((f) => ({ id: newId(), hall_id: to.hallId, exhibition_id: to.exhibitionId, ...f }));
  return { booths, features };
}

/** Saves one hall with everything in it. A hall whose booths didn't arrive is taken away again. */
export async function savePlanHall(
  store: Pick<PortalStore, "insert" | "insertMany" | "remove">,
  hall: PlanHall,
  to: { hallId: string; exhibitionId: string; order: number },
  newId: () => string,
) {
  const made = await store.insert("halls", {
    id: to.hallId,
    exhibition_id: to.exhibitionId,
    name_fa: hall.name_fa,
    name_en: hall.name_en || null,
    width_m: hall.width_m,
    depth_m: hall.depth_m,
    grid_m: 1,
    sort_order: to.order,
  });
  if (!made.ok) return false;
  const rows = planRows(hall, to, newId);
  const booths = rows.booths.length ? await store.insertMany("booths", rows.booths) : { ok: true };
  const features = booths.ok && rows.features.length ? await store.insertMany("hall_features", rows.features) : { ok: booths.ok };
  if (features.ok) return true;
  await store.remove("halls", to.hallId);
  return false;
}

export function polygonArea(points: ReadonlyArray<readonly [number, number]>) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.round(Math.abs(sum) * 50) / 100;
}

export const planTotals = (halls: readonly PlanHall[]) => ({
  halls: halls.length,
  booths: halls.reduce((n, h) => n + h.booths.length, 0),
  area: Math.round(halls.reduce((n, h) => n + h.booths.reduce((m, b) => m + (b.area_m2 ?? (b.outline ? polygonArea(b.outline) : b.width * b.depth)), 0), 0) * 10) / 10,
});

export const isPlanFile = (file: { name: string; type: string }) => /\.json$/i.test(file.name) || file.type === "application/json";

export async function readPlanFile(file: File): Promise<ReturnType<typeof parseHallPlan>> {
  return file.size > MAX_PLAN_BYTES ? { ok: false, problem: "too-many" } : parseHallPlan(await file.text());
}

export function planProblemText(problem: PlanProblem, fa: boolean) {
  const t: Record<PlanProblem, [string, string]> = {
    "not-a-plan": ["این فایل، نقشه آماده پورتال نیست.", "This isn't a ready plan file for the portal."],
    empty: ["در این فایل سالنی نیست.", "There are no halls in this file."],
    "too-many": ["این نقشه بزرگ تر از حد پورتال است.", "This plan is larger than the portal allows."],
    broken: ["بخشی از این نقشه خوانده نشد. چیزی ساخته نشد.", "Part of this plan couldn't be read. Nothing was created."],
  };
  return t[problem][fa ? 0 : 1];
}
