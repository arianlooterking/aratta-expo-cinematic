/**
 * Spaces on the hall map that nobody pays for: our own rooms (the organiser's office, the
 * reception desk, the store room) and stands given free of charge to a charity, a public
 * body or a guest. Such a booth is closed for sale (status "blocked") and its `zone` says
 * what it is for, as "office" or "ngo: name". Pure, so the map, the lists, the assistant
 * and the tests share one set of rules.
 */
import type { Lang } from "@/lib/lang";

type L = Record<Lang, string>;
export type SpaceGroup = "own" | "gift";

export const SPACE_USES = {
  office: { group: "own", fa: "ستاد برگزاری نمایشگاه", en: "Organiser's office" },
  reception: { group: "own", fa: "پذیرش و ثبت نام", en: "Reception and registration" },
  info: { group: "own", fa: "اطلاعات و راهنمایی", en: "Information desk" },
  meeting: { group: "own", fa: "اتاق جلسه و مذاکره", en: "Meeting room" },
  talks: { group: "own", fa: "سخنرانی و کارگاه", en: "Talks and workshops" },
  press: { group: "own", fa: "اتاق خبر و رسانه", en: "Press room" },
  catering: { group: "own", fa: "پذیرایی و بوفه", en: "Catering" },
  prayer: { group: "own", fa: "نمازخانه", en: "Prayer room" },
  firstaid: { group: "own", fa: "کمک های اولیه", en: "First aid" },
  security: { group: "own", fa: "انتظامات", en: "Security" },
  store: { group: "own", fa: "انبار و تدارکات", en: "Store room" },
  other: { group: "own", fa: "بخش دیگر", en: "Another section" },
  ngo: { group: "gift", fa: "خیریه و سازمان مردم نهاد", en: "Charity or NGO" },
  official: { group: "gift", fa: "اداره و نهاد دولتی", en: "Public body" },
  media: { group: "gift", fa: "همکار رسانه ای", en: "Media partner" },
  sponsor: { group: "gift", fa: "حامی نمایشگاه", en: "Sponsor" },
  guest: { group: "gift", fa: "مهمان نمایشگاه", en: "Guest of the exhibition" },
} as const satisfies Record<string, L & { group: SpaceGroup }>;

export type SpaceUseKey = keyof typeof SPACE_USES;
export const SPACE_USE_KEYS = Object.keys(SPACE_USES) as SpaceUseKey[];
export const spaceGroupLabel: Record<SpaceGroup, L> = {
  own: { fa: "فضای خودمان", en: "Our own space" },
  gift: { fa: "رایگان", en: "Free of charge" },
};

export type SpaceUse = { key: SpaceUseKey; group: SpaceGroup; name: string };
type Spaced = { status: string; zone?: string | null };

export const MAX_SPACE_NAME = 80;
const plain = (s: string) => s.replace(/[\u200c\s]+/g, " ").trim().toLowerCase();

/** Reads "office" or "ngo: name". Also takes the use in words, as the assistant may write it. */
export function parseSpaceUse(value: string | null | undefined): SpaceUse | null {
  const text = (value ?? "").trim();
  if (!text) return null;
  const at = text.search(/[:：]/);
  const head = plain(at < 0 ? text : text.slice(0, at));
  const key = SPACE_USE_KEYS.find((k) => k === head || plain(SPACE_USES[k].fa) === head || SPACE_USES[k].en.toLowerCase() === head);
  if (!key) return null;
  const name = at < 0 ? "" : text.slice(at + 1).replace(/\s+/g, " ").trim().slice(0, MAX_SPACE_NAME);
  return { key, group: SPACE_USES[key].group, name };
}

export const writeSpaceUse = (key: SpaceUseKey, name = "") => {
  const own = name.replace(/\s+/g, " ").trim().slice(0, MAX_SPACE_NAME);
  return own ? `${key}: ${own}` : key;
};

/** What a booth is used for when nobody pays for it. Null for every booth that is sold, free to sell or simply closed. */
export const spaceUse = (booth: Spaced): SpaceUse | null => (booth.status === "blocked" ? parseSpaceUse(booth.zone) : null);

/** The name on the map: the charity's own name when there is one, else what the space is for. */
export const spaceName = (use: SpaceUse, lang: Lang) => use.name || SPACE_USES[use.key][lang];
/** What it is for, with the name after it. */
export const spaceText = (use: SpaceUse, lang: Lang) => (use.name ? `${SPACE_USES[use.key][lang]}: ${use.name}` : SPACE_USES[use.key][lang]);

/** The colour of a booth in the sales view: its status, or "own" and "gift" for spaces nobody pays for. */
export const salesTone = (booth: Spaced): string => spaceUse(booth)?.group ?? booth.status;
/** The same as words for a list, or "" for a booth that isn't such a space. */
export const spaceLabel = (booth: Spaced, lang: Lang) => {
  const use = spaceUse(booth);
  return use ? spaceName(use, lang) : "";
};
