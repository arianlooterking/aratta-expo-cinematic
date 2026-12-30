"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Contact } from "@/lib/public-requests";
import type { InquiryKind, InquiryProblem } from "@/lib/website-inquiry";

// One question per page load, shared by every form on it.
let asked: Promise<boolean> | null = null;
let available = false;
const listeners = new Set<() => void>();

function ask() {
  asked ??= fetch("/api/inquiry", { headers: { accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((b: { available?: boolean } | null) => Boolean(b?.available))
    .catch(() => false)
    .then((v) => {
      available = v;
      listeners.forEach((l) => l());
      return v;
    });
  return asked;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** True once the office inbox answered; until then the forms offer the email route. */
export function useInbox() {
  useEffect(() => void ask(), []);
  return useSyncExternalStore(subscribe, () => available, () => false);
}

export type OutgoingInquiry = {
  kind: InquiryKind;
  lang: "fa" | "en";
  contact: Contact;
  exhibition?: string;
  area?: number | null;
  message: string;
  /** Hidden field; people leave it empty. */
  website?: string;
};

export type SendState = { status: "idle" | "sending" } | { status: "sent"; reference: string | null } | { status: "failed"; problem: InquiryProblem };

export function useSendInquiry() {
  const [state, setState] = useState<SendState>({ status: "idle" });
  async function send(q: OutgoingInquiry) {
    if (state.status === "sending") return;
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: q.kind, locale: q.lang, ...q.contact, exhibition: q.exhibition ?? "", area: q.area ?? null, message: q.message, website: q.website ?? "" }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; reference?: string | null; problem?: InquiryProblem } | null;
      if (body?.ok) {
        rememberContact(q.contact);
        setState({ status: "sent", reference: body.reference ?? null });
      } else {
        setState({ status: "failed", problem: body?.problem ?? "unknown" });
      }
    } catch {
      setState({ status: "failed", problem: "offline" });
    }
  }
  return { state, send, reset: () => setState({ status: "idle" }) };
}

const CONTACT_KEY = "aratta.contact";

/** The visitor's own details, kept in their browser so the next form is filled in. */
export function rememberContact(c: Contact) {
  try {
    window.localStorage.setItem(CONTACT_KEY, JSON.stringify(c));
  } catch {
    /* storage blocked */
  }
}

export function rememberedContact(): Contact | null {
  try {
    const c = JSON.parse(window.localStorage.getItem(CONTACT_KEY) ?? "null") as Partial<Contact> | null;
    return c ? { name: String(c.name ?? ""), company: String(c.company ?? ""), email: String(c.email ?? ""), phone: String(c.phone ?? "") } : null;
  } catch {
    return null;
  }
}
