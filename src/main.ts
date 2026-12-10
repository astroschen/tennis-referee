import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './styles.css'

const app = createApp(App)
app.use(createPinia())
app.mount('#root')

// Service Worker 只在生产构建里注册。
// 开发时 localhost:5173 是多个项目共用的源，SW 的作用域是整个源，
// 会把别的开发服务器的模块（/@vite/client、/@fs/…、/node_modules/…）也缓存进来，
// 之后给另一个项目返回旧模块甚至 HTML，表现为「env.mjs 的 MIME type 是 text/html」这类报错。
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
    })
  } else {
    // 清掉以前在开发模式下注册的 SW 和它的缓存（只删 tennis-referee-* 缓存，不动 localStorage 里的比赛数据）
    void dropDevServiceWorker()
  }
}

async function dropDevServiceWorker() {
  try {
    const regs = await navigator.serviceWorker.getRegistrations()
    for (const reg of regs) {
      const url = reg.active?.scriptURL ?? reg.waiting?.scriptURL ?? reg.installing?.scriptURL
      if (!url) continue
      // 同一源上可能有别的项目的 SW，只注销本项目的那一个
      const source = await fetch(url, { cache: 'no-store' }).then((r) => r.text())
      if (source.includes('tennis-referee-')) await reg.unregister()
    }
    await clearOwnCaches()
    // SW 注销后仍可能有在途的缓存写入，稍等再清一次
    setTimeout(() => void clearOwnCaches(), 800)
  } catch {
    /* 开发服务器已关闭等情况，忽略 */
  }
}

async function clearOwnCaches() {
  for (const key of await caches.keys()) {
    if (key.startsWith('tennis-referee-')) await caches.delete(key)
  }
}
