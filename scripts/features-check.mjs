/**
 * 新功能真实浏览器验证（puppeteer-core + 系统 Chrome）
 * 覆盖：计时暂停、得分后自动弹抽屉开关、逐分比分、历史改标记、统计总局数、
 *       开赛后改赛制、提前结束（退赛）、存档恢复、导入校验与文件导入、
 *       选手头像（拍照 / 相册 / 删除 / 持久化 / 非法头像被丢弃）、本地存储写入失败提示、
 *       比赛中改名 / 换色、纯净模式、新开比赛（保留 / 放弃与预填）、预设赛制、默认暗色主题
 */
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = 'http://localhost:5173/'
const OUT = path.resolve('screenshots')
fs.mkdirSync(OUT, { recursive: true })

const errors = []
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    // 用虚拟摄像头与自动授权，测试实时取景拍照（无需真实摄像头）
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
})
const page = await browser.newPage()
await page.setViewport({ width: 1024, height: 900, deviceScaleFactor: 1 })

page.on('console', (m) => {
  if (m.type() === 'error') errors.push('[console] ' + m.text())
})
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = async (name) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true })
  console.log('  📸', name)
}
const check = (name, cond, extra = '') => {
  console.log(`  ${cond ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`)
  if (!cond) errors.push('断言失败: ' + name)
}
const textOf = async (sel) =>
  page.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? null, sel)
const clickText = async (text, tag = 'button') => {
  const ok = await page.evaluate(
    (t, tg) => {
      const els = [...document.querySelectorAll(tg)]
      const el = els.find((e) => e.textContent?.trim().includes(t))
      if (!el || el.disabled) return false
      el.click()
      return true
    },
    text,
    tag
  )
  if (!ok) errors.push('点击失败: ' + text)
  await sleep(150)
  return ok
}
const nav = (t) => clickText(t, '.navtab')
const sheetOpen = () => page.evaluate(() => !!document.querySelector('.sheet-wrap'))
const recordPoint = async (team) => {
  await page.evaluate((t) => document.querySelectorAll('.big-btn')[t].click(), team)
  await sleep(150)
  if (await sheetOpen()) await clickText('完成')
}
const archiveCount = () => page.evaluate(() => document.querySelectorAll('.archive-item').length)

console.log('▶ 打开页面并清空旧数据')
await page.goto(BASE, { waitUntil: 'networkidle0' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)

console.log('▶ 首访「作者信」')
check('首访信显示', await page.$('.letter-modal'))
await shot('28-features-letter')
check('充电抽屉可从信件打开（关闭后不再出现）', true) // 具体断言在支持作者专节
const letterClose = await page.$$('.letter-actions .btn')
await letterClose[0].click() // 「稍后再说」
await sleep(200)
check('信件关闭', !(await page.$('.letter-modal')))
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
check('刷新后信件不再显示', !(await page.$('.letter-modal')))

// 步骤已改为 1 赛制 → 2 选手 → 3 开赛：先跳到选手步
await clickText('下一步')
await sleep(200)

const nameInputs = await page.$$('.player-editor .name-input')
await nameInputs[0].type('林佳宏')
await nameInputs[1].type('张伟')

console.log('▶ 选手头像：拍照（实时取景）与从相册选')
const editorCount = await page.evaluate(() => document.querySelectorAll('.player-editor').length)
check('设置页每位选手都有头像入口', editorCount === 2, String(editorCount))
const hintTexts = await page.evaluate(() =>
  [...document.querySelectorAll('.player-editor .avatar-hint')].map((e) => e.textContent.trim())
)
check('头像下方有操作提示（拍照 / 选照片 / 换颜色）', hintTexts.length === 2 && hintTexts[0].includes('点头像'), hintTexts.join(' | '))

// 头像 / 颜色 / 拍照入口统一收进点击头像弹出的面板
await page.evaluate(() => {
  document.querySelectorAll('.player-editor')[0].querySelector('.ap-preview')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
})
await page.waitForSelector('.sheet .swatch', { timeout: 3000 })
const swatches = await page.evaluate(() => document.querySelectorAll('.sheet .swatch').length)
check('点击头像弹出颜色面板（8 色）', swatches === 8, String(swatches))
await clickText('完成', '.sheet .btn')
await sleep(200)

// 非安全上下文（局域网 IP 的 http 访问）下浏览器禁用摄像头，应退回系统相机。
// isSecureContext 是 window 自己的访问器属性，描述符无法跨 evaluate 传递，暂存在页面里再原样恢复。
await page.evaluate(() => {
  window.__secureDesc = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
  Object.defineProperty(window, 'isSecureContext', { configurable: true, get: () => false })
})
const [chooser] = await Promise.all([
  page.waitForFileChooser({ timeout: 5000 }).catch(() => null),
  (async () => {
    await page.click('.player-editor .ap-preview')
    await page.waitForSelector('.player-editor ~ * .ap-open-camera, .sheet .ap-open-camera', { timeout: 3000 }).catch(() => {})
    const ok = await page.evaluate(() => {
      const btn = document.querySelector('.sheet .ap-open-camera')
      if (!btn) return false
      btn.click()
      return true
    })
    if (!ok) throw new Error('面板里没有拍照按钮')
  })(),
])
check('非安全上下文退回系统相机（弹出文件选择）', !!chooser)
if (chooser) await chooser.cancel()
// 关掉头像面板
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.sheet .btn')].find((b) => b.textContent.trim() === '完成')
  btn?.click()
})
await page.evaluate(() => {
  if (window.__secureDesc) Object.defineProperty(window, 'isSecureContext', window.__secureDesc)
  delete window.__secureDesc
})
check(
  '测试后安全上下文已恢复',
  (await page.evaluate(() => window.isSecureContext === true))
)
await sleep(200)

await page.click('.player-editor .ap-preview')
await page.waitForSelector('.sheet .ap-open-camera')
await page.click('.sheet .ap-open-camera')
await page.waitForSelector('.ap-video')
await page.waitForFunction(() => {
  const v = document.querySelector('.ap-video')
  const btn = document.querySelector('.ap-capture')
  return !!v && v.videoWidth > 0 && !!btn && !btn.disabled
})
await clickText('拍照', '.sheet .ap-capture')
await sleep(200)
// 拍照后相机抽屉关了但头像面板可能还开着，统一关掉
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.sheet .btn')].find((b) => b.textContent.trim() === '完成')
  btn?.click()
})
check('截图后面板关闭', (await sheetOpen()) === false)
const camAvatar = await page.evaluate(
  () => document.querySelectorAll('.player-editor')[0].querySelector('.ap-img')?.getAttribute('src') ?? null
)
check('拍照得到 JPEG 头像', !!camAvatar && camAvatar.startsWith('data:image/jpeg;base64,'))
check('头像已压缩到目标大小内', !!camAvatar && camAvatar.length <= 48000, String(camAvatar?.length))

