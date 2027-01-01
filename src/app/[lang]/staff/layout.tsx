import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { NativeBridge } from "@/components/native/NativeBridge";
import { StaffWebApp } from "@/components/native/StaffWebApp";
import { portalLinkPreview } from "@/lib/platform/link-preview";
import { staffWebAppMetadata } from "@/lib/native/web-app";
import { isAppUserAgent } from "@/lib/native/links";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: raw } = await params;
  const lang = raw === "en" ? "en" : "fa";
  return { ...portalLinkPreview(lang, `/${lang}/staff`), ...staffWebAppMetadata(lang) };
}

/**
 * Staff pages fill the whole screen, under the notch and home indicator, and
 * pad themselves with the safe-area insets. Inside the iOS / Android app the
 * page itself doesn't zoom (the hall map has its own pinch zoom) and text
 * fields don't trigger the browser's zoom-on-focus.
 */
export async function generateViewport(): Promise<Viewport> {
  const inApp = isAppUserAgent((await headers()).get("user-agent"));
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    ...(inApp ? { maximumScale: 1, userScalable: false } : {}),
  };
}

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <NativeBridge />
      <StaffWebApp />
    </>
  );
}
