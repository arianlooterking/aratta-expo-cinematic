import { collectionKey, type AnyRow, type PortalStore } from "../portal/store.ts";
import type { PortalTable } from "../portal/types";

/** A whole table from the portal's store, once it has arrived. */
export function tableRows(store: PortalStore, table: PortalTable, wait = 15_000): Promise<readonly AnyRow[]> {
  return new Promise((resolve, reject) => {
    const key = collectionKey(table, null);
    let stop: (() => void) | null = null;
    let over = false;
    const finish = (end: () => void) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      stop?.();
      end();
    };
    const look = () => {
      const s = store.getSnapshot(key);
      if (s.status === "live" || (s.status === "offline" && s.rows.length)) finish(() => resolve(s.rows));
      else if (s.status === "error" || s.status === "offline") finish(() => reject(new Error(s.error ?? "offline")));
    };
    const timer = setTimeout(() => finish(() => reject(new Error("no answer from the database"))), wait);
    stop = store.subscribe(table, null, look);
    if (over) stop();
    else look();
  });
}
