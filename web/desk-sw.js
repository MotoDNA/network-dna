/* DNA Labs 업무 대시보드 — 인터넷이 끊겨도 화면이 열리게 해 주는 파일입니다.
   /desk 주소에만 적용됩니다. 고객 자료는 여기서 다루지 않습니다(기기 저장소에만 있음). */
const CACHE = 'dnadesk-shell-v1';
const SHELL = ['/desk', '/desk.webmanifest', '/images/desk/icon-192.png', '/images/desk/icon-512.png', '/fonts/Pretendard-Variable.woff2', '/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('dnadesk-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isShell = url.pathname === '/desk' || url.pathname === '/desk.html' || SHELL.includes(url.pathname);
  if (!isShell) return;
  // 먼저 새 것을 받아 보고, 안 되면 저장해 둔 것을 보여 줍니다.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(url.pathname === '/desk.html' ? '/desk' : url.pathname, copy));
        }
        return res;
      })
      .catch(() => caches.match(url.pathname === '/desk.html' ? '/desk' : url.pathname).then((r) => r || caches.match('/desk')))
  );
});
