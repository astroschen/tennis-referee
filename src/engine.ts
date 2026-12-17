import type { ChangeEndsRule, FinalSetFormat, MatchConfig, MatchEnd, PointRecord } from './types'

export const POINT_LABELS = ['0', '15', '30', '40']

export interface SetResult {
  games: [number, number]
  winner: 0 | 1 | null
  tiebreak: boolean
  tbPoints?: [number, number]
  /** 抢局目标分（用于显示「抢七 / 抢11」等名称） */
  tbTarget?: number
}

export interface DerivedState {
  setResults: SetResult[]
  setIdx: number
  games: [number, number]
  points: [number, number]
  inTiebreak: boolean
  inSuperTB: boolean
  /** 当前抢局目标分（非抢局时为 0） */
  tbTarget: number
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

export function tiebreakTargetOf(fmt: FinalSetFormat): number {
  if (fmt === 'tb5') return 5
  if (fmt === 'super_tb') return 10
  return 7
}

/** 抢局决胜规则：'firstTo' 净胜 1（先到即胜），'winBy2' 净胜 2；旧字段 tbNoAd 映射为 firstTo */
/** 读取换边规则：优先新字段，旧字段自动映射（changeEnds:false→never；整盘抢局 tbSetChangeEnds:false→tbOnly） */
export function changeEndsRuleOf(config: MatchConfig): ChangeEndsRule {
  if (config.changeEndsRule) return config.changeEndsRule
  if (config.changeEnds === false) return 'never'
  if (config.tiebreakSets === true && config.tbSetChangeEnds === false) return 'tbOnly'
  return 'standard'
}

export function tbRuleOf(config: MatchConfig): 'winBy2' | 'firstTo' {
  if (config.tbRule) return config.tbRule
  return config.tbNoAd ? 'firstTo' : 'winBy2'
}

/** 抢局目标分：优先显式 tbTarget（钳制 1–99），否则按 finalSetFormat 推导 */
export function tbTargetOf(config: MatchConfig): number {
  const t = config.tbTarget
  if (typeof t === 'number' && Number.isFinite(t) && t >= 1) return Math.min(99, Math.floor(t))
  return tiebreakTargetOf(config.finalSetFormat)
}

export function winsTiebreak(p: number, o: number, target: number, tbNoAd: boolean): boolean {
  const margin = tbNoAd ? 1 : 2
  return p >= target && p - o >= margin
}

/** 通用抢局胜负：先到 target 且净胜 margin */
export function winsTiebreakMargin(p: number, o: number, target: number, margin: 1 | 2): boolean {
  return p >= target && p - o >= margin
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

/** 报分文字用到的词；由调用方按界面语言提供，引擎本身不依赖 i18n */
export interface CallLabels {
  /** 英文界面自定义抢局名称（如 "Tiebreak (to 11)"）；缺省用中文 tbCallLabel */
  tbName?: (target: number) => string
  matchOver: string
  tiebreak: string
  deuce: string
  decidingPoint: string
  /** 发球提示，{name} 会被替换为发球员名字 */
  toServe: string
}

/** 抢局名称：按目标分显示「抢七 / 超级抢十 / 抢五 / 抢N」 */
export function tbCallLabel(target: number): string {
  if (target === 7) return '抢七'
  if (target === 10) return '超级抢十'
  if (target === 5) return '抢五'
  return `抢${target}`
}

export const ZH_CALL_LABELS: CallLabels = {
  matchOver: '比赛结束',
  tiebreak: '抢七',
  deuce: '平分',
  decidingPoint: '决胜分',
  toServe: '{name}发球',
}

export function scoreCallText(
  d: DerivedState,
  noAd: boolean,
  serverName: string,
  labels: CallLabels = ZH_CALL_LABELS
): string {
  if (d.matchOver) return labels.matchOver
  const s = d.serverTeam
  const r = (1 - s) as 0 | 1
  const serve = labels.toServe.replace('{name}', serverName)
  if (d.inTiebreak) {
    const tbName = d.tbTarget === 7
      ? labels.tiebreak
      : labels.tbName
        ? labels.tbName(d.tbTarget)
        : tbCallLabel(d.tbTarget)
    const call = `${d.points[s]} - ${d.points[r]} · ${serve} · ${tbName}`
    // 1 分决胜的抢局：平分（如 9-9）下一分直接决定胜负，与无占先 40-40 一样报「决胜分」
    return d.decidingPoint ? `${call} · ${labels.decidingPoint}` : call
  }
  const ls = gameLabel(d.points, s, noAd)
  const lr = gameLabel(d.points, r, noAd)
  // 无占先制的 40-40 下一分直接决胜，不叫「平分」而叫「决胜分」
  const pair = ls === '40' && lr === '40' ? (noAd ? labels.decidingPoint : labels.deuce) : `${ls} - ${lr}`
  return `${pair} · ${serve}`
}

/**
 * 由「日志 + 赛制」推导出当前比赛状态。
 * ended 存在时（退赛 / 弃权）比赛直接判定结束，不再给出局点 / 盘点 / 赛点等提示。
 */
export function derive(config: MatchConfig, log: PointRecord[], ended?: MatchEnd): DerivedState {
  const bestOf = config.setsToWin * 2 - 1
  const tbSets = config.tiebreakSets === true
  const tbMargin: 1 | 2 = tbRuleOf(config) === 'firstTo' ? 1 : 2
  const setResults: SetResult[] = []
  let setIdx = 0
  let games: [number, number] = [0, 0]
  let points: [number, number] = [0, 0]
  let inTiebreak = tbSets
  let tbTarget: number = tbSets ? tbTargetOf(config) : 7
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
  // 换边规则：单选四档；旧布尔字段已映射
  const ceRule = changeEndsRuleOf(config)
  const ceStandard = ceRule === 'standard'
  const cePerSet = ceRule === 'perSet'
  const ceTbOnly = ceRule === 'tbOnly'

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
      if (winsTiebreakMargin(points[w], points[1 - w], tbTarget, tbMargin)) {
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
          tbTarget,
        }
        if (tbSets) {
          // 整盘抢局：每盘换边（standard / perSet）；tbOnly / never 盘间不换
          if (ceStandard || cePerSet) markChangeEnds()
        } else if ((games[0] + games[1]) % 2 === 1) {
          if (ceStandard) markChangeEnds()
        }
        points = [0, 0]
        games = [0, 0]
        setIdx++
        inTiebreak = tbSets
        tbTarget = tbSets ? tbTargetOf(config) : 7
        tbSegments = [0, 0]
        prevServerTeam = null
        const setsWon = setResults.filter((r) => r.winner === w).length
        if (setsWon >= config.setsToWin) {
          matchOver = true
          matchWinner = w
        }
      } else {
        const total = points[0] + points[1]
        if (total > 0 && total % 6 === 0 && (ceStandard || ceTbOnly)) markChangeEnds()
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
          // 盘末：standard 按总局数奇偶；perSet 每盘必换；tbOnly / never 不换
          if (ceStandard ? (games[0] + games[1]) % 2 === 1 : cePerSet) markChangeEnds()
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
          tbTarget = fmt === config.finalSetFormat ? tbTargetOf(config) : tiebreakTargetOf(fmt)
          tbSegments = [0, 0]
          prevServerTeam = null
        } else if ((games[0] + games[1]) % 2 === 1 && ceStandard) {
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

  // 提前结束：覆盖自然结束状态，且不再提示任何「下一分」相关状态
  if (ended) {
    matchOver = true
    matchWinner = ended.winner
  }
  const active = !matchOver

  function nextWinsGame(w: 0 | 1): boolean {
    const p = points[w] + 1
    const o = points[1 - w]
    if (inTiebreak) return winsTiebreakMargin(p, o, tbTarget, tbMargin)
    return winsGame(p, o, config.noAd)
  }

  const decidingPoint = active && nextWinsGame(0) && nextWinsGame(1)
  let gamePointFor: 0 | 1 | null = null
  if (!decidingPoint) {
    if (active && nextWinsGame(0)) gamePointFor = 0
    else if (active && nextWinsGame(1)) gamePointFor = 1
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

  const nextGameChangeEnds = active && ceStandard && !inTiebreak && (games[0] + games[1]) % 2 === 0
  const startLeft = config.team0Left ?? true
  const team0Left = sideFlips % 2 === 0 ? startLeft : !startLeft

  return {
    setResults,
    setIdx,
    games,
    points,
    inTiebreak,
    inSuperTB: inTiebreak && tbTarget === 10,
    tbTarget: inTiebreak ? tbTarget : 0,
    serverTeam,
    serverPlayerIdx,
    serveSide,
    matchOver,
    matchWinner,
    changeEndsPending: active && changeEndsPending,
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

/** 某一分结束后的比分快照（用于历史页显示逐分比分） */
export interface ScoreSnapshot {
  sets: [number, number]
  /** 该分所在盘的局分 */
  games: [number, number]
  /** 该分所在局的小分（文字）；该分结束了一局时为 null */
  points: [string, string] | null
  inTiebreak: boolean
  /** 该分所在抢局的目标分（非抢局为 0） */
  tbTarget: number
  matchOver: boolean
}

function snapshotOf(d: DerivedState, noAd: boolean): ScoreSnapshot {
  const sets: [number, number] = [
    d.setResults.filter((r) => r.winner === 0).length,
    d.setResults.filter((r) => r.winner === 1).length,
  ]
  // 盘刚结束：局分取上一盘的结果（derive 已把当前盘局分归零）
  const last = d.setJustEnded ? d.setResults[d.setResults.length - 1] : null
  const games: [number, number] = last ? [last.games[0], last.games[1]] : [d.games[0], d.games[1]]
  const points: [string, string] | null = d.gameJustEnded
    ? null
    : d.inTiebreak
      ? [String(d.points[0]), String(d.points[1])]
      : [gameLabel(d.points, 0, noAd), gameLabel(d.points, 1, noAd)]
  return { sets, games, points, inTiebreak: d.inTiebreak, tbTarget: d.tbTarget, matchOver: d.matchOver }
}

/**
 * 逐分比分：snapshots[i] 是 log[i] 这一分结束后的比分。
 * 每一分都重放一次 derive，保证与记分牌显示完全一致（n ≤ 数百，O(n²) 可接受）。
 */
export function scoreProgression(
  config: MatchConfig,
  log: PointRecord[],
  ended?: MatchEnd
): ScoreSnapshot[] {
  const out: ScoreSnapshot[] = []
  for (let i = 0; i < log.length; i++) {
    out.push(snapshotOf(derive(config, log.slice(0, i + 1), ended), config.noAd))
  }
  return out
}

/**
 * 赛制变更后重算每分的 seq / set / game / server / serverPlayer / receiver。
 * 按新规则比赛若已提前分出胜负，其后的分数会被丢弃（返回 dropped）。
 */
export function rebaseLog(
  config: MatchConfig,
  log: PointRecord[]
): { log: PointRecord[]; dropped: number } {
  const out: PointRecord[] = []
  let dropped = 0
  for (let i = 0; i < log.length; i++) {
    const before = derive(config, out)
    if (before.matchOver) {
      dropped = log.length - i
      break
    }
    const pt = log[i]
    out.push({
      ...pt,
      seq: i + 1,
      set: before.setIdx,
      game: before.games[0] + before.games[1],
      server: before.serverTeam,
      serverPlayer: before.serverPlayerIdx,
      receiver: (1 - before.serverTeam) as 0 | 1,
    })
  }
  return { log: out, dropped }
}
