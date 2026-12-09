/**
 * 新功能真实浏览器验证（puppeteer-core + 系统 Chrome）
 * 覆盖：计时暂停、得分后自动弹抽屉开关、逐分比分、历史改标记、统计总局数、
 *       开赛后改赛制、提前结束（退赛）、存档恢复、导入校验与文件导入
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
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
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
await clickText('下一步')
await clickText('下一步')
await clickText('开始比赛')
await sleep(300)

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

await browser.close()
console.log('\n' + '='.repeat(50))
if (errors.length) {
  console.log('❌ 存在失败项：')
  for (const e of errors) console.log('  - ' + e)
  process.exit(1)
}
console.log('✅ 新功能验证全部通过，无控制台错误')
