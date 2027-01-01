import "server-only";
import { getContent } from "@/data/aratta-content";
import { faq, journey } from "@/data/site-guides";
import type { Lang } from "@/lib/lang";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { applyAreas, EMPTY_SITE, homeGuides, siteFromRows, type ContentRow, type LiveSite } from "@/lib/website-content";

/**
 * What colleagues published from the portal: texts, layout and added
 * sections. Refreshed every ten minutes and right after someone publishes
 * (the "website-content" tag). Without Supabase, or if the request fails,
 * the site shows the texts in the code.
 */
export async function getLiveSite(): Promise<LiveSite> {
  const config = getSupabaseConfig();
  if (!config) return EMPTY_SITE;
  try {
    const res = await fetch(`${config.url}/rest/v1/website_live_content?select=key,published`, {
      headers: { apikey: config.publishableKey },
      next: { revalidate: 600, tags: ["website-content"] },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return EMPTY_SITE;
    return siteFromRows((await res.json()) as ContentRow[], "published");
  } catch {
    return EMPTY_SITE;
  }
}

/**
 * The site as it will look once the drafts are published, for the signed-in
 * colleague's preview. Reads with their own session, so the database rules
 * decide; null when they may not see it.
 */
export async function getDraftSite(): Promise<LiveSite | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return EMPTY_SITE;
  const { data, error } = await supabase.from("website_content").select("key, draft, published");
  if (error || !data) return null;
  return siteFromRows(data as ContentRow[], "draft");
}

/** The code's texts with the changes laid over them, for one language. */
export function siteTexts(lang: Lang, site: LiveSite) {
  return { content: applyAreas(getContent(lang), site.areas), guides: homeGuides(lang, { journey, faq }, site.areas) };
}
