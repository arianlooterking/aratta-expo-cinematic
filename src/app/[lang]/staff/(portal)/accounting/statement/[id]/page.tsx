import type { Metadata } from "next";
import { Statement } from "@/components/portal/accounting/Statement";

export const metadata: Metadata = { title: "Aratta Staff · Statement" };

export default async function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Statement companyId={id} />;
}
