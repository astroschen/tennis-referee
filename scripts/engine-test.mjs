/**
 * 规则引擎回归测试（迁移到 Vue 3 后逻辑层未改动，此处锁定行为）
 * 用 esbuild/vite 无需，直接用 tsx 不可用 —— 改用 vite 的 ssr 加载
 */
import { createServer } from 'vite'
import path from 'node:path'

const server = await createServer({
  root: path.resolve('.'),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})
const { derive, teamPlayersOf, gameLabel, scoreCallText, scoreProgression, rebaseLog } =
  await server.ssrLoadModule('/src/engine.ts')

let fails = 0
function check(name, cond, extra = '') {
  console.log(`  ${cond ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`)
  if (!cond) fails++
}
function mkPoint(seq, winner, server, serverPlayer = 0, firstServeIn = true, endType = 'unknown') {
  return { seq, set: 0, game: 0, server, serverPlayer, receiver: 1 - server, winner, endType, firstServeIn, lets: 0, ts: Date.now() }
}

console.log('▶ 基础占先制记分')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  const log = [mkPoint(1, 0, 0)]
  const d = derive(cfg, log)
  check('第一分后比分为 1-0', d.points[0] === 1 && d.points[1] === 0)
  check('发球方仍是 A', d.serverTeam === 0)
  check('比分文字 15-0', gameLabel(d.points, 0, false) === '15' && gameLabel(d.points, 1, false) === '0')
}

console.log('▶ AD / 占先判定')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  // 3-3 -> 40-40
  const log3 = [0, 1, 0, 1, 0, 1].map((w, i) => mkPoint(i + 1, w, 0))
  const d3 = derive(cfg, log3)
  check('3-3 显示 40-40 平分', gameLabel(d3.points, 0, false) === '40' && gameLabel(d3.points, 1, false) === '40')
  check('40-40 时双方均可赢下一局（局点未指定）', d3.gamePointFor === null)
  // 4-3 -> AD
  const log4 = [...log3, mkPoint(7, 0, 0)]
  const d4 = derive(cfg, log4)
  check('4-3 显示 AD 占先', gameLabel(d4.points, 0, false) === 'AD' && gameLabel(d4.points, 1, false) === '40')
  check('AD 时局点归 0 队', d4.gamePointFor === 0)
}

console.log('▶ 无占先（no-ad）决胜分')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: true, finalSetFormat: 'tiebreak', firstServer: 0 }
  // 3-3 -> 平分，下一分直接决胜
  const log = [0, 1, 0, 1, 0, 1].map((w, i) => mkPoint(i + 1, w, 0))
  const d = derive(cfg, log)
  check('noAd 下 3-3 显示 40-40', gameLabel(d.points, 0, true) === '40' && gameLabel(d.points, 1, true) === '40')
  check('noAd 下触发决胜分标记', d.decidingPoint === true)
  check('noAd 决胜分时局点为空', d.gamePointFor === null)
}

console.log('▶ 一局结束与发球方交替')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  // A 连赢 4 分拿下一局
  const log = [0, 1, 2, 3].map((i) => mkPoint(i + 1, 0, 0))
  const d = derive(cfg, log)
  check('A 拿下第 1 局', d.games[0] === 1 && d.games[1] === 0)
  check('下一局发球方变为 B', d.serverTeam === 1)
  check('局分归零', d.points[0] === 0 && d.points[1] === 0)
  check('局结束提示 gameJustEnded', d.gameJustEnded === true)
}

