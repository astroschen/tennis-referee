<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useStore, teamName } from '../store'
import { gameLabel, scoreCallText } from '../engine'
import { pct } from '../stats'
import { paletteOf, PALETTE } from '../palette'
import {
  endTypeAllowed,
  sanitizeEndType,
  type EndType,
  type PointRecord,
} from '../types'
import {
  callLabels,
  colorName,
  endChipLabel,
  endReasonLabel,
  endTypeLabel,
  formatLabel,
  modeLabel,
  pointSummary,
  t,
  traitLabel,
} from '../i18n'
import Court from './Court.vue'
import { fileToAvatar } from '../avatar'

function fmtDur(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(sec).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

interface Draft {
  winner: 0 | 1
  firstServeIn: boolean
  secondServeIn: boolean | null
  lets: number
  endType: EndType
}

// 结束方式标记按钮（文字按语言取自 i18n）
const END_CHIPS: EndType[] = ['ace', 'double_fault', 'serve_winner', 'winner', 'unforced_error', 'forced_error', 'unknown']

const store = useStore()
const data = computed(() => store.data!)
const d = computed(() => store.derived!)
const stats = computed(() => store.stats!)
const doubles = computed(() => data.value.config.mode === 'doubles')
const c1 = computed(() => paletteOf(data.value.players[0].color))
const c2 = computed(() => paletteOf(data.value.players[doubles.value ? 2 : 1].color))
const serverName = computed(() => data.value.players[d.value.serverPlayerIdx]?.name ?? t('common.player'))
const lastPoint = computed<PointRecord | null>(() =>
  data.value.log.length ? data.value.log[data.value.log.length - 1] : null
)

const sheet = ref<'supplement' | 'draft' | null>(null)
const draft = ref<Draft | null>(null)
const now = ref(Date.now())

let timer: number | undefined
onMounted(() => {
  timer = window.setInterval(() => (now.value = Date.now()), 1000)
})
onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  void releaseWakeLock()
})

// 屏幕常亮：比赛进行中（未结束、未暂停）申请 Wake Lock，防止执裁时熄屏。
// 页面切后台或比赛结束自动释放；回到前台重新申请。
interface WakeLockSentinelLike extends EventTarget {
  released: boolean
  release(): Promise<void>
}
let wakeLock: WakeLockSentinelLike | null = null
let wakeRejected = false // 不支持的浏览器 / 用户拒绝过就不再反复请求

// 暂停状态由 store.data.pausedAt 推导（paused computed 声明在下方，这里直接读原始字段）
async function requestWakeLock() {
  if (wakeRejected) return
  const active =
    !!store.data &&
    store.derived?.matchOver === false &&
    store.data.pausedAt === undefined &&
    store.page === 'scoring' &&
    document.visibilityState === 'visible'
  if (!active) return
  try {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } }).wakeLock
    if (!wl) {
      wakeRejected = true
      return
    }
    wakeLock = await wl.request('screen')
    wakeLock?.addEventListener('released', () => (wakeLock = null))
  } catch {
    wakeRejected = true // NotAllowedError / NotSupportedError 等，静默降级
  }
}

async function releaseWakeLock() {
  try {
    await wakeLock?.release()
  } catch {
    /* 已释放时忽略 */
  }
  wakeLock = null
}

watch(
  [() => store.data?.log.length, d, () => store.data?.pausedAt, () => store.page],
  () => void requestWakeLock(),
  { immediate: true, flush: 'post' }
)

function onVisibilityChange() {
  if (document.visibilityState === 'visible') void requestWakeLock()
  else void releaseWakeLock()
}
document.addEventListener('visibilitychange', onVisibilityChange)

// 比赛用时：结束 / 暂停时停止累加，已暂停的时间不计入
const paused = computed(() => data.value.pausedAt !== undefined)
const elapsed = computed(() => {
  const dv = data.value
  const end = dv.finishedAt ?? dv.pausedAt ?? now.value
  return end - dv.startedAt - (dv.pausedTotal ?? 0)
})

