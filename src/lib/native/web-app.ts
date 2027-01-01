import type { Metadata } from "next";
import type { Lang } from "@/lib/lang";

/** iPhone screens: points wide and high, and pixels per point. Each needs its own picture while the app opens. */
const SCREENS = [[375, 667, 2], [414, 896, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]] as const;

/** Makes a page install as the staff portal (its own icon and start page), not as the public site. */
export function staffWebAppMetadata(lang: Lang): Metadata {
  return {
    manifest: `/staff-${lang}.webmanifest`,
    applicationName: lang === "fa" ? "پورتال اَرَتَ" : "Aratta portal",
    appleWebApp: {
      capable: true,
      title: lang === "fa" ? "اَرَتَ" : "Aratta",
      statusBarStyle: "default",
      startupImage: SCREENS.map(([w, h, r]) => ({
        url: `/staff-app/splash/${w}x${h}-${r}.png`,
        media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
      })),
    },
    icons: {
      icon: [{ url: "/staff-app/icon-192.png", sizes: "192x192", type: "image/png" }],
      apple: [{ url: "/staff-app/icon-180.png", sizes: "180x180", type: "image/png" }],
    },
  };
}
