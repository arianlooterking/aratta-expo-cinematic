// What the first page shows somebody besides their own tasks: what needs attention and what is
// being done, per section of the work, worked out from the rows this device already has. No AI.
// Also how each person arranges that page, and what the page suggests from the places they open.
import type { Lang } from "@/lib/lang";
import { chequeSummary } from "./accounts.ts";
import { daysOverdue } from "./finance.ts";
import { area as areaText, date, daysUntil, localDayKey, money, num, pick, relativeDays, sep } from "./format.ts";
import { nextEquipmentStep } from "./furniture.ts";
import { dealStageLabel } from "./i18n.ts";
import type { Phase } from "./metrics.ts";
import { isOpen } from "./my-work.ts";
import { spaceLabel } from "./space-use.ts";
import type { Stock } from "./stock.ts";
import type { Booth, Company, Deal, Department, EquipmentOrder, InventoryItem, Invoice, Payment, Problem, StaffRole, Task } from "./types";
import { problemStepLabel, readSteps, type ProblemStep } from "./workflow.ts";

type L = Record<Lang, string>;

export const AREAS = ["equipment", "build", "sales", "finance", "website", "team"] as const;
export type Area = (typeof AREAS)[number];

export const areaLabel: Record<Area, L> = {
  equipment: { fa: "تجهیزات و جمع آوری", en: "Equipment and collecting" },
  build: { fa: "ساخت و تحویل غرفه", en: "Booth building and handover" },
  sales: { fa: "فروش و مشتریان", en: "Sales and clients" },
  finance: { fa: "مالی", en: "Finance" },
  website: { fa: "وب سایت", en: "Website" },
  team: { fa: "کارهای تیم", en: "The team's tasks" },
};

const BY_DEPARTMENT: Record<Department, Area[]> = {
  logistics: ["equipment"],
  operations: ["build", "equipment"],
  sales: ["sales"],
  finance: ["finance"],
  marketing: ["website", "sales"],
  executive: ["team"],
};

export type Rights = { role: StaffRole; departments: readonly Department[]; finance: boolean; website: boolean; manage: boolean };

/** The sections this person can see at all. Money and the website stay with those who may open them. */
export const visibleAreas = (r: Rights): Area[] => AREAS.filter((a) => (a === "finance" ? r.finance : a === "website" ? r.website : true));

/** The sections that are somebody's own: what they chose, else what their departments say, else the team for managers. */
export function ownAreas(r: Rights, chosen: readonly Area[] | null): Area[] {
  const seen = visibleAreas(r);
  const pickOf = (list: readonly Area[]) => seen.filter((a) => list.includes(a));
  if (chosen) return pickOf(chosen);
  const fromDepartments = pickOf(r.departments.flatMap((d) => BY_DEPARTMENT[d] ?? []));
  return fromDepartments.length ? fromDepartments : r.manage ? pickOf(["team"]) : [];
}

export type FeedState = "attention" | "progress";
export type FeedItem = {
  id: string;
  area: Area;
  state: FeedState;
  title: string;
  hint: string;
  late: boolean;
  /** When it is due, to put the most pressing first. */
  at: string | null;
  /** Who has it now. */
  owners: string[];
  /** Where it is done, under /staff. */
  path: string;
  /** What one tap can take over. */
  take?: { table: "problems" | "tasks" | "deals"; id: string };
  open?: { kind: "task" | "problem"; id: string };
  phone?: string | null;
};

export type FeedFacts = {
  lang: Lang;
  currency: string;
  phase: Phase;
  /** Opening day, to tell "missing" from "still plenty of time". */
  startsOn: string | null;
  booths: readonly Booth[];
  deals: readonly Deal[];
  companies: ReadonlyMap<string, Company>;
  orders: readonly EquipmentOrder[];
  items: ReadonlyMap<string, InventoryItem>;
  problems: readonly Problem[];
  tasks: readonly Task[];
  stock?: ReadonlyMap<string, Stock>;
  invoices: readonly Invoice[];
  invoiceBalance: (id: string) => number;
  payments: readonly Payment[];
  /** Requests from the website nobody has looked at. */
  newRequests: number;
  /** People waiting for access. */
  accessRequests: number;
};

