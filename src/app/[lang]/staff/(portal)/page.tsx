import type { Metadata } from "next";
import { Home } from "@/components/portal/Home";

export const metadata: Metadata = { title: "Aratta Staff · Home" };

export default function HomePage() {
  return <Home />;
}
