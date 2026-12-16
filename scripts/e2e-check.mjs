/**
 * 迁移后的真实浏览器验证脚本（puppeteer-core + 系统 Chrome）
 * 覆盖：Setup 三步向导 → 开始比赛 → 记分 → 补标记面板 → 撤销 → 统计页 → 历史页 → 更多页
 */
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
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

const shot = async (name) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true })
  console.log('  📸', name)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 断言：选择器存在且可见
const assertVisible = async (sel, label) => {
  const ok = await page.evaluate((s) => {
    const el = document.querySelector(s)
    if (!el) return false
    const r = el.getBoundingClientRect()
    const st = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && st.display !== 'none' && st.visibility !== 'hidden'
  }, sel)
  console.log(`  ${ok ? '✅' : '❌'} ${label} (${sel})`)
  if (!ok) errors.push(`断言失败: ${label} -> ${sel}`)
  return ok
}
const textOf = async (sel) =>
  page.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? null, sel)
const clickText = async (text, tag = 'button') => {
  const ok = await page.evaluate(
    (t, tg) => {
      const els = [...document.querySelectorAll(tg)]
      const el = els.find((e) => e.textContent?.trim().includes(t))
      if (!el) return false
      el.click()
      return true
    },
    text,
    tag
  )
  if (!ok) errors.push(`点击失败: ${text}`)
  await sleep(120)
  return ok
}

console.log('▶ 打开页面')
await page.goto(BASE, { waitUntil: 'networkidle0' })
await sleep(400)

// 清空旧数据，确保从 Setup 开始
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
// 关闭首访「作者信」弹窗（新存储必然触发）
const letterBtn = await page.$('.letter-actions .btn')
if (letterBtn) await letterBtn.click()
await sleep(200)

// 新用户默认暗色主题
const themeDefault = await page.evaluate(() => document.documentElement.dataset.theme)
console.log(`  ${themeDefault === 'dark' ? '✅' : '❌'} 无本地存储时默认暗色主题（实际 ${themeDefault}）`)
if (themeDefault !== 'dark') errors.push('默认主题不是暗色: ' + themeDefault)

console.log('▶ Step 1 赛制')
await assertVisible('.setup', 'Setup 页面')
await assertVisible('.setup-form', '赛制表单')
const stepsText = await page.evaluate(() =>
  [...document.querySelectorAll('.steps span')].map((s) => s.textContent.trim()).join(',')
)
console.log(`  ${stepsText === '1 赛制,2 选手,3 开赛' ? '✅' : '❌'} 步骤顺序（${stepsText}）`)
if (stepsText !== '1 赛制,2 选手,3 开赛') errors.push('步骤顺序错误: ' + stepsText)

console.log('▶ Step 2 选手')
await clickText('下一步')
await sleep(250)
await assertVisible('.setup-players', '选手卡片容器')
const playerCards = await page.evaluate(() => document.querySelectorAll('.player-editor').length)
console.log(`  ${playerCards === 2 ? '✅' : '❌'} 单打应显示 2 个选手编辑卡（实际 ${playerCards}）`)
if (playerCards !== 2) errors.push('单打选手卡数量异常: ' + playerCards)

// 填名字
const nameInputs = await page.$$('.player-editor .name-input')
await nameInputs[0].type('林佳宏')
await nameInputs[1].type('张伟')
await sleep(150)
const teamBadges = await page.evaluate(() => [...document.querySelectorAll('.team-badge')].map((e) => e.textContent.trim()))
console.log(`  ${teamBadges[0] === 'A 方' && teamBadges[1] === 'B 方' ? '✅' : '❌'} 单打队伍标签（${teamBadges.join(', ')}）`)
if (!(teamBadges[0] === 'A 方' && teamBadges[1] === 'B 方')) errors.push('单打队伍标签错误: ' + teamBadges.join(','))

// 预设特征已移除；此处仅截图记录选手步骤
await sleep(100)
await shot('01-setup-step1')

console.log('▶ 回赛制步切换双打')
await clickText('上一步')
await sleep(250)
await clickText('双打', '.seg button')
await sleep(250)
await clickText('下一步')
await sleep(250)
const dcards = await page.evaluate(() => document.querySelectorAll('.player-editor').length)
const dbadges = await page.evaluate(() => [...document.querySelectorAll('.team-badge')].map((e) => e.textContent.trim()))
console.log(`  ${dcards === 4 ? '✅' : '❌'} 双打显示 4 个选手卡（实际 ${dcards}）`)
console.log(`  ${dbadges.join(' | ')}`)
if (dcards !== 4) errors.push('双打选手卡数量异常: ' + dcards)
await shot('02-setup-doubles')

// 回到单打继续
await clickText('上一步')
await sleep(250)
await clickText('单打', '.seg button')
await sleep(250)
await clickText('下一步')
await sleep(250)

