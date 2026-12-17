import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type {
  ArchiveEntry,
  ChangeEndsRule,
  EndType,
  FormatPreset,
  MatchConfig,
  MatchData,
  MatchEnd,
  Player,
  PointRecord,
  SetupPrefill,
} from './types'
import { sanitizeEndType } from './types'
import { changeEndsRuleOf, derive, rebaseLog, scoreCallText } from './engine'
import { computeStats } from './stats'
import { PALETTE } from './palette'
import { sanitizeAvatar } from './avatar'
import { speak } from './speech'
import { callLabels, getLang, locale, setLang as setI18nLang, t, type Lang } from './i18n'

export type Page = 'scoring' | 'stats' | 'history' | 'more'
export type UiMode = 'quick' | 'detailed'

export interface RecordOpts {
  endType?: PointRecord['endType']
  firstServeIn?: boolean
  lets?: number
}

export interface ImportResult {
  ok: boolean
  error?: string
  /** 导入覆盖前是否已自动存档当前比赛 */
  archived?: boolean
  /** 按赛制重放后丢弃的分数（比赛在文件中已提前分出胜负） */
  dropped?: number
}

export interface ConfigUpdateResult {
  ok: boolean
  error?: string
  dropped: number
  archived: boolean
}

const STORAGE_KEY = 'tennis-referee-v1'
const ARCHIVE_LIMIT = 50
const END_TYPES: EndType[] = [
  'unknown',
  'ace',
  'double_fault',
  'serve_winner',
  'winner',
  'unforced_error',
  'forced_error',
]
const FINAL_FORMATS: MatchConfig['finalSetFormat'][] = ['tb5', 'tiebreak', 'super_tb', 'long']
const END_REASONS: MatchEnd['reason'][] = ['retired', 'default']

export function teamName(players: Player[], team: 0 | 1, doubles: boolean): string {
  if (!doubles) return players[team]?.name || t('common.player')
  const i = team === 0 ? 0 : 2
  return `${players[i]?.name || t('common.player')} / ${players[i + 1]?.name || t('common.player')}`
}