const SOLD = new Set<Booth["status"]>(["reserved", "contracted", "paid"]);
const EQUIPMENT_STEPS = new Set<ProblemStep>(["furniture_list", "delivery", "collection"]);
const byCode = (a: Booth, b: Booth) => a.code.localeCompare(b.code, "en", { numeric: true });
const DAY = 86_400_000;

export function homeFeed(f: FeedFacts, seen: readonly Area[], now = new Date()): FeedItem[] {
  const { lang } = f;
  const fa = lang === "fa";
  const n = (v: number) => num(lang, v);
  const join = (...parts: Array<string | null | undefined | false>) => parts.filter(Boolean).join(sep(lang));
  const t = now.getTime();
  const out: FeedItem[] = [];
  const can = new Set(seen);
  const booth = new Map(f.booths.map((b) => [b.id, b]));
  const deal = new Map(f.deals.map((d) => [d.id, d]));
  const companyName = (id: string | null | undefined) => {
    const c = id ? f.companies.get(id) : undefined;
    return c ? pick(lang, c.name_fa, c.name_en) : "";
  };
  const holder = (b: Booth) => companyName(deal.get(b.deal_id ?? "")?.company_id) || spaceLabel(b, lang);
  const boothTitle = (b: Booth) => join(`${fa ? "غرفه" : "Booth"} ${b.code}`, holder(b));
  const codes = (list: readonly Booth[]) => {
    const all = [...list].sort(byCode).map((b) => b.code);
    return `${all.slice(0, 8).join(sep(lang))}${all.length > 8 ? " …" : ""}`;
  };
  const onFloor = f.phase === "build" || f.phase === "show";
  const packing = f.phase === "strike" || f.phase === "after";
  const daysLeft = f.startsOn ? daysUntil(f.startsOn, now) : 999;
  const near = onFloor || (f.phase === "planning" && daysLeft <= 14);

  /* Equipment to take to a booth, or to bring back: one line per booth and direction. */
  if (can.has("equipment")) {
    type Move = { booth: Booth; step: "deliver" | "collect"; pieces: number; due: string | null; people: Set<string> };
    // A booth is under way once some of its other lines have been moved.
    const begun = new Set<string>();
    const moves = new Map<string, Move>();
    for (const o of f.orders) {
      const b = o.booth_id ? booth.get(o.booth_id) : undefined;
      if (b && o.stage !== "cancelled") {
        if (o.delivered_qty > 0) begun.add(`deliver:${b.id}`);
        if (o.collected_qty > 0) begun.add(`collect:${b.id}`);
      }
      const step = b ? nextEquipmentStep(o, f.items.get(o.item_id)?.returnable ?? true) : null;
      if (!b || !step) continue;
      const pieces = step === "deliver" ? o.quantity - o.delivered_qty : o.delivered_qty - o.collected_qty - o.damaged_qty;
      const key = `${step}:${b.id}`;
      const m = moves.get(key) ?? { booth: b, step, pieces: 0, due: null, people: new Set<string>() };
      if (pieces <= 0) continue;
      m.pieces += pieces;
      const due = step === "deliver" ? o.delivery_due_at : o.pickup_due_at;
      if (due && (!m.due || due < m.due)) m.due = due;
      if (o.handled_by) m.people.add(o.handled_by);
      moves.set(key, m);
    }
    for (const m of moves.values()) {
      const late = Boolean(m.due && new Date(m.due).getTime() < t);
      const soon = Boolean(m.due && new Date(m.due).getTime() < t + 3 * DAY);
      if (!(soon || (m.step === "deliver" ? onFloor : packing))) continue;
      out.push({
        id: `${m.step}:${m.booth.id}`,
        area: "equipment",
        state: begun.has(`${m.step}:${m.booth.id}`) && !late ? "progress" : "attention",
        title: boothTitle(m.booth),
        hint: join(
          m.step === "deliver" ? (fa ? `${n(m.pieces)} قلم باید تحویل شود` : `${m.pieces} pieces to deliver`) : fa ? `${n(m.pieces)} قلم باید جمع شود` : `${m.pieces} pieces to collect`,
          m.due && relativeDays(lang, m.due, now),
        ),
        late,
        at: m.due,
        owners: [...new Set([...m.people, ...m.booth.manager_ids])],
        path: `/map?booth=${m.booth.id}`,
      });
    }
    const listed = new Set(f.orders.filter((o) => o.stage !== "cancelled").map((o) => o.booth_id));
    const without = f.booths.filter((b) => SOLD.has(b.status) && !listed.has(b.id) && !deal.get(b.deal_id ?? "")?.furniture_confirmed_at);
    if (without.length && !packing) {
      out.push({
        id: "no-list",
        area: "equipment",
        state: near ? "attention" : "progress",
        title: fa ? `${n(without.length)} غرفه فروخته شده فهرست تجهیزات ندارد` : `${without.length} sold booths have no furniture list`,
        hint: codes(without),
        late: false,
        at: null,
        owners: [],
        path: without.length === 1 ? `/map?booth=${without[0].id}` : "/map",
      });
    }
    for (const [id, s] of f.stock ?? []) {
      const item = f.items.get(id);
      if (!item || item.archived_at || s.state !== "short") continue;
      out.push({
        id: `short:${id}`,
        area: "equipment",
        state: "attention",
        title: fa ? `${pick(lang, item.name_fa, item.name_en)} کم می آید` : `Not enough: ${pick(lang, item.name_fa, item.name_en)}`,
        hint: fa ? `${n(-s.free)} عدد کسری از ${n(item.on_hand)} موجودی` : `${-s.free} short of ${item.on_hand} in stock`,
        late: false,
        at: null,
        owners: [],
        path: `/equipment?item=${id}`,
      });
    }
  }

  /* Problems go to the section that can solve them. */
  for (const p of f.problems) {
    if (p.resolved_at) continue;
    const where: Area = p.step === "payment" ? "finance" : EQUIPMENT_STEPS.has(p.step as ProblemStep) ? "equipment" : "build";
    if (!can.has(where)) continue;
    const b = p.booth_id ? booth.get(p.booth_id) : undefined;
    out.push({
      id: `problem:${p.id}`,
      area: where,
      state: p.assignee_id ? "progress" : "attention",
      title: join(fa ? "مشکل" : "Problem", b ? boothTitle(b) : companyName(deal.get(p.deal_id ?? "")?.company_id)),
      hint: p.note?.trim() || problemStepLabel[p.step as ProblemStep][lang],
      late: t - new Date(p.raised_at).getTime() > DAY,
      at: p.raised_at,
      owners: p.assignee_id ? [p.assignee_id] : [],
      path: "/problems",
      take: { table: "problems", id: p.id },
      open: { kind: "problem", id: p.id },
    });
  }

  /* Building: one line per step, so a hall of eighty booths stays readable. */
  if (can.has("build") && near) {
    const sold = f.booths.filter((b) => SOLD.has(b.status));
    const steps = [
      { step: "build", when: near, fa: "هنوز ساخته نشده", en: "not built yet" },
      { step: "power", when: near, fa: "هنوز برق ندارد", en: "have no power yet" },
      { step: "handover", when: onFloor, fa: "هنوز تحویل شرکت نشده", en: "not handed to the company yet" },
    ] as const;
    for (const s of steps) {
      const left = s.when ? sold.filter((b) => !readSteps(b.steps)[s.step]) : [];
      if (!left.length) continue;
      const begun = left.length < sold.length;
      out.push({
        id: `step:${s.step}`,
        area: "build",
        state: begun && f.phase !== "show" ? "progress" : "attention",
        title: fa ? `${n(left.length)} غرفه ${s.fa}` : `${left.length} booths ${s.en}`,
        hint: codes(left),
        late: f.phase === "show",
        at: f.startsOn,
        owners: [],
        path: left.length === 1 ? `/map?booth=${left[0].id}` : "/map",
      });
    }
  }

  if (can.has("sales")) {
    const today = localDayKey(now);
    for (const d of f.deals) {
      if (!d.next_follow_up_at || d.stage === "won" || d.stage === "lost" || localDayKey(d.next_follow_up_at) > today) continue;
      out.push({
        id: `follow:${d.id}`,
        area: "sales",
        state: "attention",
        title: fa ? `تماس با ${companyName(d.company_id) || "شرکت"}` : `Call ${companyName(d.company_id) || "the company"}`,
        hint: join(dealStageLabel[d.stage][lang], relativeDays(lang, d.next_follow_up_at, now)),
        late: localDayKey(d.next_follow_up_at) < today,
        at: d.next_follow_up_at,
        owners: d.owner_id ? [d.owner_id] : [],
        path: `/crm/${d.company_id}`,
        take: { table: "deals", id: d.id },
        phone: f.companies.get(d.company_id)?.phone ?? null,
      });
    }
    const silent = f.deals.filter((d) => (d.stage === "proposal" || d.stage === "negotiation") && !d.next_follow_up_at);
    if (silent.length) {
      out.push({
        id: "no-follow-up",
        area: "sales",
        state: "attention",
        title: fa ? `${n(silent.length)} شرکت در مذاکره روز پیگیری ندارد` : `${silent.length} companies in talks have no follow-up day`,
        hint: [...silent.slice(0, 4).map((d) => companyName(d.company_id)), silent.length > 4 ? "…" : ""].filter(Boolean).join(sep(lang)),
        late: false,
        at: null,
        owners: [],
        path: silent.length === 1 ? `/crm/${silent[0].company_id}` : "/crm/pipeline",
      });
    }
    const reserved = f.booths.filter((b) => b.status === "reserved");
    if (reserved.length) {
      out.push({
        id: "no-contract",
        area: "sales",
        state: "progress",
        title: fa ? `${n(reserved.length)} غرفه رزرو شده منتظر قرارداد است` : `${reserved.length} reserved booths wait for a contract`,
        hint: codes(reserved),
        late: false,
        at: null,
        owners: [],
        path: "/contracts",
      });
    }
  }

  if (can.has("website") && f.newRequests) {
    out.push({
      id: "requests",
      area: "website",
      state: "attention",
      title: fa ? `${n(f.newRequests)} درخواست تازه از وب سایت` : `${f.newRequests} new requests from the website`,
      hint: fa ? "هنوز کسی جواب نداده است" : "Nobody has answered yet",
      late: false,
      at: null,
      owners: [],
      path: "/website",
    });
  }

  if (can.has("finance")) {
    const late = f.invoices
      .filter((i) => i.status === "issued" || i.status === "registered")
      .map((i) => ({ i, days: daysOverdue(i, now), balance: f.invoiceBalance(i.id) }))
      .filter((r) => r.days > 0 && r.balance > 0)
      .sort((a, b) => b.balance - a.balance);
    for (const { i, days, balance } of late.slice(0, 12)) {
      out.push({
        id: `invoice:${i.id}`,
        area: "finance",
        state: "attention",
        title: fa ? `مانده ${companyName(i.company_id) || "شرکت"}` : `${companyName(i.company_id) || "A company"} owes`,
        hint: join(money(lang, balance, f.currency), fa ? `${n(days)} روز از سررسید گذشته` : `${days} days late`),
        late: true,
        at: i.due_on,
        owners: [],
        path: `/accounting/invoices/${i.id}`,
        phone: f.companies.get(i.company_id)?.phone ?? null,
      });
    }
    const cheques = chequeSummary(f.payments, localDayKey(now)).groups;
    for (const [group, isLate] of [["bounced", true], ["overdue", true], ["week", false]] as const) {
      const list = cheques[group];
      if (!list.length) continue;
      const sum = list.reduce((s, p) => s + p.amount, 0);
      out.push({
        id: `cheques:${group}`,
        area: "finance",
        state: isLate ? "attention" : "progress",
        title:
          group === "bounced"
            ? fa ? `${n(list.length)} چک برگشت خورده` : `${list.length} bounced cheques`
            : group === "overdue"
              ? fa ? `${n(list.length)} چک از سررسید گذشته` : `${list.length} cheques past their date`
              : fa ? `${n(list.length)} چک تا یک هفته دیگر` : `${list.length} cheques due within a week`,
        hint: join(money(lang, sum, f.currency), fa ? `اولین: ${date(lang, list[0].paid_on, "short")}` : `first: ${date(lang, list[0].paid_on, "short")}`),
        late: isLate,
        at: list[0].paid_on,
        owners: [],
        path: "/accounting?tab=cheques",
      });
    }
    const billed = new Set(f.invoices.filter((i) => i.status !== "cancelled").map((i) => i.deal_id));
    const unbilled = f.booths.filter((b) => (b.status === "contracted" || b.status === "paid") && b.deal_id && !billed.has(b.deal_id));
    if (unbilled.length) {
      out.push({
        id: "no-invoice",
        area: "finance",
        state: "attention",
        title: fa ? `${n(unbilled.length)} غرفه فروخته شده فاکتور ندارد` : `${unbilled.length} sold booths have no invoice`,
        hint: join(codes(unbilled), areaText(lang, unbilled.reduce((s, b) => s + b.area_m2, 0))),
        late: false,
        at: null,
        owners: [],
        path: "/accounting",
      });
    }
  }

  if (can.has("team")) {
    for (const task of f.tasks) {
      if (!isOpen(task) || !task.assignee_id) continue;
      const late = Boolean(task.due_at && new Date(task.due_at).getTime() < t);
      const stuck = task.status === "blocked";
      if (!late && !stuck && task.status !== "in_progress") continue;
      out.push({
        id: `task:${task.id}`,
        area: "team",
        state: late || stuck ? "attention" : "progress",
        title: task.title,
        hint: join(stuck ? (fa ? "گیر کرده و کمک می خواهد" : "Stuck, needs help") : task.status === "in_progress" ? (fa ? "در حال انجام" : "In progress") : "", task.due_at && relativeDays(lang, task.due_at, now)),
        late: late || stuck,
        at: task.due_at,
        owners: [task.assignee_id],
        path: `/tasks/${task.id}`,
        open: { kind: "task", id: task.id },
      });
    }
    if (f.accessRequests) {
      out.push({
        id: "access",
        area: "team",
        state: "attention",
        title: fa ? `${n(f.accessRequests)} نفر منتظر اجازه ورود` : `${f.accessRequests} people wait for access`,
        hint: fa ? "تا تایید نشود وارد پورتال نمی شوند" : "They can't come in until someone approves",
        late: false,
        at: null,
        owners: [],
        path: "/team?tab=requests",
      });
    }
  }

  // Attention first; in it the late ones, then nobody's, then by day.
  return out.sort(
    (a, b) =>
      Number(a.state === "progress") - Number(b.state === "progress") ||
      Number(b.late) - Number(a.late) ||
      Number(a.owners.length > 0) - Number(b.owners.length > 0) ||
      (a.at ?? "9").localeCompare(b.at ?? "9") ||
      a.title.localeCompare(b.title, lang, { numeric: true }),
  );
}

