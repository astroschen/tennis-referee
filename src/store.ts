import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { MatchConfig, MatchData, Player, PointRecord } from './types'
import { derive, scoreCallText } from './engine'
import { speak } from './speech'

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
}

const STORAGE_KEY = 'tennis-referee-v1'

export function teamName(players: Player[], t: 0 | 1, doubles: boolean): string {
  if (!doubles) return players[t]?.name || '选手'
  const i = t === 0 ? 0 : 2
  return `${players[i]?.name || '选手'} / ${players[i + 1]?.name || '选手'}`
}

/**
 * 持久化：与 React 版保持同一个 localStorage key 与数据字段，
 * 保证迁移后旧的自动暂存数据、以及用户已导出的 JSON 都能继续使用。
 */
function loadPersisted(): { data: MatchData | null; uiMode: UiMode; speechOn: boolean; theme: 'dark' | 'light' } {
  const fallback = { data: null, uiMode: 'quick' as UiMode, speechOn: false, theme: 'dark' as const }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    // React(zustand persist) 格式：{ state: {...}, version: 0 }
    const state = parsed && parsed.state ? parsed.state : parsed
    if (!state || typeof state !== 'object') return fallback
    return {
      data: (state.data ?? null) as MatchData | null,
      uiMode: state.uiMode === 'detailed' ? 'detailed' : 'quick',
      speechOn: !!state.speechOn,
      theme: state.theme === 'light' ? 'light' : 'dark',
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
  const page = ref<Page>('scoring')

  // ---- 派生状态（记分牌等页面共用） ----
  const derived = computed(() =>
    data.value ? derive(data.value.config, data.value.log) : null
  )

  function startMatch(config: MatchConfig, players: Player[]) {
    data.value = { version: 1, config, players, log: [], startedAt: Date.now() }
    page.value = 'scoring'
  }

  function recordPoint(winner: 0 | 1, opts: RecordOpts = {}) {
    const cur = data.value
    if (!cur) return
    const d = derive(cur.config, cur.log)
    if (d.matchOver) return
    let firstServeIn = opts.firstServeIn ?? true
    const endType = opts.endType ?? 'unknown'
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
    const nd = derive(cur.config, log)
    const finishedAt = nd.matchOver ? Date.now() : cur.finishedAt
    data.value = { ...cur, log, finishedAt }
    if (speechOn.value) {
      const doubles = cur.config.mode === 'doubles'
      if (nd.matchOver && nd.matchWinner !== null) {
        speak(`比赛结束，${teamName(cur.players, nd.matchWinner, doubles)}获胜`)
      } else {
        const serverName = cur.players[nd.serverPlayerIdx]?.name ?? '选手'
        speak(scoreCallText(nd, cur.config.noAd, serverName))
      }
    }
  }

  function updateLastPoint(patch: Partial<Pick<PointRecord, 'endType' | 'firstServeIn' | 'lets'>>) {
    const cur = data.value
    if (!cur || cur.log.length === 0) return
    const log = [...cur.log]
    const last = { ...log[log.length - 1], ...patch }
    if (last.endType === 'double_fault') last.firstServeIn = false
    if (last.endType === 'ace') last.firstServeIn = true
    log[log.length - 1] = last
    data.value = { ...cur, log }
  }

  function undo() {
    const cur = data.value
    if (!cur || cur.log.length === 0) return
    const log = cur.log.slice(0, -1)
    const finishedAt = log.length === cur.log.length - 1 ? undefined : cur.finishedAt
    data.value = { ...cur, log, finishedAt }
  }

  function importData(text: string): ImportResult {
    let obj: any
    try {
      obj = JSON.parse(text)
    } catch {
      return { ok: false, error: 'JSON 解析失败，请检查文本内容' }
    }
    const d = obj && obj.config && obj.log ? obj : (obj && obj.data) || null
    if (!d || d.version !== 1) return { ok: false, error: '数据格式或版本不支持（需要 version 1）' }
    if (!Array.isArray(d.players) || !Array.isArray(d.log)) {
      return { ok: false, error: '缺少 players 或 log 字段' }
    }
    const wantCount = d.config?.mode === 'doubles' ? 4 : 2
    if (d.players.length !== wantCount) {
      return { ok: false, error: `选手数量应为 ${wantCount} 人，当前 ${d.players.length} 人` }
    }
    for (const p of d.log) {
      if (p.winner !== 0 && p.winner !== 1) return { ok: false, error: 'log 中存在非法的 winner 值' }
      if (p.server !== 0 && p.server !== 1) return { ok: false, error: 'log 中存在非法的 server 值' }
    }
    data.value = {
      version: 1,
      config: d.config,
      players: d.players,
      log: d.log,
      startedAt: d.startedAt ?? Date.now(),
      finishedAt: d.finishedAt,
    }
    // 注意：不在此处切页，由调用方先展示提示再跳转，避免提示一闪而过
    return { ok: true }
  }

  function resetMatch() {
    const cur = data.value
    if (!cur) return
    data.value = { ...cur, log: [], startedAt: Date.now(), finishedAt: undefined }
  }

  function newMatch() {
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

  // 持久化写入（与 zustand persist 同 key 同字段，保证旧数据可继续读取）
  watch(
    [data, uiMode, speechOn, theme],
    () => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            state: {
              data: data.value,
              uiMode: uiMode.value,
              speechOn: speechOn.value,
              theme: theme.value,
            },
            version: 1,
          })
        )
      } catch {
        /* 存储不可用时静默忽略（隐私模式等） */
      }
    },
    { deep: true }
  )

  return {
    data,
    uiMode,
    speechOn,
    theme,
    page,
    derived,
    startMatch,
    recordPoint,
    updateLastPoint,
    undo,
    importData,
    resetMatch,
    newMatch,
    setPage,
    setUiMode,
    setSpeech,
    setTheme,
  }
})