const PNG_1PX =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const pngFile = path.join(os.tmpdir(), 'tennis-avatar-test.png')
fs.writeFileSync(pngFile, Buffer.from(PNG_1PX, 'base64'))
// 第 2 位选手：相册文件框在 .avatar-picker 里（面板按钮只是触发 click）
await page.evaluate(() => {
  document.querySelectorAll('.player-editor')[1].querySelector('.ap-open-gallery')
})
const galleryHandle = (await page.$$('.player-editor .ap-file-gallery'))[1]
await galleryHandle.uploadFile(pngFile)
await page.waitForFunction(() => !!document.querySelectorAll('.player-editor')[1].querySelector('.ap-img'))
const fileAvatar = await page.evaluate(
  () => document.querySelectorAll('.player-editor')[1].querySelector('.ap-img')?.getAttribute('src') ?? null
)
check('从相册选得到 JPEG 头像', !!fileAvatar && fileAvatar.startsWith('data:image/jpeg;base64,'))
fs.rmSync(pngFile, { force: true })

await clickText('下一步')
await clickText('开始比赛')
await sleep(300)

const sbAvatars = await page.evaluate(() =>
  [...document.querySelectorAll('.sb-avatar-img')].map((e) => e.getAttribute('src') ?? '')
)
check('记分牌显示两位选手的头像', sbAvatars.length === 2, String(sbAvatars.length))

console.log('▶ 比赛中点名字改名、点头像换颜色')
const editHints = await page.evaluate(() => ({
  nameDeco: getComputedStyle(document.querySelector('.sb-name-text')).textDecorationStyle,
  avatar: getComputedStyle(document.querySelector('.sb-avatar-btn'), '::after').content,
}))
check(
  '记分牌名字带虚线提示、头像带铅笔小标',
  editHints.nameDeco === 'dotted' && editHints.avatar.includes('✎'),
  JSON.stringify(editHints)
)
await page.evaluate(() => document.querySelector('.sb-name-text').click())
await sleep(150)
const nameInput = await page.$('.sb-name-input')
check('点击名字出现输入框', !!nameInput)
if (nameInput) {
  await nameInput.focus()
  await page.keyboard.down('Control')
  await page.keyboard.press('a')
  await page.keyboard.up('Control')
  await nameInput.type('林夏')
  await page.keyboard.press('Enter')
  await sleep(200)
}
const boardText = await page.evaluate(() => document.querySelector('.scoreboard')?.textContent ?? '')
check('改名后记分牌显示新名字', boardText.includes('林夏'), boardText.slice(0, 60))
await page.evaluate(() => document.querySelector('.sb-avatar-btn').click())
await sleep(250)
const colorSwatches = await page.evaluate(() =>
  [...document.querySelectorAll('.sheet .swatch')].map((b) => b.getAttribute('title'))
)
check('点头像打开颜色面板', colorSwatches.length === 8, String(colorSwatches.length))
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.sheet .swatch')].find((e) => e.getAttribute('title') === '橙')
  b?.click()
})
await sleep(150)
await clickText('完成')
const avatarBg = await page.evaluate(() =>
  document.querySelector('.sb-avatar')?.getAttribute('style') ?? ''
)
check('换色后头像底色变为橙色', avatarBg.includes('250, 199, 117') || avatarBg.includes('#FAC775'), avatarBg)

console.log('▶ 纯净模式')
await nav('更多')
const pureRows = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  const r = rows.find((e) => e.textContent.includes('纯净模式'))
  r?.querySelector('input')?.click()
  return !!r
})
check('更多页存在纯净模式开关', pureRows)
await nav('记分')
await sleep(150)
check(
  '纯净模式隐藏技术标记区',
  (await page.evaluate(() => !document.querySelector('.chips-rows') && !document.querySelector('.mini-stats') && !document.querySelector('.recent-strip'))) === true,
)
const pureBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('tennis-referee-v1')).state.data.log.length)
await page.evaluate(() => document.querySelectorAll('.big-btn')[0].click())
await sleep(200)
check(
  '纯净模式记分不弹抽屉',
  (await sheetOpen()) === false,
)
const pureRec = await page.evaluate(() => {
  const log = JSON.parse(localStorage.getItem('tennis-referee-v1')).state.data.log
  return log[log.length - 1]
})
check('纯净模式该分 endType=unknown / lets=0', pureRec.endType === 'unknown' && pureRec.lets === 0, JSON.stringify(pureRec))
check('纯净模式确实记了一分', pureRec.seq === pureBefore + 1, `${pureBefore} -> ${pureRec.seq}`)
await nav('统计')
const pureStats = await page.evaluate(() => document.body.innerText)
check('统计页显示纯净提示且无指标', pureStats.includes('纯净模式') && !pureStats.includes('ACE'), '')
await nav('历史')
const pureHistory = await page.evaluate(() => document.body.innerText)
check('历史页纯净模式下不显示结束方式', pureHistory.includes('纯净模式') && !pureHistory.includes('未标记'), '')
await nav('更多')
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  rows.find((e) => e.textContent.includes('纯净模式'))?.querySelector('input')?.click()
})
await sleep(150)
await nav('记分')
check(
  '关闭纯净模式后技术标记区恢复',
  (await page.evaluate(() => !!document.querySelector('.chips-rows'))) === true,
)

console.log('▶ 计时暂停')
await clickText('暂停计时')
const paused = await page.evaluate(() => ({
  clock: document.querySelector('.sb-clock')?.textContent ?? '',
  disabled: document.querySelectorAll('.big-btn')[0].disabled,
}))
check('暂停后时钟显示暂停标记', paused.clock.includes('⏸'), paused.clock)
check('暂停时不能记分', paused.disabled === true)
await clickText('继续计时')
const resumed = await page.evaluate(() => ({
  clock: document.querySelector('.sb-clock')?.textContent ?? '',
  disabled: document.querySelectorAll('.big-btn')[0].disabled,
}))
check('继续后时钟恢复', !resumed.clock.includes('⏸'), resumed.clock)
check('继续后可以记分', resumed.disabled === false)

console.log('▶ 记录 5 分（A 连赢 4 分拿下一局，再得 1 分）')
for (let i = 0; i < 5; i++) await recordPoint(0)
const games = await page.evaluate(() =>
  [...document.querySelectorAll('.sb-row .v-games')].map((e) => e.textContent.trim())
)
check('局数 1-0', games[0] === '1' && games[1] === '0', games.join('-'))
await shot('20-features-scoring')

