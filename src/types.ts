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

/**
 * 换边规则（单选，覆盖全部业余玩法）：
 * - standard 标准规则：奇数局后换边、抢局每 6 分换边、盘间按总局数奇偶（整盘抢局每盘换边）
 * - perSet 每盘换边：仅每盘结束后换边，盘内（含抢局）不换
 * - tbOnly 仅抢局内换：仅抢局中每 6 分换边，局末与盘间不换
 * - never 不换边：整场不换边
 */
export type ChangeEndsRule = 'standard' | 'perSet' | 'tbOnly' | 'never'

export interface MatchConfig {
  mode: Mode
  setsToWin: number
  gamesPerSet: number
  noAd: boolean
  /** @deprecated 旧字段：等价于 tbRule: 'firstTo'。读取时自动映射，新代码请用 tbRule */
  tbNoAd?: boolean
  /** 抢局决胜规则：'winBy2' 净胜 2 分（默认）；'firstTo' 先到目标分即胜（净胜 1）。旧字段 tbNoAd: true 等价于 'firstTo' */
  tbRule?: 'winBy2' | 'firstTo'
  /** 抢局目标分（先到该分且满足决胜规则者胜）。缺省按 finalSetFormat 推导：tb5→5、tiebreak→7、super_tb→10、long→7 */
  tbTarget?: number
  finalSetFormat: FinalSetFormat
  /** 整盘抢局：开启后每盘开局直接进入抢局（不先打常规局），盘制 setsToWin 仍生效 */
  tiebreakSets?: boolean
  /** @deprecated 旧字段：已并入 changeEndsRule（tiebreakSets 时 false 等价于 'tbOnly'）。读取时自动映射 */
  tbSetChangeEnds?: boolean
  firstServer: 0 | 1
  /** 双打时每队先发球的选手在队内的序号（0 或 1），默认 [0, 0] */
  firstServerPlayer?: [number, number]
  /** 开赛时 0 队（A 方）是否在左半场（示意图视角），默认 true */
  team0Left?: boolean
  /** @deprecated 旧字段：已并入 changeEndsRule（false 等价于 'never'）。读取时自动映射 */
  changeEnds?: boolean
  /** 换边规则，缺省按旧字段映射（changeEnds:false→never、整盘抢局 tbSetChangeEnds:false→tbOnly），否则 standard */
  changeEndsRule?: ChangeEndsRule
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
    | 'mode'
    | 'setsToWin'
    | 'gamesPerSet'
    | 'noAd'
    | 'tbRule'
    | 'tbTarget'
    | 'finalSetFormat'
    | 'tiebreakSets'
    | 'changeEndsRule'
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
