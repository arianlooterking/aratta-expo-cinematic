// Runs the assistant's tools. Looking things up reads the portal's own store.
// Creating and changing is checked here, turned into a step and saved at once
// with the person's own rights (apply.ts). A few steps wait for one tap: see Hold.
import { bothCalendars, isoToJalali, isoToParts, jalaliToIso, todayIso } from "../jalali.ts";
import type { Lang } from "../lang";
import { postSlug } from "../site-news.ts";
import type { Answer, AnswerKey } from "../portal/answers.ts";
import { cleanCell, companyKey, hasCompanyColumn, importRows, planSheet, readCompanies, splitKnown } from "../portal/company-import.ts";
import { fromLocal, localDayKey, num } from "../portal/format.ts";
import { ASSISTANT, withMark } from "../portal/chat-ai.ts";
import { quantityPatch } from "../portal/furniture.ts";
import { parseSpaceUse, spaceText, writeSpaceUse } from "../portal/space-use.ts";
import type { AnyRow } from "../portal/store.ts";
import type { PortalTable } from "../portal/types";
import type { Attachment } from "./files.ts";
import { columnOf, MAX_MESSAGE, mayWrite, REPORTS, SPILL, THING_NAMES, THINGS, type Asker, type Field, type ThingName } from "./spec.ts";

export type Op =
  | { kind: "insert"; table: PortalTable; row: AnyRow }
  | { kind: "update"; table: PortalTable; id: string; patch: Record<string, unknown>; before: Record<string, unknown> };

export type StepState = "waiting" | "saving" | "done" | "failed" | "skipped" | "undone";

/**
 * Why a step waits for the person instead of being saved at once: visitors of
 * the website would see it, it is a whole list, one message already made very
 * many changes, it follows a text a stranger wrote, or it builds on a step that
 * waits.
 */
export type Hold = "public" | "list" | "many" | "visitor" | "needs";

export type Step = {
  id: string;
  number: number;
  thing: ThingName;
  action: "create" | "change" | "import";
  title: string;
  changes: Array<{ label: string; before: string | null; after: string }>;
  ops: Op[];
  /** Earlier steps this one builds on. */
  needs: string[];
  area: "portal" | "website";
  /** Visitors of the public website see the result. */
  visible: boolean;
  hold?: Hold;
  /** Where to open it, under /staff. */
  path?: string;
  state: StepState;
  error?: string;
};

export type PlannerContext = {
  lang: Lang;
  user: { id: string; name: string } & Partial<Asker>;
  /** The exhibition open in the portal. */
  exhibitionId: string | null;
  rows: (table: PortalTable) => Promise<readonly AnyRow[]>;
  files: () => readonly Attachment[];
  newId: () => string;
  now?: () => Date;
  /** Saves one step now. Without it every step waits for the person. */
  save?: (step: Step) => Promise<Step>;
  /** Called whenever the steps change, so the person sees the work as it happens. */
  onSteps?: (steps: Step[]) => void;
  /** The portal's own answer to an everyday question. */
  report?: (key: ReportKey) => Promise<Answer>;
};

/** Money stays out: who owes what is not sent to an outside service. */
export type ReportKey = Exclude<AnswerKey, "unpaid">;

/** What the AI gets back when a call can't be used. It reads the reason and tries again. */
class Refusal extends Error {}

const FILE_PART = 8000;
const LOOK_UP_SIZE = 12_000;
export const PLAN_LIMIT = 60;
/** More changes than this from one message wait, so one misread sentence can't change half the portal. */
export const AT_ONCE = 25;
const REPORT_ROWS = 80;
/** What the public website shows of an exhibition. */
const ON_WEBSITE = new Set(["name_fa", "name_en", "venue_fa", "venue_en", "city_fa", "city_en", "starts_on", "ends_on", "status", "registration_open", "website_listed", "website_summary_fa", "website_summary_en"]);
/** What the AI is told about a step that didn't go through. */
const NOT_SAVED: Record<string, string> = {
  changed: "someone changed it in the meantime. Look it up again and repeat the call if it still makes sense",
  gone: "it no longer exists",
  "not-permitted": "this person's access doesn't allow it. Tell them to ask a manager",
  duplicate: "it already exists. Look it up",
  offline: "there is no connection to the database. Tell the person",
  upload: "the picture didn't upload. Ask the person to attach it again",
};
const HELD: Record<Hold, string> = {
  public: "visitors of the public website will see it",
  list: "it is a whole list",
  many: "this message already made many changes",
  visitor: "a text from a website visitor is in this request",
  needs: "it builds on something that still waits",
};
/** Stored as a moment; the day is kept at an hour inside the working day, as the forms do. */
const HOURS: Record<string, string> = { due_at: "17:00", next_follow_up_at: "10:00" };
export const FILE_MARK = "attachment:";
/** Stands for the conversation with a colleague until it is opened at saving: "direct:<their id>". */
export const DIRECT_MARK = "direct:";