console.log('▶ Step 3 开赛')
await clickText('下一步')
await sleep(250)
await assertVisible('.setup-form', '开赛表单')
const hasTeam0Left = await page.evaluate(() => document.body.innerText.includes('在左半场'))
console.log(`  ${hasTeam0Left ? '✅' : '❌'} 场地站位选择存在`)
await shot('04-setup-step3')

await clickText('开始比赛')
await sleep(500)

console.log('▶ 记分页')
await assertVisible('.scoreboard', '记分牌')
await assertVisible('.court', '发球示意图')
await assertVisible('.big-buttons', '得分大按钮')
await assertVisible('.navbar', '底部导航')
const sbRows = await page.evaluate(() => document.querySelectorAll('.sb-row').length)
console.log(`  ${sbRows === 2 ? '✅' : '❌'} 记分牌 2 行（实际 ${sbRows}）`)
if (sbRows !== 2) errors.push('记分牌行数异常')
await shot('05-scoring-initial')

console.log('▶ 记一分 + 补标记面板')
// 补标记抽屉默认不自动弹出（可在更多页打开）；本节测抽屉本身，先切到更多页打开开关
await clickText('更多', '.navtab')
await sleep(150)
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  rows.find((e) => e.textContent.includes('自动弹出'))?.querySelector('input')?.click()
})
await clickText('记分', '.navtab')
await sleep(150)
await page.evaluate(() => {
  const btns = [...document.querySelectorAll('.big-btn')]
  btns[0].click()
})
await sleep(400)
await assertVisible('.sheet-wrap', '补标记抽屉')
await assertVisible('.sheet', '补标记面板')
const sheetTitle = await textOf('.sheet-title')
console.log(`  面板标题: ${sheetTitle}`)
if (!sheetTitle?.includes('补充标记')) errors.push('补标记面板标题异常: ' + sheetTitle)
// 面板不自动消失
await sleep(2500)
const stillOpen = await page.evaluate(() => !!document.querySelector('.sheet'))
console.log(`  ${stillOpen ? '✅' : '❌'} 补标记面板 2.5s 后仍在（不自动消失）`)
if (!stillOpen) errors.push('补标记面板自动消失了')
await shot('06-supplement-sheet')

console.log('▶ 标记 ACE')
await clickText('ACE')
await sleep(200)
const aceOn = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.sheet .chip')].find((e) => e.textContent.trim() === 'ACE')
  return b?.classList.contains('on')
})
console.log(`  ${aceOn ? '✅' : '❌'} ACE 已选中`)
if (!aceOn) errors.push('ACE 标记未生效')

console.log('▶ 擦网 +1')
const beforeLets = await page.evaluate(() => JSON.parse(localStorage.getItem('tennis-referee-v1')).state.data.log[0].lets)
await clickText('擦网重发')
await sleep(200)
const afterLets = await page.evaluate(() => JSON.parse(localStorage.getItem('tennis-referee-v1')).state.data.log[0].lets)
console.log(`  ${afterLets === beforeLets + 1 ? '✅' : '❌'} 擦网计数 ${beforeLets} -> ${afterLets}`)
if (afterLets !== beforeLets + 1) errors.push('擦网计数未增加')

await clickText('完成')
await sleep(300)
const sheetClosed = await page.evaluate(() => !document.querySelector('.sheet'))
console.log(`  ${sheetClosed ? '✅' : '❌'} 点击完成后面板收起`)
if (!sheetClosed) errors.push('面板未收起')

const pts = await page.evaluate(() => document.querySelectorAll('.sb-row')[0].querySelector('.v-points').textContent.trim())
console.log(`  ${pts === '15' ? '✅' : '❌'} A 方比分显示 15（实际 ${pts}）`)
if (pts !== '15') errors.push('比分未更新: ' + pts)
await shot('07-scoring-after-point')

console.log('▶ 撤销一分')
await clickText('撤销一分')
await sleep(300)
const pts2 = await page.evaluate(() => document.querySelectorAll('.sb-row')[0].querySelector('.v-points').textContent.trim())
console.log(`  ${pts2 === '0' ? '✅' : '❌'} 撤销后比分回 0（实际 ${pts2}）`)
if (pts2 !== '0') errors.push('撤销失败: ' + pts2)

console.log('▶ 记录多分为统计页准备')
for (let i = 0; i < 6; i++) {
  await page.evaluate((idx) => {
    const btns = [...document.querySelectorAll('.big-btn')]
    btns[idx % 2].click()
  }, i)
  await sleep(220)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.sheet .chip')].find((e) => e.textContent.trim() === '完成')
    b?.click()
  })
  await sleep(150)
}
await sleep(300)
await shot('08-scoring-multi')

