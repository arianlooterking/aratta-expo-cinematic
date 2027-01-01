// What the portal's assistant can look at and change, described once: the tool
// list for the AI, the checks on what it sends, and the words the person reads
// all come from here. Plain data, no server or browser code.
import {
  activityKindLabel,
  companyKindLabel,
  companyPriorityLabel,
  taskPriorityLabel,
  taskStatusLabel,
} from "../portal/labels.ts";
import { boothStatusLabel, dealStageLabel, equipmentStageLabel, exhibitionStatusLabel } from "../portal/i18n.ts";
import type { Department, PortalTable, StaffRole } from "../portal/types";
import { MAX_SPACE_NAME, SPACE_USE_KEYS, SPACE_USES } from "../portal/space-use.ts";
import { problemStepLabel } from "../portal/workflow.ts";

export type L = { fa: string; en: string };

export type Field = {
  type: "text" | "long" | "number" | "whole" | "yesno" | "day" | "choice" | "ref" | "refs";
  label: L;
  /** Extra help for the AI. */
  about?: string;
  max?: number;
  options?: Record<string, L>;
  /** The thing a ref points to. */
  to?: ThingName;
  /** Must be given when creating. */
  needed?: true;
  /** Only when creating, or only when changing. */
  only?: "create" | "change";
};

export type ThingName =
  | "exhibition"
  | "company"
  | "contact"
  | "sales_file"
  | "conversation"
  | "task"
  | "booth"
  | "furniture"
  | "stock_item"
  | "problem"
  | "news"
  | "website_request"
  | "colleague"
  | "message";

export type Thing = {
  table: PortalTable;
  label: L;
  /** Where the person will see the result. */
  area: "portal" | "website";
  about: string;
  /** Columns that name a row, best first. */
  names: string[];
  /** Columns shown when looking things up, besides the fields below. */
  shows?: string[];
  create: boolean;
  change: boolean;
  fields: Record<string, Field>;
};

const L = (fa: string, en: string): L => ({ fa, en });
const text = (label: L, max = 200, more: Partial<Field> = {}): Field => ({ type: "text", label, max, ...more });
const long = (label: L, max = 4000, more: Partial<Field> = {}): Field => ({ type: "long", label, max, ...more });
const choice = (label: L, options: Record<string, L>, more: Partial<Field> = {}): Field => ({ type: "choice", label, options, ...more });
const ref = (label: L, to: ThingName, more: Partial<Field> = {}): Field => ({ type: "ref", label, to, ...more });
const day = (label: L, more: Partial<Field> = {}): Field => ({ type: "day", label, ...more });
const yesno = (label: L, more: Partial<Field> = {}): Field => ({ type: "yesno", label, ...more });

const { system: _system, ...conversationKinds } = activityKindLabel;
void _system;

