import type { Metadata } from "next";
import { DocumentShell } from "@/components/DocumentShell";
import { NotFoundView } from "@/components/NotFoundView";
import "./globals.css";

// Addresses that match no route skip every layout, so this page brings its own.
export const metadata: Metadata = {
  title: "صفحه پیدا نشد | اَرَتَ",
  robots: { index: false, follow: true },
};

export default function GlobalNotFound() {
  return (
    <DocumentShell lang="fa">
      <NotFoundView />
    </DocumentShell>
  );
}
