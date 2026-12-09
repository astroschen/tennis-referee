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

export type FinalSetFormat = 'tiebreak' | 'super_tb' | 'long'

export interface MatchConfig {
  mode: Mode
  setsToWin: number
  gamesPerSet: number
  noAd: boolean
  finalSetFormat: FinalSetFormat
  firstServer: 0 | 1
  /** 双打时每队先发球的选手在队内的序号（0 或 1），默认 [0, 0] */
  firstServerPlayer?: [number, number]
  /** 开赛时 0 队（A 方）是否在左半场（示意图视角），默认 true */
  team0Left?: boolean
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

export const END_TYPE_LABELS: Record<EndType, string> = {
  unknown: '未标记',
  ace: 'ACE',
  double_fault: '双误',
  serve_winner: '发球直得',
  winner: '制胜分',
  unforced_error: '对方非受迫失误',
  forced_error: '对方受迫失误',
}

export const END_REASON_LABELS: Record<MatchEnd['reason'], string> = {
  retired: '退赛',
  default: '弃权',
}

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