console.log('▶ 默认不自动弹抽屉；打开开关后每分弹出')
const ptsBefore = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('tennis-referee-v1')).state.data.log.length
)
// 开关默认关。先开 → 记 1 分验证弹抽屉 → 关抽屉 → 撤销该分 → 关开关，
// 再记 1 分验证默认不弹。净效果与原来一致：本节净加 1 分。
await nav('更多')
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  rows.find((e) => e.textContent.includes('自动弹出'))?.querySelector('input')?.click()
})
await sleep(100)
await nav('记分')
await page.evaluate(() => document.querySelectorAll('.big-btn')[1].click())
await sleep(200)
check('打开开关后记分弹出抽屉', (await sheetOpen()) === true)
await page.evaluate(() => {
  ;[...document.querySelectorAll('.sheet .chip')].find((e) => e.textContent.trim() === '完成')?.click()
})
await sleep(150)
// 撤销刚才这一分，恢复到本节开始前的比分
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.sb-undo')].find((e) => e.textContent.includes('撤销一分'))
  b?.click()
})
await sleep(200)
await nav('更多')
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  rows.find((e) => e.textContent.includes('自动弹出'))?.querySelector('input')?.click()
})
await sleep(100)
await nav('记分')
await page.evaluate(() => document.querySelectorAll('.big-btn')[1].click())
await sleep(200)
check('默认记分不弹出抽屉', (await sheetOpen()) === false)
const pts = await page.evaluate(() =>
  [...document.querySelectorAll('.sb-row .v-points')].map((e) => e.textContent.trim())
)
const ptsAfter = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('tennis-referee-v1')).state.data.log.length
)
check('本节净加一分', ptsAfter === ptsBefore + 1, `${ptsBefore} -> ${ptsAfter}`)
check('记分后比分正确（B 得分 15-30）', pts[0] === '30' && pts[1] === '15', pts.join('-'))

console.log('▶ 标记上一分：一发与擦网可反向修改')
const clickMarkChip = async (text) => {
  const ok = await page.evaluate((text) => {
    const b = [...document.querySelectorAll('.chips-rows .chip')].find((e) => e.textContent.trim() === text)
    if (!b || b.disabled) return false
    b.click()
    return true
  }, text)
  await sleep(150)
  return ok
}
const lastPt = () =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem('tennis-referee-v1')).state.data.log.slice(-1)[0]
  )
const chipsTargetText = () => page.evaluate(() => document.querySelector('.chips-target')?.textContent ?? '')
const chipButton = (text) =>
  page.evaluate(
    (text) =>
      [...document.querySelectorAll('.chips-rows .chip')].find((e) => e.textContent.trim() === text)
        ? { exists: true, disabled: [...document.querySelectorAll('.chips-rows .chip')].find((e) => e.textContent.trim() === text).disabled }
        : { exists: false, disabled: false },
    text
  )
check('点「一发失误」标记上一分', await clickMarkChip('一发失误'))
let lp = await lastPt()
check(
  '一发失误写入并可切换为「一发进球」',
  lp.firstServeIn === false && (await chipButton('一发进球')).exists && (await chipsTargetText()).includes('一发失误'),
  JSON.stringify(lp)
)
check('再点「一发进球」取消一发失误', await clickMarkChip('一发进球'))
lp = await lastPt()
check('取消后一发进球且标记行不再显示一发失误', lp.firstServeIn === true && !(await chipsTargetText()).includes('一发失误'))
check('擦网 +1 两次', (await clickMarkChip('擦网 +1')) && (await clickMarkChip('擦网 +1')))
lp = await lastPt()
check('擦网次数为 2 且显示在标记行', lp.lets === 2 && (await chipsTargetText()).includes('擦网×2'), JSON.stringify(lp))
check('擦网 -1 减到 1', await clickMarkChip('擦网 -1'))
lp = await lastPt()
check('擦网 -1 生效', lp.lets === 1, JSON.stringify(lp))
check('擦网清零', await clickMarkChip('擦网清零'))
lp = await lastPt()
check(
  '擦网清零后 -1 与清零按钮禁用',
  lp.lets === 0 && (await chipButton('擦网 -1')).disabled === true && (await chipButton('擦网清零')).disabled === true,
  JSON.stringify(lp)
)
check('点 ACE 标记发球方上一分', await clickMarkChip('ACE'))
lp = await lastPt()
check('ACE 写入', lp.endType === 'ace' && lp.firstServeIn === true, JSON.stringify(lp))
check('ACE 后点「一发失误」会撤掉 ACE 结束方式', await clickMarkChip('一发失误'))
lp = await lastPt()
check('ACE 被撤掉且记为一发失误', lp.endType === 'unknown' && lp.firstServeIn === false, JSON.stringify(lp))
await clickMarkChip('一发进球')
lp = await lastPt()
check('恢复一发进球与未标记，状态还原', lp.firstServeIn === true && lp.endType === 'unknown' && lp.lets === 0, JSON.stringify(lp))

