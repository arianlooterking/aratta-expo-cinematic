import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SignInPanel } from "@/components/platform/SignInPanel";
import { DatabaseSilent } from "@/components/platform/DatabaseSilent";
import { isLang } from "@/lib/lang";
import { portalLinkPreview } from "@/lib/platform/link-preview";
import { getStaffSession, safeNextPath } from "@/lib/platform/session";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSignInProviders } from "@/lib/platform/providers";

type SignInPageProps = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ next?: string | string[]; error?: string }>;
};

/** A link sent in a messenger lands here, so the page carries the preview of where the link leads. */
export async function generateMetadata({ params, searchParams }: SignInPageProps): Promise<Metadata> {
  const lang = (await params).lang === "en" ? "en" : "fa";
  const { next: asked } = await searchParams;
  const next = typeof asked === "string" ? asked : undefined;
  return {
    ...portalLinkPreview(lang, safeNextPath(next, `/${lang}/staff`)),
    robots: { index: false, follow: false, nocache: true },
  };
}

export default async function SignInPage({ params, searchParams }: SignInPageProps) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { next: asked, error } = await searchParams;
  const next = typeof asked === "string" ? asked : undefined;
  const destination = safeNextPath(next, `/${lang}/staff`);

  const session = await getStaffSession();
  if (session.state === "active") redirect(destination);
  // Signed in but not on the staff list yet: their access request.
  if (session.state === "pending") redirect(`/${lang}/staff/request`);

  if (session.state === "unreachable") return <DatabaseSilent lang={lang} />;

  // Google, Apple and "request access" all end in an access request, so they
  // appear only once the database has those tables and the owner allows them.
  const supabase = await createServerSupabase();
  const { data: requestsOpen } = supabase ? await supabase.rpc("access_requests_open") : { data: null };
  const providers = requestsOpen === null ? [] : await getSignInProviders();

  return (
    <SignInPanel
      lang={lang}
      next={destination}
      error={session.state === "unconfigured" ? "unconfigured" : (error ?? null)}
      providers={providers}
      canRequest={requestsOpen === true || session.state === "unconfigured"}
    />
  );
}
