import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/data/aratta-content";
import { getBrandAssets } from "@/lib/brand-assets";
import { isLang, languages, type Lang } from "@/lib/lang";
import { getLanguageSeo, siteName, socialCover } from "@/lib/seo";
import { HomePage } from "@/components/HomePage";
import { getLiveSite } from "@/lib/website-content-source";

type PageProps = {
  params: Promise<{ lang: string }>;
};

export function generateStaticParams() {
  return languages.map((lang) => ({ lang }));
}

export const revalidate = 600;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang: rawLang } = await params;
  if (!isLang(rawLang)) {
    return {};
  }

  const content = getContent(rawLang);
  const brand = getBrandAssets(rawLang);
  const seo = getLanguageSeo(rawLang);

  return {
    title: seo.title,
    description: seo.description,
    alternates: {
      canonical: `/${rawLang}`,
      languages: {
        fa: "/fa",
        en: "/en",
      },
    },
    icons: {
      icon: [{ url: brand.tab, sizes: "512x512", type: "image/png" }],
      apple: [{ url: brand.tab, sizes: "512x512", type: "image/png" }],
    },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `/${rawLang}`,
      siteName,
      locale: seo.locale,
      alternateLocale: [seo.alternateLocale],
      type: "website",
      images: [{ ...socialCover("site", rawLang), alt: seo.imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [socialCover("site", rawLang).url],
    },
    other: {
      "content-language": content.lang,
    },
  };
}

export default async function LangPage({ params }: PageProps) {
  const { lang: rawLang } = await params;
  if (!isLang(rawLang)) {
    notFound();
  }
  return <HomePage lang={rawLang as Lang} site={await getLiveSite()} />;
}