export function matchTitle(data: MatchData): string {
  const doubles = data.config.mode === 'doubles'
  return `${teamName(data.players, 0, doubles)} vs ${teamName(data.players, 1, doubles)}`
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

function isInt(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max
}

type Validated<T> = { ok: true; value: T } | { ok: false; error: string }

function validateConfig(c: any): Validated<MatchConfig> {
  if (!c || typeof c !== 'object') return { ok: false, error: t('err.noConfig') }
  if (c.mode !== 'singles' && c.mode !== 'doubles') return { ok: false, error: t('err.mode') }
  if (!isInt(c.setsToWin, 1, 5)) return { ok: false, error: t('err.setsToWin') }
  if (!isInt(c.gamesPerSet, 1, 20)) return { ok: false, error: t('err.gamesPerSet') }
  if (typeof c.noAd !== 'boolean') return { ok: false, error: t('err.noAd') }
  if (!FINAL_FORMATS.includes(c.finalSetFormat)) {
    return { ok: false, error: t('err.finalSetFormat') }
  }
  if (c.firstServer !== 0 && c.firstServer !== 1) return { ok: false, error: t('err.firstServer') }
  const out: MatchConfig = {
    mode: c.mode,
    setsToWin: c.setsToWin,
    gamesPerSet: c.gamesPerSet,
    noAd: c.noAd,
    finalSetFormat: c.finalSetFormat,
    firstServer: c.firstServer,
  }
  if (c.tbNoAd !== undefined) {
    if (typeof c.tbNoAd !== 'boolean') return { ok: false, error: t('err.tbNoAd') }
    out.tbNoAd = c.tbNoAd
  }
  if (c.tbRule !== undefined) {
    if (c.tbRule !== 'winBy2' && c.tbRule !== 'firstTo') return { ok: false, error: t('err.tbRule') }
    out.tbRule = c.tbRule
  }
  if (c.tbTarget !== undefined) {
    if (typeof c.tbTarget !== 'number' || !Number.isFinite(c.tbTarget) || c.tbTarget < 1 || c.tbTarget > 99 || Math.floor(c.tbTarget) !== c.tbTarget)
      return { ok: false, error: t('err.tbTarget') }
    out.tbTarget = c.tbTarget
  }
  if (c.tiebreakSets !== undefined) {
    if (typeof c.tiebreakSets !== 'boolean') return { ok: false, error: t('err.tiebreakSets') }
    out.tiebreakSets = c.tiebreakSets
  }
  if (c.tbSetChangeEnds !== undefined) {
    if (typeof c.tbSetChangeEnds !== 'boolean') return { ok: false, error: t('err.tbSetChangeEnds') }
    out.tbSetChangeEnds = c.tbSetChangeEnds
  }
  if (c.firstServerPlayer !== undefined) {
    const f = c.firstServerPlayer
    if (!Array.isArray(f) || f.length !== 2 || (f[0] !== 0 && f[0] !== 1) || (f[1] !== 0 && f[1] !== 1)) {
      return { ok: false, error: t('err.firstServerPlayer') }
    }
    out.firstServerPlayer = [f[0], f[1]]
  }
  if (c.team0Left !== undefined) {
    if (typeof c.team0Left !== 'boolean') return { ok: false, error: t('err.team0Left') }
    out.team0Left = c.team0Left
  }
  if (c.changeEnds !== undefined) {
    if (typeof c.changeEnds !== 'boolean') return { ok: false, error: t('err.changeEnds') }
    out.changeEnds = c.changeEnds
  }
  if (c.changeEndsRule !== undefined) {
    if (c.changeEndsRule !== 'standard' && c.changeEndsRule !== 'perSet' && c.changeEndsRule !== 'tbOnly' && c.changeEndsRule !== 'never')
      return { ok: false, error: t('err.changeEndsRule') }
    out.changeEndsRule = c.changeEndsRule
  }
  return { ok: true, value: out }
}

function validatePlayers(players: any, doubles: boolean): Validated<Player[]> {
  const want = doubles ? 4 : 2
  if (!Array.isArray(players)) return { ok: false, error: t('err.noPlayers') }
  if (players.length !== want) {
    return { ok: false, error: t('err.playerCount', { want, got: players.length }) }
  }
  const out: Player[] = []
  for (let i = 0; i < players.length; i++) {
    const p = players[i]
    if (!p || typeof p !== 'object' || typeof p.name !== 'string') {
      return { ok: false, error: t('err.playerName', { n: i + 1 }) }
    }
    if (typeof p.color !== 'string' || !PALETTE.some((c) => c.key === p.color)) {
      return { ok: false, error: t('err.playerColor', { n: i + 1, color: String(p.color) }) }
    }
    // 软字段：格式不对就清洗掉，不因此拒绝整份数据
    const traits = Array.isArray(p.traits) ? p.traits.filter((t: unknown) => typeof t === 'string') : []
    const avatar = sanitizeAvatar(p.avatar)
    out.push({
      name: p.name,
      color: p.color,
      traits,
      note: typeof p.note === 'string' ? p.note : '',
      ...(avatar ? { avatar } : {}),
    })
  }
  return { ok: true, value: out }
}

function validateLog(log: any): Validated<PointRecord[]> {
  if (!Array.isArray(log)) return { ok: false, error: t('err.noLog') }
  const out: PointRecord[] = []
  for (let i = 0; i < log.length; i++) {
    const p = log[i]
    if (!p || typeof p !== 'object') return { ok: false, error: t('err.logItem', { n: i + 1 }) }
    if (p.winner !== 0 && p.winner !== 1) return { ok: false, error: t('err.logWinner', { n: i + 1 }) }
    if (p.server !== 0 && p.server !== 1) return { ok: false, error: t('err.logServer', { n: i + 1 }) }
    out.push({
      seq: isInt(p.seq, 1, 1e6) ? p.seq : i + 1,
      set: isInt(p.set, 0, 99) ? p.set : 0,
      game: isInt(p.game, 0, 999) ? p.game : 0,
      server: p.server,
      serverPlayer: isInt(p.serverPlayer, 0, 3) ? p.serverPlayer : 0,
      receiver: p.receiver === 0 || p.receiver === 1 ? p.receiver : ((1 - p.server) as 0 | 1),
      winner: p.winner,
      endType: END_TYPES.includes(p.endType) ? p.endType : 'unknown',
      firstServeIn: typeof p.firstServeIn === 'boolean' ? p.firstServeIn : true,
      lets: isInt(p.lets, 0, 999) ? p.lets : 0,
      ts: typeof p.ts === 'number' && Number.isFinite(p.ts) ? p.ts : Date.now(),
    })
  }
  return { ok: true, value: out }
}

function validateEnded(e: any): Validated<MatchEnd | undefined> {
  if (e === undefined || e === null) return { ok: true, value: undefined }
  if (typeof e !== 'object') return { ok: false, error: t('err.endedFormat') }
  if (e.winner !== 0 && e.winner !== 1) return { ok: false, error: t('err.endedWinner') }
  if (!END_REASONS.includes(e.reason)) return { ok: false, error: t('err.endedReason') }
  const out: MatchEnd = {
    winner: e.winner,
    reason: e.reason,
    ts: typeof e.ts === 'number' && Number.isFinite(e.ts) ? e.ts : Date.now(),
  }
  if (typeof e.note === 'string' && e.note) out.note = e.note
  return { ok: true, value: out }
}

function validateMatchData(d: any): Validated<MatchData> {
  if (!d || typeof d !== 'object') return { ok: false, error: t('err.empty') }
  if (d.version !== 1) return { ok: false, error: t('err.version') }
  const cfg = validateConfig(d.config)
  if (!cfg.ok) return cfg
  const players = validatePlayers(d.players, cfg.value.mode === 'doubles')
  if (!players.ok) return players
  const log = validateLog(d.log)
  if (!log.ok) return log
  const ended = validateEnded(d.ended)
  if (!ended.ok) return ended
  const out: MatchData = {
    version: 1,
    config: cfg.value,
    players: players.value,
    // 按赛制重放，修正 seq / set / game / server 等派生字段；比赛若已分出胜负则截断后续分数
    log: rebaseLog(cfg.value, log.value).log,
    startedAt: typeof d.startedAt === 'number' && Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
  }
  if (typeof d.finishedAt === 'number' && Number.isFinite(d.finishedAt)) out.finishedAt = d.finishedAt
  if (ended.value) out.ended = ended.value
  if (typeof d.pausedAt === 'number' && Number.isFinite(d.pausedAt)) out.pausedAt = d.pausedAt
  if (typeof d.pausedTotal === 'number' && Number.isFinite(d.pausedTotal) && d.pausedTotal >= 0) {
    out.pausedTotal = d.pausedTotal
  }
  return { ok: true, value: out }
}

/**
 * 读取本机暂存数据时的宽松清洗：老版本缺字段、或个别软字段损坏时，
 * 尽量修复并保留比赛，而不是把用户的数据判为无效后丢回 Setup。
 * 结构彻底不对（选手数不符、log 里有非法 winner 等）才返回 null。
 */
function loosenStored(d: any): MatchData | null {
  if (!d || typeof d !== 'object' || d.version !== 1) return null
  const c = d.config
  if (!c || typeof c !== 'object' || (c.mode !== 'singles' && c.mode !== 'doubles')) return null
  const config: MatchConfig = {
    mode: c.mode,
    setsToWin: isInt(c.setsToWin, 1, 5) ? c.setsToWin : 2,
    gamesPerSet: isInt(c.gamesPerSet, 1, 20) ? c.gamesPerSet : 6,
    noAd: typeof c.noAd === 'boolean' ? c.noAd : false,
    finalSetFormat: FINAL_FORMATS.includes(c.finalSetFormat) ? c.finalSetFormat : 'tiebreak',
    firstServer: c.firstServer === 1 ? 1 : 0,
  }
  if (typeof c.tbNoAd === 'boolean') config.tbNoAd = c.tbNoAd
  if (c.tbRule === 'winBy2' || c.tbRule === 'firstTo') config.tbRule = c.tbRule
  if (typeof c.tbTarget === 'number' && Number.isFinite(c.tbTarget) && c.tbTarget >= 1 && c.tbTarget <= 99) config.tbTarget = Math.floor(c.tbTarget)
  if (typeof c.tiebreakSets === 'boolean') config.tiebreakSets = c.tiebreakSets
  if (typeof c.tbSetChangeEnds === 'boolean') config.tbSetChangeEnds = c.tbSetChangeEnds
  const f = c.firstServerPlayer
  if (Array.isArray(f) && f.length === 2 && (f[0] === 0 || f[0] === 1) && (f[1] === 0 || f[1] === 1)) {
    config.firstServerPlayer = [f[0], f[1]]
  }
  if (typeof c.team0Left === 'boolean') config.team0Left = c.team0Left
  if (typeof c.changeEnds === 'boolean') config.changeEnds = c.changeEnds
  if (typeof c.changeEndsRule === 'string' && ['standard', 'perSet', 'tbOnly', 'never'].includes(c.changeEndsRule)) config.changeEndsRule = c.changeEndsRule

  const want = config.mode === 'doubles' ? 4 : 2
  if (!Array.isArray(d.players) || d.players.length !== want) return null
  const players: Player[] = []
  for (const p of d.players) {
    if (!p || typeof p !== 'object' || typeof p.name !== 'string') return null
    players.push({
      name: p.name,
      color: typeof p.color === 'string' ? p.color : 'red',
      traits: Array.isArray(p.traits) ? p.traits.filter((t: unknown) => typeof t === 'string') : [],
      note: typeof p.note === 'string' ? p.note : '',
      ...(sanitizeAvatar(p.avatar) ? { avatar: sanitizeAvatar(p.avatar) } : {}),
    })
  }
  if (!Array.isArray(d.log)) return null
  const raw: PointRecord[] = []
  for (const p of d.log) {
    if (!p || typeof p !== 'object' || (p.winner !== 0 && p.winner !== 1)) return null
    raw.push(p as PointRecord)
  }
  const out: MatchData = {
    version: 1,
    config,
    players,
    log: rebaseLog(config, raw).log,
    startedAt: typeof d.startedAt === 'number' && Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
  }
  if (typeof d.finishedAt === 'number' && Number.isFinite(d.finishedAt)) out.finishedAt = d.finishedAt
  const ended = validateEnded(d.ended)
  if (ended.ok && ended.value) out.ended = ended.value
  if (typeof d.pausedAt === 'number' && Number.isFinite(d.pausedAt)) out.pausedAt = d.pausedAt
  if (typeof d.pausedTotal === 'number' && Number.isFinite(d.pausedTotal) && d.pausedTotal >= 0) {
    out.pausedTotal = d.pausedTotal
  }
  return out
}

interface Persisted {
  data: MatchData | null
  uiMode: UiMode
  speechOn: boolean
  theme: 'dark' | 'light'
  autoSheet: boolean
  lang: Lang
  archive: ArchiveEntry[]
  pureMode: boolean
  presets: FormatPreset[]
  letterSeen: boolean
}

/** 校验单个预设赛制；损坏则丢弃（预设是软数据，不值得为此报错） */
function sanitizePreset(p: any): FormatPreset | null {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || typeof p.name !== 'string') return null
  const c = p.config
  if (!c || typeof c !== 'object') return null
  if (c.mode !== 'singles' && c.mode !== 'doubles') return null
  if (!isInt(c.setsToWin, 1, 5) || !isInt(c.gamesPerSet, 1, 20)) return null
  if (typeof c.noAd !== 'boolean') return null
  if (!FINAL_FORMATS.includes(c.finalSetFormat)) return null
  const config: FormatPreset['config'] = {
    mode: c.mode,
    setsToWin: c.setsToWin,
    gamesPerSet: c.gamesPerSet,
    noAd: c.noAd,
    tbRule: c.tbRule === 'firstTo' || c.tbRule === 'winBy2' ? c.tbRule : typeof c.tbNoAd === 'boolean' ? (c.tbNoAd ? 'firstTo' : 'winBy2') : undefined,
    tbTarget: typeof c.tbTarget === 'number' && c.tbTarget >= 1 && c.tbTarget <= 99 ? Math.floor(c.tbTarget) : undefined,
    tiebreakSets: typeof c.tiebreakSets === 'boolean' ? c.tiebreakSets : false,
    finalSetFormat: c.finalSetFormat,
  }
  const rule =
    c.changeEndsRule === 'perSet' || c.changeEndsRule === 'tbOnly' || c.changeEndsRule === 'never' || c.changeEndsRule === 'standard'
      ? c.changeEndsRule
      : undefined
  return { id: p.id, name: p.name, config: { ...config, changeEndsRule: rule ?? changeEndsRuleOf(config as MatchConfig) } }
}