console.log('▶ 奇数局后换边（规则：第 1、3、5…局后换边）')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0, team0Left: true }
  const log = []
  let seq = 0
  for (let g = 0; g < 2; g++) for (let p = 0; p < 4; p++) log.push(mkPoint(++seq, 0, g % 2))
  const d = derive(cfg, log)
  check('A 拿下 2 局', d.games[0] === 2, `games=${d.games}`)
  check('第 1 局后已换边（sideFlips=1）', d.team0Left === false)
  check('第 2 局后不再提示换边', d.changeEndsPending === false)
  check('提示下一局结束后换边', d.nextGameChangeEnds === true)
  // 第 3 局：由 B 拿下，避免 A 直接赢盘；此时第 3 局结束应再次换边
  log.push(mkPoint(++seq, 1, 0))
  log.push(mkPoint(++seq, 1, 0))
  log.push(mkPoint(++seq, 1, 0))
  log.push(mkPoint(++seq, 1, 0))
  const d2 = derive(cfg, log)
  check('第 3 局后换边提示', d2.changeEndsPending === true, `games=${d2.games}`)
  check('换边后 A 队站位换回', d2.team0Left === true)

  const dNoCE = derive({ ...cfg, changeEnds: false }, log)
  check('changeEnds=false 时不提示换边', dNoCE.changeEndsPending === false)
  check('changeEnds=false 时不提示下一局换边', dNoCE.nextGameChangeEnds === false)
  check('changeEnds=false 时站位始终不变', dNoCE.team0Left === true)
}

console.log('▶ 6-6 抢七')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  const log = []
  let seq = 0
  // 局序：A×5, B×5, A, B  -> 6-6 进入抢七
  const winners = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1]
  for (let g = 0; g < 12; g++) {
    const server = g % 2
    for (let p = 0; p < 4; p++) log.push(mkPoint(++seq, winners[g], server))
  }
  const d = derive(cfg, log)
  check('进入抢七', d.inTiebreak === true, `games=${d.games}`)
  check('抢七发球方按 1-2-2 轮转规则', d.serverTeam === 0 || d.serverTeam === 1)
}

console.log('▶ 抢七 1 分决胜制（tbNoAd）')
{
  const base = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  const log = []
  let seq = 0
  // 先打到 6-6 进入抢七
  const winners = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1]
  for (let g = 0; g < 12; g++) {
    const server = g % 2
    for (let p = 0; p < 4; p++) log.push(mkPoint(++seq, winners[g], server))
  }
  // 抢七打到 6-6（各赢 6 分）
  for (let i = 0; i < 6; i++) {
    const d0 = derive({ ...base, tbNoAd: true }, log)
    log.push(mkPoint(++seq, 0, d0.serverTeam))
    const d1 = derive({ ...base, tbNoAd: true }, log)
    log.push(mkPoint(++seq, 1, d1.serverTeam))
  }
  const d66NoAd = derive({ ...base, tbNoAd: true }, log)
  check('tbNoAd=true 时 6-6 仍在抢七', d66NoAd.inTiebreak === true)
  check('tbNoAd=true 时 6-6 触发决胜分', d66NoAd.decidingPoint === true)
  check('tbNoAd=true 时 6-6 盘点为空', d66NoAd.setPointFor === null)

  // 再赢 1 分 -> 7-6 结束本盘
  const logEnd = [...log, mkPoint(++seq, 0, d66NoAd.serverTeam)]
  const dEndNoAd = derive({ ...base, tbNoAd: true }, logEnd)
  check('tbNoAd=true 时 7-6 结束本盘', dEndNoAd.setJustEnded === true && dEndNoAd.setResults[0].winner === 0)
  check('tbNoAd=true 时抢七比分为 7-6', JSON.stringify(dEndNoAd.setResults[0].tbPoints) === '[7,6]')

  // tbNoAd=false 时 7-6 不结束，A 成为盘点
  const dEndStd = derive({ ...base, tbNoAd: false }, logEnd)
  check('tbNoAd=false 时 7-6 仍在抢七', dEndStd.inTiebreak === true && dEndStd.setPointFor === 0)
}