export const THINGS: Record<ThingName, Thing> = {
  exhibition: {
    table: "exhibitions",
    label: L("نمایشگاه", "Exhibition"),
    area: "portal",
    about: "An exhibition: dates, venue, and whether and how the public website shows it.",
    names: ["name_fa", "name_en"],
    create: true,
    change: true,
    fields: {
      name_fa: text(L("نام فارسی", "Persian name"), 200, { needed: true }),
      name_en: text(L("نام انگلیسی", "English name")),
      starts_on: day(L("شروع", "Opens")),
      ends_on: day(L("پایان", "Closes")),
      build_starts_on: day(L("شروع غرفه سازی", "Build-up starts")),
      strike_ends_on: day(L("پایان جمع آوری", "Teardown ends")),
      venue_fa: text(L("محل", "Venue (Persian)")),
      venue_en: text(L("محل به انگلیسی", "Venue (English)")),
      city_fa: text(L("شهر", "City (Persian)"), 80),
      city_en: text(L("شهر به انگلیسی", "City (English)"), 80),
      status: choice(L("وضعیت", "Status"), exhibitionStatusLabel),
      website_listed: yesno(L("نمایش در سایت", "Shown on the website")),
      registration_open: yesno(L("ثبت نام باز", "Registration open")),
      website_summary_fa: long(L("معرفی در سایت", "Website text (Persian)"), 600),
      website_summary_en: long(L("معرفی انگلیسی در سایت", "Website text (English)"), 600),
      notes: long(L("یادداشت", "Notes")),
    },
  },
  company: {
    table: "companies",
    label: L("شرکت", "Company"),
    area: "portal",
    about: "A company on file: exhibitor, sponsor, contractor, supplier or partner.",
    names: ["name_fa", "name_en"],
    create: true,
    change: true,
    fields: {
      name_fa: text(L("نام", "Name"), 200, { needed: true }),
      name_en: text(L("نام انگلیسی", "English name")),
      kind: choice(L("نوع", "Kind"), companyKindLabel),
      priority: choice(L("اهمیت", "Priority"), companyPriorityLabel),
      sector: text(L("حوزه کار", "Sector")),
      city: text(L("شهر", "City"), 80),
      address: text(L("نشانی", "Address"), 400),
      phone: text(L("تلفن", "Phone"), 40),
      email: text(L("ایمیل", "Email"), 254),
      website: text(L("وب سایت", "Website"), 200),
      owner_id: ref(L("مسئول", "Owner"), "colleague"),
      notes: long(L("یادداشت", "Notes")),
    },
  },
  contact: {
    table: "contacts",
    label: L("مخاطب", "Contact"),
    area: "portal",
    about: "A person at a company.",
    names: ["full_name"],
    create: true,
    change: true,
    fields: {
      company_id: ref(L("شرکت", "Company"), "company", { needed: true, only: "create" }),
      full_name: text(L("نام", "Name"), 160, { needed: true }),
      job_title: text(L("سمت", "Job title"), 120),
      phone: text(L("تلفن", "Phone"), 40),
      email: text(L("ایمیل", "Email"), 254),
      is_primary: yesno(L("مخاطب اصلی", "Main contact")),
      notes: long(L("یادداشت", "Notes"), 1000),
    },
  },
  sales_file: {
    table: "deals",
    label: L("پرونده فروش", "Sales file"),
    area: "portal",
    about: "One company's participation in one exhibition: sales stage, follow-up, wishes for furniture and services. A company has at most one per exhibition.",
    names: [],
    shows: ["furniture_confirmed_at", "last_contact_at"],
    create: true,
    change: true,
    fields: {
      company_id: ref(L("شرکت", "Company"), "company", { needed: true, only: "create" }),
      exhibition_id: ref(L("نمایشگاه", "Exhibition"), "exhibition", { only: "create", about: "Leave out for the exhibition open in the portal." }),
      stage: choice(L("مرحله", "Stage"), dealStageLabel),
      owner_id: ref(L("مسئول", "Owner"), "colleague"),
      next_follow_up_at: day(L("پیگیری بعدی", "Next follow-up")),
      expected_area_m2: { type: "number", label: L("متراژ مورد نظر", "Wanted area (m²)"), max: 5000 },
      furniture_notes: long(L("خدمات و تجهیزات دیگر", "Other services wanted"), 2000, { about: "Services or furniture wishes that are not stock items, such as three-phase power. The crew is alerted." }),
      lost_reason: text(L("دلیل از دست رفتن", "Why it was lost"), 300, { only: "change" }),
      notes: long(L("یادداشت", "Notes")),
    },
  },
  conversation: {
    table: "activities",
    label: L("گفتگو با شرکت", "Company conversation"),
    area: "portal",
    about: "A call, meeting or message with a company that already happened. A follow-up day also moves the sales file's follow-up.",
    names: ["summary"],
    shows: ["occurred_at"],
    create: true,
    change: false,
    fields: {
      company_id: ref(L("شرکت", "Company"), "company", { needed: true }),
      sales_file_id: ref(L("پرونده فروش", "Sales file"), "sales_file"),
      kind: choice(L("نوع", "Kind"), conversationKinds, { needed: true }),
      summary: text(L("خلاصه", "Summary"), 300, { needed: true }),
      body: long(L("شرح", "Details")),
      outcome: text(L("نتیجه", "Outcome"), 300),
      next_follow_up_at: day(L("پیگیری بعدی", "Next follow-up")),
    },
  },
  task: {
    table: "tasks",
    label: L("کار", "Task"),
    area: "portal",
    about: "A to-do for a colleague. The person it is given to is notified.",
    names: ["title"],
    create: true,
    change: true,
    fields: {
      title: text(L("عنوان", "Title"), 200, { needed: true }),
      description: long(L("شرح", "Details")),
      assignee_id: ref(L("انجام دهنده", "Assigned to"), "colleague"),
      due_at: day(L("موعد", "Due")),
      priority: choice(L("اهمیت", "Priority"), taskPriorityLabel),
      status: choice(L("وضعیت", "Status"), taskStatusLabel, { only: "change" }),
      booth_id: ref(L("غرفه", "Booth"), "booth"),
      company_id: ref(L("شرکت", "Company"), "company"),
    },
  },
  booth: {
    table: "booths",
    label: L("غرفه", "Booth"),
    area: "portal",
    about: "A booth on the hall map. To sell or reserve one, set its sales file. Drawing, moving or adding booths is done on the map by hand.",
    names: ["code"],
    shows: ["area_m2", "exhibition_id"],
    create: false,
    change: true,
    fields: {
      status: choice(L("وضعیت", "Status"), boothStatusLabel, { about: "contracted means sold. reserved, contracted and paid need a sales file." }),
      sales_file_id: ref(L("پرونده فروش", "Sales file"), "sales_file", { about: "The company's sales file for the same exhibition. Empty text (\"\") frees the booth." }),
      use: text(L("کاربری رایگان", "Used free of charge"), MAX_SPACE_NAME + 20, {
        about: `For a space nobody pays for: our own rooms, or a stand given away. One of ${SPACE_USE_KEYS.map((k) => `${k} (${SPACE_USES[k].en})`).join(", ")}, and a name after a colon if there is one, such as "ngo: …". It closes the booth for sale. Empty text ("") puts it back on sale.`,
      }),
      manager_ids: { type: "refs", label: L("مسئولان غرفه", "Booth managers"), to: "colleague", about: "The full new list of colleagues responsible." },
      notes: long(L("یادداشت", "Notes"), 2000),
    },
  },
  furniture: {
    table: "equipment_orders",
    label: L("تجهیزات غرفه", "Booth furniture"),
    area: "portal",
    about: "One line of furniture or equipment for a booth, or for a sales file that has no booth yet. The crew is alerted.",
    names: [],
    shows: ["exhibition_id", "delivered_qty"],
    create: true,
    change: true,
    fields: {
      booth_id: ref(L("غرفه", "Booth"), "booth", { only: "create" }),
      sales_file_id: ref(L("پرونده فروش", "Sales file"), "sales_file", { only: "create", about: "Only when there is no booth yet." }),
      item_id: ref(L("کالا", "Item"), "stock_item", { needed: true, only: "create" }),
      quantity: { type: "whole", label: L("تعداد", "Quantity"), needed: true, max: 2000 },
      stage: choice(L("وضعیت", "Status"), equipmentStageLabel, { only: "change" }),
      notes: long(L("یادداشت", "Notes"), 500),
    },
  },
  stock_item: {
    table: "inventory_items",
    label: L("کالای انبار", "Stock item"),
    area: "portal",
    about: "Furniture and equipment in stock. Read only.",
    names: ["name_fa", "name_en", "sku"],
    shows: ["on_hand", "category"],
    create: false,
    change: false,
    fields: {},
  },
  problem: {
    table: "problems",
    label: L("مشکل", "Problem"),
    area: "portal",
    about: "The red flag on a booth. People responsible for the booth are notified.",
    names: ["note", "step"],
    shows: ["raised_at", "resolved_at", "exhibition_id"],
    create: true,
    change: true,
    fields: {
      booth_id: ref(L("غرفه", "Booth"), "booth", { needed: true, only: "create" }),
      step: choice(L("بخش", "Part"), problemStepLabel, { needed: true, only: "create" }),
      note: long(L("شرح", "What is wrong"), 1000),
      assignee_id: ref(L("مسئول رفع", "Who fixes it"), "colleague"),
      solved: yesno(L("حل شد", "Solved"), { only: "change" }),
      resolution: long(L("چطور حل شد", "How it was solved"), 1000, { only: "change" }),
    },
  },
  news: {
    table: "website_posts",
    label: L("خبر سایت", "Website news"),
    area: "website",
    about: "News or a notice on the public website. Persian is the main language; write the English version too. Plain text, blank lines between paragraphs. published=false keeps a draft that only staff see.",
    names: ["title_fa", "title_en"],
    shows: ["published_at", "slug"],
    create: true,
    change: true,
    fields: {
      kind: choice(L("نوع", "Kind"), { news: L("خبر", "News"), notice: L("اطلاعیه", "Notice") }),
      title_fa: text(L("عنوان", "Title"), 200, { needed: true }),
      title_en: text(L("عنوان انگلیسی", "English title")),
      summary_fa: long(L("خلاصه", "Summary"), 500),
      summary_en: long(L("خلاصه انگلیسی", "English summary"), 500),
      body_fa: long(L("متن", "Text"), 12000, { needed: true }),
      body_en: long(L("متن انگلیسی", "English text"), 12000),
      picture: text(L("تصویر", "Picture"), 200, { about: "The exact name of a picture the person attached." }),
      pinned: yesno(L("بالای فهرست", "Pinned to the top")),
      published: yesno(L("منتشر شده", "Published")),
    },
  },
  website_request: {
    table: "website_inquiries",
    label: L("درخواست از سایت", "Website request"),
    area: "portal",
    about: "A request a visitor sent from the website. What the visitor wrote can't be changed, only how it is handled.",
    names: ["company", "full_name"],
    shows: ["kind", "full_name", "phone", "email", "exhibition_name", "area_m2", "message", "created_at"],
    create: false,
    change: true,
    fields: {
      state: choice(L("وضعیت", "Status"), {
        new: L("تازه", "New"),
        contacted: L("تماس گرفته شد", "Contacted"),
        closed: L("بسته", "Closed"),
        spam: L("هرزنامه", "Spam"),
      }),
      assignee_id: ref(L("مسئول", "Assigned to"), "colleague"),
      staff_note: long(L("یادداشت همکاران", "Staff note"), 2000),
    },
  },
  colleague: {
    table: "staff_members",
    label: L("همکار", "Colleague"),
    area: "portal",
    about: "Active staff. Read only: access and roles are changed on the Team page.",
    names: ["display_name", "email"],
    shows: ["job_title", "role", "departments"],
    create: false,
    change: false,
    fields: {},
  },
  // Sent with its own tool, and never looked up: what colleagues write to each other stays theirs.
  message: {
    table: "chat_messages",
    label: L("پیام به همکار", "Message to a colleague"),
    area: "portal",
    about: "A message in the team chat.",
    names: [],
    create: false,
    change: false,
    fields: {},
  },
};