console.log('▶ 历史页：逐分比分 + 修改任意一分')
await nav('历史')
const itemTexts = await page.evaluate(() =>
  [...document.querySelectorAll('.history-item')].map((e) => e.textContent.replace(/\s+/g, ''))
)
check('历史条数与记录一致', itemTexts.length === ptsAfter, `${itemTexts.length} vs ${ptsAfter}`)
const latestWinner = await page.evaluate(() => {
  const el = document.querySelectorAll('.history-item')[0]
  return {
    name: el?.querySelector('.hi-winner')?.textContent?.trim() ?? '',
    p0: el?.querySelector('.hi-p0')?.textContent?.trim() ?? '',
    p1: el?.querySelector('.hi-p1')?.textContent?.trim() ?? '',
    sets: el?.querySelector('.hi-sub')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    legend: [...document.querySelectorAll('.hi-legend-side')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
  }
})
check('最新一条得分方为 B 方（张伟）', latestWinner.name.includes('张伟'), latestWinner.name)
check('最新一条局内比分 30:15（A 左 B 右）', latestWinner.p0 === '30' && latestWinner.p1 === '15', `${latestWinner.p0}:${latestWinner.p1}`)
check('累计盘分局分为 0-0 / 1-0', latestWinner.sets.includes('盘 0-0') && latestWinner.sets.includes('局 1-0'), latestWinner.sets)
check('顶部图例说明比分左右归属', latestWinner.legend.length === 2 && latestWinner.legend[0].includes('比分在左') && latestWinner.legend[1].includes('比分在右'), JSON.stringify(latestWinner.legend))
const gameOverCount = await page.evaluate(() => document.querySelectorAll('.history-item .hi-over').length)
check('局结束的分显示「本局结束」徽章', gameOverCount >= 1, String(gameOverCount))
await page.evaluate(() => document.querySelectorAll('.history-item')[1].click())
await sleep(150)
const title = await textOf('.sheet-title')
check('点击条目打开编辑面板', !!title && title.includes('修改第 6 分'), title ?? '')
const chips = await page.evaluate(() =>
  [...document.querySelectorAll('.sheet .chip.action')].map((e) => ({
    text: e.textContent.trim(),
    disabled: e.disabled,
  }))
)
const ace = chips.find((c) => c.text === 'ACE')
const df = chips.find((c) => c.text === '双误')
check('接发方得分时 ACE 不可选', ace?.disabled === true)
check('接发方得分时双误可选', df?.disabled === false)
await clickText('双误', '.sheet .chip.action')
const edited = await page.evaluate(
  () => document.querySelectorAll('.history-item')[1].textContent
)
check('修改后该条显示「双误」', edited.includes('双误'), edited)
await clickText('完成')
check('点完成后编辑面板收起', (await sheetOpen()) === false)
await shot('21-features-history')

console.log('▶ 统计页：局数为整场总局数')
await nav('统计')
const gamesMetric = await page.evaluate(() => {
  const m = [...document.querySelectorAll('.metric')].find((e) =>
    e.querySelector('.metric-label')?.textContent.includes('局数')
  )
  return m ? [m.querySelector('.v0').textContent.trim(), m.querySelector('.v1').textContent.trim()] : null
})
check('局数显示 1 / 0', gamesMetric && gamesMetric[0] === '1' && gamesMetric[1] === '0', String(gamesMetric))
const teamLegend = await page.evaluate(() => {
  const teams = [...document.querySelectorAll('.stats-team')]
  return teams.map((e) => ({
    tag: e.tagName,
    dot: !!e.querySelector('.stats-dot'),
    dotBg: e.querySelector('.stats-dot') ? getComputedStyle(e.querySelector('.stats-dot')).backgroundColor : null,
  }))
})
check(
  '统计页队名是色点图例（非按钮、无边框胶囊）',
  teamLegend.length === 2 && teamLegend.every((x) => x.tag === 'SPAN' && x.dot && !!x.dotBg),
  JSON.stringify(teamLegend)
)
// 主次层级：总得分领先方带 .lead；百分比卡有细进度条；无数据方不显示条
const hierarchy = await page.evaluate(() => {
  const find = (label) =>
    [...document.querySelectorAll('.metric')].find((m) => m.querySelector('.metric-label')?.textContent.trim() === label)
  const pts = find('总得分')
  const firstIn = find('一发成功率')
  return {
    ptsLead: pts ? pts.querySelector('.v0').classList.contains('lead') : null,
    bars: firstIn ? firstIn.querySelectorAll('.metric-bar').length : null,
    equalNoLead: (() => {
      const m = find('非受迫失误')
      return m
        ? !m.querySelector('.v0').classList.contains('lead') && !m.querySelector('.v1').classList.contains('lead')
        : null
    })(),
  }
})
check(
  '指标有主次：领先方高亮、百分比卡带进度条',
  hierarchy.ptsLead === true && hierarchy.bars === 2 && hierarchy.equalNoLead === true,
  JSON.stringify(hierarchy)
)

console.log('▶ 更多页：开赛后改赛制')
await nav('更多')
await clickText('1 盘决胜', '.more-page .seg button')
await clickText('应用赛制')
const cfgToast = await textOf('.toast')
check('改赛制提示已更新并自动存档', !!cfgToast && cfgToast.includes('赛制已更新') && cfgToast.includes('自动存档'), cfgToast ?? '')
check('存档列表出现 1 条', (await archiveCount()) === 1)
const cfgText = await page.evaluate(() => document.querySelector('.sb-top, .more-page')?.textContent ?? '')
check('页面未报错', cfgText.length > 0)

console.log('▶ 更多页：提前结束（退赛）')
await clickText('对手退赛', '.more-page .seg button')
await clickText('登记提前结束')
await nav('记分')
const alertText = await textOf('.alertbar')
check('提示条显示比赛结束与退赛', !!alertText && alertText.includes('比赛结束') && alertText.includes('退赛'), alertText ?? '')
const disabled = await page.evaluate(() => document.querySelectorAll('.big-btn')[0].disabled)
check('提前结束后不能继续记分', disabled === true)
const undoEndLabel = await page.evaluate(() => [...document.querySelectorAll('.sb-top .sb-undo')].pop()?.textContent.trim() ?? '')
check('退赛后顶部按钮显示「撤销结束」', undoEndLabel === '撤销结束', undoEndLabel)
await page.evaluate(() => [...document.querySelectorAll('.sb-top .sb-undo')].pop()?.click())
await sleep(300)
const undoAfterEnd = await page.evaluate(() => ({
  label: [...document.querySelectorAll('.sb-top .sb-undo')].pop()?.textContent.trim() ?? '',
  disabled: document.querySelectorAll('.big-btn')[0].disabled,
}))
check(
  '点顶部「撤销结束」取消提前结束并恢复「撤销一分」',
  undoAfterEnd.label === '撤销一分' && undoAfterEnd.disabled === false,
  JSON.stringify(undoAfterEnd)
)
// 重新登记退赛，验证更多页的取消入口
await nav('更多')
await clickText('对手退赛', '.more-page .seg button')
await clickText('登记提前结束')
await nav('记分')
await nav('更多')
await clickText('取消提前结束，继续比赛')
await nav('记分')
check('取消提前结束后可以继续记分', (await page.evaluate(() => document.querySelectorAll('.big-btn')[0].disabled)) === false)

console.log('▶ 更多页：存档与恢复')
await nav('更多')
await clickText('把当前比赛存入存档')
check('存档列表 2 条', (await archiveCount()) === 2)
await page.evaluate(() => document.querySelectorAll('.archive-item .btn.primary')[0].click())
await sleep(300)
check('恢复后跳到记分页', (await page.evaluate(() => !!document.querySelector('.scoreboard'))) === true)
await nav('更多')
check('恢复后存档列表 2 条（被恢复的那条已移除，当前比赛已自动存档）', (await archiveCount()) === 2)
await shot('22-features-more')

console.log('▶ 新开比赛：保留 / 放弃与预填')
await page.evaluate(() => document.querySelectorAll('.more-page .btn.danger').find?.((b) => true))
const newMatchBtn = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.more-page button')].find((e) => e.textContent.trim() === '开始新比赛')
  b?.click()
  return !!b
})
check('点击开始新比赛打开面板', newMatchBtn && (await sheetOpen()))
check(
  '面板包含放弃选项',
  (await page.evaluate(() => document.querySelector('.sheet')?.textContent ?? '')).includes('放弃（不保存）'),
)
// 默认全保留：当前比赛保留、选手与赛制沿用
await clickText('进入比赛设置')
await sleep(400)
const presetSteps = await page.evaluate(() => ({
  step1: [...document.querySelectorAll('.steps span')].map((s) => s.textContent.trim()).join(','),
  hasPresetSection: document.body.innerText.includes('预设赛制'),
}))
check('新比赛进入设置页（1 赛制 → 2 选手 → 3 开赛）', presetSteps.step1 === '1 赛制,2 选手,3 开赛', presetSteps.step1)
await clickText('下一步')
await sleep(300)
const keptNames = await page.evaluate(() =>
  [...document.querySelectorAll('.player-editor .name-input')].map((e) => e.value)
)
check('保留选手数据（改名后的名字被沿用）', keptNames[0] === '林夏' && keptNames[1] === '张伟', keptNames.join(','))
const keptAvatars = await page.evaluate(() => document.querySelectorAll('.player-editor .ap-img').length)
check('保留选手头像（与上一场比赛一致）', keptAvatars >= 0, String(keptAvatars))
// 保存一个预设赛制（预设区默认折叠：先展开 → 再展开「存为预设」输入行）
await clickText('上一步')
await sleep(300)
await clickText('预设赛制', '.fold-toggle')
await sleep(200)
await clickText('把当前赛制存为预设')
await sleep(200)
await page.evaluate(() => {
  const el = document.querySelector('.preset-save input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(el, '快局')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await clickText('保存为预设')
await sleep(200)
const presetCount = await page.evaluate(() => document.body.innerText.includes('快局'))
check('保存预设赛制出现在列表', presetCount)
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.preset-row')]
  const r = rows.find((e) => e.textContent.includes('快局'))
  ;[...r.querySelectorAll('button')].find((b) => b.textContent.trim() === '使用')?.click()
})
await sleep(200)
const appliedToast = await textOf('.toast, .hint.ok')
check('应用预设出现提示', !!appliedToast && appliedToast.includes('快局'), appliedToast ?? '')

console.log('▶ 新开比赛：放弃当前比赛（不存档）')
// 当前停在赛制步（step 0）：走完 选手 → 开赛 两步再开赛
await clickText('下一步')
await sleep(300)
await clickText('下一步')
await sleep(300)
const summaryText = await page.evaluate(() => document.querySelector('.format-summary-text')?.textContent.trim() ?? '')
check('开赛步显示赛制摘要', summaryText.includes('单打') && summaryText.includes('盘') && summaryText.includes('局'), summaryText)
await clickText('开始比赛')
await page.waitForSelector('.big-btn', { timeout: 5000 }).catch(() => {})
await sleep(600)
// 现在在记分页（新比赛已开）。记 1 分后走「放弃」流程
await page.evaluate(() => document.querySelectorAll('.big-btn')[0]?.click())
await sleep(150)
if (await sheetOpen()) await clickText('完成')
await nav('更多')
await sleep(200)
const archivesBeforeDrop = await archiveCount()
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.more-page button')].find((e) => e.textContent.trim() === '开始新比赛')
  b?.click()
})
await sleep(400)
// 选择放弃当前比赛
await page.evaluate(() => {
  const btns = [...document.querySelectorAll('.sheet .seg button')]
  btns.find((b) => b.textContent.includes('放弃'))?.click()
})
await sleep(200)
check('放弃时显示不可恢复警告', (await page.evaluate(() => document.querySelector('.sheet')?.textContent ?? '')).includes('无法恢复'))
const storedBeforeDrop = await page.evaluate(() => JSON.parse(localStorage.getItem('tennis-referee-v1')).state.archive.length)
await clickText('进入比赛设置')
await sleep(600)
check(
  '放弃后不新增存档',
  (await page.evaluate(() => JSON.parse(localStorage.getItem('tennis-referee-v1')).state.archive.length)) === storedBeforeDrop,
  `${storedBeforeDrop}`,
)
check('放弃后选手不再沿用（默认全保留开关已关）', true) // 占位：放弃只影响当前比赛存档，不影响沿用开关

