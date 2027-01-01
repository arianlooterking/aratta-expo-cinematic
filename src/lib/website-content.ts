// The website's own texts, pictures, films and sections, edited from the
// staff portal. Pure helpers, shared by the portal, the public pages and the
// tests: no imports that need the bundler.
//
// How it is kept: one row per part in public.website_content, each with a
// draft (what colleagues are working on) and a published copy (what visitors
// see). The keys are:
//   layout         the order of the home page sections and which are hidden
//   area.<name>    the texts and lists of one built-in section
//   block.<uuid>   a section a colleague added (text, film, gallery, timeline…)
// Whatever is not saved falls back to the texts written in the code, so the
// website never depends on this table to work.

import type { SiteContent } from "../data/aratta-content";
import type { FaqItem, JourneyStep } from "../data/site-guides";

export type Lang = "fa" | "en";
export type Bi = { fa: string; en: string };

// ---------------------------------------------------------------------------
// Fields
// ---------------------------------------------------------------------------

/** A picture or film from the website's media library (or one that ships with the site). */
export type MediaValue = {
  /** A path in the public "website" bucket, or a path on this site starting with "/". */
  src: string;
  kind: "image" | "video";
  /** Still shown before a film plays. */
  poster?: string | null;
  width?: number | null;
  height?: number | null;
  alt?: Bi;
};

type FieldBase = { key: string; label: Bi; hint?: Bi };
export type TextField = FieldBase & { kind: "text"; max: number; lines?: number; required?: boolean };
export type MediaField = FieldBase & { kind: "media"; accept: "image" | "video" | "any"; required?: boolean };
export type LinkField = FieldBase & { kind: "link" };
export type ChoiceField = FieldBase & { kind: "choice"; options: ReadonlyArray<{ value: string; label: Bi }>; initial: string };
export type ItemField = TextField | MediaField | LinkField | ChoiceField;
export type ListField = FieldBase & { kind: "list"; item: Bi; fields: readonly ItemField[]; max: number; min?: number; fixed?: boolean };
export type Field = ItemField | ListField;

export type Doc = Record<string, unknown>;
export type ListItem = Record<string, unknown>;

const bi = (fa: string, en: string): Bi => ({ fa, en });
const text = (key: string, label: Bi, max: number, extra: Partial<TextField> = {}): TextField => ({ kind: "text", key, label, max, ...extra });

export const HUES = ["gold", "copper", "ruby", "lapis", "turquoise", "pistachio"] as const;
export type Hue = (typeof HUES)[number];
const hueField: ChoiceField = {
  kind: "choice",
  key: "hue",
  label: bi("رنگ بخش", "Section colour"),
  initial: "gold",
  options: [
    { value: "gold", label: bi("طلایی", "Gold") },
    { value: "copper", label: bi("مسی", "Copper") },
    { value: "ruby", label: bi("یاقوتی", "Ruby") },
    { value: "lapis", label: bi("لاجوردی", "Lapis") },
    { value: "turquoise", label: bi("فیروزه ای", "Turquoise") },
    { value: "pistachio", label: bi("پسته ای", "Pistachio") },
  ],
};

const kicker = text("kicker", bi("برچسب بالای عنوان", "Small label above the title"), 80);
const title = text("title", bi("عنوان", "Title"), 160);
const intro = text("intro", bi("متن کوتاه زیر عنوان", "Short text under the title"), 600, { lines: 3 });

// ---------------------------------------------------------------------------
// Built-in sections of the home page
// ---------------------------------------------------------------------------

export type AreaKey = "hero" | "about" | "services" | "journey" | "registration" | "news" | "gallery" | "faq" | "contact";

export type AreaSpec = { label: Bi; hint: Bi; fields: readonly Field[] };

