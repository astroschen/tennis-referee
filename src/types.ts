export type Mode = 'singles' | 'doubles'

export interface Player {
  name: string
  color: string
  traits: string[]
  note: string
  /** 选手头像：浏览器内压缩后的 JPEG data URL（见 avatar.ts），旧数据没有此字段 */
  avatar?: string
}

export type EndType =
  | 'unknown'
  | 'ace'
  | 'double_fault'
  | 'serve_winner'
  | 'winner'
  | 'unforced_error'
  | 'forced_error'

export interface PointRecord {
  seq: number
  set: number
  game: number
  server: 0 | 1
  serverPlayer: number
  receiver: 0 | 1
  winner: 0 | 1
  endType: EndType
  firstServeIn: boolean
  lets: number
  ts: number
}

export type FinalSetFormat = 'tb5' | 'tiebreak' | 'super_tb' | 'long'

export interface MatchConfig {
  mode: Mode
  setsToWin: number
  gamesPerSet: number
  noAd: boolean
  /** 抢局（抢五 / 抢七 / 抢十）时是否采用 1 分决胜制（平分后一分定胜负，先到目标分即胜），默认 false */
  tbNoAd?: boolean
  finalSetFormat: FinalSetFormat
  firstServer: 0 | 1
  /** 双打时每队先发球的选手在队内的序号（0 或 1），默认 [0, 0] */
  firstServerPlayer?: [number, number]
  /** 开赛时 0 队（A 方）是否在左半场（示意图视角），默认 true */
  team0Left?: boolean
  /** 是否启用换边规则（奇数局后及抢局每 6 分换边），默认 true */
  changeEnds?: boolean
}

/** 提前结束（退赛 / 弃权） */
export interface MatchEnd {
  winner: 0 | 1
  reason: 'retired' | 'default'
  note?: string
  ts: number
}

export interface MatchData {
  version: 1
  config: MatchConfig
  players: Player[]
  log: PointRecord[]
  startedAt: number
  finishedAt?: number
  /** 提前结束信息；存在时比赛即为结束状态 */
  ended?: MatchEnd
  /** 计时暂停开始时刻（存在即暂停中） */
  pausedAt?: number
  /** 累计已暂停的毫秒数 */
  pausedTotal?: number
}

/** 存档条目 */
export interface ArchiveEntry {
  id: string
  name: string
  savedAt: number
  data: MatchData
}

/** 预设赛制：只含赛制本身，不含先发球方 / 站位等每次开赛才定的事项 */
export interface FormatPreset {
  id: string
  name: string
  config: Pick<
    MatchConfig,
    'mode' | 'setsToWin' | 'gamesPerSet' | 'noAd' | 'tbNoAd' | 'finalSetFormat' | 'changeEnds'
  >
}

/** 新开比赛时带到设置页的预填数据（保留选手 / 保留赛制） */
export interface SetupPrefill {
  players?: Player[]
  format?: FormatPreset['config']
}

// 结束方式 / 结束原因的中英文名称见 src/i18n.ts（endTypeLabel / endChipLabel / endReasonLabel）

/** 结束方式是否与「谁得分」矛盾（发球方得分不可能双误，接发方得分不可能 ACE / 发球直得） */
export function endTypeAllowed(endType: EndType, winnerIsServer: boolean): boolean {
  if (endType === 'ace' || endType === 'serve_winner') return winnerIsServer
  if (endType === 'double_fault') return !winnerIsServer
  return true
}

/** 把与得分方矛盾的结束方式归为「未标记」，返回原值或 'unknown' */
export function sanitizeEndType(endType: EndType, winnerIsServer: boolean): EndType {
  return endTypeAllowed(endType, winnerIsServer) ? endType : 'unknown'
}
