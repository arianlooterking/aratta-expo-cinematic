import Image from "next/image";
import Link from "next/link";
import { ArrowUpLeft, ArrowUpRight, Images, Megaphone, Newspaper, Pin } from "lucide-react";
import type { Lang } from "@/lib/lang";
import { postDate, type SitePost } from "@/lib/site-news";

const kindLabel = { news: { fa: "خبر", en: "News" }, notice: { fa: "اطلاعیه", en: "Notice" } } as const;

/** Newest official posts: the first one large, the others beside it. */
export function LatestPosts({ posts, lang, limit = 4, headingLevel = "h2" }: { posts: readonly SitePost[]; lang: Lang; limit?: number; headingLevel?: "h2" | "h3" }) {
  const [first, ...others] = posts.slice(0, limit);
  if (!first) return null;
  const fa = lang === "fa";
  const Heading = headingLevel;
  return (
    <div className={`grid gap-5 ${others.length ? "lg:grid-cols-[1.25fr_0.75fr]" : ""}`}>
      <Link
        href={`/${lang}/news/${first.slug}`}
        className={`industrial-card group grid min-w-0 overflow-hidden rounded-[2rem] transition hover:border-gilt-200/45 ${others.length ? "" : "lg:grid-cols-2"}`}
      >
        <div className="on-photo relative min-h-56 sm:min-h-72">
          <Image src={first.image} alt="" fill unoptimized sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover transition duration-700 group-hover:scale-[1.03]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <Kind post={first} lang={lang} />
        </div>
        <div className="flex min-w-0 flex-col p-5 sm:p-7">
          <time dateTime={first.date} className="text-sm font-bold text-[var(--hue,var(--gold))]">
            {postDate(lang, first.date)}
          </time>
          <Heading className="mt-3 text-xl font-black leading-9 text-ink sm:text-2xl sm:leading-10" {...original(first)}>
            {first.title}
          </Heading>
          <p className="site-copy mt-3 text-ink-66" {...original(first)}>
            {first.summary}
          </p>
          <span className="mt-auto inline-flex min-h-11 items-center gap-2 pt-5 font-bold text-[var(--gold)]">
            {fa ? "ادامه خبر" : "Read more"}
            {fa ? <ArrowUpLeft size={18} /> : <ArrowUpRight size={18} />}
          </span>
        </div>
      </Link>
      {others.length ? (
        <div className="grid content-start gap-4">
          {others.map((post) => (
            <PostRow key={post.slug} post={post} lang={lang} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function PostRow({ post, lang }: { post: SitePost; lang: Lang }) {
  return (
    <Link href={`/${lang}/news/${post.slug}`} className="industrial-card group flex min-w-0 gap-4 overflow-hidden rounded-3xl p-3.5 transition hover:border-gilt-200/45">
      <span className="on-photo relative h-24 w-28 shrink-0 overflow-hidden rounded-2xl">
        <Image src={post.image} alt="" fill unoptimized sizes="112px" className="object-cover" />
      </span>
      <span className="min-w-0 py-1">
        <time dateTime={post.date} className="text-xs font-bold text-[var(--hue,var(--gold))]">
          {postDate(lang, post.date)}
        </time>
        <span className="mt-1 line-clamp-3 block font-bold leading-7 text-ink" {...original(post)}>
          {post.title}
        </span>
      </span>
    </Link>
  );
}

/** Reports of held exhibitions as cards with a large picture; phones swipe through them when `rail` is set. */
export function PostCards({ posts, lang, rail = false }: { posts: readonly SitePost[]; lang: Lang; rail?: boolean }) {
  const fa = lang === "fa";
  return (
    <ul className={rail ? "card-rail -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3" : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
      {posts.map((post) => (
        <li key={post.slug} className={rail ? "w-[82%] shrink-0 snap-start sm:w-auto" : "min-w-0"}>
          <Link href={`/${lang}/news/${post.slug}`} className="industrial-card group flex h-full min-w-0 flex-col overflow-hidden rounded-[1.7rem] transition hover:border-gilt-200/45">
            <span className="on-photo relative block aspect-[16/10] overflow-hidden">
              <Image src={post.image} alt="" fill unoptimized sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 82vw" className="object-cover transition duration-700 group-hover:scale-[1.04]" />
              {post.photos && post.photos.length > 1 ? (
                <span className="absolute bottom-3 end-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-bold text-white">
                  <Images size={13} aria-hidden="true" />
                  {fa ? `${post.photos.length.toLocaleString("fa-IR")} عکس` : `${post.photos.length} photos`}
                </span>
              ) : null}
            </span>
            <span className="flex flex-1 flex-col p-5">
              <time dateTime={post.date} className="text-xs font-bold text-[var(--hue,var(--gold))]">
                {postDate(lang, post.date)}
              </time>
              <span className="mt-2 block text-lg font-black leading-8 text-ink" {...original(post)}>
                {post.title}
              </span>
              <span className="mt-2 line-clamp-3 text-sm leading-7 text-ink-62" {...original(post)}>
                {post.summary}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Kind({ post, lang }: { post: SitePost; lang: Lang }) {
  const Icon = post.kind === "notice" ? Megaphone : Newspaper;
  return (
    <span className="absolute start-4 top-4 flex items-center gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-shade/75 px-3 py-1 text-xs font-bold text-ink backdrop-blur-xl">
        <Icon size={13} />
        {kindLabel[post.kind][lang]}
      </span>
      {post.pinned ? (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gilt-200/40 bg-shade/75 px-3 py-1 text-xs font-bold text-[var(--gold)] backdrop-blur-xl">
          <Pin size={13} />
          {lang === "fa" ? "مهم" : "Featured"}
        </span>
      ) : null}
    </span>
  );
}

/** Persian text shown on the English page keeps its own language and direction. */
export function original(post: SitePost) {
  return post.untranslated ? ({ lang: "fa", dir: "rtl" } as const) : {};
}
