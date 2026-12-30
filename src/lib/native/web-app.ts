import type { Metadata } from "next";
import type { Lang } from "@/lib/lang";

/** Makes a page install as the staff portal (its own icon and start page), not as the public site. */
export function staffWebAppMetadata(lang: Lang): Metadata {
  return {
    manifest: `/staff-${lang}.webmanifest`,
    applicationName: lang === "fa" ? "پورتال اَرَتَ" : "Aratta portal",
    appleWebApp: { capable: true, title: lang === "fa" ? "اَرَتَ" : "Aratta", statusBarStyle: "default" },
    icons: {
      icon: [{ url: "/staff-app/icon-192.png", sizes: "192x192", type: "image/png" }],
      apple: [{ url: "/staff-app/icon-180.png", sizes: "180x180", type: "image/png" }],
    },
  };
}