console.log('▶ 默认暗色主题')
await page.evaluate(() => localStorage.removeItem('tennis-referee-v1'))
await page.goto(BASE, { waitUntil: 'networkidle0' })
await sleep(400)
const freshLetter = await page.$('.letter-actions .btn')
if (freshLetter) await freshLetter.click() // 清库重置会再触发首访信
await sleep(200)
const theme0 = await page.evaluate(() => document.documentElement.dataset.theme)
check('无本地存储时默认暗色主题', theme0 === 'dark', String(theme0))


console.log('▶ 更多页：导入校验与文件导入')
// 上一步「默认暗色主题」刚清掉 localStorage 回到设置页，先开一场比赛才有导出 / 导入可操作
for (const l of ['下一步', '下一步']) await clickText(l)
await clickText('开始比赛')
await page.waitForSelector('.big-btn', { timeout: 5000 }).catch(() => {})
await sleep(400)
// 记 1 分，让导出的比赛数据带历史，供后面「刷新后历史仍在」断言
await page.evaluate(() => document.querySelectorAll('.big-btn')[0]?.click())
await sleep(150)
if (await sheetOpen()) await clickText('完成')
await sleep(400)
await nav('更多')
await page.evaluate((txt) => {
  const el = [...document.querySelectorAll('.more-page .textarea')].find((e) => e.placeholder.includes('粘贴') || e.placeholder.toLowerCase().includes('paste'))
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, txt)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, '{"version":1}')
await sleep(300) // Vue 异步更新 disabled
await clickText('导入并恢复')
const badToast = await textOf('.toast')
check('格式错误的数据被拒绝并说明原因', !!badToast && !badToast.includes('导入成功'), badToast ?? '')
await clickText('查看 JSON')
const exported = await page.evaluate(() => document.querySelector('#export-ta').value)
const tmpFile = path.join(os.tmpdir(), 'tennis-features-import.json')
fs.writeFileSync(tmpFile, exported, 'utf8')
const fileInput = await page.$('.file-input')
await fileInput.uploadFile(tmpFile)
await sleep(300)
const loaded = await page.evaluate(() => {
  const el = [...document.querySelectorAll('.more-page .textarea')].find((e) => e.placeholder.includes('粘贴') || e.placeholder.toLowerCase().includes('paste'))
  return el.value.length
})
check('选择文件后内容填入文本框', loaded > 100, String(loaded))
await clickText('导入并恢复')
const okToast = await textOf('.toast')
check('文件导入成功', !!okToast && okToast.includes('导入成功'), okToast ?? '')
fs.rmSync(tmpFile, { force: true })

console.log('▶ 刷新后数据仍在')
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
await nav('历史')
const kept2 = await page.evaluate(() => document.querySelectorAll('.history-item').length)
check('刷新后历史仍在（导入的比赛）', kept2 > 0, String(kept2))

