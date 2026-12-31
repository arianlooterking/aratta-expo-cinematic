// News on the public website: pure helpers shared by the pages and the tests.
//
// Two sources: posts staff publish from the portal (the website_news view),
// and the official posts kept in src/data/official-posts.ts. The portal wins
// when both have the same slug.
import { toFilms, type FilmName, type SiteFilm } from "../data/films.ts";
import type { CalendarLang } from "./public-calendar.ts";

/** A row of the public.website_news view. */
export type WebsiteNewsRow = {
  slug: string | null;
  kind: string | null;
  title_fa: string | null;
  title_en: string | null;
  summary_fa: string | null;
  summary_en: string | null;
  body_fa: string | null;
  body_en: string | null;
  image_path: string | null;
  pinned: boolean | null;
  published_at: string | null;
  updated_at?: string | null;
};

type PerLang = { fa: string; en: string };

/** A photo of a post that ships with the site; `credit` when it is not Aratta's own. */
export type SitePhotoSource = {
  src: string;
  width: number;
  height: number;
  alt_fa: string;
  alt_en: string;
  credit?: PerLang & { href: string };
};

/** A post written in the code, in the same shape plus a picture that ships with the site. */
export type SitePostSource = Omit<WebsiteNewsRow, "image_path" | "slug" | "title_fa" | "published_at"> & {
  slug: string;
  title_fa: string;
  published_at: string;
  image: string;
  /** Last day (ISO) the post stays on top. */
  pinned_until?: string;
  /** Key of the exhibition this post is about, to link to its request form. */
  exhibition?: string;
  /** Key of the held edition this post reports on (past-editions.ts). */
  edition?: string;
  /** Day (ISO) the reported event took place; shown and sorted by instead of the day it was published here. */
  event_on?: string;
  photos?: SitePhotoSource[];
  /** Aratta's own films (films.ts), the one the post is about first. */
  films?: readonly FilmName[];
  /** Where the facts come from: press pages, or paths on this site without the language. */
  sources?: Array<PerLang & { href: string }>;
};

export type SitePhoto = { src: string; width: number; height: number; alt: string; credit?: { text: string; href: string } };

export type SitePost = {
  slug: string;
  kind: "news" | "notice";
  title: string;
  summary: string;
  /** Paragraphs; a paragraph of lines starting with "- " is a list. */
  body: string[];
  image: string;
  pinned: boolean;
  publishedAt: string;
  updatedAt: string;
  /** The date readers see: the day of the event, or else of publication. */
  date: string;
  exhibition?: string;
  edition?: string;
  photos?: SitePhoto[];
  films?: SiteFilm[];
  sources?: Array<{ label: string; href: string }>;
  /** The text is Persian on the English page, because no translation was written. */
  untranslated: boolean;
};

export const NEWS_FALLBACK_IMAGE = "/official-archive/kimex-2025-web-scaled.jpg";
/** Pictures of portal posts come through the site's own address (a rewrite to storage). */
export const NEWS_MEDIA_PREFIX = "/media/website/";

export function paragraphs(text: string | null | undefined) {
  return (text ?? "")
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** The lines of a paragraph that is a list, or null when it is plain text. */
export function listItems(paragraph: string) {
  const lines = paragraph.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.length && lines.every((l) => /^[-•]\s+/.test(l)) ? lines.map((l) => l.replace(/^[-•]\s+/, "")) : null;
}

function safeImagePath(path: string | null) {
  // Only plain file paths inside the bucket, never a full address.
  if (!path || !/^[\w.-]+(?:\/[\w.-]+)*$/.test(path) || path.includes("..")) return null;
  return `${NEWS_MEDIA_PREFIX}${path}`;
}

function toPost(row: WebsiteNewsRow, lang: CalendarLang, image: string, extra?: Partial<SitePost>): SitePost | null {
  if (!row.slug || !row.title_fa || !row.published_at) return null;
  const en = lang === "en";
  const body = paragraphs(en ? row.body_en || row.body_fa : row.body_fa);
  return {
    slug: row.slug,
    kind: row.kind === "notice" ? "notice" : "news",
    title: (en ? row.title_en || row.title_fa : row.title_fa).trim(),
    summary: ((en ? row.summary_en || (row.title_en ? "" : row.summary_fa) : row.summary_fa) || body[0] || "").trim(),
    body,
    image,
    pinned: Boolean(row.pinned),
    publishedAt: row.published_at,
    updatedAt: row.updated_at ?? row.published_at,
    date: row.published_at,
    untranslated: en && (!row.title_en || (!row.body_en && Boolean(row.body_fa))),
    ...extra,
  };
}

export function fromNewsRows(rows: readonly WebsiteNewsRow[], lang: CalendarLang) {
  return rows.map((r) => toPost(r, lang, safeImagePath(r.image_path) ?? NEWS_FALLBACK_IMAGE)).filter((p): p is SitePost => p !== null);
}

export function fromOfficialPosts(posts: readonly SitePostSource[], lang: CalendarLang, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return posts
    .map((p) =>
      toPost({ ...p, image_path: null }, lang, p.image, {
        pinned: Boolean(p.pinned) && (!p.pinned_until || today <= p.pinned_until),
        date: p.event_on ? `${p.event_on}T08:00:00Z` : p.published_at,
        exhibition: p.exhibition,
        edition: p.edition,
        films: p.films && toFilms(p.films, lang),
        photos: p.photos?.map(({ src, width, height, credit, ...alt }) => ({
          src,
          width,
          height,
          alt: alt[`alt_${lang}`],
          credit: credit && { text: credit[lang], href: credit.href },
        })),
        sources: p.sources?.map((s) => ({ label: s[lang], href: s.href.startsWith("/archive/") ? `/${lang}${s.href}` : s.href })),
      }),
    )
    .filter((p): p is SitePost => p !== null);
}

/** Pinned first, then newest; one post per slug, the portal's version first. */
export function mergePosts(portal: readonly SitePost[], official: readonly SitePost[]) {
  const seen = new Set(portal.map((p) => p.slug));
  // An edited official post keeps its exhibition, photos and date, and its picture unless it got its own.
  const edited = portal.map((p) => {
    const source = official.find((o) => o.slug === p.slug);
    if (!source) return p;
    const { date, exhibition, edition, photos, films, sources } = source;
    return { ...p, image: p.image === NEWS_FALLBACK_IMAGE ? source.image : p.image, date, exhibition, edition, photos, films, sources };
  });
  return [...edited, ...official.filter((p) => !seen.has(p.slug))].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date),
  );
}

export function postDate(lang: CalendarLang, iso: string) {
  return new Intl.DateTimeFormat(lang === "fa" ? "fa-IR-u-ca-persian" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tehran" }).format(new Date(iso));
}

/** A web address for a new post: Latin letters and digits, or a dated fallback for Persian titles. */
export function postSlug(titleEn: string, now = new Date(), taken: ReadonlySet<string> = new Set()) {
  const latin = titleEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  const base = latin.length >= 3 ? latin : `news-${now.toISOString().slice(0, 10)}`;
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
