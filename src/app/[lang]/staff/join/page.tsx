import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { JoinPanel } from "@/components/platform/AccessRequestPanels";
import { DatabaseSilent } from "@/components/platform/DatabaseSilent";
import { isLang } from "@/lib/lang";
import { getSignInProviders } from "@/lib/platform/providers";
import { getStaffSession } from "@/lib/platform/session";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Aratta Staff · Request access",
  robots: { index: false, follow: false, nocache: true },
};

/** People outside the company create an account and ask for access. */
export default async function JoinPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

  const session = await getStaffSession();
  if (session.state === "active") redirect(`/${lang}/staff`);
  if (session.state === "pending") redirect(`/${lang}/staff/request`);

  if (session.state === "unreachable") return <DatabaseSilent lang={lang} />;

  let open = true;
  if (session.state === "signed-out") {
    const supabase = await createServerSupabase();
    const { data } = (await supabase?.rpc("access_requests_open")) ?? { data: null };
    // Open only when the database says so. Before the access request tables
    // exist the call fails, and the page explains to ask an administrator.
    open = data === true;
  }

  return (
    <JoinPanel
      lang={lang}
      providers={await getSignInProviders()}
      open={open}
      unconfigured={session.state === "unconfigured"}
    />
  );
}
