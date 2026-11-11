export type Mode = 'singles' | 'doubles'

export interface Player {
  name: string
  color: string
  traits: string[]
  note: string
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

export interface MatchData {
  version: 1
  config: MatchConfig
  players: Player[]
  log: PointRecord[]
  startedAt: number
  finishedAt?: number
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
