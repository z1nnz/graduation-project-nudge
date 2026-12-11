"use strict";

// Offline fallback for the installed app: pages always come from the network first;
// only when that fails is the small offline page shown. Nothing else is cached.
const OFFLINE_CACHE = "nudge-offline-v1";
const OFFLINE_PAGE = "./offline.html";
self.addEventListener("install", event => {
  // A failed fetch must not stop the worker (and push) from installing.
  event.waitUntil(caches.open(OFFLINE_CACHE).then(cache => cache.add(OFFLINE_PAGE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith("nudge-offline-") && key !== OFFLINE_CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(async () =>
    (await caches.match(OFFLINE_PAGE, { ignoreSearch: true })) || Response.error()));
});

self.addEventListener("notificationclick", event => {
  if (!event.notification.data?.page) return;
  event.stopImmediatePropagation();
  event.notification.close();
  const url = self.NudgeWebPushCore.townUrl(self.registration.scope, event.notification.data.page);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const town = windows.find(client => new URL(client.url).pathname === new URL(url).pathname);
    if (!town) {
      await self.clients.openWindow(url);
      return;
    }
    const next = await town.navigate(url);
    await next?.focus();
  })());
});

importScripts(
  "./assets/web_push_core.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/9.22.0/firebase-messaging-compat.js",
);


firebase.initializeApp({
  apiKey: "AIzaSyCsvP-r0EygpkhH0Zwzfrl4uFzy6LcbsTQ",
  projectId: "nudge-discipline-app",
  messagingSenderId: "497972469632",
  appId: "1:497972469632:web:cb87819a70c7cb8f2f6b65"
});

firebase.messaging().onBackgroundMessage(payload => {
  const notice = self.NudgeWebPushCore.notification(payload.data);
  if (notice) return self.registration.showNotification(notice.title, notice);
});
