/*
 * Service worker de los avisos del equipo (components/features/avisos/).
 *
 * Existe solo porque en Android Chrome las notificaciones deben salir de un
 * service worker (registration.showNotification). A propósito NO tiene handler
 * de `fetch`: no cachea ni intercepta nada del sitio.
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = new URL((event.notification.data && event.notification.data.url) || "/dashboard/asistente", self.location.origin);
  // Solo rutas del mismo sitio.
  if (destino.origin !== self.location.origin) return;

  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const abierta = ventanas.find((c) => new URL(c.url).origin === self.location.origin);
      if (abierta) {
        let enfocada = false;
        try {
          await abierta.focus();
          enfocada = true;
          // navigate() falla en pestañas que este worker aún no controla: entonces basta con enfocarla.
          if (new URL(abierta.url).pathname !== destino.pathname && "navigate" in abierta) await abierta.navigate(destino.href);
        } catch {
          /* nada */
        }
        if (enfocada) return;
      }
      await self.clients.openWindow(destino.href);
    })()
  );
});
