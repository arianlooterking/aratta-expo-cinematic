import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        // They fetch a link someone sent, to show its title and cover. The portal's own
        // pages stay behind sign-in and carry "noindex".
        userAgent: ["Twitterbot", "facebookexternalhit", "Facebot", "WhatsApp", "TelegramBot", "LinkedInBot", "Slackbot", "Discordbot"],
        allow: "/",
        disallow: ["/admin", "/api/admin"],
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/admin", "/staff", "/*/staff"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