/** One of each section in turn, so a long list in one section doesn't hide the others. */
export function mixAreas(items: readonly FeedItem[]): FeedItem[] {
  const queues = new Map<Area, FeedItem[]>();
  for (const i of items) queues.set(i.area, [...(queues.get(i.area) ?? []), i]);
  const out: FeedItem[] = [];
  for (let round = 0; out.length < items.length; round += 1) for (const q of queues.values()) if (q[round]) out.push(q[round]);
  return out;
}

/* ------------------------------------------------ How a person arranges the page */

export const CARDS = ["tasks", "section", "others", "free", "shortcuts", "followups", "booths", "numbers", "people"] as const;
export type CardKey = (typeof CARDS)[number];
export const cardLabel: Record<CardKey, L> = {
  tasks: { fa: "کارهای من", en: "My tasks" },
  section: { fa: "بخش من", en: "My section" },
  others: { fa: "بخش های دیگر", en: "Other sections" },
  free: { fa: "کارهای بدون مسئول", en: "Tasks nobody has" },
  shortcuts: { fa: "میانبرها", en: "Shortcuts" },
  followups: { fa: "پیگیری های من", en: "My follow-ups" },
  booths: { fa: "غرفه های من", en: "My booths" },
  numbers: { fa: "وضع نمایشگاه", en: "The exhibition in numbers" },
  people: { fa: "چه کسی چه کاری دارد", en: "Who has what" },
};
/** Always there: without it nobody would see what is theirs. */
export const FIXED_CARDS: readonly CardKey[] = ["tasks"];
/** On a computer these stand in the wide column. */
export const WIDE_CARDS: readonly CardKey[] = ["tasks", "section", "others", "free", "people"];

