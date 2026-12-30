import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Aratta Admin | Content Operations",
  description: "Private content operations workspace for the Aratta Expo cinematic website.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  // News, listings and requests are managed in the staff portal, behind sign-in.
  // This older panel stays for a site that runs without the database.
  if (isSupabaseConfigured()) redirect("/fa/staff/website");
  return <AdminPanel />;
}
