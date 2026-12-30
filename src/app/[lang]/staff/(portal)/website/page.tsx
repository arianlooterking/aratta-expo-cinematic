import type { Metadata } from "next";
import { Website } from "@/components/portal/website/Website";

export const metadata: Metadata = { title: "Aratta Staff · Website" };

export default function WebsitePage() {
  return <Website />;
}
