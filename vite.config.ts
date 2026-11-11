import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    // 允许局域网设备（手机/iPad）通过本机 IP 访问开发服务器
    host: true,
    port: 5173,
    strictPort: true,
  },
})
