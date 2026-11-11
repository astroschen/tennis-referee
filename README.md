# 网球裁判记分

> 面向裁判/教练的纯前端网球计分工具。实时记分、状态提示、逐分技术统计，数据可导出为 JSON 自行留存。
> 无后端、无账号、无数据上传，所有信息只存在你自己的浏览器里。

![技术栈](https://img.shields.io/badge/Vue-3.5-42b883) ![构建](https://img.shields.io/badge/Vite-5.4-646cff) ![类型](https://img.shields.io/badge/TypeScript-5.5-3178c6) ![测试](https://img.shields.io/badge/tests-4%20suites-passing-7ac97a)

---

## 目录

- [它解决什么问题](#它解决什么问题)
- [功能一览](#功能一览)
- [快速开始](#快速开始)
- [使用指南](#使用指南)
- [技术架构](#技术架构)
- [项目结构](#项目结构)
- [核心设计](#核心设计)
- [数据格式](#数据格式)
- [测试](#测试)
- [部署](#部署)
- [常见问题](#常见问题)
- [浏览器支持](#浏览器支持)

---

## 它解决什么问题

当裁判面对一场比赛，真正难的不是按分数，而是**随时知道现在的状态**。这个工具围绕三个具体痛点设计：

| 痛点 | 解决方案 |
| --- | --- |
| **记不住谁是谁** | 每个选手除名字外可绑定 8 色徽章 + 特征标签（左手拍/戴眼镜/长发/上网型…）+ 备注（红衣、发球上网多）。记分牌与场地图全程用颜色区分对手 |
| **不知道当前状态** | 记分牌下方常驻报分提示：当前发球方、发球区（平分区/占先区，以裁判椅为参照的左区/右区）、局点/盘点/赛点/破发点/决胜分、换边提醒 |
| **技术统计要靠回忆** | 逐分记录 ACE、双误、发球直得、制胜分、非受迫/受迫失误、一发失误、擦网重发；比赛结束自动聚合为 14 项技术指标 |

---

## 功能一览

### 赛前设置
- **单打 / 双打** 切换，双打可分别指定 A、B 两队的**先发球员**
- **赛制**：1 盘决胜 / 3 盘 2 胜 / 5 盘 3 胜
- **每盘局数**：先胜 4 局 / 先胜 6 局
- **占先规则**：占先制（AD） / 无占先（平分决胜一分）
- **决胜盘格式**：抢七(7分) / 超级抢十(10分) / 长盘(净胜 2 局)
- **先发球队** 与 **场地站位**（A 方在左半场或右半场）
- 三步向导，选手名、颜色、特征一次配齐

### 记分
- **广播式记分牌**：盘 / 局 / 分三栏，队伍色条 + 头像 + 发球标记
- **两种记分模式**可随时切换
  - `快速模式`：点大按钮直接得分，随后弹出补标记抽屉
  - `详细模式`：每分先选发球（一发/二发/擦网）与结束方式，再确认
- **发球示意图**：俯视网球场，含球网、裁判椅、底线色条、双方站位、发球位、发球轨迹虚线箭头、高亮对角接发区
  - 以**裁判椅为参照**标注左区 / 右区
  - 换边后选手与场地**自动交换**
  - 颜色**绑定队伍身份**，位置**绑定几何**，两者互不干扰（避免换边后颜色错位）
- **补标记抽屉**：手动关闭，不会自动消失
- **撤销一分**：任何时候可回退，纠正误操作
- **语音报分**（Web Speech API，zh-CN）：每分结束后自动朗读比分与发球方
- **本局回看**：最近 5 分的得分方式串

### 统计与数据
- **整场统计**：14 项指标 —— 总得分、局数、盘数、一发成功率、一发得分率、二发得分率、ACE、双误、发球直得、制胜分、非受迫失误、受迫失误、发球局保发、破发点转化
- **逐分历史**：盘/局定位、得分方式、发球员、一发失误、擦网次数
- **各盘比分**：含抢七比分
- **导出**：复制 JSON 或下载 `.json` 文件
- **导入**：粘贴 JSON 即刻恢复整场比赛
- **自动暂存**：localStorage，刷新/关标签页不丢数据

### 体验
- 深色 / 浅色双主题（浅色模式专为户外强光环境）
- PWA：可「添加到主屏」，离线可用
- iPad 双栏布局（≥700px 宽自动切换），手机竖屏单栏
- 设计令牌驱动的 CSS 变量体系，两主题共用一套类名

---

## 快速开始

### 环境要求

- **Node.js ≥ 18**（推荐 20+）
- 现代浏览器（Chrome / Edge / Safari / Firefox 最新版）

### 安装与运行

```bash
# 安装依赖
npm install

# 启动开发服务器（已配置 host: true，可被局域网设备访问）
npm run dev
```

打开终端提示的地址即可使用：

```
本地：   http://localhost:5173/
局域网： http://<你的内网IP>:5173/     # 手机 / iPad 直接访问
```

> **局域网访问打不开？** Windows 防火墙可能拦截了 Node.js。
> 以管理员身份运行 PowerShell：
> ```powershell
> netsh advfirewall firewall add rule name="Vite 5173" dir=in action=allow protocol=TCP localport=5173
> ```

### 构建与预览

```bash
# 类型检查 + 生产构建（产物在 dist/）
npm run build

# 本地预览生产产物
npm run preview
```

`dist/` 是纯静态文件，可直接扔到任意静态托管（Vercel / Netlify / GitHub Pages / Nginx）。

---

## 使用指南

### 一场典型流程

1. **首页** → 选单打/双打 → 填 2（或 4）位选手的姓名、颜色、特征 → 下一步
2. **赛制页** → 选盘制、局数、占先规则、决胜盘格式 → 下一步
3. **开赛页** → 选谁先发球（双打还要选各队先发球员）、A 方在左还是在右 → 开始比赛
4. **记分页** → 点「选手X 得分」大按钮 → 比分自动更新、语音播报 → 需要时在补标记抽屉里补 ACE/双误/擦网等
5. 打完一局自动提示换边，场地图同步交换双方站位
6. 比赛结束后 → **统计页**查看 14 项数据 → **更多页**导出 JSON 存档

### 标记的视角约定

所有结束方式（ACE、制胜分、非受迫失误…）都**以得分方视角**记录，即「这一分是怎么赢下来的」。误记录了就在补标记抽屉改，或直接「撤销本分」重来。

### 快捷操作

| 操作 | 位置 |
| --- | --- |
| 撤销一分 | 记分页右上角 / 更多页 |
| 补标记 | 得分后自动弹出的抽屉，或记分页「标记上一分」区 |
| 切换记分模式 | 更多页 → 记分模式 |
| 清空比分（保留选手与赛制） | 更多页 → 比赛操作 |
| 开始新比赛 | 更多页 → 比赛操作（会二次确认） |

---

## 技术架构

```
┌─────────────────────────────────────────────────────┐
│                    浏览器 (纯前端)                    │
├─────────────────────────────────────────────────────┤
│  视图层 (Vue 3 SFC)                                  │
│  Setup / Scoring / Court / Stats / History / More    │
├─────────────────────────────────────────────────────┤
│  状态层 (Pinia)                                      │
│  useStore: data · uiMode · speechOn · theme · page   │
├─────────────────────────────────────────────────────┤
│  逻辑层 (纯函数，无框架依赖) ★                        │
│  engine.ts  → derive(config, log) → DerivedState     │
│  stats.ts   → computeStats(config, log) → TeamStats[] │
├─────────────────────────────────────────────────────┤
│  存储层                                               │
│  localStorage (自动暂存) + JSON 导出/导入 (手动存档)  │
└─────────────────────────────────────────────────────┘
```

### 技术选型

| 层 | 选型 | 理由 |
| --- | --- | --- |
| 框架 | **Vue 3**（`<script setup>` + Composition API） | 响应式派生状态写起来最直观；模板语法接近 HTML，上手成本低 |
| 构建 | **Vite 5** | 冷启动毫秒级，HMR 快，局域网 `host: true` 一行配好 |
| 语言 | **TypeScript 5** | 比分、赛制这类状态多且易错的逻辑，靠类型系统兜底 |
| 状态 | **Pinia** | Vue 官方推荐，体积小，无样板代码，`watch` 直接接持久化 |
| 样式 | **原生 CSS + CSS 变量** | 无预处理器依赖；设计令牌集中在 `:root`，深浅主题只换变量值 |
| 测试 | **puppeteer-core**（复用系统 Chrome） | 不下载 200MB 浏览器，直接跑真实端到端 |

> 本项目原为 React 18 + Zustand 实现，后整体迁移至 Vue 3。得益于「逻辑层与框架解耦」的设计，`engine.ts` / `stats.ts` / `palette.ts` / `types.ts` / `speech.ts` / `styles.css` **一行未改**。
> **存量数据完全兼容**：localStorage 沿用同一 key `tennis-referee-v1` 与同一数据结构，React 版存的比赛和导出的 JSON 无需迁移即可在 Vue 版打开。

---

## 项目结构

```
tennis-referee/
├── index.html              # 入口 HTML（含 app-version 缓存标记）
├── vite.config.ts          # Vite 配置（plugin-vue + 局域网 host）
├── tsconfig.json
├── public/
│   ├── manifest.webmanifest# PWA 清单
│   ├── sw.js               # Service Worker（network-first 导航策略）
│   └── icon.svg
├── src/
│   ├── main.ts             # 应用引导：createApp + Pinia
│   ├── App.vue             # 根组件：Setup 引导 ↔ 主界面
│   ├── store.ts            # Pinia store + localStorage 持久化
│   ├── types.ts            # 全局类型定义
│   ├── engine.ts           # ★ 规则引擎（比分/发球/换边/局点…）
│   ├── stats.ts            # ★ 统计聚合（14 项指标）
│   ├── palette.ts          # 8 色选手调色板
│   ├── speech.ts           # 语音播报封装
│   ├── styles.css          # 全局样式 + 设计令牌 + 响应式
│   └── components/
│       ├── Setup.vue       # 三步赛前向导
│       ├── PlayerEditor.vue# 选手编辑卡（颜色/特征/备注）
│       ├── Scoring.vue     # 主记分页
│       ├── Court.vue       # 发球示意图（SVG）
│       ├── Stats.vue       # 整场统计
│       ├── History.vue     # 逐分历史
│       ├── More.vue        # 设置与数据（导入导出）
│       └── NavBar.vue      # 底部导航
└── scripts/                # 自动化测试
    ├── engine-test.mjs     # 规则引擎回归
    ├── e2e-check.mjs       # 全流程端到端
    ├── doubles-check.mjs   # 双打专项
    ├── compat-check.mjs   # React 版存量数据兼容性
    └── measure-court.mjs  # 场地图文字溢出测量
```

---

## 核心设计

### 1. Append-only 日志驱动

整个应用**只有一份真相来源**：`PointRecord[]`（逐分日志）。

```
用户点击「得分」
      │
      ▼
  追加一条 PointRecord 到 log
      │
      ▼
  derive(config, log)  ← 纯函数，重放全部日志
      │
      ▼
  DerivedState { 比分 / 发球方 / 发球区 / 局点 / 赛点 / 换边 / 站位 ... }
```

所有显示内容都是**派生值**，不是被维护的状态。由此自然获得：

- **撤销** = 日志截断一位
- **导入** = 载入日志后重放
- **导出** = 直接复制日志
- **一致** = 不存在「比分和统计对不上」的中间态

### 2. 规则引擎

`engine.ts` 是不含任何框架依赖的纯函数模块，处理：

- 占先制（AD）与无占先（平分决胜一分）
- 6-6 抢七 / 超级抢十 / 长盘决胜
- 抢七 1-2-2 发球轮转、抢七每 6 分换边
- 奇数局后换边（第 1、3、5…局）
- 双打各队先发球员轮转
- 局点 / 盘点 / 赛点 / 破发点 / 决胜分判定
- 换边后双方站位自动交换（`sideFlips` 计数 + `config.team0Left`）

### 3. 发球示意图的两条原则

- **颜色绑定身份** —— 红/蓝永远代表 A 方/B 队，与站在哪一边无关
- **位置绑定几何** —— 左右由 `serverLeft = serverTeam === 0 ? team0Left : !team0Left` 推导

这两条分开处理，换边时才不会出现「林佳宏发球但显示成对方颜色」这类误导。

### 4. Service Worker 缓存策略

| 请求类型 | 策略 | 原因 |
| --- | --- | --- |
| 导航（HTML） | `network-first` | 保证永远拿最新 `index.html`，避免刷新后仍是旧版 |
| 静态资源 | `stale-while-revalidate` | 先用缓存秒开，后台静默更新 |

> 早期版本用 cache-first，会长期吐出缓存里的旧页面，导致「刷新后样式丢失且无法自愈」。现在改掉后，建议首次强刷一次清除旧缓存。

---

## 数据格式

### 导出结构

```jsonc
{
  "version": 1,
  "config": {
    "mode": "doubles",          // 'singles' | 'doubles'
    "setsToWin": 2,
    "gamesPerSet": 6,
    "noAd": false,              // true = 无占先
    "finalSetFormat": "tiebreak", // 'tiebreak' | 'super_tb' | 'long'
    "firstServer": 0,           // 0 = A 方先发
    "firstServerPlayer": [1, 0],// 双打：A队第2位、B队第1位先发
    "team0Left": true           // 开赛时 A 方是否在左半场
  },
  "players": [
    { "name": "甲一", "color": "red", "traits": ["左手拍"], "note": "" }
  ],
  "log": [
    {
      "seq": 1,                // 第几分
      "set": 0, "game": 0,     // 所属盘/局
      "server": 0,             // 发球方
      "serverPlayer": 1,       // 发球员在 players 中的下标
      "receiver": 1,
      "winner": 0,             // 得分方
      "endType": "ace",        // 'ace'|'double_fault'|'serve_winner'|'winner'|'unforced_error'|'forced_error'|'unknown'
      "firstServeIn": true,
      "lets": 0,               // 擦网重发次数
      "ts": 1762828800000
    }
  ],
  "startedAt": 1762828800000,
  "finishedAt": null,
  "app": "tennis-referee",     // 导出时附加
  "exportedAt": "2026-11-11T..." // 导出时附加
}
```

### 导入规则

- 接受顶层为比赛数据，或包在 `{ data: {...} }` 里
- `version` 必须为 `1`
- `players` 数量必须匹配模式（单打 2 人 / 双打 4 人）
- `log` 中 `winner`、`server` 必须是 0 或 1
- 校验不通过会给出明确的中文错误提示

---

## 测试

项目带 4 套自动化测试，覆盖规则正确性与真实交互。

```bash
npm test              # 类型检查 + 全部 4 套测试
npm run typecheck     # vue-tsc --noEmit
npm run test:engine   # 规则引擎回归
npm run test:e2e      # 端到端全流程（真实 Chrome）
npm run test:doubles  # 双打专项
npm run test:compat   # 存量数据兼容性
```

**测试环境要求**：端到端测试用 `puppeteer-core` 复用系统已装的 Chrome（默认路径 `C:/Program Files/Google/Chrome/Application/chrome.exe`）。若装在其他位置，改 `scripts/*.mjs` 里的 `CHROME` 常量即可。

**覆盖内容**

| 套件 | 覆盖 |
| --- | --- |
| `engine-test` | 占先/AD 判定、no-ad 决胜分、发球方交替、奇数局换边与站位交换、6-6 抢七、双打先发球员轮转、旧数据缺省兼容 |
| `e2e-check` | 三步向导、单打队伍标签、记分、补标记抽屉不自动消失、擦网计数、撤销、14 项统计、逐分历史、导出 JSON 合法性、主题切换、导入往返、刷新持久化、iPad/手机视口 |
| `doubles-check` | 双打 4 卡布局、A/B 队先发球员选择、双打队名渲染、换边后站位自动交换 |
| `compat-check` | React 版写入的 localStorage 被 Vue 版正确读取（双打/主题/uiMode/team0Left 全部还原） |

测试截图输出到 `screenshots/` 目录。

---

## 部署

### 静态托管

```bash
npm run build     # 产物在 dist/
```

`dist/` 可直接部署到任何静态服务器。当前 `vite.config.ts` 未设置 `base`（默认根路径 `/`）；若要部署到子路径（如 `https://example.com/tennis/`），需在 `defineConfig` 中加上 `base: '/tennis/'`。

### 局域网使用（裁判台/iPad）

`npm run dev` 已开启 `host: true`，同一 Wi-Fi 下的手机/iPad 用 `http://<内网IP>:5173/` 访问。

生产部署同理，把 `dist/` 放到任意内网 Web 服务即可。

### PWA 安装

iOS Safari：分享 → 添加到主屏幕
Android Chrome：菜单 → 安装应用

安装后可全屏运行并离线使用。

---

## 常见问题

**Q：刷新后页面还是旧的 / 样式不对？**
之前版本 Service Worker 用 cache-first 缓存了旧页面。已修复为 network-first。请**强刷一次**（Ctrl/Cmd + Shift + R）清除旧缓存。

**Q：数据存在哪里？会不会上传？**
只存在浏览器的 localStorage（key `tennis-referee-v1`），不会上传到任何服务器。换浏览器、清理浏览器数据会丢失，**重要比赛请及时导出 JSON**。

**Q：换设备怎么继续？**
在旧设备「更多页 → 导出比赛数据 → 复制 JSON」，在新设备「更多页 → 导入比赛数据」粘贴即可。

**Q：语音不播报？**
浏览器需要授权语音合成；部分浏览器要求用户先有交互才能播放。检查「更多页 → 辅助功能 → 语音报分」已开启。

**Q：想改规则 / 加功能？**
规则都在 `src/engine.ts`，是纯函数、无框架依赖，改完跑 `npm run test:engine` 验证即可。

---

## 浏览器支持

| 浏览器 | 最低版本 |
| --- | --- |
| Chrome / Edge | 90+ |
| Safari (iOS/macOS) | 15.4+ |
| Firefox | 90+ |

需要支持 ES2020、CSS 变量、SVG、`localStorage`、Web Speech API（可选，缺失时自动降级）。

---

## License

MIT
