import type { Metadata } from "next";
import { Suspense } from "react";
import { Learn } from "@/components/portal/learn/Learn";

export const metadata: Metadata = { title: "Aratta Staff · Learning" };

export default function LearnPage() {
  return (
    <Suspense>
      <Learn />
    </Suspense>
  );
}