/**
 * 持久化：与 React 版保持同一个 localStorage key 与数据字段，
 * 保证迁移后旧的自动暂存数据、以及用户已导出的 JSON 都能继续使用。
 */
function loadPersisted(): Persisted {
  const fallback: Persisted = {
    data: null,
    uiMode: 'quick',
    speechOn: false,
    theme: 'dark',
    autoSheet: false,
    lang: 'zh',
    archive: [],
    pureMode: false,
    presets: [],
    letterSeen: false,
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    // React(zustand persist) 格式：{ state: {...}, version: 0 }
    const state = parsed && parsed.state ? parsed.state : parsed
    if (!state || typeof state !== 'object') return fallback
    const archive: ArchiveEntry[] = []
    if (Array.isArray(state.archive)) {
      for (const a of state.archive) {
        if (!a || typeof a !== 'object' || typeof a.id !== 'string') continue
        const v = validateMatchData(a.data)
        if (v.ok) {
          archive.push({
            id: a.id,
            name: typeof a.name === 'string' ? a.name : matchTitle(v.value),
            savedAt: typeof a.savedAt === 'number' ? a.savedAt : 0,
            data: v.value,
          })
        }
      }
    }
    let data: MatchData | null = null
    if (state.data) {
      const v = validateMatchData(state.data)
      data = v.ok ? v.value : loosenStored(state.data)
    }
    const presets: FormatPreset[] = []
    if (Array.isArray(state.presets)) {
      for (const p of state.presets) {
        const v = sanitizePreset(p)
        if (v) presets.push(v)
      }
    }
    return {
      data,
      uiMode: state.uiMode === 'detailed' ? 'detailed' : 'quick',
      speechOn: !!state.speechOn,
      // 默认暗色、默认不自动弹抽屉；已有用户保存的偏好照旧保留
      theme: state.theme === 'light' ? 'light' : 'dark',
      autoSheet: state.autoSheet === true,
      lang: state.lang === 'en' ? 'en' : 'zh',
      archive: archive.slice(0, ARCHIVE_LIMIT),
      pureMode: !!state.pureMode,
      presets: presets.slice(0, 20),
      letterSeen: !!state.letterSeen,
    }
  } catch {
    return fallback
  }
}

