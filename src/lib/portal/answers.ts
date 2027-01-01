// Answers to the questions the crew asks every day, worked out from the rows this
// device already has. No AI and no outside service, so they also work while the
// international internet is down.
import type { Lang } from "@/lib/lang";
import { area, date, money, num, pick, relativeDays, sep } from "./format.ts";
import { nextEquipmentStep } from "./furniture.ts";
import { boothStatusLabel, dealStageLabel } from "./i18n.ts";
import type { Balance } from "./money.ts";
import { dueFollowUps } from "./metrics.ts";
import { spaceGroupLabel, spaceText, spaceUse } from "./space-use.ts";
import type { Stock } from "./stock.ts";
import type { Booth, Company, Deal, EquipmentOrder, Hall, InventoryItem, Problem } from "./types";

export type AnswerKey = "unpaid" | "deliver" | "collect" | "free" | "given" | "no_list" | "followups" | "companies" | "problems" | "short";

export type AnswerRow = {
  key: string;
  title: string;
  hint: string;
  value: string;
  /** Path under /staff that opens it. */
  path: string;
};
export type Answer = { summary: string; rows: AnswerRow[] };

export type AnswerFacts = {
  lang: Lang;
  currency: string;
  halls: readonly Hall[];
  booths: readonly Booth[];
  deals: readonly Deal[];
  companies: readonly Company[];
  orders: readonly EquipmentOrder[];
  items: readonly InventoryItem[];
  problems: readonly Problem[];
  balances: ReadonlyMap<string, Balance>;
  stock: ReadonlyMap<string, Stock>;
};

export const QUESTIONS: ReadonlyArray<{ key: AnswerKey; fa: string; en: string; finance?: true }> = [
  { key: "unpaid", fa: "کدام شرکت ها هنوز تسویه نکرده اند؟", en: "Which companies still owe money?", finance: true },
  { key: "deliver", fa: "چه تجهیزاتی باید تحویل شود؟", en: "What still has to be delivered?" },
  { key: "collect", fa: "چه تجهیزاتی باید جمع شود؟", en: "What still has to be collected?" },
  { key: "free", fa: "کدام غرفه ها آزادند؟", en: "Which booths are free?" },
  { key: "given", fa: "کدام فضاها برای خودمان یا رایگان است؟", en: "Which spaces are our own or free of charge?" },
  { key: "no_list", fa: "کدام غرفه های فروخته شده فهرست تجهیزات ندارند؟", en: "Which sold booths have no furniture list?" },
  { key: "followups", fa: "امروز با چه کسانی باید تماس بگیریم؟", en: "Who should we call today?" },
  { key: "companies", fa: "چه شرکت هایی در این نمایشگاه غرفه دارند؟", en: "Which companies have a booth here?" },
  { key: "problems", fa: "چه مشکلاتی باز مانده است؟", en: "Which problems are still open?" },
  { key: "short", fa: "کدام تجهیزات کم می آید؟", en: "Which items are running short?" },
];

const SOLD = new Set<Booth["status"]>(["reserved", "contracted", "paid"]);
const byCode = (a: { code: string }, b: { code: string }) => a.code.localeCompare(b.code, "en", { numeric: true });

