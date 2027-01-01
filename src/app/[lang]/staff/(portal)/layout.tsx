import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ExhibitionProvider } from "@/components/portal/ExhibitionProvider";
import { LearningProvider } from "@/components/portal/learn/LearningProvider";
import { PortalProvider, PracticeBoundary } from "@/components/portal/PortalProvider";
import { PortalShell } from "@/components/portal/PortalShell";
import { DatabaseSilent } from "@/components/platform/DatabaseSilent";
import { isLang } from "@/lib/lang";
import { getStaffSession } from "@/lib/platform/session";
import { needsWelcome } from "@/lib/platform/welcome";
import { demoUser, type PortalUser } from "@/lib/portal/user";
import "../../../portal.css";

// Access depends on the signed-in user, so never prerender.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
};

export default async function PortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

  // Without Supabase settings the portal runs as an in-browser demo with
  // sample data. Once connected, only active staff members get in.
  const session = await getStaffSession();
  if (session.state === "unreachable") return <DatabaseSilent lang={lang} />;
  if (session.state === "signed-out") redirect(`/${lang}/staff/sign-in`);
  // Signed in without staff access: the access request (profile step or status).
  if (session.state === "pending") redirect(`/${lang}/staff/request`);
  // A starting password from an admin is replaced before anything else.
  if (session.state === "active" && session.mustChangePassword) redirect(`/${lang}/staff/password`);
  // Let in beforehand, first visit: name, number and picture, once.
  if (session.state === "active" && needsWelcome(session.staff)) redirect(`/${lang}/staff/welcome`);

  const user: PortalUser =
    session.state === "active"
      ? {
          id: session.staff.id,
          name: session.staff.display_name || session.email || session.staff.email,
          email: session.email ?? session.staff.email,
          role: session.staff.role,
          departments: session.staff.departments,
          websiteEditor: Boolean(session.staff.website_editor),
        }
      : demoUser(lang);

  return (
    <PortalProvider lang={lang} mode={session.state === "active" ? "live" : "demo"} user={user}>
      <LearningProvider>
        <PracticeBoundary>
          <ExhibitionProvider>
            <PortalShell>{children}</PortalShell>
          </ExhibitionProvider>
        </PracticeBoundary>
      </LearningProvider>
    </PortalProvider>
  );
}
