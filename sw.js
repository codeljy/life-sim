/* ==========================================================================
   人生模拟器 · 小学时代  |  Service Worker（离线缓存）
   --------------------------------------------------------------------------
   策略：
   - 安装时预缓存全部静态资源（绕过 HTTP 缓存取最新版本），随后立即接管页面
   - 页面导航：网络优先，断网 / 超时回退到缓存的 index.html
   - 其余同源资源：先用缓存秒开，同时后台更新（stale-while-revalidate）
   - 发版规则：每次更新游戏文件后，把下面的 CACHE_VERSION 递增（v1 → v2 …），
     同时把 data.js 的 APP_VERSION / APP_BUILD 改成同号与当天日期（页面会显示出来），
     新版本 SW 安装时会把全部资源重新预缓存一遍，并清掉旧缓存
   ========================================================================== */

const CACHE_VERSION = 'v13';
const CACHE_NAME = 'life-sim-' + CACHE_VERSION;
const SCOPE = self.registration.scope;

/* 需要离线可用的核心资源（相对 sw.js 所在目录） */
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './events.js',
  './events2.js',
  './game.js',
  './ui.js',
  './pwa.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

/* ---------- 安装：预缓存最新资源 ---------- */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

/* ---------- 激活：清理旧版本缓存并接管所有页面 ---------- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('life-sim-') && key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* ---------- 请求拦截 ---------- */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* 不缓存 sw.js 本身，否则永远收不到新版本 */
  if (url.pathname === new URL('sw.js', SCOPE).pathname) return;

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req));
  } else {
    event.respondWith(staleWhileRevalidate(req));
  }
});

/* 页面导航：网络优先（保证拿到最新 HTML），失败时回退缓存 */
async function networkFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok) cache.put(req, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = (await cache.match(req, { ignoreSearch: true }))
      || (await cache.match(SCOPE))
      || (await cache.match(SCOPE + 'index.html'));
    if (cached) return cached;
    return new Response(
      '<!DOCTYPE html><meta charset="utf-8"><title>离线了</title><p style="font:16px/1.8 sans-serif;padding:40px;text-align:center">当前离线，而且还没有缓存到游戏页面。联网后再打开一次就能离线玩了。</p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

/* 静态资源：先用缓存（秒开），后台顺手拉新版本更新缓存 */
async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req, { ignoreSearch: true });

  const network = fetch(req)
    .then((res) => {
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);

  if (cached) return cached;

  const fresh = await network;
  if (fresh) return fresh;

  return new Response('', { status: 504, statusText: 'Offline' });
}

/* 允许页面主动触发更新（保留给调试用） */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
