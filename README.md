# 网球裁判记分

> 面向裁判 / 教练的纯前端网球计分工具。实时记分、状态提示、逐分技术统计，数据可导出为 JSON 自行留存。
> 无后端、无账号、无数据上传，所有信息只存在你自己的浏览器里。界面支持中文 / English 一键切换。

[![在线体验](https://img.shields.io/badge/在线体验-astroschen.github.io-2ea44f)](https://astroschen.github.io/tennis-referee/) ![技术栈](https://img.shields.io/badge/Vue-3.5-42b883) ![构建](https://img.shields.io/badge/Vite-5.4-646cff) ![类型](https://img.shields.io/badge/TypeScript-5.5-3178c6) ![测试](https://img.shields.io/badge/tests-5%20suites-passing-7ac97a)

![网球裁判记分：手机就是一块专业记分牌](./docs/images/hero.jpg)

---

## 目录

- [功能亮点](#功能亮点)
- [界面一览](#界面一览)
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

## 功能亮点

| 记分 | 统计 |
| --- | --- |
| ![记分：比分、发球、换边一眼看清](./docs/images/feature-scoring.jpg) | ![统计：每一分都有记录，赛完自动出数据](./docs/images/feature-stats.jpg) |
| **比分、发球、换边一眼看清**<br>局点、盘点、赛点、破发点、换边，状态栏实时提醒；俯视球场图标出发球区，换边后站位自动交换 | **每一分都有记录，赛完自动出数据**<br>14 项技术统计自动聚合；逐分历史带比分，点一下就能改标记 |

| 数据 | 现在就能用 |
| --- | --- |
| ![数据：没网也能用，数据只在你手里](./docs/images/feature-data.jpg) | **在线体验**：<https://astroschen.github.io/tennis-referee/><br><br>手机、平板、电脑浏览器打开即用，不用安装；可以「添加到主屏幕」，没网也能记分。<br><br>单打 / 双打 · 1 盘 / 3 盘 / 5 盘 · 抢五 / 抢七 / 超级抢十 / 长盘 · 占先 / 无占先 |

---

## 界面一览

| 记分（深色） | 记分（浅色） | 双打 | 整场统计 |
| --- | --- | --- | --- |
| ![记分页深色主题](./docs/images/screens/scoring-dark.jpg) | ![记分页浅色主题](./docs/images/screens/scoring-light.jpg) | ![双打记分](./docs/images/screens/doubles.jpg) | ![整场统计](./docs/images/screens/stats.jpg) |
| 逐分历史 | 赛前设置 | 设置与头像 | 导出 / 导入 / 存档 |
| ![逐分历史](./docs/images/screens/history.jpg) | ![赛前设置向导](./docs/images/screens/setup.jpg) | ![设置与选手头像](./docs/images/screens/more-settings.jpg) | ![导出、导入与存档](./docs/images/screens/more-data.jpg) |

平板（宽度 ≥ 700px）自动切换为双栏布局：

<img src="./docs/images/screens/tablet.jpg" width="560" alt="平板双栏布局">

---

## 它解决什么问题

当裁判面对一场比赛，真正难的不是按分数，而是**随时知道现在的状态**。这个工具围绕三个具体痛点设计：

| 痛点 | 解决方案 |
| --- | --- |
| **记不住谁是谁** | 每个选手除名字外可绑定 8 色徽章 + 自定义特征（左手拍/戴眼镜…）+ 备注（红衣、发球上网多）+ **照片头像**（手机直接拍照）。记分牌与场地图全程用颜色区分对手 |
| **不知道当前状态** | 记分牌下方常驻报分提示：第一行是比分与发球方，第二行是发球区（平分区/占先区）与左区/右区，以及局点/盘点/赛点/破发点/决胜分、换边提醒 |
| **技术统计要靠回忆** | 逐分记录 ACE、双误、发球直得、制胜分、非受迫/受迫失误、一发失误、擦网重发；比赛结束自动聚合为 14 项技术指标 |

---

## 功能一览

### 赛前设置
- **三步向导**：1 赛制 → 2 选手 → 3 开赛
- **单打 / 双打** 切换，双打可分别指定 A、B 两队的**先发球员**
- **赛制**：1 盘决胜 / 3 盘 2 胜 / 5 盘 3 胜
- **每盘局数**：先胜 3 局 / 先胜 4 局 / 先胜 6 局
- **占先规则**：占先制（AD） / 无占先（平分决胜一分）
- **决胜盘格式**：抢五(5分) / 抢七(7分) / 超级抢十(10分) / 长盘(净胜 2 局)；1 盘决胜时同样可选
- **抢分制决胜规则**：净胜 2 分 / 1 分决胜（平分一分定胜负），适用于抢五 / 抢七 / 超级抢十（长盘自动隐藏）
- **整盘抢局**：每盘开局直接进入抢局（单抢七 / 单抢十 / 单抢十一 / 自定义目标分），目标分 1–99 可调
- **换边规则**（单选四档，覆盖业余比赛常见玩法，选中即在下方显示规则说明）：
  - **标准规则**：奇数局后换边、抢局每 6 分换边、盘间按总局数奇偶（ITF 规则）
  - **每盘换边**：只在每盘结束后换边，盘内与抢局中不换（校园赛、俱乐部活动常用）
  - **仅抢局内换**：只在抢局中每 6 分换一次，局末与盘间不换（抢十快速赛常用）
  - **不换边**：整场固定场地（内部赛、快闪赛常用）
- **预设赛制**：把常用赛制保存为预设，新开比赛一键套用
- **纯净模式**：只记比分，不记得分方式、不出技术统计（设置页或更多页可开）
- **先发球队** 与 **场地站位**（A 方在左半场或右半场）
- **选手头像**：点击选手头像即可拍照或从相册选图（同一面板可选队色），照片在浏览器内压缩成 144×144 小图，记分牌上显示；开赛后也可在记分牌直接点头像更换
- 选手配置：姓名、头像（点击弹颜色面板）、自定义特征、备注
- **开赛后仍可改赛制与先发球方**（更多页）：按新赛制重放已有比分，原比赛自动存档

### 记分
- **广播式记分牌**：盘 / 局 / 分三栏，队伍色条 + 头像 + 发球标记
- **比赛中改选手**：点记分牌上的名字直接改名；点头像弹出面板换照片、换颜色
- **两种记分模式**可随时切换
  - `快速模式`：点大按钮直接得分，默认不弹抽屉，用「标记上一分」区补标记（可在更多页打开自动弹出，该开关只在快速模式显示）
  - `详细模式`：每分先选发球（一发/二发/擦网）与结束方式，再确认
  - 开启**纯净模式**时只记比分，不询问细节，记分模式暂不生效（更多页按钮会禁用并提示）
- **发球示意图**：俯视网球场，含球网、裁判椅、底线色条、双方站位、发球位、发球轨迹虚线箭头、高亮对角接发区
  - 以**裁判椅为参照**标注左区 / 右区
  - 换边后选手与场地**自动交换**
  - 颜色**绑定队伍身份**，位置**绑定几何**，两者互不干扰（避免换边后颜色错位）
- **补标记抽屉**：手动关闭，不会自动消失
- **标记与得分方自动校验**：发球方得分时不能标「双误」，接发方得分时不能标 ACE / 发球直得（不可选的按钮会置灰）
- **撤销一分**：任何时候可回退，纠正误操作
- **暂停计时**：下雨、休息时暂停比赛用时，暂停期间不能记分
- **语音报分**（Web Speech API）：每分结束后自动朗读比分与发球方，播报语言跟随界面语言（zh-CN / en-US）
- **本局回看**：当前这一局最近 5 分的得分方式串

### 统计与数据
- **整场统计**：14 项指标 —— 总得分、局数（整场总局数）、盘数、一发成功率、一发得分率、二发得分率、ACE、双误、发球直得、制胜分、非受迫失误、受迫失误、发球局保发、破发点转化；顶部队伍用色点 + 名字图例区分（与记分牌同色）。数值卡有主次层级：更优一方绿色高亮（双误 / 非受迫失误等越低越好项用琥珀色标注更低的一方），一发类百分比卡带按队色的细进度条，无数据的一方不显示条、显示 —
- **逐分历史**：每条记录一眼看出**谁得分**（队伍色圆点 + 名字 + 得分方式标签）和**该分结束后的局内比分**（大号 `30 : 15`，左恒为 A 方、右恒为 B 方，双方各自着色，页首有图例说明）；辅以盘/局定位、发球员、一发失误、擦网次数与累计盘分局分；点任意一条可修改该分标记
- **各盘比分**：含抢七比分
- **提前结束**：退赛 / 弃权登记获胜方与备注，可随时取消继续比赛
- **存档**：最多保留 50 场；导入、恢复存档、改赛制时当前比赛自动存档；开始新比赛时由你选择保留（存档）或放弃
- **导出**：复制 JSON 或下载 `.json` 文件；完整 JSON 默认折叠，点「查看 JSON」展开，页面不再被几百行文本拉长
- **导入**：粘贴 JSON 或选择 `.json` 文件；格式错误会说明原因，覆盖前当前比赛自动存档
- **存档删除**：两步确认（点「删除」后变成「确认删除」，再点一次才真正删除），防误触
- **自动暂存**：localStorage，刷新/关标签页不丢数据

### 体验
- **中 / 英双语界面**：默认中文；赛前设置页右上角或「更多页 → 辅助功能」一键切换，选择会被记住
- **支持作者**：首次访问弹出一封「来自作者的一封信」（只弹一次，关闭后不再打扰，充电抽屉底部「作者的信」可随时重看）；❤️ 悬浮球默认贴边收起不遮挡内容，也可拖动，贴边自动收起、从边缘拉出，菜单里有「鼓励一下」（微信 / 支付宝二维码）、亮暗切换、中英切换、分享、作者官网；更多页也有常驻入口。项目开源免费，充电完全自愿
- 深色 / 浅色双主题，**默认深色**（浅色模式专为户外强光环境；已保存过主题偏好的用户保持原选择）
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

1. **首页** → **赛制步**：选单打/双打、盘制、局数、占先规则、决胜盘格式（整盘抢局形态、抢分制决胜规则、换边规则四档、纯净模式收在「更多规则」折叠区，预设赛制默认折叠；换边规则选中后下方显示详细说明）→ 下一步
2. **选手步** → 填 2（或 4）位选手的姓名、自定义特征、备注；头像下方有提示「点头像可拍照、选照片或换颜色」 → 下一步
3. **开赛页** → 顶部显示本场赛制摘要（如「单打 · 3 盘 2 胜 · 先胜 6 局 · 抢七 · 占先制 · 净胜 2 分」）→ 选谁先发球（双打还要选各队先发球员）、A 方在左还是在右 → 开始比赛
4. **记分页** → 点「选手X 得分」大按钮 → 比分自动更新、语音播报 → 需要时在补标记抽屉里补 ACE/双误/擦网等
5. 打完一局自动提示换边，场地图同步交换双方站位
6. 比赛结束后 → **统计页**查看 14 项数据 → **更多页**导出 JSON 存档

### 标记的视角约定

所有结束方式（ACE、制胜分、非受迫失误…）都**以得分方视角**记录，即「这一分是怎么赢下来的」。误记录了就在补标记抽屉改，或直接「撤销本分」重来。

### 快捷操作

| 操作 | 位置 |
| --- | --- |
| 撤销一分 | 记分页右上角 / 更多页 |
| 暂停 / 继续计时 | 记分页右上角 |
| 补标记 | 记分页「标记上一分」区，或在更多页打开「自动弹出抽屉」 |
| 改任意一分的标记 | 历史页 → 点该条记录 |
| 切换记分模式 | 更多页 → 记分模式 |
| 切换界面语言（中文 / English） | 赛前设置页右上角 / 更多页 → 辅助功能 / ❤️ 悬浮球菜单 |
| 给作者充电（微信 / 支付宝） | ❤️ 悬浮球菜单 → 鼓励一下 / 更多页 → 支持作者 |
| 再看一遍作者的信 | 充电抽屉 → 作者的信（右侧按钮） |
| 得分后不自动弹抽屉 | 更多页 → 辅助功能（仅快速模式显示） |
| 开关纯净模式 | 赛前设置页赛制步 / 更多页 → 辅助功能 |
| 比赛中改选手名 / 头像 / 颜色 | 记分页 → 点记分牌上的名字或头像 |
| 改赛制 / 先发球方 | 更多页 → 赛制与发球 → 应用赛制 |
| 登记退赛 / 弃权 | 更多页 → 提前结束 |
| 存档 / 恢复 / 删除 | 更多页 → 存档（删除需二次确认） |
| 清空比分（保留选手与赛制） | 更多页 → 比赛操作 |
| 开始新比赛 | 更多页 → 比赛操作：选择当前比赛**保留（存入存档）或放弃（不保存）**，并可勾选新比赛沿用**选手数据**与**比赛赛制** |

---

## 技术架构

```
┌─────────────────────────────────────────────────────┐
│                    浏览器 (纯前端)                    │
├─────────────────────────────────────────────────────┤
│  视图层 (Vue 3 SFC)                                  │
│  Setup / Scoring / Court / Stats / History / More    │
│  PlayerEditor / AvatarPicker / NavBar               │
│  LetterModal / SupportSheet / FabMenu（支持作者）     │
│  i18n.ts → t(key)：全部界面文案（中 / 英）            │
├─────────────────────────────────────────────────────┤
│  状态层 (Pinia)                                      │
│  useStore: data · archive · uiMode · speechOn · theme │
│    · autoSheet · pureMode · presets · lang · page     │
├─────────────────────────────────────────────────────┤
│  逻辑层 (纯函数，无框架依赖) ★                        │
│  engine.ts  → derive(config, log, ended) → DerivedState │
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
| 国际化 | **自研轻量 i18n（`src/i18n.ts`）** | 不引入第三方库；中文文案表 `as const` 推导出键类型，英文用 `Record<MessageKey, string>`，漏键编译期报错 |
| 测试 | **puppeteer-core**（复用系统 Chrome） | 不下载 200MB 浏览器，直接跑真实端到端 |

> 本项目原为 React 18 + Zustand 实现，后整体迁移至 Vue 3。迁移时 `engine.ts` / `stats.ts` / `palette.ts` / `types.ts` / `speech.ts` / `styles.css` 未做改动，之后在此基础上扩展了提前结束、逐分比分快照、改赛制重放等能力。
> **存量数据完全兼容**：localStorage 沿用同一 key `tennis-referee-v1` 与同一数据结构，React 版存的比赛和导出的 JSON 无需迁移即可在 Vue 版打开；新增字段都是可选的。

---

## 项目结构

```
tennis-referee/
├── index.html              # 入口 HTML（含 app-version 缓存标记）
├── vite.config.ts          # Vite 配置（plugin-vue + 局域网 host + 自动 base）
├── tsconfig.json
├── .github/workflows/
│   └── deploy.yml          # GitHub Pages 自动构建发布
├── public/
│   ├── manifest.webmanifest# PWA 清单
│   ├── sw.js               # Service Worker（network-first 导航策略，仅生产构建注册）
│   ├── icon.svg
│   └── qr/                 # 充电二维码（wechat.png / alipay.png，由收款码裁剪而来）
├── docs/images/            # README 用的宣传图与界面截图（由 scripts/make-promo.mjs 生成）
├── promo/                  # 竖版宣传图（发媒体用）与其排版源文件 promo.html
├── src/
│   ├── main.ts             # 应用引导：createApp + Pinia
│   ├── App.vue             # 根组件：Setup 引导 ↔ 主界面
│   ├── store.ts            # Pinia store + localStorage 持久化
│   ├── types.ts            # 全局类型定义
│   ├── i18n.ts             # 中英文案字典 + t() / setLang()（语言切换）
│   ├── engine.ts           # ★ 规则引擎（比分/发球/换边/局点…）
│   ├── stats.ts            # ★ 统计聚合（14 项指标）
│   ├── palette.ts          # 8 色选手调色板
│   ├── avatar.ts           # 头像照片压缩（canvas → 小 JPEG data URL）与校验
│   ├── speech.ts           # 语音播报封装
│   ├── styles.css          # 全局样式 + 设计令牌 + 响应式
│   └── components/
│       ├── Setup.vue       # 三步赛前向导（1 赛制 → 2 选手 → 3 开赛，含预设赛制与纯净模式）
│       ├── PlayerEditor.vue# 选手编辑卡（头像/颜色/自定义特征/备注）
│       ├── AvatarPicker.vue# 头像点击面板：颜色选择 + 拍照（实时取景）/ 相册 / 删除
│       ├── Scoring.vue     # 主记分页
│       ├── Court.vue       # 发球示意图（SVG）
│       ├── Stats.vue       # 整场统计
│       ├── History.vue     # 逐分历史
│       ├── More.vue        # 设置与数据（导入导出）
│       ├── LetterModal.vue # 首访「来自作者的一封信」弹窗（只弹一次）
│       ├── SupportSheet.vue# 「给作者发电」抽屉（微信 / 支付宝二维码）
│       ├── FabMenu.vue     # ❤️ 悬浮球：拖动 / 贴边收起，菜单（充电/主题/语言/分享）
│       └── NavBar.vue      # 底部导航
└── scripts/                # 自动化测试
    ├── engine-test.mjs     # 规则引擎回归
    ├── e2e-check.mjs       # 全流程端到端
    ├── doubles-check.mjs   # 双打专项
    ├── compat-check.mjs   # React 版存量数据兼容性
    ├── features-check.mjs  # 新功能（暂停/存档/改赛制/退赛/历史改标记/头像/存储提示…）
    ├── make-promo.mjs      # 生成 README 宣传图、界面截图与竖版宣传图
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
- **改赛制** = `rebaseLog(config, log)` 按新赛制重算每分的盘/局/发球方，比赛已分出胜负则截断多余分数
- **提前结束** = 日志之外的一个可选标记 `ended`，重放时直接判定结束
- **一致** = 不存在「比分和统计对不上」的中间态

### 2. 规则引擎

`engine.ts` 是不含任何框架依赖的纯函数模块，处理：

- 占先制（AD）与无占先（平分决胜一分）
- 6-6 抢五 / 抢七 / 超级抢十 / 长盘决胜；抢分制可选净胜 2 分或 1 分决胜
- 抢局 1-2-2 发球轮转；换边规则四档单选 `changeEndsRule`：标准规则（奇数局后 + 抢局每 6 分 + 盘间按总局数奇偶）/ 每盘换边 / 仅抢局内换 / 不换边（旧布尔字段自动映射）
- 整盘抢局（`tiebreakSets`）：每盘开局直接进入抢局，目标分 1–99 可配
- 双打各队先发球员轮转
- 局点 / 盘点 / 赛点 / 破发点 / 决胜分判定
- 退赛 / 弃权提前结束（`derive` 第三个参数 `ended`），结束后不再给出局点等提示
- `scoreProgression(config, log)`：每一分结束后的盘/局/分比分快照（历史页用）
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

非导航请求的 HTML 响应、开发服务器的模块路径（`/@…`、`/node_modules/…`）一律不入缓存；缓存里若命中 HTML 也不会当脚本用。

**Service Worker 只在生产构建里注册**（`npm run build` 的产物），开发模式不注册。原因：`localhost:5173` 往往是多个项目共用的源，而 SW 的作用域是整个源，会把另一个开发服务器的模块缓存进来再吐给本项目。开发模式下页面加载时会自动注销以前注册的 SW 并删除 `tennis-referee-*` 缓存（不会动 localStorage 里的比赛数据）。想测试离线效果请用 `npm run build && npm run preview`。

> 早期版本用 cache-first，会长期吐出缓存里的旧页面，导致「刷新后样式丢失且无法自愈」。现在改掉后，建议首次强刷一次清除旧缓存。

### 5. 国际化（中 / 英）

- **文案集中**在 `src/i18n.ts`：中文表用 `as const` 定义，键类型由它推导；英文表是 `Record<MessageKey, string>`，少一条就编译不过
- **语言是一个 `ref`**，`t(key, params)` 在渲染时读取它，所以模板和 computed 会在切换时自动重算，不需要刷新页面
- **规则引擎保持纯函数**：报分文字由调用方传入（`scoreCallText(d, noAd, serverName, labels)`），引擎内部不含语言状态
- **用户数据不翻译**：选手姓名、备注、自定义特征原样显示
- 语言随其他界面设置一起写入 localStorage（`state.lang`），默认中文，不做自动检测

### 6. 纯净模式与预设赛制

- **纯净模式**是独立持久化开关（`state.pureMode`）：开启后 `recordPoint` 忽略技术字段（`endType` 恒为 `'unknown'`、`firstServeIn` 恒为 `true`、`lets` 恒为 0），记分页隐藏补标记与迷你统计，统计页只保留各盘比分，历史页不再提供标记编辑
- **预设赛制**（`state.presets`，最多 20 条）只保存赛制本身（模式 / 盘数 / 局数 / 占先 / 决胜盘 / 换边），不含先发球方、站位这类每次开赛才定的事项；设置页赛制步「管理预设赛制」折叠区内可保存、套用、删除。长盘决胜盘下「抢分制决胜规则」不适用，自动隐藏
- **新开比赛**（`newMatch({ keepMatch, keepPlayers, keepFormat })`）由调用方明确决定：当前比赛保留（有分数时存档）或直接放弃；选手与赛制通过非持久化的 `setupPrefill` 带到设置页预填
- 切换时同步更新 `document.documentElement.lang`、页面标题与语音播报语言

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
    "finalSetFormat": "tiebreak", // 'tb5' | 'tiebreak' | 'super_tb' | 'long'
    "tbNoAd": false,            // 可选（旧字段）：抢分制 1 分决胜，等价 tbRule:'firstTo'
    "changeEndsRule": "standard", // 可选：'standard' | 'perSet' | 'tbOnly' | 'never'
    "changeEnds": true,         // 可选（旧字段）：false 等价 changeEndsRule:'never'
    "firstServer": 0,           // 0 = A 方先发
    "firstServerPlayer": [1, 0],// 双打：A队第2位、B队第1位先发
    "team0Left": true           // 开赛时 A 方是否在左半场
  },
  "players": [
    {
      "name": "甲一",
      "color": "red",
      "traits": ["左手拍"],
      "note": "",
      "avatar": "data:image/jpeg;base64,/9j/4AAQ…" // 可选：压缩后的头像（约 5–15KB）
    }
  ],
  "log": [
    {
      "seq": 1,                // 第几分
      "set": 0, "game": 0,     // 所属盘/局
      "server": 0,             // 发球方
      "serverPlayer": 1,       // 发球员在 players 中的下标
      "receiver": 1,
      "winner": 0,             // 得分方
      "endType": "ace",        // 'ace'|'double_fault'|'serve_winner'|'winner'|'unforced_error'|'forced_error'|'unknown'（纯净模式恒为 'unknown'）
      "firstServeIn": true,    // 纯净模式恒为 true
      "lets": 0,               // 擦网重发次数（纯净模式恒为 0）
      "ts": 1762828800000
    }
  ],
  "startedAt": 1762828800000,
  "finishedAt": null,
  "ended": {                   // 可选：提前结束（退赛 / 弃权）
    "winner": 0,
    "reason": "retired",       // 'retired' | 'default'
    "note": "第二盘 3-4 时因伤退赛",
    "ts": 1762830000000
  },
  "pausedAt": null,            // 可选：计时暂停的时刻
  "pausedTotal": 0,            // 可选：累计暂停时长（毫秒），不计入比赛用时
  "app": "tennis-referee",     // 导出时附加
  "exportedAt": "2026-11-11T..." // 导出时附加
}
```

> `ended` / `pausedAt` / `pausedTotal` / `players[].avatar` / `config.tbRule` / `config.tbTarget` / `config.tiebreakSets` / `config.changeEndsRule` / `config.tbNoAd`（旧） / `config.tbSetChangeEnds`（旧） / `config.changeEnds`（旧） 都是可选字段，React 版与旧版导出的 JSON 没有它们也能正常导入（旧换边字段自动映射为新规则：`changeEnds:false` → 不换边；整盘抢局 `tbSetChangeEnds:false` → 仅抢局内换）。

### 导入规则

- 接受顶层为比赛数据，或包在 `{ data: {...} }` 里
- `version` 必须为 `1`
- `config` 各字段必须类型与取值合法（`setsToWin` 1–5、`gamesPerSet` 1–20、`finalSetFormat` 为四种之一、`changeEndsRule` 为四档之一等；旧字段 `tbNoAd` / `tbSetChangeEnds` / `changeEnds` 可选，需为布尔值，读取时自动映射）
- `players` 数量必须匹配模式（单打 2 人 / 双打 4 人），颜色必须在 8 色调色板内
- `avatar` 只接受 `data:image/jpeg|png|webp;base64,…` 且不超过 200 000 字符；格式不对或超限的头像直接丢弃，不影响整份数据导入
- `log` 中 `winner`、`server` 必须是 0 或 1
- 校验不通过会给出明确的错误提示（跟随当前界面语言），不会覆盖当前比赛
- 导入成功后按赛制重放：若文件中比赛早已分出胜负，多余的分数会被丢弃并在提示里说明
- 覆盖当前比赛前，当前比赛（若已有分数）自动存入存档

### 本地存储

localStorage（key `tennis-referee-v1`）保存当前比赛、界面设置（含界面语言 `lang`、纯净模式 `pureMode`、预设赛制 `presets`、首访信已读 `letterSeen`）和存档列表；悬浮球位置单独存 key `tennis-referee-fab-v1`。读取时若数据不完全合规，会做宽松清洗后继续使用（尽量不丢比赛）；只有结构完全不对才回退到赛前设置页。

写入失败不再静默忽略：空间不足时页面顶部会出现提示，并自动丢弃最旧的存档后重试；仍失败则提示导出 JSON 备份。

---

## 测试

项目带 5 套自动化测试，覆盖规则正确性与真实交互。

```bash
npm test               # 类型检查 + 全部 5 套测试
npm run typecheck      # vue-tsc --noEmit
npm run test:engine    # 规则引擎回归
npm run test:e2e       # 端到端全流程（真实 Chrome）
npm run test:doubles   # 双打专项
npm run test:compat    # 存量数据兼容性
npm run test:features  # 新功能（暂停/改赛制/退赛/存档/历史改标记/头像/中英切换/四档换边）
```

> 浏览器类测试（`e2e` / `doubles` / `compat` / `features`）需要先 `npm run dev` 启动开发服务器（端口 5173）。

**测试环境要求**：端到端测试用 `puppeteer-core` 复用系统已装的 Chrome（默认路径 `C:/Program Files/Google/Chrome/Application/chrome.exe`）。若装在其他位置，改 `scripts/*.mjs` 里的 `CHROME` 常量即可。

**覆盖内容**

| 套件 | 覆盖 |
| --- | --- |
| `engine-test` | 占先/AD 判定、no-ad 决胜分与报分、发球方交替、奇数局换边与站位交换、抢五 / 抢七 / 超级抢十 / 长盘、抢十一与自定义目标分、整盘抢局、抢分制 1 分决胜、换边规则四档（standard / perSet / tbOnly / never）与旧字段映射、双打先发球员轮转、提前结束、逐分比分快照、改赛制重放、旧数据缺省兼容 |
| `e2e-check` | 三步向导（1 赛制 → 2 选手 → 3 开赛）、单打队伍标签、记分、补标记抽屉不自动消失、擦网计数、撤销、14 项统计、逐分历史、导出 JSON 合法性、主题切换、导入往返、刷新持久化、默认暗色、iPad/手机视口 |
| `doubles-check` | 双打 4 卡布局、A/B 队先发球员选择、双打队名渲染、换边后站位自动交换 |
| `compat-check` | React 版写入的 localStorage 被 Vue 版正确读取（双打/主题/uiMode/team0Left 全部还原） |
| `features-check` | 计时暂停、抽屉自动弹出开关（默认关闭）、逐分比分（得分方 / 局内比分左右归属 / 本局结束徽章 / 图例）、历史页改标记、整场总局数、开赛后改赛制并自动存档、退赛登记与取消、存档恢复、导入校验与文件导入、头像（虚拟摄像头实时拍照 / 相册上传 / 删除 / 刷新保留 / 非法头像被丢弃）、存储空间不足提示、中英切换（不刷新即时切换 / 刷新后保持 / 赛前设置页入口）、比赛中点名字改名 / 点头像换色、纯净模式（不弹抽屉 / 历史与统计提示）、新开比赛（保留存档 / 放弃不保存 / 沿用选手与赛制）、预设赛制（保存 / 应用）、默认暗色主题、支持作者（首访信只弹一次 / 充电抽屉二维码加载 / 悬浮球菜单与主题切换 / 贴边收起与位置持久化 / 更多页入口）、新赛制 UI 联动（整盘抢局 / 自定义目标分 / 1 分决胜 / 四档换边 / 开赛摘要 / 记分与更多页回显） |

测试截图输出到 `screenshots/` 目录（已在 `.gitignore` 中忽略，不入库）。

**重新生成 README 里的图**

`docs/images/` 和 `promo/portrait/` 里的图都是脚本生成的，改了界面或文案后重新跑一遍即可（需要先 `npm run dev`）：

```bash
node scripts/make-promo.mjs               # 抓界面截图 + 渲染全部宣传图
node scripts/make-promo.mjs --shots-only  # 只抓界面截图
node scripts/make-promo.mjs --render-only # 只渲染宣传图（改 promo/promo.html 文案后用）
```

文案与版式在 `promo/promo.html`，输出位置由每张卡片的 `data-out` / `data-file` 决定。

---

## 部署

### 静态托管

```bash
npm run build     # 产物在 dist/
```

`dist/` 可直接部署到任何静态服务器。`vite.config.ts` 的 `base` 默认为根路径 `/`；部署到子路径时见下面的 GitHub Pages，或自行在 `defineConfig` 里设置 `base`。

### GitHub Pages（自动部署）

仓库内置 `.github/workflows/deploy.yml`：推送到 `main` 分支后，GitHub Actions 自动构建并发布到 GitHub Pages。

首次使用：

1. 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**
2. 推送 `main` 分支（或在 Actions 页面手动运行 "Deploy to GitHub Pages"）
3. 发布后访问 `https://<用户名>.github.io/<仓库名>/`

> 本仓库的线上地址：<https://astroschen.github.io/tennis-referee/>

构建时 `vite.config.ts` 检测到 `GITHUB_ACTIONS=true`，自动把 `base` 设为 `/<仓库名>/`，项目页（子路径）下 JS / CSS / Service Worker 的路径才正确；本地开发与自动化测试仍是根路径，行为不变。

> 免费版 GitHub Pages 要求仓库为**公开**；私有仓库需要 GitHub Pro 及以上。
> 数据按站点源隔离：`localhost` 与 `github.io` 的 localStorage 不互通，换地址后要用「导出 / 导入 JSON」搬运比赛。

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

**Q：开发时控制台报 `Failed to load module script … MIME type of "text/html"`（`env.mjs`）？**
这是以前在开发模式下注册的 Service Worker 留下的旧缓存：`localhost:5173` 是多个项目共用的源，旧模块被缓存后发给了另一个项目。现在开发模式不再注册 SW，页面加载时会自动清掉它。若浏览器里还留着旧的 SW，在 `http://localhost:5173` 的控制台执行一次即可：

```js
;(async () => {
  for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister()
  for (const k of await caches.keys()) if (k.startsWith('tennis-referee-')) await caches.delete(k)
  location.reload()
})()
```

**Q：数据存在哪里？会不会上传？**
只存在浏览器的 localStorage（key `tennis-referee-v1`），不会上传到任何服务器。换浏览器、清理浏览器数据会丢失，**重要比赛请及时导出 JSON**。

**Q：换设备怎么继续？**
在旧设备「更多页 → 导出比赛数据 → 复制 JSON / 下载 .json」，在新设备「更多页 → 导入比赛数据」粘贴或选择文件即可。

**Q：导入 / 改赛制后，原来的比赛去哪了？**
只要当前比赛已有分数，这些操作都会先把它自动存入「更多页 → 存档」，可以随时恢复、导出或删除（最多保留 50 场）。

**Q：开始新比赛时当前比赛会丢吗？**
不会丢，由你决定：「更多页 → 比赛操作 → 开始新比赛」会弹面板，选**保留（存入存档）**或**放弃（不保存，无法恢复）**；还能勾选新比赛沿用**选手数据**和**比赛赛制**，省去重复填写。常用赛制可在设置页赛制步「保存为预设」，之后一键套用。

**Q：只想记比分不想管技术统计？**
开启**纯净模式**（赛前设置页赛制步，或更多页 → 辅助功能）：只记比分，不记得分方式 / 一发 / 擦网，统计页只保留各盘比分。

**Q：手机上点「拍照」打不开摄像头？**
浏览器规定摄像头只能在安全上下文（HTTPS 或 localhost）使用。用局域网 IP 的 `http://192.168.x.x:5173` 访问时实时取景不可用，App 会自动退回系统相机（仍可拍照或从相册选）。需要实时取景请用 GitHub Pages 的 HTTPS 地址。

**Q：头像会占多少空间？**
照片在浏览器里被裁成 144×144 的 JPEG（每张约 5–15KB），不保存原图，重编码也会去掉 EXIF（拍摄时间、位置）。

**Q：怎么把界面改成英文？**
赛前设置页右上角，或比赛中的「更多页 → 辅助功能 → 语言」，点 English 即可，刷新后保持。选手姓名、备注和自定义特征是你自己填的内容，不会被翻译。

**Q：语音不播报？**
浏览器需要授权语音合成；部分浏览器要求用户先有交互才能播放。检查「更多页 → 辅助功能 → 语音报分」已开启。

**Q：想改规则 / 加功能？**
规则都在 `src/engine.ts`，是纯函数、无框架依赖，改完跑 `npm run test:engine` 验证即可。

**Q：首访的「作者信」能再看一次吗？充电入口在哪？**
信只在第一次访问时弹一次（点过任意按钮就不再打扰，充电抽屉底部「作者的信 ✉️」可随时重看）。想支持作者随时可以：点记分页的 ❤️ 悬浮球 → 「鼓励一下」，或「更多页 → 支持作者」。悬浮球默认收起在屏幕边缘（只露一小条，不遮挡记分牌）；点一下会拉出并展开菜单，操作完自动收回。也可以按住拖动，拖到屏幕边缘会自动收起，从边缘拉出即可恢复；位置会被记住。

**Q：充电二维码安全吗？会记录我的支付信息？**
二维码只是作者本人的微信 / 支付宝收款码，应用不接入任何支付 SDK、不上传任何数据；是否充电、充多少完全自愿。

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
