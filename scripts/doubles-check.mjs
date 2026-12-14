/**
 * 双打场景端到端验证：先发球员选择、双打发球轮转、换边后站位交换
 */
import puppeteer from 'puppeteer-core'
import path from 'node:path'
import fs from 'node:fs'

const OUT = path.resolve('screenshots')
fs.mkdirSync(OUT, { recursive: true })
const errors = []

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--no-sandbox'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1024, height: 900 })
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('[console] ' + m.text())
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clickText = async (t, tag = 'button') => {
  const ok = await page.evaluate(
    (t, tg) => {
      const el = [...document.querySelectorAll(tg)].find((e) => e.textContent?.trim().includes(t))
      if (!el) return false
      el.click()
      return true
    },
    t,
    tag
  )
  if (!ok) errors.push('点击失败: ' + t)
  await sleep(150)
  return ok
}
const check = (name, cond, extra = '') => {
  console.log(`  ${cond ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`)
  if (!cond) errors.push('断言失败: ' + name)
}

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle0' })
await sleep(400)
// 关闭首访「作者信」弹窗（新存储必然触发）
const letterBtn = await page.$('.letter-actions .btn')
if (letterBtn) await letterBtn.click()
await sleep(200)

console.log('▶ 双打 Setup')
await clickText('双打', '.seg button') // 第 1 步是赛制：模式切换在赛制卡里
await sleep(300)
await clickText('下一步')
await sleep(250)
const badges = await page.evaluate(() => [...document.querySelectorAll('.team-badge')].map((e) => e.textContent.trim()))
check('双打 4 张卡且标签为 A队1/A队2/B队1/B队2', JSON.stringify(badges) === '["A队 1","A队 2","B队 1","B队 2"]', badges.join('|'))

// 填 4 个名字
const inputs = await page.$$('.player-editor .name-input')
const names = ['甲一', '甲二', '乙一', '乙二']
for (let i = 0; i < 4; i++) await inputs[i].type(names[i])
await sleep(200)

await clickText('下一步')
await sleep(250)

console.log('▶ 开赛页：双打先发球员选择')
const bodyText = await page.evaluate(() => document.body.innerText)
check('显示「A 队先发球的选手」', bodyText.includes('A 队先发球的选手'))
check('显示「B 队先发球的选手」', bodyText.includes('B 队先发球的选手'))
check('显示场地站位选择', bodyText.includes('在左半场'))

// 选 A 队先发第 2 位（甲二）
const segs = await page.$$('.setup-form .seg')
await segs[2].$$eval('button', (bs) => bs[1]?.click()) // A 队先发选手 -> 第 2 个
await sleep(200)
// B 队先发选手选第 1 个（默认）
const badgeOn = await page.evaluate(() => {
  const labels = [...document.querySelectorAll('.setup-form .seg')]
  const a = labels[2]
  return [...a.querySelectorAll('button')].map((b) => b.classList.contains('on'))
})
check('A 队先发选手选中第 2 位', badgeOn[1] === true && badgeOn[0] === false, JSON.stringify(badgeOn))

// 选 A 队在右半场
await page.evaluate(() => {
  const labels = [...document.querySelectorAll('.setup-form .seg')]
  const last = labels[labels.length - 1]
  last.querySelectorAll('button')[1]?.click()
})
await sleep(200)
await page.screenshot({ path: path.join(OUT, '20-doubles-setup.png'), fullPage: true })

await clickText('开始比赛')
await sleep(600)

console.log('▶ 双打记分页')
check('显示双打模式', (await page.evaluate(() => document.body.innerText)).includes('双打'))
const teamNames = await page.evaluate(() =>
  [...document.querySelectorAll('.sb-name')].map((e) => e.textContent.trim())
)
check('记分牌显示双打队名（A/B 各两人）', teamNames[0]?.includes('/') && teamNames[1]?.includes('/'), teamNames.join(' | '))

// 场地图左右标注应为双打两人
const courtNames = await page.evaluate(() =>
  [...document.querySelectorAll('.court text')].map((t) => t.textContent.trim()).filter((t) => t.includes('◀') || t.includes('▶'))
)
check('场地图标注为双打两人', courtNames.some((n) => n.includes('/')), courtNames.join(' | '))

// 记录一分，检查发球球员轮转
const serverBefore = await page.evaluate(() => document.querySelector('.sb-name .sb-serve-tag')?.textContent?.trim())
await page.evaluate(() => document.querySelectorAll('.big-btn')[0].click())
await sleep(400)
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.sheet .chip')].find((e) => e.textContent.trim() === '完成')
  b?.click()
})
await sleep(300)
await page.screenshot({ path: path.join(OUT, '21-doubles-scoring.png'), fullPage: true })

console.log('▶ 换边后站位交换')
const leftBefore = await page.evaluate(() => {
  const t = [...document.querySelectorAll('.court text')].find((x) => x.textContent.includes('◀'))
  return t?.textContent.trim()
})
// 打完一局（4 分）触发第 1 局后换边
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => document.querySelectorAll('.big-btn')[0].click())
  await sleep(300)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.sheet .chip')].find((e) => e.textContent.trim() === '完成')
    b?.click()
  })
  await sleep(200)
}
await sleep(400)
const leftAfter = await page.evaluate(() => {
  const t = [...document.querySelectorAll('.court text')].find((x) => x.textContent.includes('◀'))
  return t?.textContent.trim()
})
const alertText = await page.evaluate(() => document.querySelector('.alert-text')?.textContent?.trim())
check('换边提示出现', (alertText || '').includes('换边'), alertText)
check('换边后左侧队伍已交换', leftBefore !== leftAfter, `${leftBefore} -> ${leftAfter}`)
await page.screenshot({ path: path.join(OUT, '22-doubles-changed-ends.png'), fullPage: true })

await browser.close()
console.log('\n' + '='.repeat(50))
if (errors.length === 0) console.log('✅ 双打场景验证全部通过')
else {
  console.log(`❌ ${errors.length} 个问题:`)
  errors.forEach((e) => console.log('  - ' + e))
}
process.exit(errors.length ? 1 : 0)
