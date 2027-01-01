import type { Metadata } from "next";
import { Contract } from "@/components/portal/contracts/Contract";

export const metadata: Metadata = { title: "Aratta Staff · Contract" };

export default async function ContractPage({ params }: { params: Promise<{ deal: string }> }) {
  const { deal } = await params;
  return <Contract dealId={deal} key={deal} />;
}