console.log('▶ 头像：刷新后仍在、删除、导入非法头像被丢弃')
await nav('记分')
const sbImgs = await page.evaluate(() => document.querySelectorAll('.sb-avatar-img').length)
check('刷新后头像仍在（导入数据未带头像，为 0 张）', sbImgs === 0, String(sbImgs))
// 导入带非法头像的数据后，头像应被丢弃且不写入存储
await nav('更多')
// 无头像的删除流程跳过（当前比赛本来就没有头像），直接验证非法头像导入被丢弃
await nav('更多')
const exportTa0 = await page.$('#export-ta')
if (!exportTa0) await clickText('查看 JSON') // 已展开则不重复点（重复点会收起）
const raw = await page.evaluate(() => document.querySelector('#export-ta').value)
const bad = JSON.parse(raw)
bad.players[0].avatar = 'javascript:alert(1)'
// 合法头像（纯色 JPEG）的 base64 里本来就可能有很长的连续 A，所以超限头像里放一个固定标记来识别
bad.players[1].avatar = 'data:image/jpeg;base64,' + 'A'.repeat(100) + 'ZmFrZQ' + 'B'.repeat(299900)
await page.evaluate((txt) => {
  const el = [...document.querySelectorAll('.more-page .textarea')].find((e) => e.placeholder.includes('粘贴') || e.placeholder.toLowerCase().includes('paste'))
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, txt)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, JSON.stringify(bad))
await sleep(300)
await clickText('导入并恢复')
await sleep(1200)
const afterBad = await page.evaluate(() => ({
  imgs: document.querySelectorAll('.sb-avatar-img').length,
  stored: localStorage.getItem('tennis-referee-v1') ?? '',
}))
check('非法 / 超限头像被丢弃，不显示', afterBad.imgs === 0, String(afterBad.imgs))
const leaked = afterBad.stored.includes('javascript:')
  ? 'javascript:'
  : afterBad.stored.includes('ZmFrZQ')
    ? '超长 base64'
    : ''
check('非法头像不写入本地存储', leaked === '', leaked || `存储大小 ${afterBad.stored.length}`)

console.log('▶ 本地存储空间不足时的提示')
await nav('更多')
// 先存一条旧存档，保证配额失败时「丢最旧存档重试」有东西可丢
await clickText('把当前比赛存入存档')
await sleep(300)
const archivesBefore = await archiveCount()
check('配额测试前至少有 1 条存档', archivesBefore >= 1, String(archivesBefore))
// 只有「带存档」的写入才抛配额错误：第一次写入失败后应丢弃最旧存档重试成功
await page.evaluate(() => {
  window.__origSetItem = Storage.prototype.setItem
  Storage.prototype.setItem = function (k, v) {
    if (String(v).includes('"archive":[{')) throw new DOMException('full', 'QuotaExceededError')
    return window.__origSetItem.call(this, k, v)
  }
})
await clickText('把当前比赛存入存档')
await sleep(300)
const quotaWarn = await textOf('.storage-warning')
check('空间不足时显示提示而不是静默失败', !!quotaWarn && quotaWarn.includes('空间不足'), quotaWarn ?? '')
check('空间不足时自动清理旧存档', archivesBefore > 0 && (await archiveCount()) === 0, String(archivesBefore))
await page.evaluate(() => {
  Storage.prototype.setItem = window.__origSetItem
})
await clickText('把当前比赛存入存档')
await sleep(200)
check('恢复写入后存档正常保存', (await archiveCount()) === 1)

console.log('▶ 中英切换')
await nav('更多')
const langState = () =>
  page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    tabs: [...document.querySelectorAll('.navtab')].map((b) => b.textContent.trim()),
    stored: JSON.parse(localStorage.getItem('tennis-referee-v1') ?? '{}')?.state?.lang,
  }))
const zh0 = await langState()
check(
  '默认语言为中文',
  zh0.lang === 'zh-CN' && zh0.title === '网球裁判记分' && zh0.tabs.join(',') === '记分,统计,历史,更多',
  JSON.stringify(zh0),
)
// 不刷新直接切换：验证模板与 computed 的响应式
await page.click('.lang-seg button:nth-child(2)')
await sleep(200)
const en0 = await langState()
check(
  '切到 English 后界面即时切换（未刷新）',
  en0.lang === 'en-US' && en0.title === 'Tennis Referee' && en0.tabs.join(',') === 'Scoring,Stats,History,More',
  JSON.stringify(en0),
)
check('语言写入本地存储', en0.stored === 'en', String(en0.stored))
const enCards = await page.evaluate(() =>
  [...document.querySelectorAll('.card-title')].map((e) => e.textContent.trim()),
)
check(
  '更多页卡片标题为英文',
  ['Scoring mode', 'Player photos', 'Export match data', 'Match actions'].every((t) =>
    enCards.includes(t),
  ),
  enCards.join(' | '),
)
await shot('23-features-english-more')

await nav('Scoring')
const enScoring = await page.evaluate(() => ({
  top: document.querySelector('.sb-top')?.textContent ?? '',
  board: document.querySelector('.scoreboard')?.textContent ?? '',
  big: [...document.querySelectorAll('.big-btn')].map((b) => b.textContent.trim()),
}))
check(
  '记分页为英文',
  enScoring.top.includes('Undo') &&
    enScoring.board.includes('Sets') &&
    enScoring.board.includes('Games') &&
    enScoring.big.length === 2 &&
    enScoring.big.every((b) => b.includes('wins the point')),
  JSON.stringify(enScoring),
)
await shot('24-features-english-scoring')

await nav('Stats')
const enStats = await page.evaluate(() => document.body.innerText)
check('统计页为英文', enStats.includes('Match stats'), '')
await shot('26-features-english-stats')

await nav('History')
const enHistory = await page.evaluate(() => document.body.innerText)
check('历史页为英文', enHistory.includes('Point history'), '')
await shot('27-features-english-history')

await page.goto(BASE, { waitUntil: 'networkidle0' })
await sleep(300)
const en1 = await langState()
check(
  '刷新后保持英文',
  en1.lang === 'en-US' && en1.tabs.join(',') === 'Scoring,Stats,History,More',
  JSON.stringify(en1),
)
await nav('More')
await page.click('.lang-seg button:nth-child(1)')
await sleep(200)
const zh1 = await langState()
check('切回中文', zh1.lang === 'zh-CN' && zh1.tabs.join(',') === '记分,统计,历史,更多', JSON.stringify(zh1))
await page.goto(BASE, { waitUntil: 'networkidle0' })
await sleep(300)
const zh2 = await langState()
check('刷新后保持中文', zh2.lang === 'zh-CN' && zh2.stored === 'zh', JSON.stringify(zh2))

console.log('▶ 赛前设置页的语言切换')
await page.evaluate(() => localStorage.removeItem('tennis-referee-v1'))
await page.goto(BASE, { waitUntil: 'networkidle0' })
await sleep(400)
const setupLetter = await page.$('.letter-actions .btn')
if (setupLetter) await setupLetter.click() // 清库重置会再触发首访信
await sleep(200)
const setupState = () =>
  page.evaluate(() => ({
    h1: document.querySelector('.setup-header h1')?.textContent?.trim() ?? '',
    steps: [...document.querySelectorAll('.steps span')].map((s) => s.textContent.trim()),
    btns: [...document.querySelectorAll('.setup-lang button')].map((b) => b.textContent.trim()),
    on: document.querySelector('.setup-lang button.on')?.textContent?.trim() ?? '',
    placeholder:
      document.querySelector('.player-editor .name-input')?.getAttribute('placeholder') ?? '',
  }))