export const AREAS: Record<AreaKey, AreaSpec> = {
  hero: {
    label: bi("سرآغاز صفحه (ساخت غرفه)", "Opening (booth build)"),
    hint: bi("عنوان اصلی، دکمه ها، متن هر مرحله ساخت و عددهای پایین.", "Main title, buttons, the words of each build step and the figures."),
    fields: [
      text("title", bi("عنوان اصلی", "Main title"), 160, { required: true }),
      text("subtitle", bi("جمله زیر عنوان", "Line under the title"), 400, { lines: 3 }),
      text("primary", bi("دکمه اصلی", "Main button"), 40),
      text("secondary", bi("دکمه دوم", "Second button"), 40),
      text("scrollHint", bi("راهنمای پایین رفتن", "Scroll hint"), 120),
      {
        kind: "list",
        key: "stages",
        label: bi("مرحله های ساخت غرفه", "Booth build steps"),
        hint: bi("تعداد مرحله ها با ساخت سه بعدی یکی است؛ فقط متن آن ها عوض می شود.", "The number of steps follows the 3D build; only their words change."),
        item: bi("مرحله", "Step"),
        fixed: true,
        max: 12,
        fields: [text("label", bi("نام کوتاه", "Short name"), 30), text("title", bi("عنوان", "Title"), 140), text("body", bi("متن", "Text"), 400, { lines: 3 })],
      },
      text("finaleKicker", bi("برچسب پایانی", "Closing label"), 80),
      text("finaleTitle", bi("عنوان پایانی", "Closing title"), 140),
      text("finaleBody", bi("متن پایانی", "Closing text"), 400, { lines: 3 }),
      {
        kind: "list",
        key: "metrics",
        label: bi("عددها", "Figures"),
        hint: bi("فقط عددی که منبع دارد.", "Only figures with a source."),
        item: bi("عدد", "Figure"),
        max: 6,
        fields: [text("value", bi("عدد", "Value"), 20), text("label", bi("توضیح", "Label"), 90)],
      },
    ],
  },
  about: {
    label: bi("درباره ما", "About"),
    hint: bi("معرفی شرکت و زمینه های کاری.", "The company and its fields."),
    fields: [
      kicker,
      title,
      text("body", bi("متن", "Text"), 1500, { lines: 5 }),
      { kind: "list", key: "proof", label: bi("زمینه ها", "Fields"), item: bi("زمینه", "Field"), max: 8, fields: [text("text", bi("نام", "Name"), 200)] },
    ],
  },
  services: {
    label: bi("خدمات", "Services"),
    hint: bi("زبانه های خدمات؛ ترتیب همین فهرست است.", "The service tabs, in this order."),
    fields: [
      kicker,
      title,
      { kind: "list", key: "items", label: bi("خدمت ها", "Services"), item: bi("خدمت", "Service"), min: 1, max: 8, fields: [text("title", bi("عنوان", "Title"), 120), text("body", bi("متن", "Text"), 600, { lines: 3 })] },
    ],
  },
  journey: {
    label: bi("مسیر مشارکت (گام ها)", "Exhibitor journey (steps)"),
    hint: bi("گام هایی که هر شرکت کننده طی می کند، به ترتیب.", "The steps every exhibitor takes, in order."),
    fields: [
      kicker,
      title,
      intro,
      {
        kind: "list",
        key: "steps",
        label: bi("گام ها", "Steps"),
        item: bi("گام", "Step"),
        min: 1,
        max: 12,
        fields: [text("kicker", bi("نام کوتاه", "Short name"), 40), text("title", bi("عنوان", "Title"), 140), text("body", bi("متن", "Text"), 500, { lines: 3 })],
      },
    ],
  },
  registration: {
    label: bi("ثبت نام", "Registration"),
    hint: bi("متن بخش ثبت نام. فرم ها و پرونده ها همان هستند.", "The words of the registration part. Forms and files stay as they are."),
    fields: [kicker, title, text("body", bi("متن", "Text"), 800, { lines: 4 })],
  },
  news: {
    label: bi("خبرها", "News"),
    hint: bi("عنوان بخش خبرها. خود خبرها در زبانه «خبرها» نوشته می شوند.", "The heading of the news part. The posts are written under News."),
    fields: [kicker, title],
  },
  gallery: {
    label: bi("گالری", "Gallery"),
    hint: bi("عکس های گالری صفحه اول، به ترتیب.", "The home page gallery pictures, in order."),
    fields: [
      kicker,
      title,
      {
        kind: "list",
        key: "items",
        label: bi("عکس ها", "Pictures"),
        item: bi("عکس", "Picture"),
        min: 1,
        max: 30,
        fields: [{ kind: "media", key: "media", label: bi("عکس", "Picture"), accept: "image", required: true }, text("caption", bi("زیرنویس", "Caption"), 120), text("alt", bi("شرح برای نابینایان", "Description for screen readers"), 200)],
      },
    ],
  },
  faq: {
    label: bi("پرسش های پرتکرار", "Common questions"),
    hint: bi("پرسش و پاسخ ها، به ترتیب.", "Questions and answers, in order."),
    fields: [
      kicker,
      title,
      intro,
      { kind: "list", key: "items", label: bi("پرسش ها", "Questions"), item: bi("پرسش", "Question"), min: 1, max: 24, fields: [text("q", bi("پرسش", "Question"), 200), text("a", bi("پاسخ", "Answer"), 1500, { lines: 4 })] },
    ],
  },
  contact: {
    label: bi("تماس", "Contact"),
    hint: bi("نشانی و شماره ها. کارت تماس و پی دی اف ها با این عوض نمی شوند.", "Address and numbers. The contact card and PDFs don't change with this."),
    fields: [
      kicker,
      title,
      text("address", bi("نشانی", "Address"), 300, { lines: 2 }),
      { kind: "list", key: "phones", label: bi("شماره ها", "Numbers"), item: bi("شماره", "Number"), min: 1, max: 4, fields: [text("number", bi("شماره", "Number"), 24)] },
    ],
  },
};

export const AREA_KEYS = Object.keys(AREAS) as AreaKey[];

export type SectionKey = "quick-actions" | "upcoming" | "held" | "about" | "partners" | "services" | "journey" | "registration" | "news" | "industry-news" | "blog" | "gallery" | "faq" | "contact";

/** The home page as it is built in the code, top to bottom (the opening comes first and the footer last, always). */
export const BUILT_IN_SECTIONS: ReadonlyArray<{ key: SectionKey; label: Bi; area?: AreaKey; anchor: string }> = [
  { key: "quick-actions", label: bi("دسترسی سریع", "Quick actions"), anchor: "quick-actions" },
  { key: "upcoming", label: bi("نمایشگاه های پیش رو", "Upcoming exhibitions"), anchor: "exhibitions" },
  { key: "held", label: bi("نمایشگاه های برگزار شده", "Exhibitions held"), anchor: "held" },
  { key: "about", label: AREAS.about.label, area: "about", anchor: "about" },
  { key: "partners", label: bi("همراهان", "Partners"), anchor: "partners" },
  { key: "services", label: AREAS.services.label, area: "services", anchor: "services" },
  { key: "journey", label: AREAS.journey.label, area: "journey", anchor: "journey" },
  { key: "registration", label: AREAS.registration.label, area: "registration", anchor: "registration" },
  { key: "news", label: AREAS.news.label, area: "news", anchor: "news" },
  { key: "industry-news", label: bi("اخبار مرتبط", "Industry news"), anchor: "industry-news" },
  { key: "blog", label: bi("مجله", "Magazine"), anchor: "blog" },
  { key: "gallery", label: AREAS.gallery.label, area: "gallery", anchor: "gallery" },
  { key: "faq", label: AREAS.faq.label, area: "faq", anchor: "faq" },
  { key: "contact", label: AREAS.contact.label, area: "contact", anchor: "contact" },
];

