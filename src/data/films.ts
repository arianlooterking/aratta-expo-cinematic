// Aratta's own films of its exhibitions. The files in public/films are lighter
// copies (720 x 1280) of the originals Arian sent on 31 December 2026, each with
// a still from the film as its picture.
type Text = { fa: string; en: string };

/** Name of the .mp4 and .webp in public/films, with the length in seconds. */
export const FILMS = {
  "kimex-10-opening": { seconds: 66, title: { fa: "آیین افتتاح کیمکس ۱۰", en: "The opening of KIMEX 10" } },
  "kimex-10-days": { seconds: 53, title: { fa: "روزهای نمایشگاه", en: "The exhibition days" } },
  "kimex-10-closing": { seconds: 40, title: { fa: "آیین اختتامیه", en: "The closing ceremony" } },
} as const satisfies Record<string, { seconds: number; title: Text }>;

export type FilmName = keyof typeof FILMS;

export type SiteFilm = { src: string; poster: string; seconds: number; title: string };

export const toFilms = (names: readonly FilmName[], lang: "fa" | "en"): SiteFilm[] =>
  names.map((n) => ({ src: `/films/${n}.mp4`, poster: `/films/${n}.webp`, seconds: FILMS[n].seconds, title: FILMS[n].title[lang] }));