export type HomePrefs = {
  order: CardKey[];
  hidden: CardKey[];
  /** The sections a person calls their own. Null: follow their departments. */
  areas: Area[] | null;
  /** Paths under /staff. Null: the four that fit their work. */
  shortcuts: string[] | null;
  /** Suggestions somebody said no to, with the day. */
  declined: Record<string, string>;
};
export const MAX_SHORTCUTS = 8;

const listOf = <T extends string>(v: unknown, allowed: readonly T[]) => (Array.isArray(v) ? [...new Set(v.filter((k): k is T => allowed.includes(k as T)))] : []);

/** Reads what this device kept. Anything odd falls back to the usual page. */
export function readHomePrefs(raw: string): HomePrefs {
  let v: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) v = parsed as Record<string, unknown>;
  } catch {
    // Damaged: start from the usual page.
  }
  const order = listOf(v.order, CARDS);
  const declined = v.declined && typeof v.declined === "object" && !Array.isArray(v.declined) ? Object.fromEntries(Object.entries(v.declined as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string")) : {};
  return {
    order: [...order, ...CARDS.filter((c) => !order.includes(c))],
    hidden: listOf(v.hidden, CARDS).filter((c) => !FIXED_CARDS.includes(c)),
    areas: Array.isArray(v.areas) ? listOf(v.areas, AREAS) : null,
    shortcuts: Array.isArray(v.shortcuts) ? [...new Set(v.shortcuts.filter((s): s is string => typeof s === "string" && /^\/[a-z/]*$/.test(s)))].slice(0, MAX_SHORTCUTS) : null,
    declined,
  };
}

/** Moves a card one place up or down among the ones that are shown. */
export function moveCard(prefs: HomePrefs, card: CardKey, by: -1 | 1): HomePrefs {
  const shown = prefs.order.filter((c) => !prefs.hidden.includes(c));
  const other = shown[shown.indexOf(card) + by];
  if (!other || !shown.includes(card)) return prefs;
  const order = prefs.order.map((c) => (c === card ? other : c === other ? card : c));
  return { ...prefs, order };
}

/** The four places that fit somebody's own sections, before they choose for themselves. */
export function usualShortcuts(areas: readonly Area[], r: Pick<Rights, "finance" | "website">): string[] {
  const has = (a: Area) => areas.includes(a);
  const list = [
    ...(has("equipment") ? ["/handover", "/equipment"] : []),
    ...(has("build") ? ["/map", "/problems"] : []),
    ...(has("finance") && r.finance ? ["/accounting", "/contracts"] : []),
    ...(has("sales") ? ["/crm/pipeline", "/crm"] : []),
    ...(has("website") && r.website ? ["/website"] : []),
    ...(has("team") ? ["/tasks", "/team"] : []),
  ];
  return [...new Set([...list.slice(0, 3), "/map", "/crm", "/handover", "/chat"])].filter((p, i, all) => p === "/chat" || all.indexOf(p) < 3).slice(0, 4);
}

/* ---------------------------------------- What someone opens, and what that suggests */

/** Openings per page and day, kept on this device only: { "2027-01-01": { "/map": 3 } }. */
export type Usage = Record<string, Record<string, number>>;
export const USAGE_DAYS = 14;
const DECLINED_DAYS = 30;

export function readUsage(raw: string): Usage {
  try {
    const v: unknown = JSON.parse(raw || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: Usage = {};
    for (const [day, pages] of Object.entries(v as Record<string, unknown>)) {
      if (!/^\d{4}-\d\d-\d\d$/.test(day) || !pages || typeof pages !== "object") continue;
      out[day] = Object.fromEntries(Object.entries(pages as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === "number" && e[1] > 0));
    }
    return out;
  } catch {
    return {};
  }
}

const dayBefore = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) - days * DAY).toISOString().slice(0, 10);