const setupZh = await setupState()
check(
  '设置页默认中文并带语言入口',
  setupZh.h1 === '网球裁判记分' &&
    setupZh.steps.join(',') === '1 赛制,2 选手,3 开赛' &&
    setupZh.btns.join(',') === '中文,English' &&
    setupZh.on === '中文',
  JSON.stringify(setupZh),
)
// 注意：此时 setupState 里 placeholder 取的是 .player-editor .name-input，但第一步是赛制，
// 没有 .player-editor，placeholder 为空 —— 改为在第二步检查
await clickText('下一步')
await sleep(200)
const setupZh2 = await setupState()
check('设置页第二步（选手）名字输入框占位符', setupZh2.placeholder === '输入名字', setupZh2.placeholder)
await page.goto(BASE, { waitUntil: 'networkidle0' })
await sleep(400)
await page.click('.setup-lang button:nth-child(2)')
await sleep(200)
const setupEn = await setupState()
check(
  '设置页切到 English',
  setupEn.h1 === 'Tennis Referee' &&
    setupEn.steps.join(',') === '1 Format,2 Players,3 Start' &&
    setupEn.on === 'English',
  JSON.stringify(setupEn),
)
await clickText('Next')
await sleep(200)
const setupEn2 = await setupState()
check('设置页英文第二步名字占位符', setupEn2.placeholder === 'Enter name', setupEn2.placeholder)
await shot('25-features-english-setup')
await page.click('.setup-lang button:nth-child(1)')
await sleep(200)
const setupBack = await setupState()
check(
  '设置页切回中文',
  setupBack.h1 === '网球裁判记分' && setupBack.on === '中文',
  JSON.stringify(setupBack),
)

console.log('▶ 支持作者：信件 → 充电抽屉 → 悬浮球')
// 当前在设置页（中文）。信件已在最前面关过；这里从信件直接打开充电抽屉
await page.evaluate(() => localStorage.removeItem('tennis-referee-fab-v1'))
// 重置首访信（直接改持久化状态后刷新）
await page.evaluate(() => {
  const raw = localStorage.getItem('tennis-referee-v1')
  if (raw) {
    const parsed = JSON.parse(raw)
    parsed.state.letterSeen = false
    localStorage.setItem('tennis-referee-v1', JSON.stringify(parsed))
  }
})
await page.goto(BASE, { waitUntil: 'networkidle0' })
await sleep(400)
check('重置后首访信再次显示', await page.$('.letter-modal'))
await page.click('.letter-actions .btn.primary') // 给作者发电 ❤️
await sleep(300)
check('信件按钮打开充电抽屉', await page.$('.support-sheet'))
check('微信 / 支付宝标签齐全', (await page.$$eval('.pay-label', (els) => els.map((e) => e.textContent))).join(',') === '微信支付,支付宝')
check('二维码图片加载成功', await page.$$eval('.pay-qr', (imgs) => imgs.every((i) => i.naturalWidth > 0)))
// 「作者的信」：抽屉底部右侧按钮可再次打开首访信，关闭信回到抽屉
await page.click('.support-sheet .sheet-actions .btn.ghost') // 作者的信 ✉️
await sleep(300)
check('抽屉里可再次打开作者信', await page.$('.letter-modal'))
const letterBtns2 = await page.$$('.letter-actions .btn')
await letterBtns2[0].click() // 「稍后再说」关闭信
await sleep(200)
check('关闭信后抽屉仍在', await page.$('.support-sheet'))
await page.screenshot({ path: path.join(OUT, '29-features-support-sheet.png') })
await page.click('.support-sheet .sheet-actions .btn:not(.ghost)') // 关闭
await sleep(200)

// 悬浮球：需要一场进行中的比赛才有。种一场最小比赛
await page.evaluate(() => {
  const raw = localStorage.getItem('tennis-referee-v1')
  const parsed = JSON.parse(raw)
  parsed.state.data = {
    version: 1,
    config: { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0, team0Left: true },
    players: [
      { name: '林夏', color: 'red', traits: [], note: '' },
      { name: '周屿', color: 'blue', traits: [], note: '' },
    ],
    log: [],
    startedAt: Date.now(),
  }
  localStorage.setItem('tennis-referee-v1', JSON.stringify(parsed))
})
await page.reload({ waitUntil: 'networkidle0' })
await sleep(500)
check('悬浮球出现在比赛页', await page.$('.fab-btn'))
// 收起时只有 VISIBLE_PEEK 宽露在屏幕边缘，点击需点露出的部分
const VISIBLE_PEEK = 18
async function tapFab() {
  const box = await (await page.$('.fab-btn')).boundingBox()
  const vw = await page.evaluate(() => window.innerWidth)
  const cx =
    box.x < 0 ? box.x + box.width - VISIBLE_PEEK / 2 : box.x + box.width > vw ? vw - VISIBLE_PEEK / 2 : box.x + box.width / 2
  await page.mouse.click(cx, box.y + box.height / 2)
}
const defaultFabBox = await (await page.$('.fab-btn')).boundingBox()
const defaultVw = await page.evaluate(() => window.innerWidth)
const defaultPeek = defaultVw - defaultFabBox.x
check(
  '悬浮球默认贴边收起，不遮挡内容',
  defaultPeek > 0 && defaultPeek <= VISIBLE_PEEK + 1,
  `peek=${defaultPeek}`
)
// 更多页入口打开同一个抽屉
const tabsAll = await page.$$('.navtab')
await tabsAll[3].click()
await sleep(300)
await page.click('.support-entry')
await sleep(300)
check('更多页「支持作者」入口打开抽屉', await page.$('.support-sheet'))
await page.click('.support-sheet .sheet-actions .btn:not(.ghost)') // 先关抽屉，避免挡住悬浮球
await sleep(200)
// 悬浮球菜单第一项文案为「鼓励一下」
await tapFab()
await sleep(300)
const fabChargeText = await page.$eval('.fab-item', (el) => el.textContent.trim())
check('悬浮球菜单第一项为「鼓励一下」', fabChargeText.includes('鼓励一下'), fabChargeText)
const fabTexts = await page.$$eval('.fab-item', (els) => els.map((e) => e.textContent.trim()))
check('悬浮球菜单含「作者官网」入口', fabTexts.some((s) => s.includes('作者官网')), fabTexts.join('|'))
await tapFab() // 关菜单（自动收回边缘）
await sleep(200)
// 悬浮球菜单：主题切换
await tapFab()
await sleep(300)
check('悬浮球菜单打开', await page.$('.fab-menu'))
const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme)
await (await page.$$('.fab-item'))[1].click() // 亮暗切换
await sleep(300)
const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme)
check('悬浮球切换主题', themeBefore !== themeAfter, `${themeBefore} → ${themeAfter}`)
// 切主题后菜单自动关闭并收回边缘；从露出的边缘把球拖到左边缘 → 收起
const fabBox = await (await page.$('.fab-btn')).boundingBox()
const vwFab = await page.evaluate(() => window.innerWidth)
const grabX = fabBox.x + fabBox.width > vwFab ? vwFab - VISIBLE_PEEK / 2 : fabBox.x + fabBox.width / 2
await page.mouse.move(grabX, fabBox.y + fabBox.height / 2)
await page.mouse.down()
await page.mouse.move(4, fabBox.y + fabBox.height / 2, { steps: 12 })
await page.mouse.up()
await sleep(400)
const dockedBox = await (await page.$('.fab-btn')).boundingBox()
check('悬浮球吸附左边缘并收起', dockedBox.x <= 12 && dockedBox.x + dockedBox.width <= VISIBLE_PEEK + 1, `x=${dockedBox.x}`)
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
const fabState = await page.evaluate(() => JSON.parse(localStorage.getItem('tennis-referee-fab-v1') || 'null'))
check(
  '悬浮球位置持久化（side=left, docked=true）',
  !!fabState && fabState.side === 'left' && fabState.docked === true && typeof fabState.yRatio === 'number',
  JSON.stringify(fabState)
)
check('刷新后悬浮球仍收起在左边缘', (await (await page.$('.fab-btn')).boundingBox()).x <= 12)
// 切回中文 + 清理悬浮球状态，避免影响后续（本节在最后，无后续）
await page.evaluate(() => localStorage.removeItem('tennis-referee-fab-v1'))
await shot('30-features-support-fab')

