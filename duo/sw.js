/* eslint-env serviceworker */
// 앱을 닫아 두었을 때 온 알림을 띄우고, 누르면 앱을 연다. 화면이나 기록은 저장하지 않는다.
// 보내는 쪽은 supabase/functions/worker, 받는 쪽은 src/features/notifications/push.web.ts
const BOX = 'dodandodan-push';
const here = self.registration.scope;
// 아이폰과 맥의 사파리는 알림을 띄우지 않고 넘기면 더는 보내 주지 않는다
const mustShow = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// 같은 주소에 다른 서비스도 있다. 도단도단 창만 고른다
const windows = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((w) => w.url.startsWith(here));

self.addEventListener('push', (e) => e.waitUntil((async () => {
  let m;
  try { m = e.data.json(); } catch { return; }
  if (navigator.setAppBadge) await navigator.setAppBadge(m.unread || 0).catch(() => undefined);
  // 앱을 보고 있으면 앱 안에서 알려 준다
  if (!mustShow && (await windows()).some((w) => w.focused)) return;
  await self.registration.showNotification(m.title, { body: m.body, tag: m.id, icon: `${here}icon-192.png`, lang: 'ko', data: { type: m.type, data: m.data, noticeId: m.id } });
})()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    // 꺼져 있던 앱은 켜진 뒤에, 켜져 있던 앱은 바로 이것을 읽고 그 화면으로 간다
    const box = await caches.open(BOX);
    await box.put(`${here}opened`, new Response(JSON.stringify({ ...e.notification.data, at: Date.now() })));
    const open = await windows(), w = open.find((x) => x.focused) ?? open[0];
    if (!w) return void (await self.clients.openWindow(here));
    await w.focus().catch(() => undefined);
    w.postMessage('dodandodan-opened');
  })());
});