export function countOpening(usage: Usage, page: string, day: string): Usage {
  const oldest = dayBefore(day, USAGE_DAYS);
  const kept = Object.fromEntries(Object.entries(usage).filter(([d]) => d > oldest && d <= day));
  const today = kept[day] ?? {};
  return { ...kept, [day]: { ...today, [page]: (today[page] ?? 0) + 1 } };
}

export type Suggestion = { key: string; kind: "shortcut"; path: string; times: number; replaces: string | null } | { key: string; kind: "area"; area: Area; times: number };

/** Pages that tell which section somebody works in. */
const AREA_OF: Record<string, Area> = { "/handover": "equipment", "/equipment": "equipment", "/problems": "build", "/crm": "sales", "/crm/pipeline": "sales", "/contracts": "sales", "/accounting": "finance", "/website": "website" };

/**
 * One suggestion at a time, from counting alone: a page opened often (on three days, or eight times)
 * that isn't a shortcut yet, or a section somebody works in without having chosen it.
 */
export function suggest(o: { usage: Usage; shortcuts: readonly string[]; pages: readonly string[]; areas: readonly Area[]; seen: readonly Area[]; declined: Record<string, string>; today: string }): Suggestion | null {
  const times = new Map<string, number>();
  const days = new Map<string, number>();
  const oldest = dayBefore(o.today, USAGE_DAYS);
  for (const [day, pages] of Object.entries(o.usage)) {
    if (day <= oldest) continue;
    for (const [page, count] of Object.entries(pages)) {
      times.set(page, (times.get(page) ?? 0) + count);
      days.set(page, (days.get(page) ?? 0) + 1);
    }
  }
  const refused = (key: string) => Boolean(o.declined[key] && o.declined[key] > dayBefore(o.today, DECLINED_DAYS));
  const often = (page: string) => (days.get(page) ?? 0) >= 3 || (times.get(page) ?? 0) >= 8;

  const perArea = new Map<Area, number>();
  for (const [page, a] of Object.entries(AREA_OF)) if (often(page)) perArea.set(a, (perArea.get(a) ?? 0) + times.get(page)!);
  const area = [...perArea].filter(([a]) => o.seen.includes(a) && !o.areas.includes(a) && !refused(`area:${a}`)).sort((a, b) => b[1] - a[1])[0];
  if (area) return { key: `area:${area[0]}`, kind: "area", area: area[0], times: area[1] };

  const page = [...times].filter(([p]) => p && o.pages.includes(p) && !o.shortcuts.includes(p) && often(p) && !refused(`shortcut:${p}`)).sort((a, b) => b[1] - a[1])[0];
  if (!page) return null;
  // With a full row the least used one makes room, but never one that is used as much.
  const least = [...o.shortcuts].sort((a, b) => (times.get(a) ?? 0) - (times.get(b) ?? 0))[0];
  const full = o.shortcuts.length >= MAX_SHORTCUTS;
  if (full && (times.get(least) ?? 0) >= page[1]) return null;
  return { key: `shortcut:${page[0]}`, kind: "shortcut", path: page[0], times: page[1], replaces: full ? least : null };
}
