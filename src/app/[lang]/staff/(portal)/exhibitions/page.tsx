import type { Metadata } from "next";
import { Exhibitions } from "@/components/portal/exhibitions/Exhibitions";

export const metadata: Metadata = { title: "Aratta Staff · Exhibitions" };

export default function ExhibitionsPage() {
  return <Exhibitions />;
}