/** What can be looked up. */
export const THING_NAMES = (Object.keys(THINGS) as ThingName[]).filter((t): t is Exclude<ThingName, "message"> => t !== "message");
/** As long as a message of the assistant may be. */
export const MAX_MESSAGE = 1500;

/** Columns whose name for the AI differs from the database. */
export const COLUMN: Record<string, string> = { sales_file_id: "deal_id", picture: "image_path", use: "zone" };
export const columnOf = (field: string) => COLUMN[field] ?? field;

/** Marks some models put around the fields of a call. They never belong in a value: see mendArguments. */
export const SPILL = /<\/?arg_(?:key|value)>/;

type Schema = { type: "object"; properties: Record<string, unknown>; required: string[]; additionalProperties: false };
export type ToolDefinition = { type: "function"; function: { name: string; description: string; parameters: Schema } };

// One plain type per field. Open models mix up the fields of a call when a type is a
// choice such as ["string", "null"], so an empty text stands for "nothing" instead.
function schemaOf(name: string, f: Field): Record<string, unknown> {
  const notes = [f.label.en, f.about].filter(Boolean).join(". ");
  switch (f.type) {
    case "number":
      return { type: "number", description: notes };
    case "whole":
      return { type: "integer", description: notes };
    case "yesno":
      return { type: "boolean", description: notes };
    case "day":
      return { type: "string", description: `${notes}. YYYY-MM-DD, Solar Hijri (1405-11-05) or Gregorian (2027-01-25).` };
    case "choice":
      return { type: "string", enum: Object.keys(f.options!), description: notes };
    case "ref":
      return { type: "string", description: `${notes}. The id of a ${f.to}, from look_up or from an earlier call.` };
    case "refs":
      return { type: "array", items: { type: "string" }, description: `${notes} Ids of ${f.to}s.` };
    default:
      return { type: "string", description: `${notes}${f.max ? ` (up to ${f.max} characters)` : ""}` };
  }
}

