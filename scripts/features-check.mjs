/**
 * 新功能真实浏览器验证（puppeteer-core + 系统 Chrome）
 * 覆盖：计时暂停、得分后自动弹抽屉开关、逐分比分、历史改标记、统计总局数、
 *       开赛后改赛制、提前结束（退赛）、存档恢复、导入校验与文件导入、
 *       选手头像（拍照 / 相册 / 删除 / 持久化 / 非法头像被丢弃）、本地存储写入失败提示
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

const nameInputs = await page.$$('.player-editor .name-input')
await nameInputs[0].type('林佳宏')
await nameInputs[1].type('张伟')

console.log('▶ 选手头像：拍照（实时取景）与从相册选')
const editorCount = await page.evaluate(() => document.querySelectorAll('.player-editor').length)
check('设置页每位选手都有头像入口', editorCount === 2, String(editorCount))

// 非安全上下文（局域网 IP 的 http 访问）下浏览器禁用摄像头，应退回系统相机。
// isSecureContext 是 window 自己的访问器属性，描述符无法跨 evaluate 传递，暂存在页面里再原样恢复。
await page.evaluate(() => {
  window.__secureDesc = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
  Object.defineProperty(window, 'isSecureContext', { configurable: true, get: () => false })
})
const [chooser] = await Promise.all([
  page.waitForFileChooser({ timeout: 5000 }).catch(() => null),
  page.click('.player-editor .ap-open-camera'),
])
check('非安全上下文退回系统相机（弹出文件选择）', !!chooser)
if (chooser) await chooser.cancel()
await page.evaluate(() => {
  if (window.__secureDesc) Object.defineProperty(window, 'isSecureContext', window.__secureDesc)
  delete window.__secureDesc
})
check(
  '测试后安全上下文已恢复',
  (await page.evaluate(() => window.isSecureContext === true))
)
await sleep(200)

await page.click('.player-editor .ap-open-camera')
await page.waitForSelector('.ap-video')
await page.waitForFunction(() => {
  const v = document.querySelector('.ap-video')
  const btn = document.querySelector('.ap-capture')
  return !!v && v.videoWidth > 0 && !!btn && !btn.disabled
})
await clickText('拍照', '.sheet .ap-capture')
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
const galleries = await page.$$('.player-editor .ap-file-gallery')
await galleries[1].uploadFile(pngFile)
await page.waitForFunction(() => !!document.querySelectorAll('.player-editor')[1].querySelector('.ap-img'))
const fileAvatar = await page.evaluate(
  () => document.querySelectorAll('.player-editor')[1].querySelector('.ap-img')?.getAttribute('src') ?? null
)
check('从相册选得到 JPEG 头像', !!fileAvatar && fileAvatar.startsWith('data:image/jpeg;base64,'))
fs.rmSync(pngFile, { force: true })

await clickText('下一步')
await clickText('下一步')
await clickText('开始比赛')
await sleep(300)

const sbAvatars = await page.evaluate(() =>
  [...document.querySelectorAll('.sb-avatar-img')].map((e) => e.getAttribute('src') ?? '')
)
check('记分牌显示两位选手的头像', sbAvatars.length === 2, String(sbAvatars.length))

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

console.log('▶ 关闭「得分后自动弹出补标记抽屉」')
await nav('更多')
await page.evaluate(() => document.querySelectorAll('.switch-row input')[2].click())
await sleep(100)
await nav('记分')
await page.evaluate(() => document.querySelectorAll('.big-btn')[1].click())
await sleep(200)
check('关闭后记分不再弹出抽屉', (await sheetOpen()) === false)
const pts = await page.evaluate(() =>
  [...document.querySelectorAll('.sb-row .v-points')].map((e) => e.textContent.trim())
)
check('第 6 分后比分为 15-15', pts[0] === '15' && pts[1] === '15', pts.join('-'))

console.log('▶ 历史页：逐分比分 + 修改任意一分')
await nav('历史')
const scores = await page.evaluate(() =>
  [...document.querySelectorAll('.history-item .hi-score')].map((e) => e.textContent.trim())
)
check('历史条数 6', scores.length === 6, String(scores.length))
check('最新一条显示 15-15', scores[0] === '盘 0-0 · 局 1-0 · 分 15-15', scores[0])
check('第 4 分显示本局结束', scores[2] === '盘 0-0 · 局 1-0 · 本局结束', scores[2])
await page.evaluate(() => document.querySelectorAll('.history-item')[1].click())
await sleep(150)
const title = await textOf('.sheet-title')
check('点击条目打开编辑面板', !!title && title.includes('修改第 5 分'), title ?? '')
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

console.log('▶ 更多页：导入校验与文件导入')
const ta = await page.$$('.more-page .textarea')
await ta[1].type('{"version":1}')
await clickText('导入并恢复')
const badToast = await textOf('.toast')
check('格式错误的数据被拒绝并说明原因', !!badToast && !badToast.includes('导入成功'), badToast ?? '')
const exported = await page.evaluate(() => document.querySelector('#export-ta').value)
const tmpFile = path.join(os.tmpdir(), 'tennis-features-import.json')
fs.writeFileSync(tmpFile, exported, 'utf8')
const fileInput = await page.$('.file-input')
await fileInput.uploadFile(tmpFile)
await sleep(300)
const loaded = await page.evaluate(() => document.querySelectorAll('.more-page .textarea')[1].value.length)
check('选择文件后内容填入文本框', loaded > 100, String(loaded))
await clickText('导入并恢复')
const okToast = await textOf('.toast')
check('文件导入成功', !!okToast && okToast.includes('导入成功'), okToast ?? '')
fs.rmSync(tmpFile, { force: true })

console.log('▶ 刷新后数据仍在')
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
const kept = await page.evaluate(() => document.querySelectorAll('.history-item').length || 0)
await nav('历史')
const kept2 = await page.evaluate(() => document.querySelectorAll('.history-item').length)
check('刷新后仍是 6 分', kept2 === 6, `${kept} / ${kept2}`)

console.log('▶ 头像：刷新后仍在、删除、导入非法头像被丢弃')
await nav('记分')
check('刷新后头像仍在', (await page.evaluate(() => document.querySelectorAll('.sb-avatar-img').length)) === 2)
await nav('更多')
await page.click('.avatar-row .ap-remove')
await sleep(200)
await nav('记分')
check(
  '删除后记分牌只剩 1 张头像',
  (await page.evaluate(() => document.querySelectorAll('.sb-avatar-img').length)) === 1
)
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
check(
  '刷新后删除结果保留',
  (await page.evaluate(() => document.querySelectorAll('.sb-avatar-img').length)) === 1
)

await nav('更多')
const raw = await page.evaluate(() => document.querySelector('#export-ta').value)
const bad = JSON.parse(raw)
bad.players[0].avatar = 'javascript:alert(1)'
// 合法头像（纯色 JPEG）的 base64 里本来就可能有很长的连续 A，所以超限头像里放一个固定标记来识别
bad.players[1].avatar = 'data:image/jpeg;base64,' + 'A'.repeat(100) + 'ZmFrZQ' + 'B'.repeat(299900)
await page.evaluate((txt) => {
  const el = document.querySelectorAll('.more-page .textarea')[1]
  el.value = txt
  el.dispatchEvent(new Event('input', { bubbles: true }))
}, JSON.stringify(bad))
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
const archivesBefore = await archiveCount()
// 只有「带存档」的写入才抛配额错误：第一次写入失败后应丢弃最旧存档重试成功
await page.evaluate(() => {
  window.__origSetItem = Storage.prototype.setItem
  Storage.prototype.setItem = function (k, v) {
    if (String(v).includes('"archive":[{')) throw new DOMException('full', 'QuotaExceededError')
    return window.__origSetItem.call(this, k, v)
  }
})
await clickText('把当前比赛存入存档')
await sleep(200)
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
    setupZh.steps.join(',') === '1 选手,2 赛制,3 开赛' &&
    setupZh.btns.join(',') === '中文,English' &&
    setupZh.on === '中文' &&
    setupZh.placeholder === '输入名字',
  JSON.stringify(setupZh),
)
await page.click('.setup-lang button:nth-child(2)')
await sleep(200)
const setupEn = await setupState()
check(
  '设置页切到 English',
  setupEn.h1 === 'Tennis Referee' &&
    setupEn.steps.join(',') === '1 Players,2 Format,3 Start' &&
    setupEn.on === 'English' &&
    setupEn.placeholder === 'Enter name',
  JSON.stringify(setupEn),
)
await shot('25-features-english-setup')
await page.click('.setup-lang button:nth-child(1)')
await sleep(200)
const setupBack = await setupState()
check(
  '设置页切回中文',
  setupBack.h1 === '网球裁判记分' && setupBack.on === '中文',
  JSON.stringify(setupBack),
)

await browser.close()
console.log('\n' + '='.repeat(50))
if (errors.length) {
  console.log('❌ 存在失败项：')
  for (const e of errors) console.log('  - ' + e)
  process.exit(1)
}
console.log('✅ 新功能验证全部通过，无控制台错误')
