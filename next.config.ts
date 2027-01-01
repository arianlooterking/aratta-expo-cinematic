import type { NextConfig } from "next";
import { legacyRedirectRules } from "./src/lib/legacy-redirects";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  // Liara runs the small server Next writes for hosts of its own (scripts/build.mjs).
  output: process.env.ARATTA_HOST === "liara" ? "standalone" : undefined,
  // Liara stops a deployment after 15 minutes. Types are checked before every commit and again
  // by the build on the test address, so this one goes without.
  typescript: { ignoreBuildErrors: process.env.ARATTA_HOST === "liara" },
  env: {
    // Which build a page came from; open portal pages compare it with the live one.
    NEXT_PUBLIC_APP_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? (process.env.NEXT_PUBLIC_APP_VERSION || "local"),
  },
  experimental: {
    // Two root layouts (/ and /fa, /en), so addresses outside both need their own page.
    globalNotFound: true,
  },
  // Every messenger gets a page's title and cover in its first lines, also those Next has no
  // list for (Eitaa, Bale, Rubika). None of our pages has metadata that takes long to make.
  htmlLimitedBots: /.*/,
  async headers() {
    // Pictures that change only with a new file name: repeat visits on slow lines skip them.
    const keep = [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }];
    // Every page: no other site may show ours inside a frame (so nobody can trick a
    // signed-in colleague into clicking portal buttons under a fake page), browsers
    // keep to the file types we send, and addresses of portal pages stay on this site.
    const safety = [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
      // HTTPS only, for a year. Not for subdomains: the mail server has names of its own.
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
    ];
    return [
      { source: "/:path*", headers: safety },
      ...["hero-stills", "booth-reel", "brand-v3", "archive-covers", "gallery", "films"].map((dir) => ({ source: `/${dir}/:path*`, headers: keep })),
      {
        // The browser must always see the newest worker.
        source: "/staff-sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  async rewrites() {
    // News pictures and profile pictures, served from the site's own address.
    return supabaseUrl
      ? ["website", "avatars"].map((bucket) => ({
          source: `/media/${bucket}/:path*`,
          destination: `${supabaseUrl}/storage/v1/object/public/${bucket}/:path*`,
        }))
      : [];
  },
  async redirects() {
    // Sources include Persian and Latin filenames. Both the Next and Sites runtimes
    // receive URI-encoded paths; explicit aliases retain old external bookmarks.
    // Short addresses people can type and send. Not permanent, so they can move.
    const short = ["fa", "en"].flatMap((lang) =>
      Object.entries({ ai: "assistant", access: "team?tab=requests" }).flatMap(([word, page]) =>
        [`/${lang}/${word}`, ...(lang === "fa" ? [`/${word}`] : [])].map((source) => ({
          source,
          destination: `/${lang}/staff/${page}`,
          permanent: false,
        })),
      ),
    );
    return [...short, ...legacyRedirectRules.flatMap((rule) => {
      const encoded = encodeURI(rule.source);
      return encoded === rule.source
        ? [rule]
        : [rule, { ...rule, source: encoded }];
    })];
  },
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
