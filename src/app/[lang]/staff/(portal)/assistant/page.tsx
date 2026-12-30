import type { Metadata } from "next";
import { Assistant } from "@/components/portal/assistant/Assistant";

export const metadata: Metadata = { title: "Aratta Staff · Assistant" };

export default function AssistantPage() {
  return <Assistant />;
}