const filled = (v: Record<string, unknown>) => Object.keys(v).filter((k) => v[k] !== null && v[k] !== "");
/** The day of a stored day or moment, written out in both calendars for the AI. */
const dayOf = (value: unknown) => bothCalendars(/T/.test(String(value)) ? localDayKey(String(value)) : String(value).slice(0, 10));
const own = (o: object, key: string) => Object.prototype.hasOwnProperty.call(o, key);
const fold = (v: unknown) => cleanCell(v as string).toLowerCase().replace(/\u200c/g, " ");

/** "1405-11-05", "۱۴۰۵/۱۱/۵" or "2027-01-25" as a Gregorian day. */
export function readDay(value: string): string | null {
  const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(cleanCell(value));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y >= 1300 && y < 1500) {
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const iso = jalaliToIso({ y, m: mo, d });
    const back = isoToJalali(iso);
    return back && back.y === y && back.m === mo && back.d === d ? iso : null;
  }
  const iso = `${m[1]}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return y >= 1900 && y < 2200 && isoToParts(iso) ? iso : null;
}

export class Planner {
  steps: Step[] = [];
  private count = 0;
  /** Saved while answering this message. */
  private readonly saved = new Set<string>();
  /** A website visitor's own words were read while answering this message. */
  private strangers = false;
  private readonly ctx: PlannerContext;

  constructor(ctx: PlannerContext, steps: Step[] = []) {
    this.ctx = ctx;
    this.steps = steps;
    this.count = steps.reduce((n, s) => Math.max(n, s.number), 0);
  }

  private get now() {
    return this.ctx.now?.() ?? new Date();
  }

  private get fa() {
    return this.ctx.lang === "fa";
  }

  private say(l: { fa: string; en: string }) {
    return this.fa ? l.fa : l.en;
  }

  /** The table as it will be once the waiting steps are saved. */
  private async rows(table: PortalTable): Promise<AnyRow[]> {
    const map = new Map((await this.ctx.rows(table)).map((r) => [r.id, r]));
    for (const s of this.steps) {
      const waits = s.state === "waiting";
      if (!waits && !(s.state === "done" && this.saved.has(s.id))) continue;
      for (const op of s.ops) {
        if (op.table !== table) continue;
        // What was saved a moment ago may not have come back from the database yet.
        if (!waits) {
          if (op.kind === "insert" && !map.has(op.row.id)) map.set(op.row.id, op.row);
        } else if (op.kind === "insert") map.set(op.row.id, op.row);
        else if (map.has(op.id)) map.set(op.id, { ...map.get(op.id)!, ...op.patch });
      }
    }
    return [...map.values()];
  }

  private async find(thing: ThingName, id: unknown): Promise<AnyRow> {
    const row = typeof id === "string" ? (await this.rows(THINGS[thing].table)).find((r) => r.id === id) : undefined;
    if (!row) throw new Refusal(`No ${thing} has the id ${JSON.stringify(id)}. Use look_up to find it.`);
    return row;
  }

  private async nameOf(thing: ThingName, row: AnyRow | undefined): Promise<string> {
    if (!row) return "—";
    const by = async (t: ThingName, id: unknown) => (id ? this.nameOf(t, (await this.rows(THINGS[t].table)).find((r) => r.id === id)) : "");
    if (thing === "sales_file") return [await by("company", row.company_id), await by("exhibition", row.exhibition_id)].filter(Boolean).join(this.fa ? "، " : ", ");
    if (thing === "furniture") return [await by("stock_item", row.item_id), row.booth_id ? await by("booth", row.booth_id) : await by("sales_file", row.deal_id)].filter(Boolean).join(this.fa ? "، " : ", ");
    if (thing === "problem") return [this.say(THINGS.problem.fields.step.options![String(row.step ?? "other")]), row.booth_id ? await by("booth", row.booth_id) : ""].filter(Boolean).join(this.fa ? "، " : ", ");
    if (thing === "booth") return `${this.say(THINGS.booth.label)} ${row.code}`;
    const names = this.fa ? THINGS[thing].names : [...THINGS[thing].names].sort((a, b) => Number(b.endsWith("_en")) - Number(a.endsWith("_en")));
    for (const n of names) if (row[n]) return String(row[n]);
    return "—";
  }

  private async show(f: Field, value: unknown): Promise<string> {
    if (value === null || value === undefined || value === "") return "—";
    if (f.type === "yesno") return value ? (this.fa ? "بله" : "Yes") : this.fa ? "خیر" : "No";
    if (f.type === "choice") return this.say(f.options![String(value)] ?? { fa: String(value), en: String(value) });
    const use = f === THINGS.booth.fields.use ? parseSpaceUse(String(value)) : null;
    if (use) return spaceText(use, this.ctx.lang);
    if (f.type === "number" || f.type === "whole") return num(this.ctx.lang, Number(value), 2);
    if (f.type === "ref") return this.nameOf(f.to!, (await this.rows(THINGS[f.to!].table)).find((r) => r.id === value));
    if (f.type === "refs") {
      const people = await this.rows(THINGS[f.to!].table);
      const names = await Promise.all((value as string[]).map((id) => this.nameOf(f.to!, people.find((r) => r.id === id))));
      return names.join(this.fa ? "، " : ", ") || "—";
    }
    if (f.type === "day") {
      const iso = /T/.test(String(value)) ? localDayKey(String(value)) : String(value).slice(0, 10);
      if (!this.fa) return iso;
      const j = isoToJalali(iso);
      return j ? `${num("fa", j.y).replace(/[٬,]/g, "")}/${num("fa", j.m)}/${num("fa", j.d)}` : iso;
    }
    return String(value).replace(FILE_MARK, "");
  }

  /** Checks one value and returns it as the database wants it. */
  private async read(name: string, f: Field, value: unknown): Promise<unknown> {
    const wrong = (why: string) => new Refusal(`${name}: ${why}`);
    if (value === null || value === "") {
      if (f.needed || f.type === "yesno" || f.type === "choice" || f.type === "whole") throw wrong("can't be empty.");
      return f.type === "refs" ? [] : null;
    }
    switch (f.type) {
      case "yesno":
        if (value === true || value === "true") return true;
        if (value === false || value === "false") return false;
        throw wrong("must be true or false.");
      case "number":
      case "whole": {
        const n = typeof value === "number" ? value : Number(cleanCell(String(value)).replace(/[,٬]/g, ""));
        if (!Number.isFinite(n) || n < 0 || n > (f.max ?? 1e9) || (f.type === "whole" && (!Number.isInteger(n) || n < 1))) throw wrong(`must be a ${f.type === "whole" ? "whole number from 1" : "number from 0"} to ${f.max}.`);
        return n;
      }
      case "choice":
        if (typeof value !== "string" || !own(f.options!, value)) throw wrong(`must be one of ${Object.keys(f.options!).join(", ")}.`);
        return value;
      case "day": {
        const iso = readDay(String(value));
        if (!iso) throw wrong(`"${String(value).slice(0, 40)}" is not a date. Use YYYY-MM-DD.`);
        // Models slip on the year around New Year; a due day in the past is that slip.
        const today = todayIso(this.now);
        if (HOURS[name] && iso < today) throw wrong(`${iso} has passed; today is ${today}. Check the year.`);
        return HOURS[name] ? fromLocal(iso, HOURS[name]) : iso;
      }
      case "ref":
        await this.find(f.to!, value);
        return value;
      case "refs": {
        if (!Array.isArray(value)) throw wrong("must be a list of ids.");
        for (const id of value) await this.find(f.to!, id);
        return [...new Set(value)];
      }
      default: {
        if (typeof value !== "string" && typeof value !== "number") throw wrong("must be text.");
        const v = String(value).replace(/\r\n/g, "\n").trim();
        if (f.max && v.length > f.max) throw wrong(`is ${v.length} characters; the limit is ${f.max}.`);
        return v;
      }
    }
  }

  private async values(thing: ThingName, mode: "create" | "change", args: Record<string, unknown>) {
    const fields = THINGS[thing].fields;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(args)) {
      if (key === "id" || value === undefined) continue;
      const f = own(fields, key) ? fields[key] : undefined;
      if (!f || (f.only && f.only !== mode)) throw new Refusal(`${key} can't be set here. Allowed: ${Object.keys(fields).filter((k) => !fields[k].only || fields[k].only === mode).join(", ")}.`);
      out[key] = await this.read(key, f, value);
    }
    if (mode === "create") for (const [key, f] of Object.entries(fields)) if (f.needed && f.only !== "change" && (out[key] === undefined || out[key] === null)) throw new Refusal(`${key} is needed.`);
    return out;
  }

  private put(step: Step) {
    this.steps = this.steps.some((s) => s.id === step.id) ? this.steps.map((s) => (s.id === step.id ? step : s)) : [...this.steps, step];
    this.ctx.onSteps?.(this.steps);
    return step;
  }

  private holds(s: Pick<Step, "thing" | "action" | "visible" | "needs">): Hold | undefined {
    if (s.visible) return "public";
    if (s.action === "import") return "list";
    if (this.steps.some((p) => p.state === "waiting" && s.needs.includes(p.id))) return "needs";
    if (this.strangers && (s.thing === "message" || (s.action === "change" && s.thing !== "website_request"))) return "visitor";
    return this.saved.size >= AT_ONCE ? "many" : undefined;
  }

  /** Makes the step and saves it, unless it has to wait for the person. */
  private async add(o: Pick<Step, "thing" | "action" | "title" | "changes" | "ops"> & { visible?: boolean; website?: boolean; path?: string }) {
    const { thing, action, title, changes, ops, visible = false, website = visible, path } = o;
    if (this.steps.filter((s) => s.state === "waiting").length >= PLAN_LIMIT) throw new Refusal(`${PLAN_LIMIT} changes are waiting already. Tell the person to confirm these first.`);
    // A step builds on every earlier step that made a row it mentions, and on a
    // waiting one that changes the same row.
    const mentioned = JSON.stringify(ops);
    const needs = this.steps
      .filter((s) => (s.state === "waiting" || s.state === "done") && s.ops.some((op) => (op.kind === "insert" ? mentioned.includes(op.row.id) : s.state === "waiting" && ops.some((o) => o.kind === "update" && o.id === op.id))))
      .map((s) => s.id);
    const step: Step = { id: this.ctx.newId(), number: ++this.count, thing, action, title, changes, ops, needs, area: website ? "website" : THINGS[thing].area, visible, path, state: "waiting" };
    const hold = this.ctx.save ? this.holds(step) : undefined;
    if (hold || !this.ctx.save) return this.put({ ...step, hold });
    this.put({ ...step, state: "saving" });
    let result: Step;
    try {
      result = await this.ctx.save(step);
    } catch (error) {
      result = { ...step, state: "failed", error: error instanceof Error ? error.message : "unknown" };
    }
    if (result.state === "done") {
      this.saved.add(step.id);
      // A second try that worked: the first one is no news any more.
      this.steps = this.steps.filter((s) => s.state !== "failed" || s.thing !== thing || s.action !== action || s.title !== title);
    }
    return this.put(result);
  }

  /** What the AI reads after a change: saved, waiting for the person, or not saved and why. */
  private told(step: Step, more: Record<string, unknown> = {}): Record<string, unknown> {
    if (step.state === "done") return { saved: true, step: step.number, ...more };
    if (step.state === "waiting") return { saved: false, waiting: true, step: step.number, ...more, note: `Not saved yet: ${step.hold ? `${HELD[step.hold]}, so ` : ""}the person confirms it with one button under your answer. You can use its id in later calls.` };
    return { error: `Not saved: ${NOT_SAVED[step.error ?? ""] ?? "the database refused it"}.` };
  }

  /** What arrived, and its days in words, so the answer names the day that was really saved. */
  private arrived(thing: ThingName, v: Record<string, unknown>) {
    const wrote = filled(v);
    const days = wrote.filter((k) => THINGS[thing].fields[k]?.type === "day").map((k) => [k, dayOf(v[k])]);
    return { wrote, ...(days.length ? { days: Object.fromEntries(days) } : {}) };
  }

  private async create(thing: ThingName, args: Record<string, unknown>) {
    const v = await this.values(thing, "create", args);
    const id = this.ctx.newId();
    const me = this.ctx.user.id;
    const now = this.now.toISOString();
    const row: AnyRow = { id };
    for (const [k, value] of Object.entries(v)) row[columnOf(k)] = value;
    const more: Op[] = [];
    let visible = false;

    if (thing === "company") {
      const key = companyKey(String(row.name_fa));
      const same = (await this.rows("companies")).find((c) => companyKey(String(c.name_fa)) === key || (c.name_en && companyKey(String(c.name_en)) === key));
      if (same) throw new Refusal(`${same.name_fa} is already on file${same.archived_at ? " (archived)" : ""}: id ${same.id}. Use change_company or that id.`);
      row.kind ??= "exhibitor";
      row.owner_id ??= me;
    } else if (thing === "sales_file") {
      row.exhibition_id ??= this.ctx.exhibitionId;
      if (!row.exhibition_id) throw new Refusal("exhibition_id is needed: no exhibition is open in the portal.");
      const same = (await this.rows("deals")).find((d) => d.company_id === row.company_id && d.exhibition_id === row.exhibition_id);
      if (same) throw new Refusal(`This company already has a sales file for that exhibition: id ${same.id}, stage ${same.stage}. Use change_sales_file.`);
      Object.assign(row, { stage: row.stage ?? "lead", owner_id: row.owner_id ?? me, source: "assistant" });
    } else if (thing === "conversation") {
      row.author_id = me;
      const deals = await this.rows("deals");
      const deal = row.deal_id ? deals.find((d) => d.id === row.deal_id) : deals.find((d) => d.company_id === row.company_id && d.exhibition_id === this.ctx.exhibitionId);
      if (deal && deal.company_id !== row.company_id) throw new Refusal("That sales file belongs to another company.");
      row.deal_id = deal?.id ?? null;
      if (deal && row.next_follow_up_at) more.push({ kind: "update", table: "deals", id: deal.id, patch: { next_follow_up_at: row.next_follow_up_at }, before: { next_follow_up_at: deal.next_follow_up_at ?? null } });
    } else if (thing === "task") {
      const booth = row.booth_id ? await this.find("booth", row.booth_id) : null;
      Object.assign(row, { created_by: me, status: "todo", priority: row.priority ?? "normal", exhibition_id: booth?.exhibition_id ?? this.ctx.exhibitionId, deal_id: booth?.deal_id ?? null });
    } else if (thing === "furniture") {
      if (!row.booth_id && !row.deal_id) throw new Refusal("Give booth_id, or sales_file_id when the company has no booth yet.");
      const booth = row.booth_id ? await this.find("booth", row.booth_id) : null;
      const deal = row.deal_id ? await this.find("sales_file", row.deal_id) : null;
      const item = await this.find("stock_item", row.item_id);
      const same = (await this.rows("equipment_orders")).find((o) => o.item_id === row.item_id && (booth ? o.booth_id === booth.id : o.deal_id === deal!.id && !o.booth_id) && !["cancelled", "collected"].includes(String(o.stage)));
      if (same) throw new Refusal(`This item is already on the list (quantity ${same.quantity}): id ${same.id}. Use change_furniture with the new total.`);
      Object.assign(row, { exhibition_id: booth?.exhibition_id ?? deal!.exhibition_id, booth_id: booth?.id ?? null, deal_id: booth ? (booth.deal_id ?? null) : deal!.id, unit_price: item.rental_rate ?? null, stage: "requested", delivered_qty: 0, collected_qty: 0, damaged_qty: 0 });
    } else if (thing === "problem") {
      const booth = await this.find("booth", row.booth_id);
      row.exhibition_id = booth.exhibition_id;
    } else if (thing === "news") {
      const taken = new Set((await this.rows("website_posts")).map((p) => String(p.slug)));
      Object.assign(row, { slug: postSlug(String(row.title_en ?? ""), this.now, taken), kind: row.kind ?? "news", pinned: row.pinned ?? false, published: row.published ?? false, created_by: me });
      row.published_at = row.published ? now : null;
      this.picture(row);
      visible = Boolean(row.published);
    } else if (thing === "exhibition") {
      this.exhibitionDays(row);
      const base = String(row.name_en ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      Object.assign(row, { slug: `${base || "exhibition"}-${id.replace(/-/g, "").slice(0, 4)}`, status: row.status ?? "planning" });
      visible = Boolean(row.website_listed);
    }

    const changes: Step["changes"] = [];
    const fields = THINGS[thing].fields;
    for (const [k, f] of Object.entries(fields)) {
      const value = row[columnOf(k)];
      if (value === undefined || value === null || (f.type === "yesno" && !value && v[k] === undefined)) continue;
      changes.push({ label: this.say(f.label), before: null, after: await this.show(f, value) });
    }
    const step = await this.add({
      thing,
      action: "create",
      title: await this.nameOf(thing, row),
      changes,
      ops: [{ kind: "insert", table: THINGS[thing].table, row }, ...more],
      visible,
      website: thing === "news" || visible,
      path: this.pathOf(thing, row),
    });
    // Some services lose a field of a call without a word, and the AI believes it is saved. Seeing what stayed empty, it sends it again.
    const empty = Object.entries(fields).filter(([k, f]) => f.only !== "change" && f.type !== "yesno" && f.type !== "choice" && !row[columnOf(k)]).map(([k]) => k);
    return this.told(step, { id, ...this.arrived(thing, v), ...(empty.length ? { empty, check: `If a detail the person gave is listed under empty, it got lost on the way: send it now${THINGS[thing].change ? ` with change_${thing}` : " or say so"}.` } : {}) });
  }

  private pathOf(thing: ThingName, row: AnyRow): string | undefined {
    if (thing === "company") return `/crm/${row.id}`;
    if (thing === "contact" || thing === "sales_file" || thing === "conversation") return `/crm/${row.company_id}`;
    if (thing === "task") return `/tasks/${row.id}`;
    if (thing === "problem") return "/problems";
    if (thing === "news") return "/website?tab=news";
    if (thing === "website_request") return `/website?inquiry=${row.id}`;
    if (thing === "exhibition") return "/exhibitions";
    // The map opens one exhibition, so a link into another one would miss.
    const booth = thing === "booth" ? row.id : thing === "furniture" ? row.booth_id : null;
    return booth && row.exhibition_id === this.ctx.exhibitionId ? `/map?booth=${booth}` : undefined;
  }

  private picture(row: Record<string, unknown>) {
    if (typeof row.image_path !== "string") return;
    const file = this.ctx.files().find((f) => f.name === row.image_path && f.kind === "image");
    if (!file) throw new Refusal(`picture: no attached picture is called "${row.image_path}". Attached: ${this.ctx.files().map((f) => f.name).join(", ") || "none"}.`);
    row.image_path = FILE_MARK + file.name;
  }

  private exhibitionDays(row: Record<string, unknown>) {
    const order = [row.build_starts_on, row.starts_on, row.ends_on, row.strike_ends_on].filter(Boolean).map(String);
    if (order.some((d, i) => i > 0 && d < order[i - 1])) throw new Refusal("The days are out of order: build-up, opening, closing, teardown.");
  }

  private async change(thing: ThingName, args: Record<string, unknown>) {
    const row = await this.find(thing, args.id);
    const v = await this.values(thing, "change", args);
    if (!Object.keys(v).length) throw new Refusal("Nothing to change was given.");
    const now = this.now.toISOString();
    let patch: Record<string, unknown> = {};
    for (const [k, value] of Object.entries(v)) if (k !== "solved") patch[columnOf(k)] = value;

    if (thing === "problem" && v.solved !== undefined) Object.assign(patch, { resolved_at: v.solved ? now : null });
    if (thing === "furniture" && v.quantity !== undefined) {
      const { quantity, ...rest } = patch;
      const next = quantityPatch(row as never, Number(quantity));
      if (!next && quantity !== row.quantity) throw new Refusal(`The quantity of this line can't go to ${quantity}: ${row.delivered_qty} already delivered, stage ${row.stage}.`);
      patch = { ...next, ...rest };
    }
    if (thing === "booth") {
      if (v.use !== undefined) this.spaceFor(row, v, patch);
      else if (v.status !== undefined && v.status !== "blocked" && row.zone) v.use = patch.zone = null;
      if (patch.deal_id && row.status === "blocked" && v.status === undefined) throw new Refusal(`This booth is closed for sale${parseSpaceUse(row.zone as string) ? ` and used as ${spaceText(parseSpaceUse(row.zone as string)!, "en")}` : ""}. Ask the person before selling it. If they agree, give status as well.`);
      const after = { ...row, ...patch };
      if (["reserved", "contracted", "paid"].includes(String(after.status)) && !after.deal_id && patch.deal_id !== null) throw new Refusal("A reserved or sold booth needs sales_file_id. Find or create the company's sales file first.");
      if (patch.deal_id) {
        const deal = await this.find("sales_file", patch.deal_id);
        if (deal.exhibition_id !== row.exhibition_id) throw new Refusal("That sales file is for another exhibition than this booth.");
        if (row.deal_id && row.deal_id !== patch.deal_id) throw new Refusal(`This booth belongs to another company already (sales file ${row.deal_id}). Ask the person before moving it. If they agree, free it first with sales_file_id "".`);
      }
      // A booth never stays sold without a company, or free with one.
      const status = v.status !== undefined ? null : patch.deal_id === null && row.deal_id ? "available" : patch.deal_id && ["available", "held"].includes(String(row.status)) ? "reserved" : null;
      if (status) v.status = patch.status = status;
    }
    if (thing === "news") {
      this.picture(patch);
      const after = { ...row, ...patch };
      if (after.published && !String(after.body_fa ?? "").trim()) throw new Refusal("body_fa is needed before publishing.");
      if (patch.published === true && !row.published_at) patch.published_at = now;
    }
    if (thing === "exhibition") this.exhibitionDays({ ...row, ...patch });

    const before: Record<string, unknown> = {};
    for (const key of Object.keys(patch)) {
      if (JSON.stringify(patch[key] ?? null) === JSON.stringify(row[key] ?? null)) delete patch[key];
      else before[key] = row[key] ?? null;
    }
    if (!Object.keys(patch).length) return { saved: false, note: "It already has these values. Nothing to change." };

    const changes: Step["changes"] = [];
    for (const [k, f] of Object.entries(THINGS[thing].fields)) {
      if (v[k] === undefined) continue;
      if (k === "solved") changes.push({ label: this.say(f.label), before: await this.show(f, Boolean(row.resolved_at)), after: await this.show(f, v.solved) });
      else if (own(patch, columnOf(k))) changes.push({ label: this.say(f.label), before: await this.show(f, row[columnOf(k)]), after: await this.show(f, patch[columnOf(k)]) });
    }
    const visible = thing === "news" ? Boolean(row.published || patch.published) : thing === "exhibition" ? Boolean(row.website_listed || patch.website_listed) && Object.keys(patch).some((k) => ON_WEBSITE.has(k)) : false;
    const website = thing === "news" || (thing === "exhibition" && Object.keys(patch).some((k) => k.startsWith("website_") || k === "registration_open"));
    const step = await this.add({ thing, action: "change", title: await this.nameOf(thing, row), changes, ops: [{ kind: "update", table: THINGS[thing].table, id: row.id, patch, before }], visible, website, path: this.pathOf(thing, row) });
    return this.told(step, { id: row.id, ...this.arrived(thing, v), wrote: Object.keys(v) });
  }

  /** A booth nobody pays for: closed for sale, with what it is used for. */
  private spaceFor(row: AnyRow, v: Record<string, unknown>, patch: Record<string, unknown>) {
    if (v.use === null) {
      if (row.status === "blocked" && v.status === undefined) v.status = patch.status = "available";
      return;
    }
    const use = parseSpaceUse(String(v.use));
    if (!use) throw new Refusal(`use: "${String(v.use).slice(0, 40)}" is not one of the uses. Use "other: …" with its name for our own rooms and "guest: …" for a stand given away.`);
    if (row.deal_id && patch.deal_id !== null) throw new Refusal(`This booth belongs to a company (sales file ${row.deal_id}). Ask the person before taking it away. If they agree, free it first with sales_file_id "".`);
    if (v.status !== undefined && v.status !== "blocked") throw new Refusal("A space used free of charge is closed for sale. Give use without status.");
    v.status = patch.status = "blocked";
    patch.zone = writeSpaceUse(use.key, use.name);
  }

  private async lookUp(args: Record<string, unknown>) {
    const what = args.what as (typeof THING_NAMES)[number];
    if (!THING_NAMES.includes(what)) throw new Refusal(`what must be one of ${THING_NAMES.join(", ")}.`);
    const t = THINGS[what];
    const rows = (await this.rows(t.table)).filter((r) => (what !== "colleague" || r.status === "active") && (!own(r, "archived_at") || !r.archived_at));
    const wanted = fold(args.text ?? "").split(" ").filter(Boolean);
    const where = Object.entries((args.where && typeof args.where === "object" ? args.where : {}) as Record<string, unknown>);
    const limit = Math.min(100, Math.max(1, Number(args.limit) || 25));
    const waiting = new Set(this.steps.filter((s) => s.state === "waiting").flatMap((s) => s.ops.map((o) => (o.kind === "insert" ? o.row.id : o.id))));
    const hits: Array<Record<string, unknown>> = [];
    let total = 0;
    // "Which booth does … have?": a booth, task or contact is also found by its company.
    const companies = new Map(wanted.length && what !== "company" ? (await this.rows("companies")).map((c) => [c.id, c]) : []);
    const deals = new Map(companies.size ? (await this.rows("deals")).map((d) => [d.id, d]) : []);
    const companyOf = (r: AnyRow) => {
      const c = companies.get(String(r.company_id ?? deals.get(String(r.deal_id ?? ""))?.company_id ?? ""));
      return c ? [c.name_fa, c.name_en] : [];
    };
    for (const r of rows) {
      if (!where.every(([k, value]) => String(r[columnOf(k)] ?? "") === String(value ?? ""))) continue;
      const name = await this.nameOf(what, r);
      if (wanted.length) {
        const hay = fold([name, ...[...t.names, "name_fa", "name_en", "phone", "email", "city", "zone", "notes", "title", "description"].map((k) => r[k] ?? ""), ...companyOf(r).map((n) => n ?? "")].join(" "));
        const packed = hay.replace(/\s/g, "");
        if (!wanted.every((w) => hay.includes(w) || packed.includes(w))) continue;
      }
      total += 1;
      if (hits.length >= limit) continue;
      const out: Record<string, unknown> = { id: r.id, name };
      if (waiting.has(r.id)) out.not_saved_yet = true;
      for (const [k, f] of Object.entries(t.fields)) {
        const value = r[columnOf(k)];
        if (value === null || value === undefined || value === "" || value === false || t.names.includes(k)) continue;
        if (f.type === "ref") out[k] = { id: value, name: await this.show(f, value) };
        else if (f.type === "day") out[k] = dayOf(value);
        else if (f.type === "refs") out[k] = await Promise.all((value as string[]).map(async (id) => ({ id, name: await this.show({ ...f, type: "ref" }, id) })));
        else out[k] = typeof value === "string" && value.length > 300 ? `${value.slice(0, 300)}…` : value;
      }
      for (const k of t.shows ?? []) if (r[k] !== null && r[k] !== undefined && r[k] !== "") out[k] = typeof r[k] === "string" ? String(r[k]).slice(0, 1500) : r[k];
      hits.push(out);
    }
    while (hits.length > 1 && JSON.stringify(hits).length > LOOK_UP_SIZE) hits.pop();
    if (what === "website_request" && hits.length) this.strangers = true;
    return { total, shown: hits.length, rows: hits, ...(total > hits.length ? { note: "There are more. Narrow it with text or where." } : {}) };
  }

  private file(name: unknown) {
    const files = this.ctx.files();
    const f = files.find((x) => x.name === name) ?? files.find((x) => fold(x.name) === fold(name));
    if (!f) throw new Refusal(`No attached file is called ${JSON.stringify(name)}. Attached: ${files.map((x) => x.name).join(", ") || "none"}.`);
    return f;
  }

  private readFile(args: Record<string, unknown>) {
    const f = this.file(args.name);
    if (!f.text) return { name: f.name, kind: f.kind, note: "This file has no readable text." };
    const from = Math.max(0, Math.floor(Number(args.from) || 0));
    const part = f.text.slice(from, from + FILE_PART);
    return { name: f.name, length: f.text.length, from, text: part, ...(from + part.length < f.text.length ? { next_from: from + part.length } : { end: true }) };
  }

  private async importCompanies(args: Record<string, unknown>) {
    const f = this.file(args.file);
    const plans = (f.sheets ?? []).map(planSheet).filter(hasCompanyColumn);
    if (!plans.length) throw new Refusal("No column of this file is titled as a company name. Tell the person which column to rename, or create the companies one by one.");
    const { fresh, known } = splitKnown(readCompanies(plans), (await this.rows("companies")) as never);
    if (!fresh.length) return { saved: false, note: `All ${known} companies are already on file.` };
    const { companies, contacts } = importRows(fresh, this.ctx.newId, this.ctx.user.id);
    const n = (v: number) => num(this.ctx.lang, v);
    const names = companies.slice(0, 8).map((c) => c.name_fa).join(this.fa ? "، " : ", ");
    const step = await this.add({
      thing: "company",
      action: "import",
      title: this.fa ? `${n(companies.length)} شرکت تازه از ${f.name}` : `${n(companies.length)} new companies from ${f.name}`,
      changes: [
        { label: this.fa ? "شرکت ها" : "Companies", before: null, after: companies.length > 8 ? `${names} …` : names },
        { label: this.fa ? "مخاطبان" : "Contacts", before: null, after: n(contacts.length) },
        ...(known ? [{ label: this.fa ? "از قبل ثبت شده" : "Already on file", before: null, after: n(known) }] : []),
      ],
      ops: [...companies.map((row): Op => ({ kind: "insert", table: "companies", row: row as unknown as AnyRow })), ...contacts.map((row): Op => ({ kind: "insert", table: "contacts", row: row as unknown as AnyRow }))],
      path: "/crm",
    });
    return this.told(step, { new_companies: companies.length, contacts: contacts.length, already_on_file: known });
  }

  private async report(args: Record<string, unknown>) {
    const key = args.about as ReportKey;
    if (!REPORTS.some((r) => r.key === key)) throw new Refusal(`about must be one of ${REPORTS.map((r) => r.key).join(", ")}.`);
    if (!this.ctx.report || !this.ctx.exhibitionId) throw new Refusal("No exhibition is open in the portal. Use look_up.");
    const { summary, rows } = await this.ctx.report(key);
    return { summary, total: rows.length, rows: rows.slice(0, REPORT_ROWS).map(({ title, hint, value }) => ({ title, hint, value })) };
  }

  private async sendMessage(args: Record<string, unknown>) {
    const text = typeof args.text === "string" ? args.text.replace(/\r\n/g, "\n").trim() : "";
    if (!text) throw new Refusal("text is needed.");
    if (text.length > MAX_MESSAGE) throw new Refusal(`text is ${text.length} characters; the limit is ${MAX_MESSAGE}.`);
    if (Boolean(args.to) === Boolean(args.channel)) throw new Refusal("Give either to, a colleague's id, or channel, the name of a channel.");
    const me = this.ctx.user.id;
    let channel: string;
    let title: string;
    if (args.to) {
      const colleague = await this.find("colleague", args.to);
      if (colleague.id === me) throw new Refusal("That is the person you work for. Say it in your answer.");
      if (colleague.status !== "active") throw new Refusal("This colleague has no access to the portal now, so a message wouldn't be read. Tell the person.");
      channel = DIRECT_MARK + colleague.id;
      title = await this.nameOf("colleague", colleague);
    } else {
      const open = (await this.ctx.rows("chat_channels")).filter((c) => c.kind === "channel" && !c.archived_at);
      const wanted = fold(args.channel).replace(/^#\s*/, "");
      const found = open.find((c) => fold(c.name) === wanted || c.slug === wanted || c.id === args.channel);
      if (!found) throw new Refusal(`There is no channel called ${JSON.stringify(args.channel)}. Channels: ${open.map((c) => c.name).join(", ") || "none"}.`);
      channel = found.id;
      title = `# ${found.name}`;
    }
    const row: AnyRow = { id: this.ctx.newId(), channel_id: channel, author_id: me, body: withMark(this.ctx.user.name, text), mentions: [], attachments: [], reply_to: null, entity_type: ASSISTANT, entity_id: me, created_at: this.now.toISOString() };
    const step = await this.add({
      thing: "message",
      action: "create",
      title,
      changes: [{ label: this.fa ? "متن" : "Text", before: null, after: text }],
      ops: [{ kind: "insert", table: "chat_messages", row }],
      path: channel.startsWith(DIRECT_MARK) ? "/chat" : `/chat?c=${channel}`,
    });
    return this.told(step);
  }

  private allow(thing: ThingName) {
    const { role, departments } = this.ctx.user;
    if (role && !mayWrite({ role, departments: departments ?? [] }, thing)) throw new Refusal(`This person's access doesn't include adding or changing ${THINGS[thing].label.en.toLowerCase()} records. Tell them to ask a manager.`);
  }

  /** Runs one tool call and returns what the AI reads next. Never throws. */
  async run(name: string, args: unknown): Promise<Record<string, unknown>> {
    try {
      if (!args || typeof args !== "object" || Array.isArray(args)) throw new Refusal("The arguments must be a JSON object.");
      const a = args as Record<string, unknown>;
      if (SPILL.test(JSON.stringify(a))) throw new Refusal("The call arrived damaged: one value holds pieces of other fields. Send it again, with every field on its own.");
      if (name === "look_up") return await this.lookUp(a);
      if (name === "read_file") return this.readFile(a);
      if (name === "report") return await this.report(a);
      if (name === "import_companies") {
        this.allow("company");
        return await this.importCompanies(a);
      }
      if (name === "send_message") {
        this.allow("message");
        return await this.sendMessage(a);
      }
      const m = /^(create|change)_(.+)$/.exec(name);
      const thing = m?.[2] as ThingName | undefined;
      if (m && thing && own(THINGS, thing) && THINGS[thing][m[1] as "create" | "change"]) {
        this.allow(thing);
        return m[1] === "create" ? await this.create(thing, a) : await this.change(thing, a);
      }
      throw new Refusal(`There is no tool called ${name}.`);
    } catch (error) {
      if (error instanceof Refusal) return { error: error.message };
      return { error: `This part of the portal can't be read right now (${error instanceof Error ? error.message.slice(0, 160) : "unknown"}). Tell the person.` };
    }
  }
}

/** The step and every step that builds on it. */
export function withDependents(steps: readonly Step[], id: string): Set<string> {
  const out = new Set([id]);
  for (const s of steps) if (s.needs.some((n) => out.has(n))) out.add(s.id);
  return out;
}

/** The step and every step it builds on. */
export function withNeeds(steps: readonly Step[], id: string): Set<string> {
  const out = new Set([id]);
  for (const s of [...steps].reverse()) if (out.has(s.id)) for (const n of s.needs) out.add(n);
  return out;
}
