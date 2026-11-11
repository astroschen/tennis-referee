import type { MatchConfig, PointRecord } from './types'

export const POINT_LABELS = ['0', '15', '30', '40']

export interface SetResult {
  games: [number, number]
  winner: 0 | 1 | null
  tiebreak: boolean
  tbPoints?: [number, number]
}

export interface DerivedState {
  setResults: SetResult[]
  setIdx: number
  games: [number, number]
  points: [number, number]
  inTiebreak: boolean
  inSuperTB: boolean
  serverTeam: 0 | 1
  serverPlayerIdx: number
  serveSide: 'deuce' | 'ad'
  matchOver: boolean
  matchWinner: 0 | 1 | null
  changeEndsPending: boolean
  gameJustEnded: boolean
  setJustEnded: boolean
  gamePointFor: 0 | 1 | null
  decidingPoint: boolean
  setPointFor: 0 | 1 | null
  matchPointFor: 0 | 1 | null
  breakPointFor: 0 | 1 | null
  nextGameChangeEnds: boolean
  /** 当前 0 队（A 方）是否在左半场（随换边自动交换） */
  team0Left: boolean
}

export function teamPlayersOf(config: MatchConfig): number[][] {
  if (config.mode !== 'doubles') return [[0], [1]]
  const offset = config.firstServerPlayer ?? [0, 0]
  // 先发选手排在轮转序列第一位；另一名搭档第二位
  return [
    [offset[0], 1 - offset[0]],
    [2 + offset[1], 3 - offset[1]],
  ]
}

export function winsGame(p: number, o: number, noAd: boolean): boolean {
  return p >= 4 && (noAd ? p - o >= 1 : p - o >= 2)
}

export function winsSet(g: number, o: number, gamesPerSet: number): boolean {
  return g >= gamesPerSet && g - o >= 2
}

export function gameLabel(points: [number, number], w: 0 | 1, noAd: boolean): string {
  const p = points[w]
  const o = points[1 - w]
  if (p >= 3 && o >= 3) {
    if (p === o) return '40'
    return p > o ? 'AD' : '40'
  }
  return POINT_LABELS[Math.min(p, 3)]
}

export function scoreCallText(d: DerivedState, noAd: boolean, serverName: string): string {
  if (d.matchOver) return '比赛结束'
  const s = d.serverTeam
  const r = (1 - s) as 0 | 1
  if (d.inTiebreak) {
    return `${d.points[s]} - ${d.points[r]} · ${serverName}发球 · 抢七`
  }
  const ls = gameLabel(d.points, s, noAd)
  const lr = gameLabel(d.points, r, noAd)
  const pair = ls === '40' && lr === '40' ? '平分' : `${ls} - ${lr}`
  return `${pair} · ${serverName}发球`
}

