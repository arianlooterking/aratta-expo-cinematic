import type { Metadata } from "next";
import { connection } from "next/server";
import { SystemCheck, type SystemFacts } from "@/components/portal/system/SystemCheck";
import { APP_VERSION } from "@/lib/app-version";
import { providers } from "@/lib/assistant/provider";
import { recentHealth } from "@/lib/platform/health";
import { getStaffSession, hasRole } from "@/lib/platform/session";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Aratta Staff · System" };

export default async function SystemPage() {
  await connection();
  const session = await getStaffSession();
  // Admins only; the page itself says so to anyone else.
  if (session.state !== "unconfigured" && !(session.state === "active" && hasRole(session.staff, "admin"))) return <SystemCheck facts={null} />;
  const ai = providers(process.env);
  const set = (name: string) => Boolean(process.env[name]?.trim());
  // Whether a setting is filled in, never what it holds.
  const facts: SystemFacts = {
    version: APP_VERSION,
    health: await recentHealth(getSupabaseConfig()),
    assistant: ai.length > 0,
    assistantBackup: ai.length > 1,
    outsideAgents: set("SUPABASE_SERVICE_ROLE_KEY"),
    planReading: set("ANTHROPIC_API_KEY"),
    address: process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "") || null,
  };
  return <SystemCheck facts={facts} />;
}
