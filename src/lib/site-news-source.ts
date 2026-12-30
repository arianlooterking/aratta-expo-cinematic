import "server-only";
import { officialPosts } from "@/data/official-posts";
import type { CalendarLang } from "@/lib/public-calendar";
import { fromNewsRows, fromOfficialPosts, mergePosts, type SitePost, type WebsiteNewsRow } from "@/lib/site-news";
import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Published news for the public website, refreshed every ten minutes and right
 * after a colleague publishes (the "website-news" tag). Without Supabase, or
 * if the request fails, only the official posts in the code are shown.
 */
export async function getSitePosts(lang: CalendarLang): Promise<SitePost[]> {
  const official = fromOfficialPosts(officialPosts, lang);
  const config = getSupabaseConfig();
  if (!config) return mergePosts([], official);
  try {
    const res = await fetch(`${config.url}/rest/v1/website_news?select=*&order=published_at.desc&limit=100`, {
      headers: { apikey: config.publishableKey },
      next: { revalidate: 600, tags: ["website-news"] },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return mergePosts([], official);
    return mergePosts(fromNewsRows((await res.json()) as WebsiteNewsRow[], lang), official);
  } catch {
    return mergePosts([], official);
  }
}
