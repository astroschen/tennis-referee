/*
 * Service Worker 缓存策略
 * 关键修复：此前为 cache-first，会长期吐出缓存里的旧 index.html / 旧入口脚本，
 * 导致「刷新后样式丢失、页面仍是旧版」且无法自愈。现改为：
 *   - 导航请求（HTML）：network-first —— 永远优先拿最新的 index.html
 *   - 静态资源（带 hash）：stale-while-revalidate —— 先用缓存秒开，后台更新
 *   - 只缓存真正的静态资源：非导航请求的 HTML 响应、开发服务器的模块路径一律不入缓存
 *   - activate 时清理所有旧版本缓存
 */
const CACHE = 'tennis-referee-v3'
const CURRENT_CACHES = [CACHE]

// HTML 响应不能当脚本 / 样式用，否则浏览器会报 MIME type 错误
function isHtml(res) {
  return (res.headers.get('content-type') || '').includes('text/html')
}

// Vite 开发服务器的模块路径（万一有人把构建产物和开发服务器放在同一个源上）
function isDevPath(url) {
  return url.pathname.startsWith('/@') || url.pathname.startsWith('/node_modules/')
}

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !CURRENT_CACHES.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // 页面导航：network-first，保证 index.html 永远最新
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {})
          return res
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match(new URL('index.html', self.registration.scope).href))
        )
    )
    return
  }

  // 静态资源：stale-while-revalidate
  e.respondWith(
    caches.match(req).then((hit) => {
      const usable = hit && !isHtml(hit) ? hit : undefined
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic' && !isHtml(res) && !isDevPath(url)) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {})
          }
          return res
        })
        .catch(() => usable)
      return usable || network
    })
  )
})