export function answer(key: AnswerKey, f: AnswerFacts, now = new Date()): Answer {
  const { lang } = f;
  const fa = lang === "fa";
  const n = (value: number) => num(lang, value);
  const company = new Map(f.companies.map((c) => [c.id, c]));
  const deal = new Map(f.deals.map((d) => [d.id, d]));
  const hall = new Map(f.halls.map((h) => [h.id, pick(lang, h.name_fa, h.name_en)]));
  const item = new Map(f.items.map((i) => [i.id, i]));
  const booth = new Map(f.booths.map((b) => [b.id, b]));
  const nameOf = (dealId: string | null) => {
    const c = company.get(deal.get(dealId ?? "")?.company_id ?? "");
    return c ? pick(lang, c.name_fa, c.name_en) : fa ? "بدون شرکت" : "No company";
  };
  /** Who stands there: the company, or what a space of our own is used for. */
  const holder = (b: Booth) => {
    const use = spaceUse(b);
    return use ? spaceText(use, lang) : nameOf(b.deal_id);
  };
  const boothsOf = new Map<string, Booth[]>();
  for (const b of [...f.booths].sort(byCode)) if (b.deal_id) boothsOf.set(b.deal_id, [...(boothsOf.get(b.deal_id) ?? []), b]);
  const codes = (dealId: string) => (boothsOf.get(dealId) ?? []).map((b) => b.code).join(sep(lang));
  const none = (text: string): Answer => ({ summary: text, rows: [] });

  if (key === "unpaid") {
    const owing = [...f.balances].filter(([id, b]) => b.balance > 0 && deal.has(id)).sort((a, b) => b[1].balance - a[1].balance);
    if (!owing.length) return none(fa ? "هیچ شرکتی در این نمایشگاه بدهی باز ندارد." : "No company owes money in this exhibition.");
    const total = owing.reduce((s, [, b]) => s + b.balance, 0);
    return {
      summary: fa ? `${n(owing.length)} شرکت، در مجموع ${money(lang, total, f.currency)} مانده دارند.` : `${owing.length} companies owe ${money(lang, total, f.currency)} in all.`,
      rows: owing.map(([id, b]) => ({
        key: id,
        title: nameOf(id),
        hint: codes(id) ? `${fa ? "غرفه" : "Booth"} ${codes(id)}` : fa ? "هنوز غرفه ندارد" : "No booth yet",
        value: money(lang, b.balance, f.currency),
        path: `/crm/${deal.get(id)!.company_id}`,
      })),
    };
  }

  if (key === "deliver" || key === "collect") {
    const rows = new Map<string, { booth: Booth; pieces: number; names: string[]; due: string | null }>();
    let pieces = 0;
    for (const o of f.orders) {
      const b = o.booth_id ? booth.get(o.booth_id) : undefined;
      if (!b || nextEquipmentStep(o, item.get(o.item_id)?.returnable ?? true) !== key) continue;
      const count = key === "deliver" ? o.quantity - o.delivered_qty : o.delivered_qty - o.collected_qty - o.damaged_qty;
      if (count <= 0) continue;
      pieces += count;
      const due = key === "deliver" ? o.delivery_due_at : o.pickup_due_at;
      const row = rows.get(b.id) ?? { booth: b, pieces: 0, names: [], due: null };
      const i = item.get(o.item_id);
      row.pieces += count;
      row.names.push(`${n(count)} ${i ? pick(lang, i.name_fa, i.name_en) : "—"}`);
      if (due && (!row.due || due < row.due)) row.due = due;
      rows.set(b.id, row);
    }
    if (!rows.size) return none(key === "deliver" ? (fa ? "همه تجهیزات ثبت شده تحویل داده شده است." : "Everything on the lists has been delivered.") : fa ? "چیزی برای جمع آوری نمانده است." : "Nothing is left to collect.");
    return {
      summary: fa ? `${n(pieces)} عدد در ${n(rows.size)} غرفه مانده است.` : `${pieces} pieces at ${rows.size} booths are left.`,
      rows: [...rows.values()]
        .sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9") || byCode(a.booth, b.booth))
        .map((r) => ({
          key: r.booth.id,
          title: `${r.booth.code}${sep(lang)}${holder(r.booth)}`,
          hint: r.names.join(sep(lang)),
          value: r.due ? date(lang, r.due, "short") : "",
          path: `/map?booth=${r.booth.id}`,
        })),
    };
  }

  if (key === "free") {
    const free = f.booths.filter((b) => b.status === "available").sort((a, b) => (hall.get(a.hall_id) ?? "").localeCompare(hall.get(b.hall_id) ?? "") || byCode(a, b));
    if (!free.length) return none(fa ? "غرفه آزادی نمانده است." : "No booth is free.");
    return {
      summary: fa ? `${n(free.length)} غرفه آزاد است، در مجموع ${area(lang, free.reduce((s, b) => s + b.area_m2, 0))}.` : `${free.length} booths are free, ${area(lang, free.reduce((s, b) => s + b.area_m2, 0))} in all.`,
      rows: free.map((b) => ({ key: b.id, title: `${fa ? "غرفه" : "Booth"} ${b.code}`, hint: hall.get(b.hall_id) ?? "", value: area(lang, b.area_m2), path: `/map?booth=${b.id}` })),
    };
  }

  if (key === "given") {
    const spaces = f.booths.flatMap((b) => {
      const use = spaceUse(b);
      return use ? [{ b, use }] : [];
    });
    if (!spaces.length) return none(fa ? "فضایی برای خودمان یا رایگان علامت نخورده است." : "No space is marked as our own or free of charge.");
    const count = (group: "own" | "gift") => spaces.filter((s) => s.use.group === group).length;
    const total = spaces.reduce((s, { b }) => s + b.area_m2, 0);
    return {
      summary: fa ? `${n(count("own"))} فضای خودمان و ${n(count("gift"))} غرفه رایگان، در مجموع ${area(lang, total)}.` : `${count("own")} of our own and ${count("gift")} given free of charge, ${area(lang, total)} in all.`,
      rows: spaces
        .sort((a, b) => b.use.group.localeCompare(a.use.group) || byCode(a.b, b.b))
        .map(({ b, use }) => ({ key: b.id, title: `${b.code}${sep(lang)}${spaceText(use, lang)}`, hint: [spaceGroupLabel[use.group][lang], hall.get(b.hall_id) ?? ""].filter(Boolean).join(sep(lang)), value: area(lang, b.area_m2), path: `/map?booth=${b.id}` })),
    };
  }

  if (key === "no_list") {
    const listed = new Set(f.orders.filter((o) => o.stage !== "cancelled").map((o) => o.booth_id));
    const without = f.booths.filter((b) => SOLD.has(b.status) && !listed.has(b.id)).sort(byCode);
    if (!without.length) return none(fa ? "همه غرفه های فروخته شده فهرست تجهیزات دارند." : "Every sold booth has a furniture list.");
    return {
      summary: fa ? `${n(without.length)} غرفه فروخته شده هنوز فهرست تجهیزات ندارد.` : `${without.length} sold booths have no furniture list yet.`,
      rows: without.map((b) => ({ key: b.id, title: `${b.code}${sep(lang)}${nameOf(b.deal_id)}`, hint: boothStatusLabel[b.status][lang], value: area(lang, b.area_m2), path: `/map?booth=${b.id}` })),
    };
  }

  if (key === "followups") {
    const due = dueFollowUps(f.deals, now);
    if (!due.length) return none(fa ? "برای امروز پیگیری ثبت نشده است." : "No follow-up is due today.");
    return {
      summary: fa ? `${n(due.length)} پیگیری تا پایان امروز سررسید دارد.` : `${due.length} follow-ups are due by tonight.`,
      rows: due.map((d) => ({ key: d.id, title: nameOf(d.id), hint: dealStageLabel[d.stage][lang], value: relativeDays(lang, d.next_follow_up_at!, now), path: `/crm/${d.company_id}` })),
    };
  }

  if (key === "companies") {
    const here = [...boothsOf].filter(([id]) => deal.has(id));
    if (!here.length) return none(fa ? "هنوز شرکتی غرفه نگرفته است." : "No company has a booth yet.");
    return {
      summary: fa ? `${n(new Set(here.map(([id]) => deal.get(id)!.company_id)).size)} شرکت در ${n(here.reduce((s, [, b]) => s + b.length, 0))} غرفه.` : `${new Set(here.map(([id]) => deal.get(id)!.company_id)).size} companies in ${here.reduce((s, [, b]) => s + b.length, 0)} booths.`,
      rows: here
        .map(([id, booths]) => ({ key: id, title: nameOf(id), hint: `${fa ? "غرفه" : "Booth"} ${codes(id)}`, value: area(lang, booths.reduce((s, b) => s + b.area_m2, 0)), path: `/crm/${deal.get(id)!.company_id}` }))
        .sort((a, b) => a.title.localeCompare(b.title, lang)),
    };
  }

  if (key === "problems") {
    const open = f.problems.filter((p) => !p.resolved_at);
    if (!open.length) return none(fa ? "مشکل بازی ثبت نشده است." : "No problem is open.");
    return {
      summary: fa ? `${n(open.length)} مشکل هنوز حل نشده است.` : `${open.length} problems are still open.`,
      rows: open.map((p) => {
        const b = p.booth_id ? booth.get(p.booth_id) : undefined;
        return { key: p.id, title: b ? `${b.code}${sep(lang)}${holder(b)}` : nameOf(p.deal_id), hint: p.note || "", value: relativeDays(lang, p.raised_at, now), path: "/problems" };
      }),
    };
  }

  const low = f.items.filter((i) => !i.archived_at && f.stock.get(i.id) && f.stock.get(i.id)!.state !== "ok").sort((a, b) => f.stock.get(a.id)!.free - f.stock.get(b.id)!.free);
  if (!low.length) return none(fa ? "موجودی انبار برای همه غرفه ها کافی است." : "The store room covers every booth.");
  return {
    summary: fa ? `${n(low.length)} قلم کم است یا رو به اتمام است.` : `${low.length} items are short or running low.`,
    rows: low.map((i) => {
      const s = f.stock.get(i.id)!;
      return {
        key: i.id,
        title: pick(lang, i.name_fa, i.name_en),
        hint: fa ? `موجودی ${n(i.on_hand)}، در غرفه ها ${n(s.out)}، در نوبت ${n(s.waiting)}` : `${i.on_hand} in stock · ${s.out} at booths · ${s.waiting} waiting`,
        value: s.free < 0 ? (fa ? `${n(-s.free)} کسری` : `${-s.free} short`) : fa ? `${n(s.free)} آزاد` : `${s.free} free`,
        path: `/equipment?item=${i.id}`,
      };
    }),
  };
}