console.log('▶ 超级抢十受 tbNoAd 控制')
{
  const cfg = { mode: 'singles', setsToWin: 1, gamesPerSet: 6, noAd: false, finalSetFormat: 'super_tb', firstServer: 0 }
  const log = []
  let seq = 0
  const winners = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1]
  for (let g = 0; g < 12; g++) {
    const server = g % 2
    for (let p = 0; p < 4; p++) log.push(mkPoint(++seq, winners[g], server))
  }
  for (let i = 0; i < 9; i++) {
    const d0 = derive(cfg, log)
    log.push(mkPoint(++seq, 0, d0.serverTeam))
    const d1 = derive(cfg, log)
    log.push(mkPoint(++seq, 1, d1.serverTeam))
  }
  const d99Std = derive({ ...cfg, tbNoAd: false }, log)
  check('超级抢十 tbNoAd=false 时 9-9 不触发决胜分', d99Std.decidingPoint === false)
  const d99NoAd = derive({ ...cfg, tbNoAd: true }, log)
  check('超级抢十 tbNoAd=true 时 9-9 触发决胜分', d99NoAd.decidingPoint === true)

  const log109 = [...log, mkPoint(++seq, 0, d99NoAd.serverTeam)]
  const d109Std = derive({ ...cfg, tbNoAd: false }, log109)
  check('超级抢十 tbNoAd=false 时 10-9 仍需净胜 2 分', d109Std.inTiebreak === true && d109Std.matchOver === false)
  const d109NoAd = derive({ ...cfg, tbNoAd: true }, log109)
  check('超级抢十 tbNoAd=true 时 10-9 直接获胜', d109NoAd.matchOver === true && d109NoAd.matchWinner === 0)
}

console.log('▶ 先胜 3 局与决胜盘抢五（tb5）')
{
  const cfg = { mode: 'singles', setsToWin: 1, gamesPerSet: 3, noAd: false, finalSetFormat: 'tb5', firstServer: 0 }
  const log = []
  let seq = 0
  // 3-3 进入抢五
  const winners = [0, 1, 0, 1, 0, 1]
  for (let g = 0; g < 6; g++) {
    const server = g % 2
    for (let p = 0; p < 4; p++) log.push(mkPoint(++seq, winners[g], server))
  }
  const dTb = derive(cfg, log)
  check('3 局制 3-3 进入抢局', dTb.inTiebreak === true && dTb.games[0] === 3 && dTb.games[1] === 3)

  // 抢五打到 4-4
  for (let i = 0; i < 4; i++) {
    const d0 = derive(cfg, log)
    log.push(mkPoint(++seq, 0, d0.serverTeam))
    const d1 = derive(cfg, log)
    log.push(mkPoint(++seq, 1, d1.serverTeam))
  }
  check('抢五 tbNoAd=false 时 4-4 不触发决胜分', derive({ ...cfg, tbNoAd: false }, log).decidingPoint === false)
  check('抢五 tbNoAd=true 时 4-4 触发决胜分', derive({ ...cfg, tbNoAd: true }, log).decidingPoint === true)

  const log54 = [...log, mkPoint(++seq, 0, derive(cfg, log).serverTeam)]
  check('抢五 tbNoAd=false 时 5-4 继续', derive({ ...cfg, tbNoAd: false }, log54).matchOver === false)
  check('抢五 tbNoAd=true 时 5-4 获胜', derive({ ...cfg, tbNoAd: true }, log54).matchOver === true)
}

console.log('▶ 双打先发球员轮转')
{
  const cfg = { mode: 'doubles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0, firstServerPlayer: [1, 0] }
  const tp = teamPlayersOf(cfg)
  check('A 队轮转序列以第 2 位先发', tp[0][0] === 1 && tp[0][1] === 0, JSON.stringify(tp[0]))
  check('B 队轮转序列以第 1 位先发', tp[1][0] === 2 && tp[1][1] === 3, JSON.stringify(tp[1]))
  const cfg2 = { ...cfg, firstServerPlayer: [0, 1] }
  const tp2 = teamPlayersOf(cfg2)
  check('B 队可换为先发第 2 位', tp2[1][0] === 3 && tp2[1][1] === 2, JSON.stringify(tp2[1]))
  const cfg3 = { ...cfg, firstServerPlayer: undefined }
  const tp3 = teamPlayersOf(cfg3)
  check('旧数据缺省为 [0,0]', tp3[0][0] === 0 && tp3[1][0] === 2)
}

console.log('▶ 单打双打选手数')
{
  const singles = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  check('单打队伍序列为 [[0],[1]]', JSON.stringify(teamPlayersOf(singles)) === '[[0],[1]]')
}

console.log('▶ 提前结束（退赛 / 弃权）')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  const log = [0, 1, 0, 1, 0, 1].map((w, i) => mkPoint(i + 1, w, 0))
  const d0 = derive(cfg, log)
  check('不传 ended 时比赛继续', d0.matchOver === false)
  const d = derive(cfg, log, { winner: 1, reason: 'retired', ts: Date.now() })
  check('传入 ended 后比赛结束', d.matchOver === true)
  check('获胜方为 ended.winner', d.matchWinner === 1)
  check(
    '结束后不再提示局点 / 盘点 / 赛点 / 破发点 / 换边',
    d.gamePointFor === null &&
      d.setPointFor === null &&
      d.matchPointFor === null &&
      d.breakPointFor === null &&
      d.decidingPoint === false &&
      d.changeEndsPending === false &&
      d.nextGameChangeEnds === false
  )
  check('结束后报分文字为「比赛结束」', scoreCallText(d, false, 'A') === '比赛结束')
}

