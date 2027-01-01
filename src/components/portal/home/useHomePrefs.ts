"use client";

import { useCallback, useEffect, useMemo } from "react";
import { localDayKey } from "@/lib/portal/format";
import { countOpening, ownAreas, readHomePrefs, readUsage, suggest, usualShortcuts, visibleAreas, type HomePrefs, type Rights } from "@/lib/portal/home-feed";
import { canManageWebsite } from "@/lib/portal/website";
import { useNow, usePersistentState, usePortal } from "../PortalProvider";
import { homePagesFor } from "./pages";

const prefsKey = (id: string) => `aratta.portal.home.v1.${id}`;
const usageKey = (id: string) => `aratta.portal.usage.v1.${id}`;

/** How this person arranged their first page, on this device, and what it suggests to them. */
export function useHomePrefs() {
  const { user, can } = usePortal();
  const now = useNow();
  const [raw, setRaw] = usePersistentState<string>(prefsKey(user.id), "");
  const [usageRaw] = usePersistentState<string>(usageKey(user.id), "");
  const prefs = useMemo(() => readHomePrefs(raw), [raw]);
  const save = useCallback((next: HomePrefs | null) => setRaw(next ? JSON.stringify(next) : ""), [setRaw]);
  const rights = useMemo<Rights>(() => ({ role: user.role, departments: user.departments, finance: can.finance, website: canManageWebsite(user), manage: can.manage }), [user, can.finance, can.manage]);
  const seen = useMemo(() => visibleAreas(rights), [rights]);
  const areas = useMemo(() => ownAreas(rights, prefs.areas), [rights, prefs.areas]);
  const pages = useMemo(() => homePagesFor(can), [can]);
  const shortcuts = useMemo(() => {
    const allowed = new Set(pages.map((p) => p.path));
    return (prefs.shortcuts ?? usualShortcuts(areas, rights)).filter((p) => allowed.has(p));
  }, [prefs.shortcuts, areas, rights, pages]);
  const suggestion = useMemo(
    () => (now ? suggest({ usage: readUsage(usageRaw), shortcuts, pages: pages.map((p) => p.path), areas, seen, declined: prefs.declined, today: localDayKey(new Date(now)) }) : null),
    [now, usageRaw, shortcuts, pages, areas, seen, prefs.declined],
  );
  return { prefs, save, seen, areas, pages, shortcuts, suggestion };
}

/** Counts which pages a person opens. It stays on this device and only serves the suggestions above. */
export function usePageCount(page: string | null) {
  const { user, practice } = usePortal();
  useEffect(() => {
    if (!page || practice) return;
    try {
      const key = usageKey(user.id);
      window.localStorage.setItem(key, JSON.stringify(countOpening(readUsage(window.localStorage.getItem(key) ?? ""), page, localDayKey(new Date()))));
    } catch {
      // Storage blocked: no suggestions, nothing else changes.
    }
  }, [page, practice, user.id]);
}
