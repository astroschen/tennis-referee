import puppeteer from 'puppeteer-core'

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--no-sandbox'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1024, height: 900 })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 400))

for (const [label, sel] of [['下一步', '.setup-nav .btn.primary']]) {
  await page.evaluate((t) => {
    const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === t)
    b?.click()
  }, label)
  await new Promise((r) => setTimeout(r, 200))
}
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === '下一步')
  b?.click()
})
await new Promise((r) => setTimeout(r, 200))
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === '开始比赛')
  b?.click()
})
await new Promise((r) => setTimeout(r, 600))

const m = await page.evaluate(() => {
  const svg = document.querySelector('.court')
  const sb = svg.getBoundingClientRect()
  const texts = [...svg.querySelectorAll('text')].map((t) => {
    const b = t.getBoundingClientRect()
    return { text: t.textContent.trim().slice(0, 12), x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }
  })
  const right = document.querySelector('.scoring-right')?.getBoundingClientRect()
  const left = document.querySelector('.scoring-left')?.getBoundingClientRect()
  return {
    svg: { x: +sb.x.toFixed(1), y: +sb.y.toFixed(1), w: +sb.width.toFixed(1), h: +sb.height.toFixed(1) },
    left: left && { x: +left.x.toFixed(1), w: +left.width.toFixed(1) },
    right: right && { x: +right.x.toFixed(1), w: +right.width.toFixed(1) },
    texts,
  }
})
console.log(JSON.stringify(m, null, 2))

// 文字是否溢出 svg 边界
const over = m.texts.filter((t) => t.x < m.svg.x - 0.5 || t.x + t.w > m.svg.x + m.svg.w + 0.5)
console.log('\n溢出 SVG 边界的文字:', over.length ? over.map((t) => t.text).join(', ') : '无')
const hitRight = m.texts.filter((t) => t.x + t.w > m.right.x)
console.log('与右栏重叠的文字:', hitRight.length ? hitRight.map((t) => t.text).join(', ') : '无')

await browser.close()
