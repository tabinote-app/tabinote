// 旅途誌 TabiNote — 輕量級 Service Worker
// 提供 PWA 安裝資格與基礎離線快取支援（不干擾 Firebase 即時雲端同步）

const CACHE_NAME = 'tabinote-pwa-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// 安裝階段：預先快取核心檔案
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch(() => {});
    })
  );
  self.skipWaiting();
});

// 啟用階段：清除舊版本快取
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 請求攔截：優先走網路取得最新版，離線時自動回退使用快取
self.addEventListener('fetch', (event) => {
  const req = event.request;
  // 略過非 GET 請求與 Firebase / Gemini API 呼叫
  if (
    req.method !== 'GET' ||
    req.url.includes('firestore.googleapis.com') ||
    req.url.includes('identitytoolkit.googleapis.com') ||
    req.url.includes('generativelanguage.googleapis.com')
  ) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});