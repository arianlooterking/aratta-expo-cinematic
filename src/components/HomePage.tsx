import Script from "next/script";
import { BoothBuildHero } from "@/components/BoothBuildHero";
import { HomeSections } from "@/components/HomeSections";
import { SiteChrome } from "@/components/SiteChrome";
import { latestEdition } from "@/data/past-editions";
import type { Lang } from "@/lib/lang";
import { openingExhibition, toCards } from "@/lib/public-calendar";
import { getUpcomingExhibitions } from "@/lib/public-calendar-source";
import { siteUrl } from "@/lib/seo";
import { getSitePosts } from "@/lib/site-news-source";
import { visibleSections, type LiveSite } from "@/lib/website-content";
import { siteTexts } from "@/lib/website-content-source";
import { jsonForScript } from "@/lib/website-content";

/** The home page, from the published content or, in a colleague's preview, the drafts. */
export async function HomePage({ lang, site, banner }: { lang: Lang; site: LiveSite; banner?: React.ReactNode }) {
  const { content, guides } = siteTexts(lang, site);
  const calendar = await getUpcomingExhibitions(lang);
  const upcoming = { items: toCards(calendar.items, lang, `${siteUrl}/${lang}/exhibitions`), live: calendar.live };
  const latest = latestEdition(lang, calendar.held);
  const posts = await getSitePosts(lang);
  const pinned = posts.find((p) => p.kind === "notice" && p.pinned);
  const notice = pinned ? { title: pinned.title, href: `/${lang}/news/${pinned.slug}` } : null;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: lang === "fa" ? "شرکت توسعه تجارت اَرَتَ" : "Aratta Trade Development Company",
    alternateName: "Aratta Expo",
    url: siteUrl,
    email: "info@arattaexpo.ir",
    telephone: content.contact.phones,
    hasMap: content.contact.mapsUrl,
    address: {
      "@type": "PostalAddress",
      addressLocality: lang === "fa" ? "کرمان" : "Kerman",
      streetAddress: content.contact.address,
    },
  };

  return (
    <>
      {banner ? null : (
        <Script id="aratta-structured-data" type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(structuredData) }} />
      )}
      {banner}
      <SiteChrome content={content} />
      <main id="main-content" dir={content.dir} lang={content.lang}>
        <BoothBuildHero content={content} next={openingExhibition(upcoming.items)} notice={notice} />
        <HomeSections content={content} guides={guides} sections={visibleSections(site, lang)} upcoming={upcoming} latest={latest} posts={posts} />
      </main>
    </>
  );
}
