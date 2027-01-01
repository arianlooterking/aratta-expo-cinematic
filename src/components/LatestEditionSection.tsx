import { LatestEdition } from "@/components/LatestEdition";
import type { LatestEdition as Edition } from "@/data/past-editions";
import { nextEdition, type CalendarCard } from "@/lib/public-calendar";
import type { SitePost } from "@/lib/site-news";

/** Collects the report, the films and every photo of the edition from the news about it, and its next edition from the calendar. */
export function LatestEditionSection({ item, posts, upcoming, lang }: { item: Edition; posts: readonly SitePost[]; upcoming: readonly CalendarCard[]; lang: "fa" | "en" }) {
  const about = posts.filter((p) => p.edition === item.key || p.exhibition === item.key);
  const report = about.find((p) => item.report.endsWith(`/news/${p.slug}`));
  const photos = Array.from(new Map(about.flatMap((p) => p.photos ?? []).map((photo) => [photo.src, photo])).values());
  // The main report's photos first: the opening, then the days after it.
  const first = new Set(report?.photos?.map((p) => p.src));
  photos.sort((a, b) => Number(first.has(b.src)) - Number(first.has(a.src)));
  return <LatestEdition item={item} summary={report && !report.untranslated ? report.summary : undefined} photos={photos} next={nextEdition(item, upcoming)} lang={lang} />;
}
