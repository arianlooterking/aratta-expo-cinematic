import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Send } from "lucide-react";
import { original, PostRow } from "@/components/NewsPosts";
import { SiteChrome } from "@/components/SiteChrome";
import { SiteFooter } from "@/components/SiteFooter";
import { getContent } from "@/data/aratta-content";
import { officialPosts } from "@/data/official-posts";
import { getUpcomingExhibitions } from "@/lib/public-calendar-source";
import { calendarStatus } from "@/lib/public-calendar";
import { isLang, languages } from "@/lib/lang";
import { siteUrl } from "@/lib/seo";
import { listItems, postDate } from "@/lib/site-news";
import { getSitePosts } from "@/lib/site-news-source";

type Props = { params: Promise<{ lang: string; slug: string }> };

// Posts published later are built on their first visit.
export const revalidate = 600;

export function generateStaticParams() {
  return languages.flatMap((lang) => officialPosts.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const post = (await getSitePosts(lang)).find((p) => p.slug === slug);
  if (!post) return {};
  const title = `${post.title} | ${lang === "fa" ? "اَرَتَ" : "Aratta"}`;
  const image = new URL(post.image, siteUrl).toString();
  return {
    title,
    description: post.summary,
    alternates: { canonical: `/${lang}/news/${slug}`, languages: { fa: `/fa/news/${slug}`, en: `/en/news/${slug}` } },
    openGraph: { title, description: post.summary, type: "article", publishedTime: post.publishedAt, modifiedTime: post.updatedAt, images: [{ url: image }] },
    twitter: { card: "summary_large_image", title, description: post.summary, images: [image] },
  };
}

export default async function NewsPostPage({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const posts = await getSitePosts(lang);
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();
  const fa = lang === "fa";
  const content = getContent(lang);
  const show = post.exhibition ? (await getUpcomingExhibitions(lang)).items.find((e) => e.key === post.exhibition) : undefined;
  const open = show && ["registration-open", "live"].includes(calendarStatus(show));
  const others = posts.filter((p) => p.slug !== slug).slice(0, 3);
  const Next = fa ? ChevronLeft : ChevronRight;
  const structured = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: post.title,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    image: [new URL(post.image, siteUrl).toString()],
    inLanguage: post.untranslated ? "fa" : lang,
    publisher: { "@type": "Organization", name: "Aratta Expo", url: siteUrl },
  };

  return (
    <>
      {/* "<" is escaped so a title can never close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <SiteChrome content={content} />
      <main id="main-content" className="section-shell min-h-screen pb-20 pt-32 sm:pt-36">
        <nav aria-label={fa ? "مسیر صفحه" : "Breadcrumb"} className="mb-6 flex flex-wrap items-center gap-2 text-sm text-[var(--gold)]">
          <Link href={`/${lang}`} className="inline-flex min-h-11 items-center">{fa ? "خانه" : "Home"}</Link>
          <Next size={14} aria-hidden="true" />
          <Link href={`/${lang}/news`} className="inline-flex min-h-11 items-center">{fa ? "خبرها" : "News"}</Link>
        </nav>
        <article className="mx-auto max-w-4xl">
          <header>
            <time dateTime={post.publishedAt} className="text-sm font-bold text-[var(--gold)]">
              {postDate(lang, post.publishedAt)}
            </time>
            <h1 className="mt-4 text-3xl font-black leading-[1.6] text-ink sm:text-4xl sm:leading-[1.55]" {...original(post)}>
              {post.title}
            </h1>
            {post.untranslated ? <p className="mt-3 text-sm text-ink-58">This news is only available in Persian.</p> : null}
          </header>
          <div className="on-photo relative mt-7 aspect-[16/9] overflow-hidden rounded-[2rem] border border-ink/12">
            <Image src={post.image} alt="" fill priority unoptimized sizes="(min-width: 1024px) 56rem, 100vw" className="object-cover" />
          </div>
          {post.summary && post.summary !== post.body[0] ? (
            <p className="mt-8 text-lg font-bold leading-[2] text-ink-85" {...original(post)}>
              {post.summary}
            </p>
          ) : null}
          <div className="mt-6 space-y-5 text-lg leading-[2.1] text-ink-80" {...original(post)}>
            {post.body.map((p, i) => {
              const items = listItems(p);
              return items ? (
                <ul key={i} className="list-disc space-y-2 ps-6">
                  {items.map((item, n) => (
                    <li key={n}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              );
            })}
          </div>
          <div className="mt-10 flex flex-wrap gap-3 rounded-[1.8rem] border border-ink/12 bg-ink/[0.035] p-5">
            <Link
              href={open ? `/${lang}/registration?for=${encodeURIComponent(show.key)}#booth-request` : `/${lang}/registration#booth-request`}
              className="liquid-button inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-5 font-black text-ink"
            >
              <Send size={18} />
              {open ? (fa ? "درخواست غرفه در این نمایشگاه" : "Request a booth at this exhibition") : fa ? "درخواست غرفه" : "Request a booth"}
            </Link>
            <Link href={`/${lang}/contact`} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border border-ink/16 px-5 font-bold text-ink hover:border-ink/30">
              {fa ? "تماس با دفتر" : "Contact the office"}
            </Link>
          </div>
        </article>
        {others.length ? (
          <section className="mx-auto mt-14 max-w-4xl" aria-labelledby="more-news">
            <h2 id="more-news" className="text-2xl font-black text-ink">{fa ? "خبرهای دیگر" : "More news"}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {others.map((p) => (
                <PostRow key={p.slug} post={p} lang={lang} />
              ))}
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter content={content} />
    </>
  );
}