export const useStore = defineStore('tennis-referee', () => {
  const initial = loadPersisted()

  const data = ref<MatchData | null>(initial.data)
  const uiMode = ref<UiMode>(initial.uiMode)
  const speechOn = ref<boolean>(initial.speechOn)
  const theme = ref<'dark' | 'light'>(initial.theme)
  const autoSheet = ref<boolean>(initial.autoSheet)
  // 界面语言：状态在 i18n 模块里（t() 依赖它），这里负责读取、持久化与对外暴露
  setI18nLang(initial.lang)
  const lang = computed<Lang>(() => getLang())
  const archive = ref<ArchiveEntry[]>(initial.archive)
  const pureMode = ref<boolean>(initial.pureMode)
  const presets = ref<FormatPreset[]>(initial.presets)
  const page = ref<Page>('scoring')

  // ---- 支持作者：首访信件 + 充电抽屉（信件已读状态持久化） ----
  const letterSeen = ref<boolean>(initial.letterSeen)
  const letterOpen = ref<boolean>(!initial.letterSeen)
  const supportOpen = ref<boolean>(false)
  function dismissLetter() {
    letterOpen.value = false
    if (!letterSeen.value) {
      letterSeen.value = true
    }
  }
  function openLetter() {
    letterOpen.value = true
  }
  function openSupport() {
    supportOpen.value = true
    // 从充电页回来后不再重复弹首访信
    dismissLetter()
  }
  function closeSupport() {
    supportOpen.value = false
  }

  // ---- 新开比赛的预填（保留选手 / 保留赛制），不持久化，Setup 挂载时消费一次 ----
  const setupPrefill = ref<SetupPrefill | null>(null)
  function takeSetupPrefill(): SetupPrefill | null {
    const v = setupPrefill.value
    setupPrefill.value = null
    return v
  }

  // ---- 派生状态（记分牌等页面共用；包含退赛 / 弃权造成的提前结束） ----
  const derived = computed(() =>
    data.value ? derive(data.value.config, data.value.log, data.value.ended) : null
  )
  const stats = computed(() =>
    data.value ? computeStats(data.value.config, data.value.log) : null
  )

  function startMatch(config: MatchConfig, players: Player[]) {
    data.value = { version: 1, config, players, log: [], startedAt: Date.now() }
    page.value = 'scoring'
  }

  function recordPoint(winner: 0 | 1, opts: RecordOpts = {}) {
    const cur = data.value
    if (!cur) return
    const d = derive(cur.config, cur.log, cur.ended)
    if (d.matchOver) return
    // 纯净模式：只记比分，不采集结束方式 / 一发 / 擦网
    if (pureMode.value) {
      opts = {}
    }
    // 与得分方矛盾的结束方式（发球方得分却标双误等）一律归为「未标记」
    const endType = sanitizeEndType(opts.endType ?? 'unknown', winner === d.serverTeam)
    let firstServeIn = opts.firstServeIn ?? true
    if (endType === 'double_fault') firstServeIn = false
    if (endType === 'ace') firstServeIn = true
    const rec: PointRecord = {
      seq: cur.log.length + 1,
      set: d.setIdx,
      game: d.games[0] + d.games[1],
      server: d.serverTeam,
      serverPlayer: d.serverPlayerIdx,
      receiver: (1 - d.serverTeam) as 0 | 1,
      winner,
      endType,
      firstServeIn,
      lets: opts.lets ?? 0,
      ts: Date.now(),
    }
    const log = [...cur.log, rec]
    const nd = derive(cur.config, log, cur.ended)
    // 暂停中结束的比赛，结束时刻取暂停时刻，避免把暂停时间算进总时长
    const finishedAt = nd.matchOver ? (cur.pausedAt ?? Date.now()) : cur.finishedAt
    data.value = { ...cur, log, finishedAt }
    if (speechOn.value) {
      const doubles = cur.config.mode === 'doubles'
      const winnerName = (w: 0 | 1) => teamName(cur.players, w, doubles)
      // 常规报分：当前比分 + 发球方
      const speakScoreCall = () => {
        const serverName = cur.players[nd.serverPlayerIdx]?.name ?? t('common.player')
        speak(scoreCallText(nd, cur.config.noAd, serverName, callLabels()), locale())
      }
      // 刚结束的局/盘的局分：setJustEnded / 抢局结束时 derive 已把当前盘局分清零，
      // 此时从 setResults 取刚结束那盘的局分
      const lastGames = (): [number, number] => {
        const last = nd.setResults[nd.setResults.length - 1]
        return last ? [last.games[0], last.games[1]] : [0, 0]
      }
      if (nd.matchOver && nd.matchWinner !== null) {
        speak(t('speech.matchOver', { name: winnerName(nd.matchWinner) }), locale())
      } else if (nd.setJustEnded && nd.setResults.length > 0) {
        // 盘结束：模仿真实裁判「盘，姓名，6比4，盘分1比0」
        const last = nd.setResults[nd.setResults.length - 1]
        if (last.winner !== null) {
          if (last.tiebreak) {
            // 决胜盘抢局拿下的盘：报抢局比分（如「7比6」抢局里是 7 比 5）
            speak(
              t('speech.tb', {
                name: winnerName(last.winner),
                a: last.tbPoints ? last.tbPoints[0] : last.games[0],
                b: last.tbPoints ? last.tbPoints[1] : last.games[1],
              }),
              locale()
            )
          } else {
            speak(
              t('speech.set', {
                name: winnerName(last.winner),
                a: last.games[0],
                b: last.games[1],
                sa: nd.setResults.filter((r) => r.winner === 0).length,
                sb: nd.setResults.filter((r) => r.winner === 1).length,
              }),
              locale()
            )
          }
        } else {
          speakScoreCall()
        }
      } else if (nd.gameJustEnded) {
        // 局结束：模仿真实裁判「局，姓名，3比2」（整盘抢局每局即一盘，走 setJustEnded 分支）
        const [ga, gb] = lastGames()
        const w = cur.log[cur.log.length - 1].winner
        speak(t('speech.game', { name: winnerName(w), a: ga, b: gb }), locale())
      } else {
        speakScoreCall()
      }
    }
  }

  /** 修改任意一分的标记（endType / firstServeIn / lets），按 seq 定位 */
  function updatePoint(
    seq: number,
    patch: Partial<Pick<PointRecord, 'endType' | 'firstServeIn' | 'lets'>>
  ) {
    const cur = data.value
    if (!cur) return
    const idx = cur.log.findIndex((p) => p.seq === seq)
    if (idx < 0) return
    const log = [...cur.log]
    const next = { ...log[idx], ...patch }
    // 单独切换一发/二发时，若与已标结束方式冲突则先撤掉结束方式（ACE 必须一发、双误必须一发失误）
    if (patch.endType === undefined) {
      if (patch.firstServeIn === false && next.endType === 'ace') next.endType = 'unknown'
      if (patch.firstServeIn === true && next.endType === 'double_fault') next.endType = 'unknown'
    }
    next.endType = sanitizeEndType(next.endType, next.winner === next.server)
    if (next.endType === 'double_fault') next.firstServeIn = false
    if (next.endType === 'ace') next.firstServeIn = true
    log[idx] = next
    data.value = { ...cur, log }
  }

  function updateLastPoint(patch: Partial<Pick<PointRecord, 'endType' | 'firstServeIn' | 'lets'>>) {
    const cur = data.value
    if (!cur || cur.log.length === 0) return
    updatePoint(cur.log[cur.log.length - 1].seq, patch)
  }

  function undo() {
    const cur = data.value
    if (!cur) return
    // 退赛 / 弃权之后的「撤销」先撤销提前结束
    if (cur.ended) {
      data.value = { ...cur, ended: undefined, finishedAt: undefined }
      return
    }
    if (cur.log.length === 0) return
    const log = cur.log.slice(0, -1)
    // 少了一分之后比赛必然未结束（结束需要最后一分），所以 finishedAt 一律清空
    data.value = { ...cur, log, finishedAt: undefined }
  }

  // ---- 提前结束（退赛 / 弃权） ----
  function endMatchEarly(winner: 0 | 1, reason: MatchEnd['reason'], note = '') {
    const cur = data.value
    if (!cur) return
    const d = derive(cur.config, cur.log, cur.ended)
    if (d.matchOver) return
    const ended: MatchEnd = { winner, reason, ts: Date.now() }
    const trimmed = note.trim()
    if (trimmed) ended.note = trimmed
    data.value = { ...cur, ended, finishedAt: cur.pausedAt ?? Date.now() }
  }

  function clearEarlyEnd() {
    const cur = data.value
    if (!cur || !cur.ended) return
    data.value = { ...cur, ended: undefined, finishedAt: undefined }
  }

  // ---- 计时暂停 ----
  function pauseClock() {
    const cur = data.value
    if (!cur || cur.pausedAt !== undefined) return
    if (derive(cur.config, cur.log, cur.ended).matchOver) return
    data.value = { ...cur, pausedAt: Date.now() }
  }

  function resumeClock() {
    const cur = data.value
    if (!cur || cur.pausedAt === undefined) return
    const pausedTotal = (cur.pausedTotal ?? 0) + Math.max(0, Date.now() - cur.pausedAt)
    data.value = { ...cur, pausedAt: undefined, pausedTotal }
  }

  // ---- 存档 ----
  function archiveCurrent(name?: string): string | null {
    const cur = data.value
    if (!cur) return null
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const entry: ArchiveEntry = {
      id,
      name: name?.trim() || matchTitle(cur),
      savedAt: Date.now(),
      data: clone(cur),
    }
    archive.value = [entry, ...archive.value].slice(0, ARCHIVE_LIMIT)
    return id
  }

  function restoreArchived(id: string) {
    const entry = archive.value.find((a) => a.id === id)
    if (!entry) return
    const cur = data.value
    // 恢复会替换当前比赛：当前比赛有内容时先自动存档，避免误覆盖
    if (cur && cur.log.length > 0) archiveCurrent()
    archive.value = archive.value.filter((a) => a.id !== id)
    data.value = clone(entry.data)
    page.value = 'scoring'
  }

  function deleteArchived(id: string) {
    archive.value = archive.value.filter((a) => a.id !== id)
  }

  /** 存档条目的导出文本（与「导出比赛数据」同格式） */
  function exportArchived(id: string): string | null {
    const entry = archive.value.find((a) => a.id === id)
    if (!entry) return null
    return JSON.stringify(
      { ...entry.data, app: 'tennis-referee', exportedAt: new Date().toISOString() },
      null,
      2
    )
  }

  // ---- 开赛后修改赛制 ----
  function updateConfig(patch: Partial<Omit<MatchConfig, 'mode'>>): ConfigUpdateResult {
    const cur = data.value
    if (!cur) return { ok: false, error: t('err.noMatch'), dropped: 0, archived: false }
    const config: MatchConfig = { ...cur.config, ...patch }
    if (JSON.stringify(config) === JSON.stringify(cur.config)) {
      return { ok: true, dropped: 0, archived: false }
    }
    const v = validateConfig(config)
    if (!v.ok) return { ok: false, error: v.error, dropped: 0, archived: false }
    let archived = false
    // 已有分数时先自动存档旧赛制下的比赛，再按新赛制重放
    if (cur.log.length > 0) {
      archiveCurrent()
      archived = true
    }
    const { log, dropped } = rebaseLog(v.value, cur.log)
    data.value = { ...cur, config: v.value, log, ended: undefined, finishedAt: undefined }
    return { ok: true, dropped, archived }
  }

  function importData(text: string): ImportResult {
    let obj: any
    try {
      obj = JSON.parse(text)
    } catch {
      return { ok: false, error: t('err.json') }
    }
    const d = obj && obj.config && obj.log ? obj : (obj && obj.data) || null
    const v = validateMatchData(d)
    if (!v.ok) return { ok: false, error: v.error }
    const dropped = d.log.length - v.value.log.length
    // 导入会覆盖当前比赛：当前有内容时先自动存档，因此不需要额外的确认弹窗
    const cur = data.value
    const archived = !!cur && cur.log.length > 0
    if (archived) archiveCurrent()
    data.value = v.value
    // 注意：不在此处切页，由调用方先展示提示再跳转，避免提示一闪而过
    return { ok: true, archived, dropped }
  }

  function resetMatch() {
    const cur = data.value
    if (!cur) return
    data.value = {
      ...cur,
      log: [],
      startedAt: Date.now(),
      finishedAt: undefined,
      ended: undefined,
      pausedAt: undefined,
      pausedTotal: undefined,
    }
  }

  /** 新开比赛：由调用方明确决定当前比赛的去留与要保留的数据 */
  function newMatch(opts: { keepMatch: boolean; keepPlayers: boolean; keepFormat: boolean }) {
    const cur = data.value
    if (!opts.keepMatch) {
      // 放弃：直接丢弃当前比赛，不写存档
    } else if (cur && cur.log.length > 0) {
      archiveCurrent()
    }
    const prefill: SetupPrefill = {}
    if (cur) {
      if (opts.keepPlayers) prefill.players = clone(cur.players)
      if (opts.keepFormat) {
        const c = cur.config
        prefill.format = {
          mode: c.mode,
          setsToWin: c.setsToWin,
          gamesPerSet: c.gamesPerSet,
          noAd: c.noAd,
          tbRule: c.tbRule ?? (c.tbNoAd ? 'firstTo' : 'winBy2'),
          tbTarget: c.tbTarget,
          tiebreakSets: c.tiebreakSets ?? false,
          changeEndsRule: changeEndsRuleOf(c),
          finalSetFormat: c.finalSetFormat,
        }
      }
    }
    setupPrefill.value = prefill
    data.value = null
    page.value = 'scoring'
  }

  function setPage(p: Page) {
    page.value = p
  }
  function setUiMode(m: UiMode) {
    uiMode.value = m
  }
  function setSpeech(v: boolean) {
    speechOn.value = v
  }
  function setTheme(t: 'dark' | 'light') {
    theme.value = t
  }
  function setLang(l: Lang) {
    setI18nLang(l)
  }
  function setAutoSheet(v: boolean) {
    autoSheet.value = v
  }
  function setPureMode(v: boolean) {
    pureMode.value = v
  }

  // ---- 预设赛制 ----
  function savePreset(name: string, config: FormatPreset['config']): string {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    presets.value = [
      { id, name: name.trim() || t('preset.defaultName'), config: { ...config } },
      ...presets.value,
    ].slice(0, 20)
    return id
  }
  function deletePreset(id: string) {
    presets.value = presets.value.filter((p) => p.id !== id)
  }

  // ---- 比赛中编辑选手（改名 / 颜色 / 特征 / 备注） ----
  function updatePlayer(index: number, patch: Partial<Pick<Player, 'name' | 'color' | 'traits' | 'note'>>) {
    const cur = data.value
    if (!cur || !Number.isInteger(index) || index < 0 || index >= cur.players.length) return
    const next: Player = { ...cur.players[index] }
    if (patch.name !== undefined) {
      const name = patch.name.trim()
      if (name) next.name = name
    }
    if (patch.color !== undefined && PALETTE.some((c) => c.key === patch.color)) {
      next.color = patch.color
    }
    if (patch.traits !== undefined) next.traits = patch.traits.filter((x) => typeof x === 'string' && x)
    if (patch.note !== undefined) next.note = patch.note
    data.value = { ...cur, players: cur.players.map((p, i) => (i === index ? next : p)) }
  }

  /** 设置 / 清除某位选手的头像（index 为 players 数组下标） */
  function setPlayerAvatar(index: number, avatar: string | undefined) {
    const cur = data.value
    if (!cur || !Number.isInteger(index) || index < 0 || index >= cur.players.length) return
    const clean = sanitizeAvatar(avatar)
    if (clean === cur.players[index].avatar) return
    data.value = {
      ...cur,
      players: cur.players.map((p, i) => {
        if (i !== index) return p
        const next = { ...p }
        if (clean) next.avatar = clean
        else delete next.avatar
        return next
      }),
    }
  }

  // 本地存储写入失败时的提示（App 顶部展示），成功后不会自动清除，12 秒后消失
  const storageWarning = ref<string | null>(null)
  let warnTimer = 0
  function warnStorage(text: string) {
    storageWarning.value = text
    window.clearTimeout(warnTimer)
    warnTimer = window.setTimeout(() => (storageWarning.value = null), 12000)
  }

  function isQuotaError(e: unknown): boolean {
    return (
      e instanceof DOMException &&
      (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22)
    )
  }

  // 持久化写入（与 zustand persist 同 key 同字段，保证旧数据可继续读取）
  function writePersisted(list: ArchiveEntry[]) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          data: data.value,
          uiMode: uiMode.value,
          speechOn: speechOn.value,
          theme: theme.value,
          autoSheet: autoSheet.value,
          lang: lang.value,
          archive: list,
          pureMode: pureMode.value,
          presets: presets.value,
          letterSeen: letterSeen.value,
        },
        version: 1,
      })
    )
  }

  watch(
    [data, uiMode, speechOn, theme, autoSheet, archive, lang, pureMode, presets, letterSeen],
    () => {
      try {
        writePersisted(archive.value)
      } catch (e) {
        if (isQuotaError(e) && archive.value.length > 0) {
          // 空间不足：丢弃最旧的 5 条存档后重试（头像照片最占空间）
          const kept = archive.value.slice(0, Math.max(0, archive.value.length - 5))
          try {
            writePersisted(kept)
            archive.value = kept
            warnStorage(t('storage.quotaCleaned'))
            return
          } catch {
            /* 重试仍失败，继续走下面的通用提示 */
          }
        }
        warnStorage(
          isQuotaError(e)
            ? t('storage.quota')
            : t('storage.unavailable')
        )
      }
    },
    { deep: true }
  )

  return {
    data,
    uiMode,
    speechOn,
    theme,
    autoSheet,
    lang,
    archive,
    pureMode,
    presets,
    page,
    storageWarning,
    letterOpen,
    supportOpen,
    dismissLetter,
    openLetter,
    openSupport,
    closeSupport,
    derived,
    stats,
    startMatch,
    recordPoint,
    updatePoint,
    updateLastPoint,
    undo,
    endMatchEarly,
    clearEarlyEnd,
    pauseClock,
    resumeClock,
    archiveCurrent,
    restoreArchived,
    deleteArchived,
    exportArchived,
    updateConfig,
    importData,
    resetMatch,
    newMatch,
    takeSetupPrefill,
    setPage,
    setUiMode,
    setSpeech,
    setTheme,
    setAutoSheet,
    setPureMode,
    setLang,
    setPlayerAvatar,
    updatePlayer,
    savePreset,
    deletePreset,
  }
})