function onBigButton(w: 0 | 1) {
  if (d.value.matchOver) return
  // 纯净模式：只记比分，不采集结束方式 / 一发 / 擦网
  if (store.pureMode) {
    store.recordPoint(w)
    return
  }
  if (store.uiMode === 'quick') {
    store.recordPoint(w)
    if (store.autoSheet) sheet.value = 'supplement'
  } else {
    draft.value = { winner: w, firstServeIn: true, secondServeIn: null, lets: 0, endType: 'unknown' }
    sheet.value = 'draft'
  }
}

function confirmDraft() {
  const dr = draft.value
  if (!dr) return
  const serverWon = dr.winner === d.value.serverTeam
  let endType = dr.endType
  if (!dr.firstServeIn && dr.secondServeIn === false) endType = 'double_fault'
  // 与得分方矛盾的方式（发球方得分却标双误、接发方得分却标 ACE）归为未标记
  endType = sanitizeEndType(endType, serverWon)
  store.recordPoint(dr.winner, { endType, firstServeIn: dr.firstServeIn, lets: dr.lets })
  sheet.value = null
  draft.value = null
}

function closeSheet() {
  sheet.value = null
  draft.value = null
}

const setsWon = computed<[number, number]>(() => [
  d.value.setResults.filter((r) => r.winner === 0).length,
  d.value.setResults.filter((r) => r.winner === 1).length,
])
// 发球员在示意图中的左右（以裁判椅为参照的左区/右区）
const serverLeft = computed(() => (d.value.serverTeam === 0 ? d.value.team0Left : !d.value.team0Left))

// 提示条内容
const alert = computed<{ text: string; kind: 'warn' | 'info' | 'ok' }>(() => {
  const dv = d.value
  const doublesV = doubles.value
  if (dv.matchOver && dv.matchWinner !== null) {
    const end = data.value.ended
    const how = end
      ? t('alert.matchOverHow', {
          reason: endReasonLabel(end.reason),
          note: end.note ? t('alert.note', { note: end.note }) : '',
        })
      : ''
    return {
      text: t('alert.matchOver', { name: teamName(data.value.players, dv.matchWinner, doublesV) }) + how,
      kind: 'ok',
    }
  }
  if (dv.changeEndsPending) {
    return {
      text:
        t('alert.changeEnds') +
        (dv.inTiebreak
          ? dv.tbTarget === 7
            ? t('alert.changeEndsTb')
            : t('alert.changeEndsTbN', { target: dv.tbTarget })
          : ''),
      kind: 'warn',
    }
  }
  const parts: string[] = []
  if (dv.matchPointFor !== null) parts.push(t('alert.matchPoint', { name: teamName(data.value.players, dv.matchPointFor, doublesV) }))
  else if (dv.setPointFor !== null) parts.push(t('alert.setPoint', { name: teamName(data.value.players, dv.setPointFor, doublesV) }))
  else if (dv.breakPointFor !== null) parts.push(t('alert.breakPoint', { name: teamName(data.value.players, dv.breakPointFor, doublesV) }))
  else if (dv.decidingPoint) parts.push(t('alert.decidingPoint'))
  else if (dv.gamePointFor !== null) parts.push(t('alert.gamePoint', { name: teamName(data.value.players, dv.gamePointFor, doublesV) }))
  if (dv.inTiebreak) {
    const n = dv.points[0] + dv.points[1] + 1
    parts.push(dv.tbTarget === 7 ? t('alert.tbPoint', { n }) : t('alert.tbPointN', { target: dv.tbTarget, m: n }))
  } else if (dv.nextGameChangeEnds) {
    parts.push(t('alert.nextChangeEnds'))
  }
  if (paused.value) parts.push(t('alert.paused'))
  const text = parts.join(t('common.sep'))
  if (text) return { text, kind: 'warn' }
  return { text: scoreCallText(dv, data.value.config.noAd, serverName.value, callLabels()), kind: 'info' }
})