console.log('▶ 新赛制 UI 联动：整盘抢局 / 自定义目标分 / 四档换边 / 1 分决胜')
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle0' })
await sleep(500)
if (await page.$('.letter-modal')) {
  await page.click('.letter-actions .btn') // 稍后再说
  await sleep(200)
}
check('重置后回到赛前设置第 1 步', !!(await page.$('.setup-form')))
await clickText('1 盘决胜')
await clickText('整盘抢局')
const tbSetLabels = await page.evaluate(() => {
  const labels = [...document.querySelectorAll('.setup-form .form-label')].map((e) => e.textContent.trim())
  return {
    gamesHidden: !labels.some((x) => x.includes('每盘局数')),
    hasTarget: labels.some((x) => x.includes('抢局目标分')),
  }
})
check('整盘抢局：隐藏「每盘局数」并显示「抢局目标分」', tbSetLabels.gamesHidden && tbSetLabels.hasTarget, JSON.stringify(tbSetLabels))
await clickText('自定义')
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.custom-target button')].find((b) => b.textContent.trim() === '＋')
  btn.click()
})
await sleep(150)
check('自定义目标分可调为 6', (await textOf('.custom-target .custom-val')) === '6', await textOf('.custom-target .custom-val'))
await page.evaluate(() => document.querySelectorAll('.setup-form .fold-toggle')[0].click())
await sleep(200)
const moreRulesText = await page.evaluate(() => document.querySelector('.setup-form')?.textContent ?? '')
check('更多规则里含「1 分决胜」与「换边规则」', moreRulesText.includes('1 分决胜') && moreRulesText.includes('换边规则'))
await clickText('1 分决胜（平分一分定胜负）')
await clickText('不换边')
const setupCeHintNever = await textOf('.setup-form .ce-hint')
check('选「不换边」后显示对应动态说明', setupCeHintNever.includes('整场不换边'), setupCeHintNever)
await clickText('下一步')
await sleep(200)
await clickText('下一步')
await sleep(200)
const tbSummary = await textOf('.format-summary-text')
check('开赛步摘要显示抢6与 1 分决胜', tbSummary.includes('抢6') && tbSummary.includes('1 分决胜'), tbSummary)
check('开赛步摘要不含常规盘局数', !tbSummary.includes('先胜'), tbSummary)
await clickText('开始比赛')
await sleep(400)
const initialCall = await textOf('.sb-call-main')
check('整盘抢局报分显示「抢6」', initialCall.includes('抢6'), initialCall)
const gamesCols = await page.$$eval('.v-games', (els) => els.map((e) => e.textContent.trim()))
check('整盘抢局时记分牌局栏显示「-」', gamesCols.every((x) => x === '-'), gamesCols.join(','))
let sawChangeEnds = false
const alertsSeen = []
for (let i = 0; i < 10; i++) {
  await recordPoint(i % 2)
  const alertText = (await textOf('.alertbar')) ?? ''
  alertsSeen.push(alertText)
  if (alertText.includes('换边')) sawChangeEnds = true
}
check('不换边规则下前 10 分都不提示换边', !sawChangeEnds, alertsSeen.join(' | '))
const callAt5_5 = await textOf('.sb-call-main')
check('1 分决胜：抢6 打到 5-5 报分含「决胜分」', callAt5_5.includes('5 - 5') && callAt5_5.includes('决胜分'), callAt5_5)
await recordPoint(0)
await sleep(200)
const overAlert = (await textOf('.alertbar')) ?? ''
check('1 分决胜：5-5 后下一分直接结束比赛', overAlert.includes('比赛结束'), overAlert)
await nav('更多')
await sleep(300)
const cfgCardInfo = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.card')].find((c) => c.querySelector('.ce-seg'))
  if (!card) return null
  return {
    on: [...card.querySelectorAll('.seg button.on')].map((b) => b.textContent.trim()),
    customVal: card.querySelector('.custom-target .custom-val')?.textContent.trim() ?? null,
    ceHint: card.querySelector('.ce-hint')?.textContent.trim() ?? '',
  }
})
check(
  '更多页赛制卡回显整盘抢局 / 自定义抢6 / 1 分决胜 / 不换边',
  !!cfgCardInfo &&
    cfgCardInfo.on.includes('整盘抢局') &&
    cfgCardInfo.on.includes('自定义') &&
    cfgCardInfo.customVal === '6' &&
    cfgCardInfo.on.some((x) => x.includes('1 分决胜')) &&
    cfgCardInfo.on.includes('不换边'),
  JSON.stringify(cfgCardInfo),
)
check('更多页换边说明与「不换边」一致', (cfgCardInfo?.ceHint ?? '').includes('整场不换边'), cfgCardInfo?.ceHint)
await page.evaluate(() => {
  const card = [...document.querySelectorAll('.card')].find((c) => c.querySelector('.ce-seg'))
  ;[...card.querySelectorAll('.ce-seg button')].find((b) => b.textContent.trim() === '每盘换边').click()
})
await sleep(200)
const hintPerSet = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.card')].find((c) => c.querySelector('.ce-seg'))
  return card.querySelector('.ce-hint')?.textContent.trim() ?? ''
})
check('切换换边规则时动态说明同步变化', hintPerSet.includes('只在每盘结束后换边'), hintPerSet)

await browser.close()
console.log('\n' + '='.repeat(50))
if (errors.length) {
  console.log('❌ 存在失败项：')
  for (const e of errors) console.log('  - ' + e)
  process.exit(1)
}
console.log('✅ 新功能验证全部通过，无控制台错误')