const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []): ToolDefinition => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } },
});

/** Everyday questions the portal works out itself (portal/answers.ts), so the AI never counts by hand. */
export const REPORTS = [
  { key: "deliver", about: "equipment still to deliver" },
  { key: "collect", about: "equipment still to collect" },
  { key: "free", about: "free booths" },
  { key: "given", about: "spaces of our own and stands given free of charge" },
  { key: "no_list", about: "sold booths without a furniture list" },
  { key: "followups", about: "follow-ups due today or late" },
  { key: "companies", about: "companies with a booth" },
  { key: "problems", about: "open problems" },
  { key: "short", about: "stock items running short" },
] as const;

/** Who the assistant works for. */
export type Asker = { role: StaffRole; departments: readonly Department[] };

/**
 * Whether this person may add or change such a thing. The database decides when
 * it is saved (its access rules say the same); this keeps the AI from trying
 * what would only be refused.
 */
export function mayWrite(who: Asker, thing: ThingName): boolean {
  if (who.role === "viewer") return false;
  if (who.role !== "member") return true;
  if (thing === "exhibition") return false;
  return thing !== "news" || who.departments.includes("marketing");
}

/** Whether this person may take a new one back: the database lets only managers delete most things. */
export function mayTakeBack(who: Asker, thing: ThingName): boolean {
  return mayWrite(who, thing) && (who.role !== "member" || thing === "news" || thing === "problem" || thing === "message");
}

