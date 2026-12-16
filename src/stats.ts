import type { MatchConfig, PointRecord } from './types'
import { tbRuleOf, tbTargetOf, tiebreakTargetOf, winsGame, winsSet, winsTiebreakMargin } from './engine'

export interface TeamStats {
  pointsWon: number
  gamesWon: number
  aces: number
  doubleFaults: number
  serveWinners: number
  winners: number
  unforcedErrors: number
  forcedErrors: number
  servePoints: number
  firstServeIn: number
  firstServePtsTotal: number
  firstServePtsWon: number
  secondServePtsTotal: number
  secondServePtsWon: number
  serviceGames: number
  serviceGamesWon: number
  breakPointsTotal: number
  breakPointsConverted: number
}

function emptyStats(): TeamStats {
  return {
    pointsWon: 0,
    gamesWon: 0,
    aces: 0,
    doubleFaults: 0,
    serveWinners: 0,
    winners: 0,
    unforcedErrors: 0,
    forcedErrors: 0,
    servePoints: 0,
    firstServeIn: 0,
    firstServePtsTotal: 0,
    firstServePtsWon: 0,
    secondServePtsTotal: 0,
    secondServePtsWon: 0,
    serviceGames: 0,
    serviceGamesWon: 0,
    breakPointsTotal: 0,
    breakPointsConverted: 0,
  }
}

export function computeStats(config: MatchConfig, log: PointRecord[]): [TeamStats, TeamStats] {
  const st: [TeamStats, TeamStats] = [emptyStats(), emptyStats()]
  const bestOf = config.setsToWin * 2 - 1
  let games: [number, number] = [0, 0]
  let points: [number, number] = [0, 0]
  let setIdx = 0
  let inTB = false
  const tbSets = config.tiebreakSets === true
  const tbMargin: 1 | 2 = tbRuleOf(config) === 'firstTo' ? 1 : 2
  let tbTarget: number = tbSets ? tbTargetOf(config) : 7

  const nextWinsGame = (w: 0 | 1): boolean => {
    const p = points[w] + 1
    const o = points[1 - w]
    if (inTB) return winsTiebreakMargin(p, o, tbTarget, tbMargin)
    return winsGame(p, o, config.noAd)
  }

  for (const pt of log) {
    const w = pt.winner
    // 破发点只存在于普通局；抢七 / 超级抢十里没有「破发」概念
    const wasBP = !inTB && nextWinsGame(w) && w !== pt.server
    if (wasBP) st[w].breakPointsTotal++

    const s = st[pt.server]
    s.servePoints++
    if (pt.firstServeIn) {
      s.firstServeIn++
      s.firstServePtsTotal++
      if (w === pt.server) s.firstServePtsWon++
    } else {
      s.secondServePtsTotal++
      if (w === pt.server) s.secondServePtsWon++
    }
    // 双误只能出现在接发方得分的分上；与得分方矛盾的标记不计入
    if (pt.endType === 'double_fault' && w !== pt.server) s.doubleFaults++
    if (pt.endType === 'ace' && w === pt.server) st[w].aces++
    if (pt.endType === 'serve_winner' && w === pt.server) st[w].serveWinners++
    if (pt.endType === 'winner') st[w].winners++
    if (pt.endType === 'unforced_error') st[1 - w].unforcedErrors++
    if (pt.endType === 'forced_error') st[1 - w].forcedErrors++
    st[w].pointsWon++
    if (wasBP) st[w].breakPointsConverted++

    points[w]++
    if (inTB) {
      if (winsTiebreakMargin(points[w], points[1 - w], tbTarget, tbMargin)) {
        st[w].gamesWon++
        games = [0, 0]
        points = [0, 0]
        setIdx++
        inTB = false
        tbTarget = tbSets ? tbTargetOf(config) : 7
      }
    } else if (winsGame(points[w], points[1 - w], config.noAd)) {
      st[pt.server].serviceGames++
      if (w === pt.server) st[pt.server].serviceGamesWon++
      st[w].gamesWon++
      games[w]++
      points = [0, 0]
      const isFinalSet = setIdx === bestOf - 1
      const fmt = isFinalSet ? config.finalSetFormat : 'tiebreak'
      if (winsSet(games[w], games[1 - w], config.gamesPerSet)) {
        games = [0, 0]
        setIdx++
      } else if (
        games[0] === config.gamesPerSet &&
        games[1] === config.gamesPerSet &&
        fmt !== 'long'
      ) {
        inTB = true
        tbTarget = fmt === config.finalSetFormat ? tbTargetOf(config) : tiebreakTargetOf(fmt)
      }
    }
  }
  return st
}

export function pct(a: number, b: number): string {
  if (!b) return '—'
  return `${Math.round((a / b) * 100)}%`
}
