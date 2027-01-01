import type { Metadata } from "next";
import { Equipment } from "@/components/portal/equipment/Equipment";

export const metadata: Metadata = { title: "Aratta Staff · Equipment" };

export default function EquipmentPage() {
  return <Equipment />;
}
