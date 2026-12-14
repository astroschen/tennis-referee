/**
 * 宣传图生成：
 *   ① 用真实应用抓取界面截图（需要先 npm run dev，端口 5173）
 *   ② 把 promo/promo.html 里的卡片渲染成 PNG
 *
 * 用法：
 *   npm run dev                       # 终端 1：启动开发服务器
 *   npm run promo                     # 终端 2：抓截图 + 渲染全部宣传图
 *   node scripts/make-promo.mjs --shots-only    # 只抓界面截图
 *   node scripts/make-promo.mjs --render-only   # 只渲染宣传图（复用已有截图）
 *
 * 输出：
 *   promo/shots/      界面截图（中间产物）
 *   docs/images/      README 用图（横版）
 *   promo/portrait/   竖屏宣传图（发媒体用，不进 README）
 */
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = 'http://localhost:5173/'
const KEY = 'tennis-referee-v1'
const SHOTS = path.join(ROOT, 'promo', 'shots')
const ASSETS = path.join(ROOT, 'promo', 'assets')

const args = new Set(process.argv.slice(2))
const doShots = !args.has('--render-only')
const doRender = !args.has('--shots-only')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ───────────────────────── 头像（矢量插画，渲染成 JPEG） ───────────────────────── */

const AVATAR_SVG = {
  // 林夏：发带 + 短发
  a: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="288" height="288">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde8e1"/><stop offset="1" stop-color="#f3a68f"/></linearGradient></defs>
    <rect width="144" height="144" fill="url(#g)"/>
    <path d="M40 62 C36 30 56 24 72 24 C88 24 108 30 104 62 L106 90 C100 98 92 96 92 88 L92 60 L52 60 L52 88 C52 96 44 98 38 90 Z" fill="#2f2522"/>
    <path d="M20 144 C20 112 48 100 72 100 C96 100 124 112 124 144 Z" fill="#d9534f"/>
    <path d="M58 102 L72 116 L86 102" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="61" y="84" width="22" height="22" rx="8" fill="#e9b99b"/>
    <circle cx="72" cy="62" r="28" fill="#f4c9ab"/>
    <path d="M44 58 C44 36 58 30 72 30 C86 30 100 36 100 58 C92 48 84 44 72 44 C60 44 52 48 44 58 Z" fill="#2f2522"/>
    <path d="M45 51 C56 43 88 43 99 51 L99 58 C88 50 56 50 45 58 Z" fill="#ffffff"/>
    <circle cx="62" cy="68" r="3.2" fill="#2f2522"/><circle cx="82" cy="68" r="3.2" fill="#2f2522"/>
    <path d="M62 78 Q72 86 82 78" stroke="#a3523f" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`,
  // 周屿：球帽
  b: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="288" height="288">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3eefb"/><stop offset="1" stop-color="#8fb9ea"/></linearGradient></defs>
    <rect width="144" height="144" fill="url(#g)"/>
    <path d="M20 144 C20 112 48 100 72 100 C96 100 124 112 124 144 Z" fill="#2f6fb5"/>
    <path d="M58 102 L72 116 L86 102" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="61" y="84" width="22" height="22" rx="8" fill="#dba886"/>
    <circle cx="72" cy="62" r="28" fill="#e8b995"/>
    <path d="M44 62 C42 74 46 82 50 86 L50 62 Z M100 62 C102 74 98 82 94 86 L94 62 Z" fill="#3a2c24"/>
    <path d="M43 54 C43 33 58 27 72 27 C86 27 101 33 101 54 Z" fill="#1f3f6b"/>
    <path d="M38 53 L108 53 C112 53 112 60 107 60 L38 60 C33 60 33 53 38 53 Z" fill="#17304f"/>
    <circle cx="62" cy="70" r="3.2" fill="#2f2522"/><circle cx="82" cy="70" r="3.2" fill="#2f2522"/>
    <path d="M63 80 Q72 86 81 80" stroke="#8f4a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`,
  // 顾言：眼镜 + 短发
  c: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="288" height="288">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1d6"/><stop offset="1" stop-color="#f2c063"/></linearGradient></defs>
    <rect width="144" height="144" fill="url(#g)"/>
    <path d="M20 144 C20 112 48 100 72 100 C96 100 124 112 124 144 Z" fill="#d98a1f"/>
    <path d="M58 102 L72 116 L86 102" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="61" y="84" width="22" height="22" rx="8" fill="#e2b08c"/>
    <circle cx="72" cy="62" r="28" fill="#f0c19e"/>
    <path d="M43 60 C41 34 58 26 72 26 C86 26 103 34 101 60 C97 48 88 42 76 41 C66 46 54 48 43 60 Z" fill="#3b2a20"/>
    <circle cx="61" cy="67" r="8.5" fill="none" stroke="#2b2320" stroke-width="2.6"/>
    <circle cx="83" cy="67" r="8.5" fill="none" stroke="#2b2320" stroke-width="2.6"/>
    <path d="M69.5 67 L74.5 67" stroke="#2b2320" stroke-width="2.6"/>
    <circle cx="61" cy="67" r="2.6" fill="#2b2320"/><circle cx="83" cy="67" r="2.6" fill="#2b2320"/>
    <path d="M64 80 Q72 85 80 80" stroke="#8f4a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`,
  // 沈一鸣：马尾
  d: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="288" height="288">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dcf5ec"/><stop offset="1" stop-color="#6ccfb0"/></linearGradient></defs>
    <rect width="144" height="144" fill="url(#g)"/>
    <path d="M96 34 C116 38 122 64 110 86 C108 70 102 58 94 52 Z" fill="#4a2f22"/>
    <path d="M20 144 C20 112 48 100 72 100 C96 100 124 112 124 144 Z" fill="#1f8f74"/>
    <path d="M58 102 L72 116 L86 102" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="61" y="84" width="22" height="22" rx="8" fill="#e6b596"/>
    <circle cx="72" cy="62" r="28" fill="#f2c7a8"/>
    <path d="M43 62 C40 34 58 26 72 26 C88 26 104 34 101 62 C96 50 86 42 72 40 C62 48 50 52 43 62 Z" fill="#4a2f22"/>
    <circle cx="62" cy="68" r="3.2" fill="#2f2522"/><circle cx="82" cy="68" r="3.2" fill="#2f2522"/>
    <path d="M62 78 Q72 86 82 78" stroke="#a3523f" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`,
}

/* ───────────────────────── 比赛数据生成 ───────────────────────── */

function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const winsGame = (p, o) => p >= 4 && p - o >= 2

/**
 * 生成一场进行到第二盘 3-2、当前局 40-30（接发方破发点）的比赛。
 * 第一盘 6-4（林夏/顾言 胜），第二盘进行中。
 */
function buildMatch({ mode, seed, avatars }) {
  const rng = mulberry32(seed)
  const pick = (p) => rng() < p
  const doubles = mode === 'doubles'
  const config = {
    mode,
    setsToWin: 2,
    gamesPerSet: 6,
    noAd: false,
    finalSetFormat: 'tiebreak',
    firstServer: 0,
    team0Left: true,
  }
  if (doubles) config.firstServerPlayer = [0, 0]
  const base = (name, color, traits, avatar) => ({ name, color, traits, note: '', avatar })
  const players = doubles
    ? [
        base('林夏', 'red', ['左手拍'], avatars.a),
        base('顾言', 'amber', ['底线型'], avatars.c),
        base('周屿', 'blue', ['上网型'], avatars.b),
        base('沈一鸣', 'teal', ['发球上网'], avatars.d),
      ]
    : [base('林夏', 'red', ['左手拍'], avatars.a), base('周屿', 'blue', ['上网型'], avatars.b)]
  const teamPlayers = doubles ? [[0, 1], [2, 3]] : [[0], [1]]

  // 每局胜者脚本：A = 0，B = 1
  const set1 = [0, 0, 1, 0, 1, 1, 0, 0, 1, 0] // 6-4
  const set2 = [1, 0, 1, 0, 0] // 3-2
  const lastGamePoints = [0, 0, 1, 1, 0] // 当前局：B 发球，A 40-30 拿到破发点

  const log = []
  const serveCount = [0, 0]
  let seq = 0
  let globalGame = 0
  let offset = 0

  const pushPoint = (setIdx, gameIdx, server, winner) => {
    const firstServeIn = pick(0.63)
    let endType
    const r = rng()
    if (winner === server) {
      if (firstServeIn && r < 0.17) endType = 'ace'
      else if (firstServeIn && r < 0.31) endType = 'serve_winner'
      else if (r < 0.56) endType = 'winner'
      else if (r < 0.76) endType = 'forced_error'
      else if (r < 0.94) endType = 'unforced_error'
      else endType = 'unknown'
    } else {
      if (r < 0.22) endType = 'double_fault'
      else if (r < 0.5) endType = 'winner'
      else if (r < 0.72) endType = 'unforced_error'
      else if (r < 0.95) endType = 'forced_error'
      else endType = 'unknown'
    }
    const inServe = endType === 'ace' || endType === 'serve_winner' ? true : endType === 'double_fault' ? false : firstServeIn
    offset += 18_000 + Math.floor(rng() * 16_000)
    log.push({
      seq: ++seq,
      set: setIdx,
      game: gameIdx,
      server,
      serverPlayer: teamPlayers[server][serveCount[server] % teamPlayers[server].length],
      receiver: 1 - server,
      winner,
      endType,
      firstServeIn: inServe,
      lets: pick(0.06) ? 1 : 0,
      ts: offset,
    })
  }

  const playGame = (setIdx, gameIdx, server, gameWinner, forced) => {
    const pts = []
    const p = [0, 0]
    for (;;) {
      let w
      if (forced) {
        w = forced[pts.length]
      } else {
        w = pick(server === 0 ? 0.63 : 0.6) ? server : 1 - server
        // 每局的胜者按脚本走：随机到另一方要拿下这一局时，改判给脚本指定的一方
        if (winsGame(p[w] + 1, p[1 - w])) w = gameWinner
      }
      pts.push(w)
      p[w]++
      pushPoint(setIdx, gameIdx, server, w)
      if (!forced && winsGame(p[w], p[1 - w])) break
      if (forced && pts.length === forced.length) break
    }
    if (!forced) serveCount[server]++
  }

  set1.forEach((gameWinner, i) => playGame(0, i, (globalGame++ + config.firstServer) % 2, gameWinner))
  set2.forEach((gameWinner, i) => playGame(1, i, (globalGame++ + config.firstServer) % 2, gameWinner))
  playGame(1, set2.length, (globalGame + config.firstServer) % 2, 0, lastGamePoints)

  const startedAt = Date.now() - (offset + 42_000)
  for (const r of log) r.ts += startedAt
  return { version: 1, config, players, log, startedAt }
}

/* ───────────────────────── 抓取界面截图 ───────────────────────── */

async function captureShots(browser) {
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.mkdirSync(ASSETS, { recursive: true })
  const page = await browser.newPage()
  const problems = []
  page.on('pageerror', (e) => problems.push('[pageerror] ' + e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push('[console] ' + m.text()))

  await page.setViewport({ width: 390, height: 860, deviceScaleFactor: 3 })
  await page.goto(BASE, { waitUntil: 'networkidle0' })

  // 头像：SVG → canvas → JPEG data URL（比赛数据用）与 PNG 文件（设置页上传用）
  const avatars = {}
  for (const k of Object.keys(AVATAR_SVG)) {
    const out = await page.evaluate(async (svg) => {
      const img = new Image()
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
      await img.decode()
      const draw = (size) => {
        const c = document.createElement('canvas')
        c.width = c.height = size
        const g = c.getContext('2d')
        g.fillStyle = '#fff'
        g.fillRect(0, 0, size, size)
        g.drawImage(img, 0, 0, size, size)
        return c
      }
      return { jpeg: draw(144).toDataURL('image/jpeg', 0.92), png: draw(288).toDataURL('image/png') }
    }, AVATAR_SVG[k])
    avatars[k] = out.jpeg
    fs.writeFileSync(path.join(ASSETS, `avatar-${k}.png`), Buffer.from(out.png.split(',')[1], 'base64'))
  }
  console.log('  🎨 头像 4 张：', Object.values(avatars).map((a) => a.length).join(' / '), '字符')

  const seed = async (state) => {
    await page.evaluate(
      (key, s) => localStorage.setItem(key, JSON.stringify({ state: s, version: 1 })),
      KEY,
      { ...state, letterSeen: true } // 宣传图不弹首访信
    )
    await page.reload({ waitUntil: 'networkidle0' })
    // 浏览器会在刷新后恢复滚动位置，截图前回到顶部；悬浮球不进宣传图
    await page.evaluate(() => {
      window.scrollTo(0, 0)
      const fab = document.querySelector('.fab-root')
      if (fab) fab.style.display = 'none'
    })
    await sleep(350)
  }
  const baseState = (data, theme = 'dark') => ({
    data,
    uiMode: 'quick',
    speechOn: true,
    theme,
    autoSheet: true,
    archive: [],
  })
  const shot = async (name) => {
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
    console.log('  📸', name)
  }
  const nav = async (t) => {
    await page.evaluate((text) => {
      const el = [...document.querySelectorAll('.navtab')].find((e) => e.textContent.trim().includes(text))
      el?.click()
    }, t)
    await sleep(300)
  }
  const board = () =>
    page.evaluate(() => ({
      score: document.querySelector('.scoreboard')?.innerText.replace(/\s+/g, ' ').trim(),
      alert: document.querySelector('.alertbar')?.innerText.replace(/\s+/g, ' ').trim(),
      overflow: document.documentElement.scrollHeight - window.innerHeight,
    }))

  const singles = buildMatch({ mode: 'singles', seed: 7, avatars })
  const doubles = buildMatch({ mode: 'doubles', seed: 11, avatars })

  // 单打 · 深色
  await seed(baseState(singles))
  console.log('  🧾 单打记分牌：', JSON.stringify(await board()))
  await shot('scoring-dark')
  await nav('统计')
  await shot('stats')
  await nav('历史')
  await shot('history')
  await nav('更多')
  await shot('more-top')
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('.card-title')].find((e) => e.textContent.includes('导出'))
    el?.scrollIntoView({ block: 'start' })
    window.scrollBy(0, -12)
  })
  await sleep(200)
  await shot('more-archive')

  // 单打 · 浅色
  await seed(baseState(singles, 'light'))
  await shot('scoring-light')

  // 双打 · 深色
  await seed(baseState(doubles))
  console.log('  🧾 双打记分牌：', JSON.stringify(await board()))
  await shot('doubles-dark')

  // 赛前设置（带头像）：向导第一步是赛制，先进入第二步选手
  await seed(baseState(null))
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((e) => e.textContent.includes('下一步'))
    el?.click()
  })
  await sleep(300)
  const nameInputs = await page.$$('.player-editor .name-input')
  for (const [i, name] of ['林夏', '周屿'].entries()) {
    await nameInputs[i].click({ clickCount: 3 })
    await page.keyboard.press('Backspace')
    await nameInputs[i].type(name)
  }
  const galleries = await page.$$('.player-editor .ap-file-gallery')
  for (const [i, k] of ['a', 'b'].entries()) {
    await galleries[i].uploadFile(path.join(ASSETS, `avatar-${k}.png`))
    await page.waitForFunction(
      (idx) => !!document.querySelectorAll('.player-editor')[idx].querySelector('.ap-img'),
      {},
      i
    )
  }
  await page.evaluate(() => document.activeElement?.blur())
  await sleep(300)
  await shot('setup')

  // iPad 双栏
  await page.setViewport({ width: 820, height: 1180, deviceScaleFactor: 2 })
  await seed(baseState(singles))
  await shot('ipad-scoring')

  if (problems.length) {
    console.log('  ⚠️ 页面报错：\n   ' + problems.join('\n   '))
    process.exitCode = 1
  }
  await page.close()
}

/* ───────────────────────── 渲染宣传图 ───────────────────────── */

async function renderCards(browser) {
  const html = path.join(ROOT, 'promo', 'promo.html')
  if (!fs.existsSync(html)) {
    console.log('  ⏭️  promo/promo.html 不存在，跳过渲染')
    return
  }
  const page = await browser.newPage()
  await page.setViewport({ width: 900, height: 1000, deviceScaleFactor: 2 })
  await page.goto(pathToFileURL(html).href, { waitUntil: 'networkidle0' })
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => (i.complete ? i.decode() : new Promise((r) => { i.onload = i.onerror = r }))))
  })
  const cards = await page.$$eval('.card', (els) => els.map((e) => e.id))
  console.log('  🖼️  卡片：', cards.join(', '))
  for (const id of cards) {
    const el = await page.$('#' + id)
    const dir = await el.evaluate((e) => e.dataset.out)
    const file = await el.evaluate((e) => e.dataset.file)
    const out = path.join(ROOT, dir, file)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    // 输出 JPEG（quality 90）：界面截图 PNG 体积是 JPEG 的 2–3 倍，放进 README 会拖慢加载
    await el.screenshot(file.endsWith('.jpg') ? { path: out, type: 'jpeg', quality: 90 } : { path: out })
    const { width, height } = await el.evaluate((e) => ({ width: e.offsetWidth, height: e.offsetHeight }))
    const kb = Math.round(fs.statSync(out).size / 1024)
    console.log(`  ✅ ${dir}/${file}  ${width}×${height}  ${kb}KB`)
  }
  await page.close()
}

/* ───────────────────────── 入口 ───────────────────────── */

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files', '--hide-scrollbars'],
})
try {
  if (doShots) {
    console.log('▶ 抓取界面截图')
    await captureShots(browser)
  }
  if (doRender) {
    console.log('▶ 渲染宣传图')
    await renderCards(browser)
  }
} finally {
  await browser.close()
}
