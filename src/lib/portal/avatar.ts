// Staff pictures: one of the built-in illustrations ("preset:<n>"), or an uploaded photo.
// The database (set_my_avatar) accepts the same values.

/** How many built-in pictures there are. Keep equal to AVATAR_PRESETS in components/avatar-art.tsx. */
export const AVATAR_COUNT = 28;
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Which built-in picture a person chose, or null. Nobody is given a face they didn't pick. */
export function avatarPreset(avatarUrl: string | null | undefined) {
  const m = /^preset:(\d{1,2})$/.exec(avatarUrl ?? "");
  return m && Number(m[1]) < AVATAR_COUNT ? Number(m[1]) : null;
}

/** What stands in until they choose: the first letter of their name on a colour that stays theirs. */
export function avatarLetter(person: { id: string; display_name: string | null; email: string }) {
  const letter = /[\p{L}\p{N}]/u.exec(person.display_name?.trim() || person.email)?.[0] ?? "?";
  return { letter: letter.toLocaleUpperCase("en"), hue: (hash(person.id) % 12) * 30 };
}

/** Where an uploaded picture lives: a file in the person's own folder ("avatars/<account>/<file>"). */
const UPLOADED = /^avatars\/([0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80})$/;

/**
 * The address of a person's photo, or null when they have a built-in picture.
 * Uploads are served from the site's own address (see rewrites in next.config.ts),
 * so they load wherever the site does. The demo keeps small photos inline.
 */
export function avatarPhoto(avatarUrl: string | null | undefined) {
  if (!avatarUrl) return null;
  const uploaded = UPLOADED.exec(avatarUrl);
  if (uploaded) return `/media/avatars/${uploaded[1]}`;
  return /^https:\/\//.test(avatarUrl) || /^data:image\/(?:webp|jpeg|png);base64,/.test(avatarUrl) ? avatarUrl : null;
}

/** The picture that came with a Google account, in a size that stays sharp, or null. */
export function googlePhotoUrl(metadata: unknown): string | null {
  const meta = (metadata ?? {}) as Record<string, unknown>;
  const raw = [meta.avatar_url, meta.picture].find((v): v is string => typeof v === "string" && v !== "");
  try {
    const url = new URL(raw ?? "");
    if (url.protocol !== "https:" || !/(^|\.)googleusercontent\.com$/.test(url.hostname)) return null;
    return url.toString().replace(/=s\d+(-c)?$/, "=s256-c");
  } catch {
    return null;
  }
}