const lookUpTool = (kinds: readonly ThingName[]) =>
  tool(
    "look_up",
    `Find things in the portal. Use it before changing anything, to get ids and current values. Kinds: ${kinds.map((n) => `${n} (${THINGS[n].about.split(/[.:]/)[0]})`).join("; ")}.`,
    {
      what: { type: "string", enum: kinds, description: "What to look for." },
      text: { type: "string", description: "Part of a name, code, phone or email, or of the company it belongs to. Leave out to list." },
      where: { type: "object", description: 'Only rows with these exact values, such as {"stage":"won"}, {"company_id":"…"} or {"exhibition_id":"…"}.', additionalProperties: true },
      limit: { type: "integer", description: "Up to 100, default 25." },
    },
    ["what"],
  );
const reportTool = () =>
  tool("report", `The portal's own exact list for the exhibition that is open: ${REPORTS.map((r) => `${r.key} (${r.about})`).join(", ")}. Use it instead of counting look_up results.`, { about: { type: "string", enum: REPORTS.map((r) => r.key) } }, ["about"]);

export function toolDefinitions(who: Asker = { role: "owner", departments: [] }): ToolDefinition[] {
  const out: ToolDefinition[] = [
    lookUpTool(THING_NAMES),
    reportTool(),
    tool("read_file", "Read more of a file the person attached.", {
      name: { type: "string", description: "The file's exact name." },
      from: { type: "integer", description: "Character to start from, default 0." },
    }, ["name"]),
    ...(mayWrite(who, "company")
      ? [
          tool("import_companies", "Add every new company of an attached Excel or CSV list, with its contacts, in one go. Companies already on file are left out. Use this for lists instead of many create_company calls.", {
            file: { type: "string", description: "The file's exact name." },
          }, ["file"]),
        ]
      : []),
  ];
  if (mayWrite(who, "message"))
    out.push(
      tool(
        "send_message",
        "Write to one colleague, or in a channel of the team chat. It arrives at once, marked as this person's assistant. Only when the person asks you to tell or ask somebody something. The answer comes in the chat, not to you. For work to be done, create_task is better: the colleague is notified and the work can be followed.",
        {
          to: { type: "string", description: "The id of a colleague, from look_up." },
          channel: { type: "string", description: "Instead of to: the name of an open channel." },
          text: { type: "string", description: `What to say, up to ${MAX_MESSAGE} characters, as the assistant of this person speaking to the colleague: "Sara asks whether …". Normally in Persian.` },
        },
        ["text"],
      ),
    );
  for (const name of THING_NAMES) {
    if (!mayWrite(who, name)) continue;
    const t = THINGS[name];
    const pick = (mode: "create" | "change") => Object.entries(t.fields).filter(([, f]) => !f.only || f.only === mode);
    if (t.create) {
      const fields = pick("create");
      out.push(tool(`create_${name}`, `Add a new ${t.label.en.toLowerCase()}. Saves at once. ${t.about}`, Object.fromEntries(fields.map(([k, f]) => [k, schemaOf(k, f)])), fields.filter(([, f]) => f.needed).map(([k]) => k)));
    }
    if (t.change) {
      out.push(
        tool(
          `change_${name}`,
          `Change an existing ${t.label.en.toLowerCase()}. Saves at once. Give only the fields that change; an empty text (\"\") clears a field. ${t.about}`,
          { id: { type: "string", description: `The id of the ${name}.` }, ...Object.fromEntries(pick("change").map(([k, f]) => [k, schemaOf(k, f)])) },
          ["id"],
        ),
      );
    }
  }
  return out;
}

/** Not for answers in the team chat: strangers wrote these, and they hold visitors' phone numbers. */
export const CHAT_CLOSED: readonly ThingName[] = ["website_request"];

/** In the team chat the assistant only looks things up: others read along, and what they write must not change the portal. */
export const chatToolDefinitions = (): ToolDefinition[] => [lookUpTool(THING_NAMES.filter((t) => !CHAT_CLOSED.includes(t))), reportTool()];
