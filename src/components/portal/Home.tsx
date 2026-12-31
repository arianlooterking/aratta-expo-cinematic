"use client";

import { useSearchParams } from "next/navigation";
import { MyHome } from "./MyHome";
import { Overview } from "./Overview";
import { usePortal } from "./PortalProvider";

/** Managers start with the whole exhibition, everyone else with their own work. */
export function Home() {
  const { can } = usePortal();
  const overview = useSearchParams()?.get("view") === "overview";
  return can.manage || overview ? <Overview /> : <MyHome />;
}
