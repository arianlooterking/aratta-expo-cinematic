import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, ChevronLeft, ChevronRight, Download, Expand, ExternalLink, MapPin, PenLine, Send } from "lucide-react";
import { Films } from "@/components/Films";
import { original, PostRow } from "@/components/NewsPosts";
import { PhotoGallery } from "@/components/PhotoGallery";
import { ShareButton } from "@/components/ShareButton";
import { SiteChrome } from "@/components/SiteChrome";
import { SiteFooter } from "@/components/SiteFooter";
import { getContent } from "@/data/aratta-content";
import { officialPosts } from "@/data/official-posts";
import { heldEditions, type HeldEdition } from "@/data/past-editions";
import { getUpcomingExhibitions } from "@/lib/public-calendar-source";
import { calendarStatus, dateRange, type PublicExhibition } from "@/lib/public-calendar";
import { isLang, languages } from "@/lib/lang";
import { siteUrl } from "@/lib/seo";
import { listItems, postDate, type SitePost } from "@/lib/site-news";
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
  const calendar = post.exhibition ? await getUpcomingExhibitions(lang) : null;
  const show = calendar ? [...calendar.items, ...calendar.held].find((e) => e.key === post.exhibition || e.seriesKey === post.exhibition) : undefined;
  const open = show && ["registration-open", "live"].includes(calendarStatus(show));
  const edition = post.edition ? heldEditions(lang).find((e) => e.key === post.edition) : undefined;
  const others = posts.filter((p) => p.slug !== slug).slice(0, 4);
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
    video: post.films?.map((film) => ({
      "@type": "VideoObject",
      name: film.title,
      description: post.summary,
      thumbnailUrl: new URL(film.poster, siteUrl).toString(),
      contentUrl: new URL(film.src, siteUrl).toString(),
      uploadDate: post.publishedAt,
      duration: `PT${film.seconds}S`,
    })),
  };

  return (
    <>
      {/* "<" is escaped so a title can never close the script tag. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <SiteChrome content={content} />
      <main id="main-content" data-hue="ruby" className="hue-wash relative isolate section-shell min-h-screen pb-20 pt-32 sm:pt-36">
        <nav aria-label={fa ? "مسیر صفحه" : "Breadcrumb"} className="mb-6 flex flex-wrap items-center gap-2 text-sm text-[var(--gold)]">
          <Link href={`/${lang}`} className="inline-flex min-h-11 items-center">{fa ? "خانه" : "Home"}</Link>
          <Next size={14} aria-hidden="true" />
          <Link href={`/${lang}/news`} className="inline-flex min-h-11 items-center">{fa ? "خبرها" : "News"}</Link>
        </nav>
        <article className="mx-auto max-w-4xl">
          <header>
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
              <time dateTime={post.date} className="text-sm font-bold text-[var(--hue)]">
                {postDate(lang, post.date)}
              </time>
              <ShareButton path={`/${lang}/news/${post.slug}`} title={post.title} lang={lang} className="text-[var(--gold)] hover:text-ink" />
            </div>
            <h1 className="mt-4 text-3xl font-black leading-[1.6] text-ink sm:text-4xl sm:leading-[1.55]" {...original(post)}>
              {post.title}
            </h1>
            {post.untranslated ? <p className="mt-3 text-sm text-ink-58">This news is only available in Persian.</p> : null}
          </header>
          {show?.poster ? (
            <ShowFacts show={show} lang={lang} />
          ) : (
            <div className="on-photo relative mt-7 aspect-[16/9] overflow-hidden rounded-[2rem] border border-ink/12">
              <Image src={post.image} alt="" fill priority unoptimized sizes="(min-width: 1024px) 56rem, 100vw" className="object-cover" />
            </div>
          )}
          {!show?.poster ? <Credit post={post} lang={lang} /> : null}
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
          {post.films?.length ? (
            <section className="mt-12" aria-labelledby="films">
              <h2 id="films" className="mb-5 text-2xl font-black text-ink">{fa ? "فیلم‌ها" : "Films"}</h2>
              <Films films={post.films} lang={lang} />
            </section>
          ) : null}
          {post.photos && post.photos.length > 1 ? (
            <section className="mt-12" aria-labelledby="photos">
              <h2 id="photos" className="mb-5 text-2xl font-black text-ink">{fa ? "عکس‌های این نمایشگاه" : "Photos of this exhibition"}</h2>
              <PhotoGallery photos={post.photos} lang={lang} />
            </section>
          ) : null}
          {edition ? <EditionFacts edition={edition} lang={lang} /> : null}
          {post.sources?.length ? (
            <p className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm leading-8 text-ink-60">
              <span className="font-bold text-ink-75">{fa ? "منبع:" : "Sources:"}</span>
              {post.sources.map((source) =>
                source.href.startsWith("/") ? (
                  <a key={source.href} href={source.href} className="inline-flex min-h-11 items-center underline decoration-ink/25 underline-offset-4 hover:text-ink">
                    {source.label}
                  </a>
                ) : (
                  <a key={source.href} href={source.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 underline decoration-ink/25 underline-offset-4 hover:text-ink">
                    {source.label}
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                ),
              )}
            </p>
          ) : null}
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

/** Whose photo opens the post, when it is not Aratta's own. */
function Credit({ post, lang }: { post: SitePost; lang: "fa" | "en" }) {
  const credit = post.photos?.find((p) => p.src === post.image)?.credit;
  if (!credit) return null;
  return (
    <p className="mt-2 text-xs leading-6 text-ink-55">
      {lang === "fa" ? "عکس: " : "Photo: "}
      <a href={credit.href} target="_blank" rel="noreferrer license" className="underline decoration-ink/25 underline-offset-4 hover:text-ink">
        {credit.text}
      </a>
    </p>
  );
}

/** Poster, days, place and files of the held exhibition the news reports on. */
function EditionFacts({ edition, lang }: { edition: HeldEdition; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const { poster } = edition;
  return (
    <section aria-label={fa ? "مشخصات این دوره" : "About this edition"} className="mt-12 grid gap-5 rounded-[1.8rem] border border-ink/12 bg-ink/[0.03] p-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:p-5">
      {poster ? (
        <a href={poster.large} target="_blank" rel="noreferrer" className="group relative self-start block overflow-hidden rounded-2xl border border-ink/12 max-sm:mx-auto max-sm:w-52">
          <Image src={poster.small} width={poster.width} height={poster.height} alt={fa ? `پوستر رسمی ${edition.name}` : `Official poster of the ${edition.name} (in Persian)`} unoptimized sizes="13rem" className="h-auto w-full" />
          <span className="absolute bottom-2 end-2 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white" aria-hidden="true">
            <Expand size={15} />
          </span>
        </a>
      ) : null}
      <div className="min-w-0">
        <p className="text-xl font-black text-[var(--gold)]">{edition.short}</p>
        <h2 className="mt-1 text-lg font-black leading-9 text-ink">{edition.name}</h2>
        <dl className="mt-4 grid gap-3">
          <Fact icon={<CalendarClock size={18} />} label={fa ? "زمان" : "Dates"} value={edition.dateText} />
          <Fact icon={<MapPin size={18} />} label={fa ? "مکان" : "Place"} value={edition.venue.includes(edition.city) ? edition.venue : `${edition.venue}${fa ? "، " : ", "}${edition.city}`} />
        </dl>
        <div className="mt-4 flex flex-wrap gap-3">
          {edition.documents.map((doc) => (
            <a key={doc.href} href={doc.href} download={doc.fileName} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
              <Download size={16} aria-hidden="true" />
              {doc.label} (PDF)
            </a>
          ))}
          <Link href={`/${lang}/exhibitions#held`} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--gold)] hover:text-ink">
            <CalendarClock size={16} aria-hidden="true" />
            {fa ? "همهٔ نمایشگاه‌های برگزارشده" : "All exhibitions held"}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** The official poster with the dates, the place and the files of the exhibition the news is about. */
function ShowFacts({ show, lang }: { show: PublicExhibition; lang: "fa" | "en" }) {
  const fa = lang === "fa";
  const poster = show.poster!;
  return (
    <section aria-label={fa ? "مشخصات نمایشگاه" : "Exhibition details"} className="mt-7 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-start">
      <a href={poster.src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[1.6rem] border border-ink/12">
        <Image src={poster.src} width={poster.width} height={poster.height} alt={fa ? `پوستر رسمی ${show.name}` : `Official poster of the ${show.name} (in Persian)`} priority unoptimized sizes="(min-width: 640px) 27rem, 100vw" className="h-auto w-full" />
      </a>
      <div className="grid gap-3">
        <dl className="grid gap-3">
          {show.startsOn ? (
            <Fact icon={<CalendarClock size={18} />} label={fa ? "زمان" : "Dates"} value={dateRange(lang, show.startsOn, show.endsOn)} />
          ) : null}
          <Fact icon={<MapPin size={18} />} label={fa ? "مکان" : "Place"} value={[show.venue, show.city].filter(Boolean).join(fa ? "، " : ", ")} />
        </dl>
        {show.documents?.map((doc) =>
          doc.fillHref ? (
            <Link key={doc.fillHref} href={doc.fillHref} className="liquid-button liquid-button--gold inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-5 font-black">
              <PenLine size={18} />
              {fa ? "پر کردن فرم ثبت‌نام در سایت" : "Fill in the registration form online"}
            </Link>
          ) : null,
        )}
        {show.documents?.map((doc) => (
          <a
            key={doc.href}
            href={doc.href}
            download={doc.fileName}
            className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-ink/12 bg-ink/[0.04] px-4 py-2.5 transition hover:border-aqua-200/38"
          >
            <span className="min-w-0">
              <span className="block font-bold leading-7 text-ink">{doc.label}</span>
              <span className="font-latin block text-xs text-ink-58">
                {doc.type} · {doc.size}
              </span>
            </span>
            <Download size={18} className="shrink-0 text-[var(--gold)]" />
          </a>
        ))}
      </div>
    </section>
  );
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-ink/[0.035] px-4 py-3.5">
      <dt className="flex items-center gap-2 text-sm font-bold text-[var(--gold)]">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 text-lg font-bold leading-8 text-ink">{value}</dd>
    </div>
  );
}
