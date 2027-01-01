import type { Metadata } from "next";
import type { ReactNode } from "react";
import { geistSans, persianLatin, persianScript } from "@/fonts";
import { getBrandAssets } from "@/lib/brand-assets";
import type { Lang } from "@/lib/lang";
import { getLanguageSeo, siteName, siteUrl, socialCover } from "@/lib/seo";
import { themeInitScript } from "@/lib/theme-script";

export function getRootMetadata(lang: Lang): Metadata {
  const seo = getLanguageSeo(lang);
  const brand = getBrandAssets(lang);
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: seo.title,
      template: "%s",
    },
    description: seo.description,
    applicationName: "Aratta Expo",
    authors: [{ name: "Aratta Expo" }],
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: brand.icon192, sizes: "192x192", type: "image/png" },
        { url: brand.tab, sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: brand.tab, sizes: "512x512", type: "image/png" }],
    },
    openGraph: {
      title: seo.title,
      description: seo.description,
      siteName,
      url: `/${lang}`,
      type: "website",
      locale: seo.locale,
      alternateLocale: [seo.alternateLocale],
      images: [{ ...socialCover("site", lang), alt: seo.imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [socialCover("site", lang).url],
    },
  };
}

export function DocumentShell({
  lang,
  children,
}: {
  lang: Lang;
  children: ReactNode;
}) {
  return (
    <html
      lang={lang}
      dir={lang === "fa" ? "rtl" : "ltr"}
      className={`${geistSans.variable} ${persianScript.variable} ${persianLatin.variable} h-full antialiased`}
      // The inline script at the top of <body> sets data-theme before first
      // paint and before React hydrates; the server markup is the same for both.
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)]">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {children}
      </body>
    </html>
  );
}