function pointsLabel(w: number): string {
  const idx = (w === 1 ? 1 : 0) as 0 | 1
  return d.value.inTiebreak
    ? String(d.value.points[idx])
    : gameLabel(d.value.points, idx, data.value.config.noAd)
}

function setEnd(e: EndType) {
  store.updateLastPoint({ endType: e })
}

// 结束方式与得分方是否相容：ACE / 发球直得需要发球方得分，双误需要接发方得分
function chipAllowed(key: EndType, pt: PointRecord | null): boolean {
  return !!pt && endTypeAllowed(key, pt.winner === pt.server)
}
// 详细模式草稿：这一分如果发球方得分，则不可能双误
const draftServerWon = computed(() => !!draft.value && draft.value.winner === d.value.serverTeam)

function setDraft(patch: Partial<Draft>) {
  if (!draft.value) return
  draft.value = { ...draft.value, ...patch }
}

function draftFirstServeFault() {
  // 发球方得分时二发必然进球（否则就是双误），直接记二发进球
  setDraft({ firstServeIn: false, secondServeIn: draftServerWon.value ? true : null })
}

// 本局回看：只显示「当前这一局」的分数（最多最近 5 分）
const recent = computed(() => {
  const dv = d.value
  const gameNo = dv.games[0] + dv.games[1]
  return data.value.log
    .filter((p) => p.set === dv.setIdx && p.game === gameNo)
    .slice(-5)
    .reverse()
})

const setDetail = computed(() =>
  d.value.setResults
    .map((r) =>
      r.tiebreak && r.tbPoints
        ? `${r.games[0]}-${r.games[1]}(TB${r.tbPoints[0]}-${r.tbPoints[1]})`
        : `${r.games[0]}-${r.games[1]}`
    )
    .join('  ')
)

// 记分牌行数据
interface RowInfo {
  color: { main: string; deep: string }
  avatar: string
  photo?: string
  name: string
  traits: string
  /** 队内每位成员的真实 players 下标（单打 1 人，双打 2 人），供比赛中逐人改名 / 改头像 */
  members: { idx: number; name: string; photo?: string; letter: string }[]
}
const rows = computed<RowInfo[]>(() => {
  const dbl = doubles.value
  const rowInfo = (t: 0 | 1): RowInfo => {
    const base = t === 0 ? 0 : dbl ? 2 : 1
    const p = data.value.players[base]
    const traits = (
      t === 0
        ? [...data.value.players[0].traits, ...(dbl ? data.value.players[1].traits : [])]
        : dbl
          ? [...data.value.players[2].traits, ...data.value.players[3].traits]
          : data.value.players[1].traits
    )
      .filter((v, i, a) => a.indexOf(v) === i)
      .slice(0, 3)
      .map(traitLabel)
    const note = t === 0 ? data.value.players[0].note : dbl ? data.value.players[2].note : data.value.players[1].note
    const idxs = t === 0 ? [0, ...(dbl ? [1] : [])] : dbl ? [2, 3] : [1]
    return {
      color: t === 0 ? c1.value : c2.value,
      avatar: p.name.slice(0, 1),
      photo: p.avatar,
      name: teamName(data.value.players, t, dbl),
      traits: [...traits, ...(note ? [note] : [])].join(' · '),
      members: idxs.map((idx) => ({
        idx,
        name: data.value.players[idx].name,
        photo: data.value.players[idx].avatar,
        letter: data.value.players[idx].name.slice(0, 1),
      })),
    }
  }
  return [rowInfo(0), rowInfo(1)]
})

// ---- 比赛中编辑选手（点名字改名字，点头像拍照 / 换色）----
const editPlayerIdx = ref<number | null>(null)
const editName = ref('')
const nameEditingIdx = ref<number | null>(null)

function startNameEdit(idx: number) {
  nameEditingIdx.value = idx
  editName.value = data.value.players[idx].name
}

