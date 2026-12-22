/**
 * =============================================================================
 * public/sw.js — Service Worker Leve para Notificações Reais no Android/PWA
 * =============================================================================
 * No Chrome Android (PWA), notificações na barra superior do celular exigem
 * um Service Worker ativo (`registration.showNotification`).
 * Este arquivo NÃO faz cache agressivo de páginas (evitando versões antigas
 * presas no celular) — atua exclusivamente para exibir notificações reais e
 * abrir a tela correta do pedido quando o usuário toca no aviso.
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.navigate(targetUrl).catch(() => {});
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
