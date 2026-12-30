import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RequestPanel } from "@/components/platform/AccessRequestPanels";
import { DatabaseSilent } from "@/components/platform/DatabaseSilent";
import { isLang } from "@/lib/lang";
import { getStaffSession } from "@/lib/platform/session";
import { createServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Aratta Staff · Access request",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Where a signed-in account without staff access lands: the short profile
 * step after a first Google or Apple sign-in, then the state of the request.
 * Once an admin approves it, this page sends them into the portal.
 */
export default async function RequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ picture?: string | string[] }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

  const session = await getStaffSession();
  if (session.state === "unreachable") return <DatabaseSilent lang={lang} />;
  if (session.state === "unconfigured") redirect(`/${lang}/staff`);
  if (session.state === "signed-out") redirect(`/${lang}/staff/sign-in`);
  if (session.state === "active") redirect(session.mustChangePassword ? `/${lang}/staff/password` : `/${lang}/staff`);

  let open = true;
  if (!session.request) {
    const supabase = await createServerSupabase();
    const { data } = (await supabase?.rpc("access_requests_open")) ?? { data: null };
    open = data === true;
  }

  return (
    <RequestPanel
      lang={lang}
      email={session.email}
      request={session.request}
      suggestedName={session.suggestedName}
      googlePhoto={session.googlePhoto}
      pictureMissing={(await searchParams).picture === "missing" && !session.request?.avatar}
      suspended={session.status === "suspended"}
      open={open}
    />
  );
}