const SECTION_KEYS = new Set<string>(BUILT_IN_SECTIONS.map((s) => s.key));

// ---------------------------------------------------------------------------
// Sections colleagues add
// ---------------------------------------------------------------------------

export type BlockType = "text" | "media" | "gallery" | "timeline" | "stats" | "cta";

const buttonFields: ItemField[] = [text("buttonLabel", bi("نوشته دکمه", "Button text"), 40), { kind: "link", key: "buttonLink", label: bi("پیوند دکمه", "Button link"), hint: bi("نشانی کامل (https://…) یا صفحه ای از همین سایت (/fa/…).", "A full address (https://…) or a page of this site (/en/…).") }];

export const BLOCKS: Record<BlockType, AreaSpec & { icon: string }> = {
  text: {
    icon: "text",
    label: bi("متن و تصویر", "Text and picture"),
    hint: bi("یک عنوان، چند پاراگراف و در صورت نیاز یک عکس یا فیلم کنار آن.", "A title, a few paragraphs and, if wanted, a picture or film beside them."),
    fields: [
      kicker,
      text("title", bi("عنوان", "Title"), 160, { required: true }),
      text("body", bi("متن", "Text"), 5000, { lines: 8, hint: bi("خط خالی پاراگراف تازه می سازد. خط هایی که با - شروع شوند فهرست می شوند.", "An empty line starts a paragraph. Lines starting with - become a list.") }),
      { kind: "media", key: "media", label: bi("عکس یا فیلم", "Picture or film"), accept: "any" },
      { kind: "choice", key: "side", label: bi("جای عکس", "Picture side"), initial: "end", options: [{ value: "end", label: bi("کنار متن، آن سو", "Beside the text, far side") }, { value: "start", label: bi("کنار متن، این سو", "Beside the text, near side") }, { value: "below", label: bi("زیر متن، پهن", "Under the text, wide") }] },
      ...buttonFields,
      hueField,
    ],
  },
  media: {
    icon: "film",
    label: bi("فیلم یا عکس بزرگ", "Film or large picture"),
    hint: bi("یک فیلم یا عکس به پهنای صفحه با عنوان و توضیح.", "One film or picture across the page, with a title and a note."),
    fields: [kicker, title, text("body", bi("توضیح", "Note"), 800, { lines: 3 }), { kind: "media", key: "media", label: bi("فیلم یا عکس", "Film or picture"), accept: "any", required: true }, text("caption", bi("زیرنویس", "Caption"), 200), hueField],
  },
  gallery: {
    icon: "images",
    label: bi("گالری عکس", "Photo gallery"),
    hint: bi("چند عکس کنار هم که با کلیک بزرگ می شوند.", "Several pictures that open large when clicked."),
    fields: [
      kicker,
      title,
      {
        kind: "list",
        key: "items",
        label: bi("عکس ها", "Pictures"),
        item: bi("عکس", "Picture"),
        min: 1,
        max: 40,
        fields: [{ kind: "media", key: "media", label: bi("عکس", "Picture"), accept: "image", required: true }, text("caption", bi("زیرنویس", "Caption"), 160)],
      },
      hueField,
    ],
  },
  timeline: {
    icon: "timeline",
    label: bi("خط زمانی", "Timeline"),
    hint: bi("رویدادها به ترتیب زمان: تاریخچه، برنامه روزهای نمایشگاه یا مراحل یک پروژه.", "Events in order of time: history, the show-day programme or the stages of a project."),
    fields: [
      kicker,
      text("title", bi("عنوان", "Title"), 160, { required: true }),
      intro,
      {
        kind: "list",
        key: "items",
        label: bi("رویدادها", "Events"),
        item: bi("رویداد", "Event"),
        min: 1,
        max: 40,
        fields: [text("date", bi("زمان", "When"), 60, { hint: bi("مثلا «مهر ۱۴۰۵» یا «روز اول، ساعت ۱۰»", "E.g. \"October 2026\" or \"Day one, 10:00\"") }), text("title", bi("عنوان", "Title"), 160), text("body", bi("متن", "Text"), 800, { lines: 3 }), { kind: "media", key: "media", label: bi("عکس (اختیاری)", "Picture (optional)"), accept: "image" }],
      },
      hueField,
    ],
  },
  stats: {
    icon: "stats",
    label: bi("عددها", "Figures"),
    hint: bi("چند عدد مهم با توضیح؛ فقط عددی که منبع دارد.", "A few key figures with a label; only figures with a source."),
    fields: [kicker, title, { kind: "list", key: "items", label: bi("عددها", "Figures"), item: bi("عدد", "Figure"), min: 1, max: 8, fields: [text("value", bi("عدد", "Value"), 24), text("label", bi("توضیح", "Label"), 120)] }, hueField],
  },
  cta: {
    icon: "megaphone",
    label: bi("دعوت به اقدام", "Call to action"),
    hint: bi("یک پیام کوتاه با یک یا دو دکمه، مثلا برای ثبت نام.", "A short message with one or two buttons, e.g. to register."),
    fields: [
      text("title", bi("عنوان", "Title"), 160, { required: true }),
      text("body", bi("متن", "Text"), 600, { lines: 3 }),
      ...buttonFields,
      text("secondLabel", bi("نوشته دکمه دوم", "Second button text"), 40),
      { kind: "link", key: "secondLink", label: bi("پیوند دکمه دوم", "Second button link") },
      hueField,
    ],
  },
};

