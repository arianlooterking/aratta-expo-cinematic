import type { NextConfig } from "next";
import { legacyRedirectRules } from "./src/lib/legacy-redirects";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  env: {
    // Which build a page came from; open portal pages compare it with the live one.
    NEXT_PUBLIC_APP_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "local",
  },
  experimental: {
    // Two root layouts (/ and /fa, /en), so addresses outside both need their own page.
    globalNotFound: true,
  },
  async headers() {
    return [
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
    // Pictures the office uploads for news, served from the site's own address.
    return supabaseUrl
      ? [{ source: "/media/website/:path*", destination: `${supabaseUrl}/storage/v1/object/public/website/:path*` }]
      : [];
  },
  async redirects() {
    // Sources include Persian and Latin filenames. Both the Next and Sites runtimes
    // receive URI-encoded paths; explicit aliases retain old external bookmarks.
    return legacyRedirectRules.flatMap((rule) => {
      const encoded = encodeURI(rule.source);
      return encoded === rule.source
        ? [rule]
        : [rule, { ...rule, source: encoded }];
    });
  },
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
