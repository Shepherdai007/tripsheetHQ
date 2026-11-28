// Register before Firebase so its default listener doesn't swallow the click.
self.addEventListener("notificationclick", (event) => {
  event.stopImmediatePropagation();
  event.notification.close();

  let target = new URL("/dashboard", self.location.origin);
  try {
    const requested = new URL(event.notification.data?.url || target, self.location.origin);
    if (requested.origin === target.origin) target = requested;
  } catch { /* Open the dashboard for malformed URLs. */ }

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => client.url === target.href);
    if (existing) {
      await existing.focus();
      return;
    }
    const client = windows.find((candidate) => new URL(candidate.url).origin === target.origin);
    if (client) {
      const navigated = await client.navigate(target.href);
      if (navigated) {
        await navigated.focus();
        return;
      }
    }
    await self.clients.openWindow(target.href);
  })());
});

importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDFXRuGqQ8qmUIe08G8xJh_xcv_vRQDE-U",
  authDomain: "tripsheethq.firebaseapp.com",
  projectId: "tripsheethq",
  storageBucket: "tripsheethq.firebasestorage.app",
  messagingSenderId: "470095071606",
  appId: "1:470095071606:web:c76fc911e0cba7c628d257",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  // Firebase already displays messages carrying a notification payload.
  if (payload.notification) return;
  const { title, body, url } = payload.data || {};
  return self.registration.showNotification(title || "TripSheetHQ", {
    body: body || "You have a new message.",
    icon: "/android-chrome-192x192.png",
    badge: "/favicon-32x32.png",
    data: { url },
  });
});
