import type { Metadata } from "next";
import { Contracts } from "@/components/portal/contracts/Contracts";

export const metadata: Metadata = { title: "Aratta Staff · Contracts" };

export default function ContractsPage() {
  return <Contracts />;
}
