import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DatabaseSilent } from "@/components/platform/DatabaseSilent";
import { WelcomePanel } from "@/components/platform/WelcomePanel";
import { isLang } from "@/lib/lang";
import { getStaffSession } from "@/lib/platform/session";
import { needsWelcome } from "@/lib/platform/welcome";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Aratta Staff · Welcome",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * The first visit of a colleague a manager let in beforehand: name, mobile
 * number and picture, once, and then the portal.
 */
export default async function WelcomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

  const session = await getStaffSession();
  if (session.state === "unreachable") return <DatabaseSilent lang={lang} />;
  // The demo has no accounts, so there is nobody to introduce.
  if (session.state === "unconfigured") redirect(`/${lang}/staff`);
  if (session.state === "signed-out") redirect(`/${lang}/staff/sign-in`);
  if (session.state === "pending") redirect(`/${lang}/staff/request`);
  if (session.mustChangePassword) redirect(`/${lang}/staff/password`);
  if (!needsWelcome(session.staff)) redirect(`/${lang}/staff`);

  return (
    <WelcomePanel
      lang={lang}
      email={session.email}
      name={session.staff.display_name}
      jobTitle={session.staff.job_title}
      phone={session.staff.phone}
      picture={session.staff.avatar_url}
      googlePhoto={session.googlePhoto}
    />
  );
}
