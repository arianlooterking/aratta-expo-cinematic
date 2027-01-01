// The staff portal's service worker. It does two things only: shows a friendly
// page when the portal is opened without a connection, and opens the right page
// when a notification is tapped. It never stores portal data or pages.
const CACHE = "aratta-staff-offline-1";
const OFFLINE = "/staff-offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("aratta-staff-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match(OFFLINE)) ?? Response.error()));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path;
  if (typeof path !== "string" || !/^\/(fa|en)\/staff(\/|$)/.test(path)) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (list) => {
      const open = list.find((c) => /^\/(fa|en)\/staff(\/|$)/.test(new URL(c.url).pathname));
      if (!open) return self.clients.openWindow(path);
      await open.focus();
      // The page moves by itself, without a reload.
      open.postMessage({ type: "aratta.open", path });
    }),
  );
});