export const BLOCK_TYPES = Object.keys(BLOCKS) as BlockType[];

// ---------------------------------------------------------------------------
// Keys and layout
// ---------------------------------------------------------------------------

export const LAYOUT_KEY = "layout";
export const areaKey = (area: AreaKey) => `area.${area}`;
export const blockKey = (id: string) => `block.${id}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function parseKey(key: string): { kind: "layout" } | { kind: "area"; area: AreaKey } | { kind: "block"; id: string } | null {
  if (key === LAYOUT_KEY) return { kind: "layout" };
  if (key.startsWith("area.")) {
    const area = key.slice(5);
    return Object.hasOwn(AREAS, area) ? { kind: "area", area: area as AreaKey } : null;
  }
  if (key.startsWith("block.")) {
    const id = key.slice(6);
    return UUID.test(id) ? { kind: "block", id } : null;
  }
  return null;
}

/** What the layout lists: a built-in section, or "block:<id>" for an added one. */
export type LayoutEntry = string;
export type Layout = { order: LayoutEntry[]; hidden: LayoutEntry[] };

export const DEFAULT_LAYOUT: Layout = { order: BUILT_IN_SECTIONS.map((s) => s.key), hidden: [] };
export const blockEntry = (id: string) => `block:${id}`;
export const entryBlockId = (entry: string) => (entry.startsWith("block:") && UUID.test(entry.slice(6)) ? entry.slice(6) : null);

/**
 * A layout that can be trusted: known sections once each, added sections only
 * when they exist, and built-in sections the saved copy doesn't know yet put
 * back after the section they follow in the code.
 */
export function normalizeLayout(raw: unknown, blockIds: Iterable<string> = []): Layout {
  const blocks = new Set(blockIds);
  const source = raw && typeof raw === "object" ? (raw as Partial<Layout>) : {};
  const seen = new Set<string>();
  const order: string[] = [];
  for (const entry of Array.isArray(source.order) ? source.order : []) {
    if (typeof entry !== "string" || seen.has(entry)) continue;
    const id = entryBlockId(entry);
    if (SECTION_KEYS.has(entry) || (id && blocks.has(id))) {
      seen.add(entry);
      order.push(entry);
    }
  }
  BUILT_IN_SECTIONS.forEach((s, i) => {
    if (seen.has(s.key)) return;
    const before = BUILT_IN_SECTIONS.slice(0, i).reverse().find((p) => seen.has(p.key));
    const after = before ? null : BUILT_IN_SECTIONS.slice(i + 1).find((p) => seen.has(p.key));
    order.splice(before ? order.indexOf(before.key) + 1 : after ? order.indexOf(after.key) : order.length, 0, s.key);
    seen.add(s.key);
  });
  const hidden = (Array.isArray(source.hidden) ? source.hidden : []).filter((e): e is string => typeof e === "string" && seen.has(e));
  return { order, hidden: [...new Set(hidden)] };
}

/** Moves one entry up (-1) or down (+1); returns the same layout when it can't move. */
export function moveEntry(layout: Layout, entry: string, step: -1 | 1): Layout {
  const i = layout.order.indexOf(entry);
  const j = i + step;
  if (i < 0 || j < 0 || j >= layout.order.length) return layout;
  const order = [...layout.order];
  [order[i], order[j]] = [order[j], order[i]];
  return { ...layout, order };
}

/** Puts an entry at a new place (drag and drop). */
export function placeEntry(layout: Layout, entry: string, index: number): Layout {
  const rest = layout.order.filter((e) => e !== entry);
  if (rest.length === layout.order.length) return layout;
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, entry);
  return { ...layout, order: rest };
}

export function setHidden(layout: Layout, entry: string, hidden: boolean): Layout {
  const rest = layout.hidden.filter((e) => e !== entry);
  return { ...layout, hidden: hidden ? [...rest, entry] : rest };
}

// ---------------------------------------------------------------------------
// Cleaning what is saved
// ---------------------------------------------------------------------------

const SAFE_PATH = /^[\w.-]+(?:\/[\w.-]+)*$/;
const SITE_PATH = /^\/[\w\-./%]*$/;
/** Pictures and films uploaded from the portal come through the site's own address. */
export const MEDIA_PREFIX = "/media/website/";

/** The address a visitor's browser loads for a media value, or null when it is not safe. */
export function mediaUrl(src: string | null | undefined): string | null {
  if (!src || src.includes("..")) return null;
  if (src.startsWith("/")) return SITE_PATH.test(src) && !src.startsWith("//") ? src : null;
  return SAFE_PATH.test(src) ? `${MEDIA_PREFIX}${src}` : null;
}

/** Links a button may have: this site, the web, mail or a phone number. */
export function safeLink(value: unknown): string {
  if (typeof value !== "string") return "";
  const v = value.trim();
  if (!v || v.length > 500) return "";
  if (/^\/(?!\/)[^\s]*$/.test(v) || /^#[\w-]+$/.test(v)) return v;
  if (/^https?:\/\/[^\s/$.?#][^\s]*$/i.test(v)) return v;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(v) || /^tel:\+?[\d\s-]{5,20}$/i.test(v)) return v;
  return "";
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").slice(0, max) : "");

function cleanBi(v: unknown, max: number): Bi {
  const o = v && typeof v === "object" ? (v as Partial<Bi>) : typeof v === "string" ? { fa: v, en: "" } : {};
  return { fa: str(o.fa, max), en: str(o.en, max) };
}

export function cleanMedia(v: unknown, accept: MediaField["accept"] = "any"): MediaValue | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Partial<MediaValue>;
  if (typeof m.src !== "string" || !mediaUrl(m.src)) return null;
  const kind = m.kind === "video" ? "video" : "image";
  if (accept !== "any" && accept !== kind) return null;
  const size = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n > 0 && n < 20000 ? Math.round(n) : null);
  return {
    src: m.src,
    kind,
    poster: typeof m.poster === "string" && mediaUrl(m.poster) ? m.poster : null,
    width: size(m.width),
    height: size(m.height),
    alt: cleanBi(m.alt, 200),
  };
}

function cleanValue(field: ItemField, v: unknown): unknown {
  switch (field.kind) {
    case "text":
      return cleanBi(v, field.max);
    case "media":
      return cleanMedia(v, field.accept);
    case "link":
      return safeLink(v);
    case "choice":
      return field.options.some((o) => o.value === v) ? v : field.initial;
  }
}

/** Keeps only what the fields allow, at the lengths they allow. */
export function cleanDoc(fields: readonly Field[], raw: unknown): Doc {
  const src = raw && typeof raw === "object" ? (raw as Doc) : {};
  const out: Doc = {};
  for (const f of fields) {
    if (!(f.key in src)) continue;
    if (f.kind === "list") {
      const items = Array.isArray(src[f.key]) ? (src[f.key] as unknown[]) : [];
      out[f.key] = items.slice(0, f.max).map((item) => {
        const o = item && typeof item === "object" ? (item as ListItem) : {};
        const clean: ListItem = {};
        for (const sub of f.fields) clean[sub.key] = cleanValue(sub, o[sub.key]);
        return clean;
      });
    } else out[f.key] = cleanValue(f, src[f.key]);
  }
  return out;
}

/** An empty value of a field, for a new list item or a new section. */
export function emptyValue(field: ItemField): unknown {
  if (field.kind === "text") return { fa: "", en: "" };
  if (field.kind === "choice") return field.initial;
  if (field.kind === "link") return "";
  return null;
}

export function emptyItem(list: ListField): ListItem {
  return Object.fromEntries(list.fields.map((f) => [f.key, emptyValue(f)]));
}

export function emptyBlock(type: BlockType): Doc {
  const doc: Doc = { type };
  for (const f of BLOCKS[type].fields) doc[f.key] = f.kind === "list" ? [emptyItem(f)] : emptyValue(f);
  return doc;
}

export function blockType(doc: unknown): BlockType | null {
  const t = doc && typeof doc === "object" ? (doc as Doc).type : null;
  return typeof t === "string" && Object.hasOwn(BLOCKS, t) ? (t as BlockType) : null;
}

export function cleanBlock(raw: unknown): Doc | null {
  const type = blockType(raw);
  return type ? { type, ...cleanDoc(BLOCKS[type].fields, raw) } : null;
}

// ---------------------------------------------------------------------------
// Checks before publishing
// ---------------------------------------------------------------------------

export type Gap = { field: Bi; item?: number; missing: Lang | "both" | "media" };

/**
 * What is missing: a required text or picture, and texts written in one
 * language only (Persian and English must say the same things).
 */
export function gaps(fields: readonly Field[], doc: Doc): Gap[] {
  const out: Gap[] = [];
  const check = (f: ItemField, v: unknown, item?: number) => {
    if (f.kind === "text") {
      const b = cleanBi(v, f.max);
      const fa = b.fa.trim() !== "";
      const en = b.en.trim() !== "";
      if (!fa && !en) {
        if (f.required) out.push({ field: f.label, item, missing: "both" });
      } else if (fa !== en) out.push({ field: f.label, item, missing: fa ? "en" : "fa" });
    } else if (f.kind === "media" && f.required && !cleanMedia(v, f.accept)) out.push({ field: f.label, item, missing: "media" });
  };
  for (const f of fields) {
    if (f.kind === "list") ((doc[f.key] as ListItem[] | undefined) ?? []).forEach((item, i) => f.fields.forEach((sub) => check(sub, item?.[sub.key], i)));
    else check(f, doc[f.key]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// From the code's texts to a document, and back
// ---------------------------------------------------------------------------

/** The texts written in the code, in both languages. */
export type BaseContent = { fa: SiteContent; en: SiteContent; journey: readonly JourneyStep[]; faq: readonly FaqItem[] };

/** Headings of built-in sections that are written in the components, not in aratta-content. */
export const HEADINGS = {
  journey: { kicker: bi("مسیر مشارکت", "Exhibitor journey"), title: bi("از اولین تماس تا آخرین روز نمایشگاه", "From first call to the last show day"), intro: bi("شش قدم روشن که هر مشارکت‌کننده با تیم اَرَتَ طی می‌کند. در هر مرحله یک نفر از تیم پیگیر کار شماست.", "Six clear steps every exhibitor takes with the Aratta team, with one person following up at each stage.") },
  news: { kicker: bi("تازه‌های اَرَتَ", "Latest from Aratta"), title: bi("خبرها و اطلاعیه‌ها", "News and notices") },
  faq: { kicker: bi("پرسش‌های پرتکرار", "Common questions"), title: bi("پیش از تماس بدانید", "Before you call"), intro: bi("پاسخ کوتاه به سوال‌هایی که بیشتر از دفتر اَرَتَ پرسیده می‌شود.", "Short answers to the questions the Aratta office hears most.") },
} as const;

const pair = (fa: string | undefined, en: string | undefined): Bi => ({ fa: fa ?? "", en: en ?? "" });
const zip = <A, B>(a: readonly A[], b: readonly B[]) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]] as const);

/** The document an area starts from: what the website shows today without any change. */
export function areaDefaults(area: AreaKey, base: BaseContent): Doc {
  const { fa, en } = base;
  switch (area) {
    case "hero":
      return {
        title: pair(fa.hero.title, en.hero.title),
        subtitle: pair(fa.hero.subtitle, en.hero.subtitle),
        primary: pair(fa.hero.primary, en.hero.primary),
        secondary: pair(fa.hero.secondary, en.hero.secondary),
        scrollHint: pair(fa.hero.scrollHint, en.hero.scrollHint),
        stages: zip(fa.hero.stages, en.hero.stages).map(([a, b]) => ({ label: pair(a?.label, b?.label), title: pair(a?.title, b?.title), body: pair(a?.body, b?.body) })),
        finaleKicker: pair(fa.hero.finale.kicker, en.hero.finale.kicker),
        finaleTitle: pair(fa.hero.finale.title, en.hero.finale.title),
        finaleBody: pair(fa.hero.finale.body, en.hero.finale.body),
        metrics: zip(fa.hero.metrics, en.hero.metrics).map(([a, b]) => ({ value: pair(a?.value, b?.value), label: pair(a?.label, b?.label) })),
      };
    case "about":
      return { kicker: pair(fa.about.kicker, en.about.kicker), title: pair(fa.about.title, en.about.title), body: pair(fa.about.body, en.about.body), proof: zip(fa.about.proof, en.about.proof).map(([a, b]) => ({ text: pair(a, b) })) };
    case "services":
      return { kicker: pair(fa.services.kicker, en.services.kicker), title: pair(fa.services.title, en.services.title), items: zip(fa.services.items, en.services.items).map(([a, b]) => ({ title: pair(a?.title, b?.title), body: pair(a?.body, b?.body) })) };
    case "journey":
      return { ...HEADINGS.journey, steps: base.journey.map((s) => ({ kicker: { ...s.kicker }, title: { ...s.title }, body: { ...s.body } })) };
    case "registration":
      return { kicker: pair(fa.registration.kicker, en.registration.kicker), title: pair(fa.registration.title, en.registration.title), body: pair(fa.registration.body, en.registration.body) };
    case "news":
      return { ...HEADINGS.news };
    case "gallery":
      return {
        kicker: pair(fa.gallery.kicker, en.gallery.kicker),
        title: pair(fa.gallery.title, en.gallery.title),
        items: zip(fa.gallery.items, en.gallery.items).map(([a, b]) => ({ media: { src: a?.src ?? b?.src ?? "", kind: "image", poster: null, width: null, height: null, alt: pair(a?.alt, b?.alt) }, caption: pair(a?.caption, b?.caption), alt: pair(a?.alt, b?.alt) })),
      };
    case "faq":
      return { ...HEADINGS.faq, items: base.faq.map((f) => ({ q: { ...f.q }, a: { ...f.a } })) };
    case "contact":
      return { kicker: pair(fa.contact.kicker, en.contact.kicker), title: pair(fa.contact.title, en.contact.title), address: pair(fa.contact.address, en.contact.address), phones: zip(fa.contact.phones, en.contact.phones).map(([a, b]) => ({ number: pair(a, b) })) };
  }
}

/** One language of a bilingual value, the other language when this one is empty, or the fallback. */
export function pick(v: unknown, lang: Lang, fallback = ""): string {
  if (!v || typeof v !== "object") return fallback;
  const b = v as Partial<Bi>;
  const own = typeof b[lang] === "string" ? b[lang]!.trim() : "";
  if (own) return own;
  const other = typeof b[lang === "fa" ? "en" : "fa"] === "string" ? b[lang === "fa" ? "en" : "fa"]!.trim() : "";
  return other || fallback;
}

type Items = ListItem[] | undefined;
const listOf = (doc: Doc, key: string): Items => (Array.isArray(doc[key]) ? (doc[key] as ListItem[]) : undefined);

/** Texts of the home page after colleagues' changes, for one language. */
export type HomeGuides = {
  journey: { kicker: string; title: string; intro: string; steps: Array<{ kicker: string; title: string; body: string }> };
  faq: { kicker: string; title: string; intro: string; items: Array<{ q: string; a: string }> };
  news: { kicker: string; title: string };
};

/** The code's SiteContent with the published changes laid over it. */
export function applyAreas(content: SiteContent, areas: Partial<Record<AreaKey, Doc>>): SiteContent {
  const lang = content.lang as Lang;
  const p = (v: unknown, fallback: string) => pick(v, lang, fallback);
  let next = content;
  const hero = areas.hero && cleanDoc(AREAS.hero.fields, areas.hero);
  if (hero) {
    const stages = listOf(hero, "stages");
    const metrics = listOf(hero, "metrics");
    next = {
      ...next,
      hero: {
        ...next.hero,
        title: p(hero.title, next.hero.title),
        subtitle: p(hero.subtitle, next.hero.subtitle),
        primary: p(hero.primary, next.hero.primary),
        secondary: p(hero.secondary, next.hero.secondary),
        scrollHint: p(hero.scrollHint, next.hero.scrollHint),
        // The 3D build has its own number of steps: only their words change.
        stages: next.hero.stages.map((s, i) => ({ label: p(stages?.[i]?.label, s.label), title: p(stages?.[i]?.title, s.title), body: p(stages?.[i]?.body, s.body) })),
        finale: { kicker: p(hero.finaleKicker, next.hero.finale.kicker), title: p(hero.finaleTitle, next.hero.finale.title), body: p(hero.finaleBody, next.hero.finale.body) },
        metrics: metrics ? metrics.map((m) => ({ value: p(m.value, ""), label: p(m.label, "") })).filter((m) => m.value && m.label) : next.hero.metrics,
      },
    };
  }
  const about = areas.about && cleanDoc(AREAS.about.fields, areas.about);
  if (about) {
    const proof = listOf(about, "proof");
    next = { ...next, about: { ...next.about, kicker: p(about.kicker, next.about.kicker), title: p(about.title, next.about.title), body: p(about.body, next.about.body), proof: proof ? proof.map((x) => p(x.text, "")).filter(Boolean) : next.about.proof } };
  }
  const services = areas.services && cleanDoc(AREAS.services.fields, areas.services);
  if (services) {
    const items = listOf(services, "items")?.map((x) => ({ title: p(x.title, ""), body: p(x.body, "") })).filter((x) => x.title);
    next = { ...next, services: { ...next.services, kicker: p(services.kicker, next.services.kicker), title: p(services.title, next.services.title), items: items?.length ? items : next.services.items } };
  }
  const reg = areas.registration && cleanDoc(AREAS.registration.fields, areas.registration);
  if (reg) next = { ...next, registration: { ...next.registration, kicker: p(reg.kicker, next.registration.kicker), title: p(reg.title, next.registration.title), body: p(reg.body, next.registration.body) } };
  const gallery = areas.gallery && cleanDoc(AREAS.gallery.fields, areas.gallery);
  if (gallery) {
    const items = listOf(gallery, "items")
      ?.map((x) => {
        const media = x.media as MediaValue | null;
        const src = mediaUrl(media?.src);
        return src ? { src, alt: p(x.alt, p(media?.alt, p(x.caption, ""))), caption: p(x.caption, "") } : null;
      })
      .filter((x): x is { src: string; alt: string; caption: string } => x !== null);
    next = { ...next, gallery: { ...next.gallery, kicker: p(gallery.kicker, next.gallery.kicker), title: p(gallery.title, next.gallery.title), items: items?.length ? items : next.gallery.items } };
  }
  const contact = areas.contact && cleanDoc(AREAS.contact.fields, areas.contact);
  if (contact) {
    const phones = listOf(contact, "phones")?.map((x) => p(x.number, "")).filter(Boolean);
    next = { ...next, contact: { ...next.contact, kicker: p(contact.kicker, next.contact.kicker), title: p(contact.title, next.contact.title), address: p(contact.address, next.contact.address), phones: phones?.length ? phones : next.contact.phones } };
  }
  return next;
}

/** Journey, questions and news headings for one language, with changes laid over the code's. */
export function homeGuides(lang: Lang, base: Pick<BaseContent, "journey" | "faq">, areas: Partial<Record<AreaKey, Doc>>): HomeGuides {
  const p = (v: unknown, fallback: unknown) => pick(v, lang, pick(fallback, lang));
  const j = areas.journey ? cleanDoc(AREAS.journey.fields, areas.journey) : {};
  const f = areas.faq ? cleanDoc(AREAS.faq.fields, areas.faq) : {};
  const n = areas.news ? cleanDoc(AREAS.news.fields, areas.news) : {};
  const steps = listOf(j, "steps")?.map((s) => ({ kicker: p(s.kicker, null), title: p(s.title, null), body: p(s.body, null) })).filter((s) => s.title);
  const items = listOf(f, "items")?.map((x) => ({ q: p(x.q, null), a: p(x.a, null) })).filter((x) => x.q && x.a);
  return {
    journey: {
      kicker: p(j.kicker, HEADINGS.journey.kicker),
      title: p(j.title, HEADINGS.journey.title),
      intro: p(j.intro, HEADINGS.journey.intro),
      steps: steps?.length ? steps : base.journey.map((s) => ({ kicker: s.kicker[lang], title: s.title[lang], body: s.body[lang] })),
    },
    faq: {
      kicker: p(f.kicker, HEADINGS.faq.kicker),
      title: p(f.title, HEADINGS.faq.title),
      intro: p(f.intro, HEADINGS.faq.intro),
      items: items?.length ? items : base.faq.map((x) => ({ q: x.q[lang], a: x.a[lang] })),
    },
    news: { kicker: p(n.kicker, HEADINGS.news.kicker), title: p(n.title, HEADINGS.news.title) },
  };
}

// ---------------------------------------------------------------------------
// Added sections, ready to show
// ---------------------------------------------------------------------------

export type ShownMedia = { kind: "image" | "video"; src: string; poster: string | null; alt: string; width: number | null; height: number | null };

export type ShownBlock = {
  id: string;
  type: BlockType;
  hue: Hue;
  kicker: string;
  title: string;
  /** Paragraphs; one whose lines all start with "- " is a list. */
  body: string[];
  media: ShownMedia | null;
  side: "start" | "end" | "below";
  caption: string;
  buttons: Array<{ label: string; href: string }>;
  items: Array<{ title: string; body: string; date: string; value: string; label: string; caption: string; media: ShownMedia | null }>;
};

export function shownMedia(v: unknown, lang: Lang, fallbackAlt = ""): ShownMedia | null {
  const m = cleanMedia(v);
  const src = m && mediaUrl(m.src);
  if (!m || !src) return null;
  return { kind: m.kind, src, poster: mediaUrl(m.poster) ?? null, alt: pick(m.alt, lang, fallbackAlt), width: m.width ?? null, height: m.height ?? null };
}

const paragraphsOf = (v: string) =>
  v
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean);

export function showBlock(id: string, raw: unknown, lang: Lang): ShownBlock | null {
  const doc = cleanBlock(raw);
  if (!doc) return null;
  const type = doc.type as BlockType;
  const p = (v: unknown) => pick(v, lang);
  const title = p(doc.title);
  const buttons = [
    { label: p(doc.buttonLabel), href: safeLink(doc.buttonLink) },
    { label: p(doc.secondLabel), href: safeLink(doc.secondLink) },
  ].filter((b) => b.label && b.href);
  const items = (listOf(doc, "items") ?? [])
    .map((x) => ({ title: p(x.title), body: p(x.body), date: p(x.date), value: p(x.value), label: p(x.label), caption: p(x.caption), media: shownMedia(x.media, lang, p(x.caption) || p(x.title)) }))
    .filter((x) => x.title || x.body || x.value || x.media);
  const media = shownMedia(doc.media, lang, title);
  const shown: ShownBlock = {
    id,
    type,
    hue: (HUES as readonly string[]).includes(doc.hue as string) ? (doc.hue as Hue) : "gold",
    kicker: p(doc.kicker),
    title,
    body: paragraphsOf(p(doc.body)),
    media,
    side: doc.side === "start" || doc.side === "below" ? doc.side : "end",
    caption: p(doc.caption),
    buttons,
    items,
  };
  // A section with nothing to show stays off the page.
  const empty = !title && !shown.body.length && !media && !items.length;
  if (empty || (type === "media" && !media) || ((type === "gallery" || type === "timeline" || type === "stats") && !items.length)) return null;
  return shown;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

/** A row as the public view gives it, or as the portal holds it. */
export type ContentRow = { key: string; published?: unknown; draft?: unknown };

export type LiveSite = {
  layout: Layout;
  areas: Partial<Record<AreaKey, Doc>>;
  blocks: Record<string, Doc>;
};

export const EMPTY_SITE: LiveSite = { layout: DEFAULT_LAYOUT, areas: {}, blocks: {} };

/**
 * What the website shows from the rows: the published copies, or, for a
 * colleague's preview, each draft where there is one.
 */
export function siteFromRows(rows: readonly ContentRow[], use: "published" | "draft" = "published"): LiveSite {
  const areas: LiveSite["areas"] = {};
  const blocks: LiveSite["blocks"] = {};
  let layout: unknown = null;
  for (const row of rows) {
    const value = use === "draft" && row.draft != null ? row.draft : row.published;
    if (value == null) continue;
    const key = parseKey(row.key);
    if (!key) continue;
    if (key.kind === "layout") layout = value;
    else if (key.kind === "area") areas[key.area] = cleanDoc(AREAS[key.area].fields, value);
    else {
      const block = cleanBlock(value);
      if (block) blocks[key.id] = block;
    }
  }
  return { layout: normalizeLayout(layout, Object.keys(blocks)), areas, blocks };
}

/** The sections a visitor sees, in order: built-in keys and added blocks ready to show. */
export function visibleSections(site: LiveSite, lang: Lang): Array<{ kind: "built-in"; key: SectionKey } | { kind: "block"; block: ShownBlock }> {
  const hidden = new Set(site.layout.hidden);
  const out: Array<{ kind: "built-in"; key: SectionKey } | { kind: "block"; block: ShownBlock }> = [];
  for (const entry of site.layout.order) {
    if (hidden.has(entry)) continue;
    const id = entryBlockId(entry);
    if (id) {
      const block = site.blocks[id] && showBlock(id, site.blocks[id], lang);
      if (block) out.push({ kind: "block", block });
    } else if (SECTION_KEYS.has(entry)) out.push({ kind: "built-in", key: entry as SectionKey });
  }
  return out;
}

/** Media paths a document uses, to warn before a file in the library is deleted. */
export function mediaPaths(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => mediaPaths(v, out));
  else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.src === "string" && (o.kind === "image" || o.kind === "video")) {
      out.add(o.src);
      if (typeof o.poster === "string") out.add(o.poster);
    }
    for (const v of Object.values(o)) if (v && typeof v === "object") mediaPaths(v, out);
  }
  return out;
}

/** Same content, whatever the key order: to tell a real change from a save of the same thing. */
export function sameDoc(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown => (Array.isArray(v) ? v.map(norm) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as object).sort(([x], [y]) => x.localeCompare(y)).map(([k, x]) => [k, norm(x)])) : v);
  return JSON.stringify(norm(a ?? null)) === JSON.stringify(norm(b ?? null));
}

/**
 * JSON that is safe inside a <script> tag: editors write the address and
 * numbers it carries, so no "<" may close the tag early.
 */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
