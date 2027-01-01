import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { SiteContent } from "@/data/aratta-content";
import { GalleryLightbox } from "@/components/GalleryLightbox";
import type { Lang } from "@/lib/lang";
import { listItems } from "@/lib/site-news";
import type { ShownBlock, ShownMedia } from "@/lib/website-content";

/** A section a colleague added to the home page from the portal. */
export function AddedSection({ block, lang }: { block: ShownBlock; lang: Lang }) {
  const fa = lang === "fa";
  const heading = (block.kicker || block.title) && (
    <div className="max-w-3xl">
      {block.kicker ? <div className="section-kicker">{block.kicker}</div> : null}
      {block.title ? <h2 className={`section-display-title font-black text-ink ${block.kicker ? "mt-4" : ""}`}>{block.title}</h2> : null}
    </div>
  );
  const body = block.body.length ? <Paragraphs paragraphs={block.body} /> : null;
  const buttons = block.buttons.length ? <Buttons buttons={block.buttons} /> : null;

  let inner: React.ReactNode;
  switch (block.type) {
    case "text": {
      const media = block.media && <Media media={block.media} className="rounded-[1.8rem]" />;
      inner =
        media && block.side !== "below" ? (
          <div className={`grid items-center gap-8 lg:grid-cols-2 ${block.side === "start" ? "lg:[&>*:first-child]:order-2" : ""}`}>
            <div className="min-w-0">
              {heading}
              <div className="mt-5">{body}</div>
              {buttons}
            </div>
            <div className="min-w-0">{media}</div>
          </div>
        ) : (
          <div>
            {heading}
            <div className="mt-5 max-w-4xl">{body}</div>
            {buttons}
            {media ? <div className="mt-8">{media}</div> : null}
          </div>
        );
      break;
    }
    case "media":
      inner = (
        <div>
          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            {heading}
            {body}
          </div>
          {block.media ? (
            <figure className="mt-8">
              <Media media={block.media} className="rounded-[2rem]" wide />
              {block.caption ? <figcaption className="mt-3 text-sm leading-7 text-ink-60">{block.caption}</figcaption> : null}
            </figure>
          ) : null}
        </div>
      );
      break;
    case "gallery": {
      const items = block.items.filter((x): x is typeof x & { media: ShownMedia } => x.media?.kind === "image");
      const gallery = { lang, gallery: { items: items.map((x) => ({ src: x.media.src, alt: x.media.alt || x.caption, caption: x.caption })) } } as unknown as SiteContent;
      inner = (
        <div>
          {heading}
          <div className="mt-8">
            <GalleryLightbox content={gallery} />
          </div>
        </div>
      );
      break;
    }
    case "timeline":
      inner = (
        <div>
          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            {heading}
            {body}
          </div>
          <ol className="relative mt-10 grid gap-6 border-[var(--hue)]/40 ps-8 [border-inline-start-width:2px]">
            {block.items.map((item, i) => (
              <li key={i} className="relative">
                <span aria-hidden className="absolute top-2 size-4 rounded-full border-2 border-[var(--hue)] bg-[var(--bg,#0b1112)] ltr:-left-[2.55rem] rtl:-right-[2.55rem]" />
                <div className="industrial-card grid gap-4 rounded-[1.6rem] p-5 sm:p-6 md:grid-cols-[1fr_auto] md:items-start">
                  <div className="min-w-0">
                    {item.date ? <div className="text-sm font-black text-[var(--hue)]">{item.date}</div> : null}
                    {item.title ? <h3 className="mt-2 text-lg font-black leading-8 text-ink sm:text-xl">{item.title}</h3> : null}
                    {item.body ? <p className="mt-2 text-sm leading-7 whitespace-pre-line text-ink-60">{item.body}</p> : null}
                  </div>
                  {item.media ? <Media media={item.media} className="w-full rounded-2xl md:w-56" /> : null}
                </div>
              </li>
            ))}
          </ol>
        </div>
      );
      break;
    case "stats":
      inner = (
        <div>
          {heading}
          <dl className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {block.items.map((item, i) => (
              <div key={i} className="industrial-card hue-top rounded-[1.6rem] p-5 sm:p-6">
                <dt className="sr-only">{item.label}</dt>
                <dd className="text-[2.2rem] font-black leading-none text-[var(--hue)]">{item.value}</dd>
                <dd className="mt-3 text-sm leading-7 text-ink-66">{item.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
      break;
    case "cta":
      inner = (
        <div className="glass relative isolate overflow-hidden rounded-[2rem] p-6 text-center sm:p-10">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_0%,color-mix(in_srgb,var(--hue)_20%,transparent),transparent_26rem)]" />
          {block.title ? <h2 className="card-display-title font-black text-ink">{block.title}</h2> : null}
          {body ? <div className="mx-auto mt-4 max-w-2xl">{body}</div> : null}
          {buttons ? <div className="flex justify-center">{buttons}</div> : null}
        </div>
      );
      break;
  }

  return (
    <section id={`part-${block.id.slice(0, 8)}`} data-hue={block.hue} className="section-pad hue-wash relative isolate" aria-label={block.title || (fa ? "بخش" : "Section")}>
      <div className="section-shell">{inner}</div>
    </section>
  );
}

function Paragraphs({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="grid gap-4">
      {paragraphs.map((p, i) => {
        const list = listItems(p);
        return list ? (
          <ul key={i} className="site-copy grid list-disc gap-1 ps-6 text-ink-68">
            {list.map((line, j) => (
              <li key={j}>{line}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="site-copy whitespace-pre-line text-ink-68">
            {p}
          </p>
        );
      })}
    </div>
  );
}

function Buttons({ buttons }: { buttons: ShownBlock["buttons"] }) {
  return (
    <div className="mt-7 flex flex-wrap gap-3">
      {buttons.map((b, i) => {
        const outside = /^https?:/i.test(b.href);
        const cls = i === 0 ? "liquid-button liquid-button--gold inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 font-black text-ink" : "inline-flex min-h-12 items-center gap-2 rounded-2xl border border-ink/16 bg-ink/[0.05] px-5 font-black text-ink hover:border-ink/30";
        const inner = (
          <>
            {b.label}
            <ArrowUpRight size={17} className="rtl:-scale-x-100" />
          </>
        );
        return outside || !b.href.startsWith("/") ? (
          <a key={i} href={b.href} className={cls} {...(outside ? { target: "_blank", rel: "noreferrer" } : {})}>
            {inner}
          </a>
        ) : (
          <Link key={i} href={b.href} className={cls}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

function Media({ media, className = "", wide = false }: { media: ShownMedia; className?: string; wide?: boolean }) {
  const ratio = media.width && media.height ? `${media.width} / ${media.height}` : wide ? "16 / 9" : "4 / 3";
  if (media.kind === "video") {
    return (
      <video
        src={media.src}
        poster={media.poster ?? undefined}
        controls
        playsInline
        preload="metadata"
        aria-label={media.alt || undefined}
        className={`block w-full border border-ink/12 bg-black object-cover shadow-2xl shadow-umbra/20 ${className}`}
        style={{ aspectRatio: ratio }}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- files colleagues upload; their size is stored with them
    <img
      src={media.src}
      alt={media.alt}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading="lazy"
      decoding="async"
      className={`block h-auto w-full border border-ink/12 object-cover shadow-2xl shadow-umbra/20 ${className}`}
      style={{ aspectRatio: ratio }}
    />
  );
}
