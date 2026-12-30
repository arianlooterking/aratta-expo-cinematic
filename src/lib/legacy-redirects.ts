import archive from "../data/legacy-content.json" with { type: "json" };

const aliases: Record<string, string> = {
  ...archive.pathMap,
  "/about-us/": "/fa/about",
  "/news/": "/fa/news",
  "/photo-gallery/": "/fa/gallery",
  "/home-registration/": "/fa/registration",
  "/contact-us/": "/fa/contact",
  "/دهمین-نمایشگاه-بین-المللی-معدن،-صنایع/": "/fa/news/kimex-10",
  // Posted on the old site after the archive was imported (22 December 2026).
  "/بزرگان-معدنی-ایران-به-جیرفت-میآیند؛/": "/fa/news/jimex-1405",
  // Older spellings of addresses that WordPress shortened or moved.
  "/2020/09/24/نمایشگاه-2019-simex/": "/fa/archive/4714",
  "/2020/09/24/نمایشگاه-سیمکس-2020/": "/fa/archive/5236",
  "/2020/09/24/نمایشگاه-کپرکس-2020/": "/fa/archive/5253",
  "/نمایشگاه-تخصصی-خشکبار،-قهوه،-زعفران،/": "/fa/archive/5553",
  "/پایان-چهارمین-نمایشگاه-زنجیره-تامین-ف/": "/fa/archive/5566",
  "/کارگاه-آموزشی-راه-بردهای-نوآورانه-در-ب/": "/fa/archive/5590",
  "/category/latest-news/": "/fa/news",
  "/category/uncategorized/": "/fa/news",
  "/feed/": "/fa/news",
};

export const legacyRedirectRules = [
  ...Object.entries(aliases).map(([source, destination]) => ({
    source: source.replace(/\/$/, "") || "/", destination, permanent: true,
  })),
  ...archive.assets.map(asset => ({
    source: decodeURIComponent(new URL(asset.sourceUrl).pathname), destination: asset.src, permanent: true,
  })),
];
const destinations = new Map(legacyRedirectRules.map(rule => [rule.source, rule.destination]));

export function legacyRedirectUrl(url: URL): URL | null {
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { return null; }
  const destination = destinations.get(path.replace(/\/$/, "") || "/");
  if (destination) {
    const target = new URL(destination, url.origin);
    target.search = url.search;
    return target;
  }
  // The current Sites adapter decodes paths before constructing slash redirects.
  // Normalize here using URL's ASCII serialization, never a raw Persian header.
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    const target = new URL(url);
    target.pathname = url.pathname.replace(/\/+$/, "") || "/";
    return target;
  }
  return null;
}