function commitNameEdit() {
  const idx = nameEditingIdx.value
  if (idx !== null) {
    store.updatePlayer(idx, { name: editName.value })
  }
  nameEditingIdx.value = null
  editName.value = ''
}

function openPlayerSheet(idx: number) {
  editPlayerIdx.value = idx
}

function closePlayerSheet() {
  editPlayerIdx.value = null
}

// 编辑面板里的拍照 / 相册（头像文件框放在面板内，避免 Teleport 层级问题）
const cameraInputFor = ref<HTMLInputElement | null>(null)
const galleryInputFor = ref<HTMLInputElement | null>(null)
async function onSheetFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || editPlayerIdx.value === null) return
  try {
    store.setPlayerAvatar(editPlayerIdx.value, await fileToAvatar(file))
  } catch {
    /* 读取失败静默忽略 */
  }
}

// 某一分得分方在 players 数组中的下标
function winnerIndex(w: 0 | 1): number {
  return w === 0 ? 0 : doubles.value ? 2 : 1
}
function winnerName(w: 0 | 1): string {
  return data.value.players[winnerIndex(w)].name
}
</script>

<template>
  <div class="scoring">
    <header class="sb-top">
      <span class="sb-mode">{{ modeLabel(data.config.mode) }}</span>
      <span class="sb-meta">{{ formatLabel(data.config) }}</span>
      <span class="sb-clock" :class="{ paused }" :title="t('scoring.clockTitle')">
        {{ paused ? '⏸ ' : '' }}{{ fmtDur(elapsed) }}
      </span>
      <button
        class="sb-undo"
        :disabled="d.matchOver"
        @click="paused ? store.resumeClock() : store.pauseClock()"
      >
        {{ paused ? t('scoring.resume') : t('scoring.pause') }}
      </button>
      <button
        class="sb-undo"
        :disabled="!lastPoint && !data.ended"
        :title="data.ended ? t('more.undoEarly') : t('scoring.undo')"
        @click="store.undo(); sheet = null"
      >
        {{ data.ended ? t('scoring.undoEnd') : t('scoring.undo') }}
      </button>
    </header>

    <div class="scoreboard">
      <div class="sb-cols">
        <span class="sb-col" style="grid-column: 1 / 3"></span>
        <span class="sb-col">{{ t('scoring.colSets') }}</span>
        <span class="sb-col">{{ t('scoring.colGames') }}</span>
        <span class="sb-col">{{ t('scoring.colPoints') }}</span>
      </div>
      <div
        v-for="(row, team) in rows"
        :key="team"
        class="sb-row"
        :class="{
          serving: d.serverTeam === team,
          win: d.matchOver && d.matchWinner === team,
        }"
        :style="{ '--tc': row.color.main }"
      >
        <button
          v-if="row.members.length === 1"
          type="button"
          class="sb-avatar sb-avatar-btn"
          :style="{ background: row.color.main, color: row.color.deep }"
          :disabled="d.matchOver"
          :title="d.matchOver ? '' : t('scoring.editPlayer')"
          @click="openPlayerSheet(row.members[0].idx)"
        >
          <img v-if="row.photo" class="sb-avatar-img" :src="row.photo" alt="" />
          <template v-else>{{ row.avatar }}</template>
        </button>
        <span v-else class="sb-avatar-group">
          <button
            v-for="m in row.members"
            :key="m.idx"
            type="button"
            class="sb-avatar sb-avatar-btn"
            :style="{ background: row.color.main, color: row.color.deep }"
            :disabled="d.matchOver"
            :title="d.matchOver ? '' : t('scoring.editPlayer')"
            @click="openPlayerSheet(m.idx)"
          >
            <img v-if="m.photo" class="sb-avatar-img" :src="m.photo" alt="" />
            <template v-else>{{ m.letter }}</template>
          </button>
        </span>
        <div class="sb-player">
          <div class="sb-name">
            <template v-if="row.members.length === 1">
              <input
                v-if="nameEditingIdx === row.members[0].idx"
                v-model="editName"
                class="sb-name-input"
                type="text"
                maxlength="12"
                @blur="commitNameEdit"
                @keyup.enter="($event.target as HTMLInputElement).blur()"
              />
              <span
                v-else
                class="sb-name-text"
                :class="{ locked: d.matchOver }"
                :title="d.matchOver ? '' : t('scoring.tapName')"
                @click="!d.matchOver && startNameEdit(row.members[0].idx)"
              >{{ row.name }}</span>
            </template>
            <template v-else>
              <template v-for="(m, mi) in row.members" :key="m.idx">
                <input
                  v-if="nameEditingIdx === m.idx"
                  v-model="editName"
                  class="sb-name-input"
                  type="text"
                  maxlength="12"
                  @blur="commitNameEdit"
                  @keyup.enter="($event.target as HTMLInputElement).blur()"
                />
                <span
                  v-else
                  class="sb-name-text"
                  :class="{ locked: d.matchOver }"
                  :title="d.matchOver ? '' : t('scoring.tapName')"
                  @click="!d.matchOver && startNameEdit(m.idx)"
                >{{ m.name }}</span>
                <span v-if="mi === 0" class="sb-name-sep"> / </span>
              </template>
            </template>
            <span v-if="d.serverTeam === team && !d.matchOver" class="sb-serve-tag">{{ t('scoring.serving') }}</span>
          </div>
          <div class="sb-traits">{{ row.traits }}</div>
        </div>
        <span class="sb-val v-sets">{{ setsWon[team] }}</span>
        <span class="sb-val v-games">{{ store.data?.config.tiebreakSets ? '-' : d.games[team] }}</span>
        <span class="sb-val v-points">{{ pointsLabel(team) }}</span>
      </div>
      <div class="sb-foot">
        <span class="sb-call">
          <span class="sb-call-main">{{ scoreCallText(d, data.config.noAd, serverName, callLabels()) }}</span>
          <span class="sb-call-side">
            {{ d.serveSide === 'deuce' ? t('scoring.deuceCourt') : t('scoring.adCourt')
            }}{{ t('scoring.sideNote', { side: serverLeft ? t('scoring.left') : t('scoring.right') }) }}
          </span>
        </span>
        <span v-if="setDetail" class="sb-sets-detail">{{ setDetail }}</span>
      </div>
    </div>

    <div class="scoring-cols">
      <div class="scoring-left">
        <Court :d="d" :players="data.players" :doubles="doubles" />

        <div class="alertbar" :class="alert.kind">
          <span class="alert-dot"></span>
          <span class="alert-text">{{ alert.text }}</span>
          <span v-if="d.matchOver || paused" class="alert-actions">
            <button
              v-if="d.matchOver"
              type="button"
              class="alert-btn"
              @click="store.setPage('stats')"
            >{{ t('scoring.overViewStats') }}</button>
            <button
              v-if="d.matchOver"
              type="button"
              class="alert-btn"
              @click="store.setPage('more')"
            >{{ t('scoring.overNewMatch') }}</button>
            <button
              v-if="paused && !d.matchOver"
              type="button"
              class="alert-btn"
              @click="store.resumeClock()"
            >{{ t('scoring.resumeShort') }}</button>
          </span>
        </div>
      </div>

      <div class="scoring-right">
        <div class="big-buttons">
          <button
            class="big-btn"
            :style="{ background: c1.deep, borderColor: c1.main }"
            :disabled="d.matchOver || paused"
            @click="onBigButton(0)"
          >
            <span class="big-label">{{ t('scoring.pointBtn', { name: teamName(data.players, 0, doubles) }) }}</span>
            <span class="big-sub">{{ store.pureMode ? t('scoring.subPure') : store.uiMode === 'quick' ? t('scoring.subQuick') : t('scoring.subDetailed') }}</span>
          </button>
          <button
            class="big-btn"
            :style="{ background: c2.deep, borderColor: c2.main }"
            :disabled="d.matchOver || paused"
            @click="onBigButton(1)"
          >
            <span class="big-label">{{ t('scoring.pointBtn', { name: teamName(data.players, 1, doubles) }) }}</span>
            <span class="big-sub">{{ store.pureMode ? t('scoring.subPure') : store.uiMode === 'quick' ? t('scoring.subQuick') : t('scoring.subDetailed') }}</span>
          </button>
        </div>

        <div v-if="!store.pureMode" class="chips-rows">
          <div class="chips-title">
            <span class="chips-title-label">{{ t('scoring.tagLast') }}</span>
            <span v-if="lastPoint" class="chips-target">
              {{
                t('scoring.tagTarget', {
                  seq: lastPoint.seq,
                  name: winnerName(lastPoint.winner).split(' / ')[0],
                  endType: endTypeLabel(lastPoint.endType),
                })
              }}
              <template v-if="!lastPoint.firstServeIn"> · {{ t('scoring.firstServeFault') }}</template>
              <template v-if="lastPoint.lets > 0"> · {{ t('scoring.lets', { n: lastPoint.lets }) }}</template>
            </span>
            <span v-else class="chips-target">{{ t('scoring.tagEmpty') }}</span>
          </div>
          <div class="chips-hint">{{ t('scoring.chipsHint') }}</div>
          <div class="chip-row">
            <button
              v-for="c in END_CHIPS.slice(0, 4)"
              :key="c"
              class="chip action"
              :class="{ on: lastPoint?.endType === c }"
              :disabled="!chipAllowed(c, lastPoint)"
              @click="setEnd(c)"
            >
              {{ endChipLabel(c) }}
            </button>
          </div>
          <div class="chip-row cols-2">
            <button
              v-for="c in END_CHIPS.slice(4, 6)"
              :key="c"
              class="chip action"
              :class="{ on: lastPoint?.endType === c }"
              :disabled="!chipAllowed(c, lastPoint)"
              @click="setEnd(c)"
            >
              {{ endChipLabel(c) }}
            </button>
          </div>
          <div class="chip-row">
            <button
              class="chip action"
              :class="{ on: !!lastPoint && !lastPoint.firstServeIn }"
              :disabled="!lastPoint"
              @click="lastPoint && store.updateLastPoint({ firstServeIn: !lastPoint.firstServeIn })"
            >
              {{ !lastPoint || lastPoint.firstServeIn ? t('scoring.firstServeFault') : t('scoring.firstServeIn') }}
            </button>
            <button
              class="chip action"
              :disabled="!lastPoint"
              @click="lastPoint && store.updateLastPoint({ lets: (lastPoint.lets ?? 0) + 1 })"
            >
              {{ t('scoring.letPlus') }}
            </button>
            <button
              class="chip action"
              :disabled="!lastPoint || lastPoint.lets === 0"
              @click="lastPoint && store.updateLastPoint({ lets: Math.max(0, (lastPoint.lets ?? 0) - 1) })"
            >
              {{ t('scoring.letMinus') }}
            </button>
            <button
              class="chip action"
              :disabled="!lastPoint || lastPoint.lets === 0"
              @click="lastPoint && store.updateLastPoint({ lets: 0 })"
            >
              {{ t('history.clearLets') }}
            </button>
          </div>
          <div class="chips-hint">{{ t('scoring.chipsHint2') }}</div>
        </div>

        <div v-if="!store.pureMode" class="recent-strip">
          <span class="recent-label">{{ t('scoring.thisGame') }}</span>
          <span v-if="recent.length === 0" class="recent-empty">{{ t('scoring.noRecord') }}</span>
          <span v-else class="recent-text">
            {{
              recent
                .map((p) =>
                  pointSummary(data.players[winnerIndex(p.winner)].name.split(' / ')[0], p.endType)
                )
                .join(' ← ')
            }}
          </span>
        </div>

        <div v-if="!store.pureMode" class="mini-stats">
          <div class="mini-card">
            <span class="mini-label">{{ t('scoring.miniFirstServe') }}</span>
            <span class="mini-val">{{ pct(stats[0].firstServeIn, stats[0].servePoints) }} / {{ pct(stats[1].firstServeIn, stats[1].servePoints) }}</span>
          </div>
          <div class="mini-card">
            <span class="mini-label">{{ t('scoring.miniAceDf') }}</span>
            <span class="mini-val">{{ stats[0].aces }}/{{ stats[0].doubleFaults }} · {{ stats[1].aces }}/{{ stats[1].doubleFaults }}</span>
          </div>
          <div class="mini-card">
            <span class="mini-label">{{ t('scoring.miniWinErr') }}</span>
            <span class="mini-val">{{ stats[0].winners }}/{{ stats[0].unforcedErrors }} · {{ stats[1].winners }}/{{ stats[1].unforcedErrors }}</span>
          </div>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="sheet === 'supplement' && lastPoint" class="sheet-wrap" @click="closeSheet()">
        <div class="sheet" @click.stop>
          <div class="sheet-title">
            {{ t('supp.title', { seq: lastPoint.seq, name: winnerName(lastPoint.winner) }) }}
          </div>
          <div class="sheet-note">{{ t('supp.note') }}</div>
          <div class="sheet-label">{{ t('supp.howLabel') }}</div>
          <div class="sheet-row">
            <button
              v-for="c in END_CHIPS"
              :key="c"
              class="chip action"
              :class="{ on: lastPoint.endType === c }"
              :disabled="!chipAllowed(c, lastPoint)"
              @click="setEnd(c)"
            >
              {{ c === 'unknown' ? t('chip.clear') : endChipLabel(c) }}
            </button>
          </div>
          <div class="sheet-label">{{ t('supp.serveLabel') }}</div>
          <div class="sheet-row">
            <button
              class="chip action"
              :class="{ on: !lastPoint.firstServeIn }"
              @click="store.updateLastPoint({ firstServeIn: !lastPoint.firstServeIn })"
            >
              {{ lastPoint.firstServeIn ? t('scoring.firstServeFault') : t('scoring.firstServeIn') }}
            </button>
            <button class="chip action" @click="store.updateLastPoint({ lets: lastPoint.lets + 1 })">
              {{ t('supp.letPlus', { n: lastPoint.lets }) }}
            </button>
            <button
              class="chip action"
              :disabled="lastPoint.lets === 0"
              @click="store.updateLastPoint({ lets: Math.max(0, lastPoint.lets - 1) })"
            >
              {{ t('scoring.letMinus') }}
            </button>
            <button
              class="chip action"
              :disabled="lastPoint.lets === 0"
              @click="store.updateLastPoint({ lets: 0 })"
            >
              {{ t('history.clearLets') }}
            </button>
          </div>
          <div class="sheet-label">{{ t('supp.fix') }}</div>
          <div class="sheet-row">
            <button class="chip action danger" @click="store.undo(); closeSheet()">{{ t('supp.undoPoint') }}</button>
          </div>
          <div class="sheet-actions">
            <button class="btn primary small" @click="closeSheet()">{{ t('common.done') }}</button>
          </div>
        </div>
      </div>

      <div v-if="sheet === 'draft' && draft" class="sheet-wrap" @click="closeSheet()">
        <div class="sheet" @click.stop>
          <div class="sheet-title">
            {{ t('draft.title', { name: winnerName(draft.winner) }) }}
          </div>
          <div class="sheet-label">{{ t('draft.serveLabel', { name: serverName }) }}</div>
          <div class="sheet-row">
            <button
              class="chip action"
              :class="{ on: draft.firstServeIn }"
              @click="setDraft({ firstServeIn: true, secondServeIn: null, endType: draft.endType === 'double_fault' ? 'unknown' : draft.endType })"
            >
              {{ t('scoring.firstServeIn') }}
            </button>
            <button
              class="chip action"
              :class="{ on: !draft.firstServeIn }"
              @click="draftFirstServeFault"
            >
              {{ t('scoring.firstServeFault') }}
            </button>
            <button class="chip action" @click="setDraft({ lets: draft.lets + 1 })">
              {{ t('supp.letPlus', { n: draft.lets }) }}
            </button>
            <button
              class="chip action"
              :disabled="draft.lets === 0"
              @click="setDraft({ lets: Math.max(0, draft.lets - 1) })"
            >
              {{ t('scoring.letMinus') }}
            </button>
            <button
              class="chip action"
              :disabled="draft.lets === 0"
              @click="setDraft({ lets: 0 })"
            >
              {{ t('history.clearLets') }}
            </button>
          </div>
          <div v-if="!draft.firstServeIn" class="sheet-row">
            <button
              class="chip action"
              :class="{ on: draft.secondServeIn === true }"
              @click="setDraft({ secondServeIn: true, endType: draft.endType === 'double_fault' ? 'unknown' : draft.endType })"
            >
              {{ t('draft.secondIn') }}
            </button>
            <button
              class="chip action"
              :class="{ on: draft.secondServeIn === false }"
              :disabled="draftServerWon"
              :title="draftServerWon ? t('draft.secondFaultTitle') : ''"
              @click="setDraft({ secondServeIn: false, endType: 'double_fault' })"
            >
              {{ t('draft.secondFault') }}
            </button>
          </div>
          <template v-if="draft.secondServeIn !== false">
            <div class="sheet-label">{{ t('draft.howLabel') }}</div>
            <div class="sheet-row">
              <button
                v-for="c in END_CHIPS.filter((x) => x !== 'double_fault')"
                :key="c"
                class="chip action"
                :class="{ on: draft.endType === c }"
                :disabled="!endTypeAllowed(c, draftServerWon)"
                @click="setDraft({ endType: c })"
              >
                {{ endChipLabel(c) }}
              </button>
            </div>
          </template>
          <div class="sheet-actions">
            <button
              class="btn primary"
              :disabled="!draft.firstServeIn && draft.secondServeIn === null"
              @click="confirmDraft"
            >
              {{ t('draft.confirm') }}
            </button>
            <button class="btn ghost" @click="closeSheet()">{{ t('common.cancel') }}</button>
          </div>
          <div v-if="store.speechOn" class="sheet-note">{{ t('draft.speechNote') }}</div>
        </div>
      </div>

      <div v-if="editPlayerIdx !== null" class="sheet-wrap" @click="closePlayerSheet()">
        <div class="sheet" @click.stop>
          <div class="sheet-title">{{ data.players[editPlayerIdx].name }} · {{ t('scoring.editPlayer') }}</div>

          <div class="sheet-label">{{ t('color.title') }}</div>
          <div class="swatches">
            <button
              v-for="c in PALETTE"
              :key="c.key"
              type="button"
              class="swatch"
              :class="{ on: c.key === data.players[editPlayerIdx].color }"
              :style="{ background: c.main }"
              :title="colorName(c.key)"
              @click="store.updatePlayer(editPlayerIdx!, { color: c.key })"
            ></button>
          </div>

          <div class="sheet-label">{{ t('more.avatarTitle') }}</div>
          <div class="sheet-row">
            <button class="chip action" @click="cameraInputFor?.click()">{{ t('avatar.take') }}</button>
            <button class="chip action" @click="galleryInputFor?.click()">{{ t('avatar.gallery') }}</button>
            <button
              v-if="data.players[editPlayerIdx].avatar"
              class="chip action"
              @click="store.setPlayerAvatar(editPlayerIdx!, undefined)"
            >
              {{ t('avatar.remove') }}
            </button>
          </div>

          <input
            ref="cameraInputFor"
            class="ap-file ap-file-camera"
            type="file"
            accept="image/*"
            capture="user"
            @change="onSheetFile"
          />
          <input ref="galleryInputFor" class="ap-file ap-file-gallery" type="file" accept="image/*" @change="onSheetFile" />

          <div class="sheet-actions">
            <button class="btn primary" @click="closePlayerSheet()">{{ t('common.done') }}</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
