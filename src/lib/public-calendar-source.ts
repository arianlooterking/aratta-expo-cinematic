import "server-only";
import { getExhibitionSeries } from "@/data/exhibition-series";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { calendarStatus, fromWebsiteRows, mergeCalendar, recentlyHeld, type CalendarLang, type PublicExhibition, type WebsiteExhibitionRow } from "@/lib/public-calendar";

export type PublicCalendar = {
  /** Current and coming editions. */
  items: PublicExhibition[];
  /** Editions that ended in the last year, newest first. They move here by themselves. */
  held: PublicExhibition[];
  /** The staff portal answered. */
  live: boolean;
};

function split(all: PublicExhibition[], live: boolean): PublicCalendar {
  const now = new Date();
  return { items: mergeCalendar([], all).filter((e) => calendarStatus(e, now) !== "past"), held: recentlyHeld(all, now), live };
}

/**
 * Upcoming exhibitions for the public website.
 *
 * Reads the narrow website_exhibitions view with the publishable key (anon
 * role), refreshed every ten minutes. Without Supabase settings, or if the
 * request fails, only the editions and series kept with the code are shown.
 */
export async function getUpcomingExhibitions(lang: CalendarLang): Promise<PublicCalendar> {
  const series = getExhibitionSeries(lang);
  const config = getSupabaseConfig();
  if (!config) return split(series, false);
  try {
    const res = await fetch(`${config.url}/rest/v1/website_exhibitions?select=*&order=starts_on.asc.nullslast`, {
      headers: { apikey: config.publishableKey },
      next: { revalidate: 600, tags: ["website-exhibitions"] },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return split(series, false);
    const rows = (await res.json()) as WebsiteExhibitionRow[];
    return split(mergeCalendar(fromWebsiteRows(rows, lang, new Date(), true), series), true);
  } catch {
    return split(series, false);
  }
}
