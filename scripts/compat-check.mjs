/**
 * 兼容性验证：模拟 React(zustand) 版写入的 localStorage 数据，确认 Vue 版能正常读取
 */
import puppeteer from 'puppeteer-core'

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
const check = (name, cond, extra = '') => {
  console.log(`  ${cond ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`)
  if (!cond) errors.push('断言失败: ' + name)
}

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' })

// 写入 React 版格式的 localStorage
await page.evaluate(() => {
  const legacy = {
    state: {
      data: {
        version: 1,
        config: {
          mode: 'doubles',
          setsToWin: 2,
          gamesPerSet: 6,
          noAd: false,
          finalSetFormat: 'tiebreak',
          firstServer: 0,
          firstServerPlayer: [1, 0],
          team0Left: false,
        },
        players: [
          { name: '甲一', color: 'red', traits: ['左手拍'], note: '' },
          { name: '甲二', color: 'amber', traits: [], note: '' },
          { name: '乙一', color: 'blue', traits: ['戴眼镜'], note: '' },
          { name: '乙二', color: 'teal', traits: [], note: '' },
        ],
        log: [
          { seq: 1, set: 0, game: 0, server: 0, serverPlayer: 1, receiver: 1, winner: 0, endType: 'ace', firstServeIn: true, lets: 0, ts: 1 },
          { seq: 2, set: 0, game: 0, server: 0, serverPlayer: 1, receiver: 1, winner: 1, endType: 'winner', firstServeIn: true, lets: 0, ts: 2 },
        ],
        startedAt: Date.now() - 60000,
      },
      uiMode: 'detailed',
      speechOn: true,
      theme: 'light',
    },
    version: 0,
  }
  localStorage.setItem('tennis-referee-v1', JSON.stringify(legacy))
})
await page.reload({ waitUntil: 'networkidle0' })
await sleep(700)
// 旧数据没有 letterSeen，会弹首访「作者信」；关闭后继续兼容性断言
const compatLetter = await page.$('.letter-actions .btn')
if (compatLetter) await compatLetter.click()
await sleep(200)

console.log('▶ 读取 React 版存量数据')
const state = await page.evaluate(() => {
  const raw = localStorage.getItem('tennis-referee-v1')
  const parsed = JSON.parse(raw)
  return {
    inMatch: !!document.querySelector('.scoreboard'),
    mode: document.querySelector('.sb-mode')?.textContent?.trim(),
    theme: document.documentElement.dataset.theme,
    names: [...document.querySelectorAll('.sb-name')].map((e) => e.textContent.replace('发球', '').trim()),
    hasScore: document.querySelectorAll('.sb-row')[0]?.querySelector('.v-points')?.textContent?.trim(),
    // Vue 版写回后的格式（应为 zustand 兼容格式）
    writtenKeys: Object.keys(parsed),
    writtenStateKeys: Object.keys(parsed.state || {}),
    uiMode: parsed.state?.uiMode,
    speechOn: parsed.state?.speechOn,
  }
})
check('直接进入记分页（未回 Setup）', state.inMatch)
check('识别为双打', state.mode === '双打', state.mode)
check('保留主题设置（light）', state.theme === 'light', state.theme)
check('还原双打队名', state.names[0]?.includes('甲一') && state.names[1]?.includes('乙一'), state.names.join(' | '))
check('还原历史比分（双方各 1 分 = 15-15）', state.hasScore === '15', state.hasScore)
check('写回格式仍为 zustand 兼容（state + version）', state.writtenKeys.includes('state') && state.writtenKeys.includes('version'))
check('保留 uiMode=detailed', state.uiMode === 'detailed', String(state.uiMode))
check('保留 speechOn=true', state.speechOn === true, String(state.speechOn))

console.log('▶ 旧数据下的换边站位（team0Left=false）')
const courtLeft = await page.evaluate(() => {
  const t = [...document.querySelectorAll('.court text')].find((x) => x.textContent.includes('◀'))
  return t?.textContent.trim()
})
check('左半场显示 B 队（team0Left=false 生效）', courtLeft?.includes('乙'), courtLeft)

await browser.close()
console.log('\n' + '='.repeat(50))
if (errors.length === 0) console.log('✅ React 版存量数据兼容性验证通过')
else {
  console.log(`❌ ${errors.length} 个问题:`)
  errors.forEach((e) => console.log('  - ' + e))
}
process.exit(errors.length ? 1 : 0)