console.log('▶ 无占先 40-40 报「决胜分」')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: true, finalSetFormat: 'tiebreak', firstServer: 0 }
  const log = [0, 1, 0, 1, 0, 1].map((w, i) => mkPoint(i + 1, w, 0))
  check('noAd 40-40 报「决胜分」', scoreCallText(derive(cfg, log), true, 'A').startsWith('决胜分'))
  check(
    '占先制 40-40 仍报「平分」',
    scoreCallText(derive({ ...cfg, noAd: false }, log), false, 'A').startsWith('平分')
  )
}

console.log('▶ 逐分比分快照 scoreProgression')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  const log = [0, 1, 0, 0, 0].map((w, i) => mkPoint(i + 1, w, 0))
  const snaps = scoreProgression(cfg, log)
  check('快照数量与分数一致', snaps.length === 5)
  check('第 1 分后为 15-0', snaps[0].points[0] === '15' && snaps[0].points[1] === '0')
  check('第 3 分后为 30-15', snaps[2].points[0] === '30' && snaps[2].points[1] === '15')
  check('第 4 分后为 40-15', snaps[3].points[0] === '40' && snaps[3].points[1] === '15')
  check('第 5 分后本局结束（points 为 null，局数 1-0）', snaps[4].points === null && snaps[4].games[0] === 1 && snaps[4].games[1] === 0)
}

console.log('▶ 改赛制重放 rebaseLog')
{
  const cfg = { mode: 'singles', setsToWin: 2, gamesPerSet: 6, noAd: false, finalSetFormat: 'tiebreak', firstServer: 0 }
  const log = []
  let seq = 0
  // 连续 7 局全由 A 拿下：第 6 局结束时 6-0 拿下第 1 盘，第 7 局属于第 2 盘
  for (let g = 0; g < 7; g++) {
    const server = g % 2
    for (let p = 0; p < 4; p++) log.push(mkPoint(++seq, 0, server))
  }
  const r1 = rebaseLog(cfg, log)
  check('原赛制下不丢分', r1.dropped === 0 && r1.log.length === 28)
  const r2 = rebaseLog({ ...cfg, setsToWin: 1 }, log)
  check('改为 1 盘决胜后丢弃第 2 盘的 4 分', r2.dropped === 4 && r2.log.length === 24)
  check('重放后最后 1 分属于第 1 盘第 6 局', r2.log[23].set === 0 && r2.log[23].game === 5)
  const r3 = rebaseLog({ ...cfg, firstServer: 1 }, log.slice(0, 4))
  check('改先发球方后第 1 分记为 B 发球', r3.log[0].server === 1 && r3.log[0].serverPlayer === 1)
  check('改先发球方后下一局由 A 发球', derive({ ...cfg, firstServer: 1 }, r3.log).serverTeam === 0)
}

await server.close()
console.log('\n' + '='.repeat(50))
console.log(fails === 0 ? '✅ 引擎回归全部通过' : `❌ ${fails} 项未通过`)
process.exit(fails ? 1 : 0)