console.log('▶ 统计页')
await clickText('统计', '.navtab')
await sleep(400)
await assertVisible('.metrics-grid', '统计指标网格')
const metricCount = await page.evaluate(() => document.querySelectorAll('.metric').length)
console.log(`  ${metricCount === 14 ? '✅' : '❌'} 指标数量 14（实际 ${metricCount}）`)
if (metricCount !== 14) errors.push('统计指标数量异常: ' + metricCount)
await shot('09-stats')

console.log('▶ 历史页')
await clickText('历史', '.navtab')
await sleep(400)
await assertVisible('.history-list', '逐分历史列表')
const histCount = await page.evaluate(() => document.querySelectorAll('.history-item').length)
console.log(`  ${histCount >= 6 ? '✅' : '❌'} 历史记录条数 ${histCount}`)
await shot('10-history')

console.log('▶ 更多页（导出/导入/设置）')
await clickText('更多', '.navtab')
await sleep(400)
await clickText('查看 JSON')
await assertVisible('.textarea', '导出文本域')
const exportText = await page.evaluate(() => document.querySelector('#export-ta').value)
let parsed = null
try {
  parsed = JSON.parse(exportText)
} catch {}
console.log(`  ${parsed && parsed.version === 1 && Array.isArray(parsed.log) ? '✅' : '❌'} 导出 JSON 合法（version=${parsed?.version}, log=${parsed?.log?.length} 条）`)
if (!parsed || parsed.version !== 1) errors.push('导出 JSON 非法')
await shot('11-more')

console.log('▶ 浅色主题')
// 默认已是暗色；点击开关切到浅色再切回来验证双向生效
const themeBeforeToggle = await page.evaluate(() => document.documentElement.dataset.theme)
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  rows.find((e) => e.textContent.includes('浅色'))?.querySelector('input')?.click()
})
await sleep(400)
const theme = await page.evaluate(() => document.documentElement.dataset.theme)
console.log(`  ${themeBeforeToggle === 'dark' ? '✅' : '❌'} 进入更多页时为暗色（默认，实际 ${themeBeforeToggle}）`)
if (themeBeforeToggle !== 'dark') errors.push('默认暗色主题失败: ' + themeBeforeToggle)
console.log(`  ${theme === 'light' ? '✅' : '❌'} 打开浅色开关后为浅色（实际 ${theme}）`)
if (theme !== 'light') errors.push('切换到浅色失败')
await shot('12-light-theme')
// 切回暗色继续后续流程（默认态）
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  rows.find((e) => e.textContent.includes('浅色'))?.querySelector('input')?.click()
})
await sleep(300)
await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.switch-row')]
  rows.find((e) => e.textContent.includes('浅色'))?.querySelector('input')?.click()
})
await sleep(300)

console.log('▶ 导入往返校验')
const importOk = await page.evaluate((txt) => {
  const ta = [...document.querySelectorAll('.textarea')].find((e) => e.placeholder.includes('粘贴') || e.placeholder.toLowerCase().includes('paste'))
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  setter.call(ta, txt)
  ta.dispatchEvent(new Event('input', { bubbles: true }))
  return true
}, exportText)
await sleep(200)
await clickText('导入并恢复')
await sleep(500)
const toast = await textOf('.toast')
console.log(`  ${importOk ? '✅' : '❌'} 导入结果提示: ${toast}`)
if (!toast?.includes('导入成功')) errors.push('导入失败: ' + toast)

console.log('▶ 刷新后数据保持（localStorage）')
await page.reload({ waitUntil: 'networkidle0' })
await sleep(600)
const kept = await page.evaluate(() => {
  const raw = localStorage.getItem('tennis-referee-v1')
  if (!raw) return null
  const st = JSON.parse(raw)
  return { log: st.state?.data?.log?.length, players: st.state?.data?.players?.length }
})
console.log(`  ${kept && kept.log >= 6 ? '✅' : '❌'} 刷新后仍保留 ${kept?.log} 分`)
if (!kept || kept.log < 6) errors.push('刷新后数据丢失')

console.log('▶ iPad 视口 (820x1180)')
await page.setViewport({ width: 820, height: 1180, deviceScaleFactor: 1 })
await sleep(500)
const cols = await page.evaluate(() => {
  const el = document.querySelector('.scoring-cols')
  if (!el) return null
  return { display: getComputedStyle(el).display, cols: getComputedStyle(el).gridTemplateColumns }
})
console.log(`  ${cols?.display === 'grid' ? '✅' : '❌'} scoring-cols: ${JSON.stringify(cols)}`)
await shot('13-ipad')

console.log('▶ 手机视口 (390x844)')
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 })
await sleep(500)
await shot('14-mobile')

await browser.close()

console.log('\n' + '='.repeat(50))
if (errors.length === 0) {
  console.log('✅ 全部验证通过，无控制台错误')
} else {
  console.log(`❌ 发现 ${errors.length} 个问题:`)
  errors.forEach((e) => console.log('  - ' + e))
}
process.exit(errors.length ? 1 : 0)
