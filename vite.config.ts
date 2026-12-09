import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 配置文件在 Node 里运行，而 tsconfig 没有引入 Node 类型，这里补一个最小声明
declare const process: { env: Record<string, string | undefined> }

// 部署到 GitHub Pages 的项目页时，站点位于 /<仓库名>/ 子路径下，资源必须带这个前缀。
// GitHub Actions 会自动设置 GITHUB_ACTIONS 与 GITHUB_REPOSITORY（形如 owner/repo）。
// 本地开发与自动化测试保持根路径，行为不变。
const repoName = (process.env.GITHUB_REPOSITORY ?? 'astroschen/tennis-referee').split('/')[1]
const base = process.env.GITHUB_ACTIONS === 'true' ? `/${repoName}/` : '/'

export default defineConfig({
  base,
  plugins: [vue()],
  server: {
    // 允许局域网设备（手机/iPad）通过本机 IP 访问开发服务器
    host: true,
    port: 5173,
    strictPort: true,
  },
})