export function derive(config: MatchConfig, log: PointRecord[]): DerivedState {
  const bestOf = config.setsToWin * 2 - 1
  const setResults: SetResult[] = []
  let setIdx = 0
  let games: [number, number] = [0, 0]
  let points: [number, number] = [0, 0]
  let inTiebreak = false
  let inSuperTB = false
  let globalGames = 0
  let serveCount: [number, number] = [0, 0]
  let tbSegments: [number, number] = [0, 0]
  let prevServerTeam: 0 | 1 | null = null
  let matchOver = false
  let matchWinner: 0 | 1 | null = null
  let changeEndsPending = false
  let sideFlips = 0
  let gameJustEnded = false
  let setJustEnded = false

  // 每次触发换边事件：提示置位 + 站位交换计数（场地图随事件立即交换）
  function markChangeEnds() {
    changeEndsPending = true
    sideFlips++
  }

  for (const pt of log) {
    changeEndsPending = false
    gameJustEnded = false
    setJustEnded = false
    const w = pt.winner
    const server = pt.server

    if (inTiebreak) {
      if (prevServerTeam !== null && server !== prevServerTeam) tbSegments[server]++
      prevServerTeam = server
    } else {
      prevServerTeam = null
    }

    points[w]++

    if (inTiebreak) {
      const target = inSuperTB ? 10 : 7
      if (points[w] >= target && points[w] - points[1 - w] >= 2) {
        games[w]++
        globalGames++
        serveCount[server]++
        gameJustEnded = true
        setJustEnded = true
        setResults[setIdx] = {
          games: [games[0], games[1]],
          winner: w,
          tiebreak: true,
          tbPoints: [points[0], points[1]],
        }
        if ((games[0] + games[1]) % 2 === 1) markChangeEnds()
        points = [0, 0]
        games = [0, 0]
        setIdx++
        inTiebreak = false
        inSuperTB = false
        tbSegments = [0, 0]
        prevServerTeam = null
        const setsWon = setResults.filter((r) => r.winner === w).length
        if (setsWon >= config.setsToWin) {
          matchOver = true
          matchWinner = w
        }
      } else {
        const total = points[0] + points[1]
        if (total > 0 && total % 6 === 0) markChangeEnds()
      }
    } else {
      if (winsGame(points[w], points[1 - w], config.noAd)) {
        games[w]++
        globalGames++
        serveCount[server]++
        gameJustEnded = true
        points = [0, 0]
        const isFinalSet = setIdx === bestOf - 1
        const fmt = isFinalSet ? config.finalSetFormat : 'tiebreak'
        if (winsSet(games[w], games[1 - w], config.gamesPerSet)) {
          setResults[setIdx] = { games: [games[0], games[1]], winner: w, tiebreak: false }
          setJustEnded = true
          if ((games[0] + games[1]) % 2 === 1) markChangeEnds()
          games = [0, 0]
          setIdx++
          const setsWon = setResults.filter((r) => r.winner === w).length
          if (setsWon >= config.setsToWin) {
            matchOver = true
            matchWinner = w
          }
        } else if (
          games[0] === config.gamesPerSet &&
          games[1] === config.gamesPerSet &&
          fmt !== 'long'
        ) {
          inTiebreak = true
          inSuperTB = fmt === 'super_tb'
          tbSegments = [0, 0]
          prevServerTeam = null
        } else if ((games[0] + games[1]) % 2 === 1) {
          markChangeEnds()
        }
      }
    }
  }

  const teamPlayers = teamPlayersOf(config)
  let serverTeam: 0 | 1
  let serverPlayerIdx: number
  if (inTiebreak) {
    const n = points[0] + points[1] + 1
    const t0 = ((config.firstServer + globalGames) % 2) as 0 | 1
    serverTeam =
      n === 1 ? t0 : (((t0 + 1 + Math.floor((n - 2) / 2)) % 2) as 0 | 1)
    const st = serverTeam
    serverPlayerIdx = teamPlayers[st][(serveCount[st] + tbSegments[st]) % teamPlayers[st].length]
  } else {
    serverTeam = ((config.firstServer + globalGames) % 2) as 0 | 1
    const st = serverTeam
    serverPlayerIdx = teamPlayers[st][serveCount[st] % teamPlayers[st].length]
  }

  const total = points[0] + points[1]
  const serveSide: 'deuce' | 'ad' = total % 2 === 0 ? 'deuce' : 'ad'

  function nextWinsGame(w: 0 | 1): boolean {
    const p = points[w] + 1
    const o = points[1 - w]
    if (inTiebreak) return p >= (inSuperTB ? 10 : 7) && p - o >= 2
    return winsGame(p, o, config.noAd)
  }

  const decidingPoint = !matchOver && nextWinsGame(0) && nextWinsGame(1)
  let gamePointFor: 0 | 1 | null = null
  if (!decidingPoint) {
    if (!matchOver && nextWinsGame(0)) gamePointFor = 0
    else if (!matchOver && nextWinsGame(1)) gamePointFor = 1
  }

  let setPointFor: 0 | 1 | null = null
  if (gamePointFor !== null) {
    if (inTiebreak) {
      setPointFor = gamePointFor
    } else {
      const g = gamePointFor
      if (winsSet(games[g] + 1, games[1 - g], config.gamesPerSet)) setPointFor = gamePointFor
    }
  }

  let matchPointFor: 0 | 1 | null = null
  if (setPointFor !== null) {
    const w = setPointFor
    const setsWon = setResults.filter((r) => r.winner === w).length
    if (setsWon + 1 >= config.setsToWin) matchPointFor = w
  }

  let breakPointFor: 0 | 1 | null = null
  if (gamePointFor !== null && gamePointFor !== serverTeam) breakPointFor = gamePointFor

  const nextGameChangeEnds = !inTiebreak && (games[0] + games[1]) % 2 === 0
  const startLeft = config.team0Left ?? true
  const team0Left = sideFlips % 2 === 0 ? startLeft : !startLeft

  return {
    setResults,
    setIdx,
    games,
    points,
    inTiebreak,
    inSuperTB,
    serverTeam,
    serverPlayerIdx,
    serveSide,
    matchOver,
    matchWinner,
    changeEndsPending,
    gameJustEnded,
    setJustEnded,
    gamePointFor,
    decidingPoint,
    setPointFor,
    matchPointFor,
    breakPointFor,
    nextGameChangeEnds,
    team0Left,
  }
}
