<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useStore, teamName } from '../store'
import { gameLabel, scoreCallText } from '../engine'
import { pct } from '../stats'
import { paletteOf } from '../palette'
import {
  END_REASON_LABELS,
  END_TYPE_LABELS,
  endTypeAllowed,
  sanitizeEndType,
  type EndType,
  type PointRecord,
} from '../types'
import Court from './Court.vue'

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

const END_CHIPS: { key: EndType; label: string }[] = [
  { key: 'ace', label: 'ACE' },
  { key: 'double_fault', label: '双误' },
  { key: 'serve_winner', label: '发球直得' },
  { key: 'winner', label: '制胜分' },
  { key: 'unforced_error', label: '对手非受迫' },
  { key: 'forced_error', label: '对手受迫' },
  { key: 'unknown', label: '未标记' },
]

const store = useStore()
const data = computed(() => store.data!)
const d = computed(() => store.derived!)
const stats = computed(() => store.stats!)
const doubles = computed(() => data.value.config.mode === 'doubles')
const c1 = computed(() => paletteOf(data.value.players[0].color))
const c2 = computed(() => paletteOf(data.value.players[doubles.value ? 2 : 1].color))
const serverName = computed(() => data.value.players[d.value.serverPlayerIdx]?.name ?? '选手')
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
})

// 比赛用时：结束 / 暂停时停止累加，已暂停的时间不计入
const elapsed = computed(() => {
  const dv = data.value
  const end = dv.finishedAt ?? dv.pausedAt ?? now.value
  return end - dv.startedAt - (dv.pausedTotal ?? 0)
})
const paused = computed(() => data.value.pausedAt !== undefined)

function onBigButton(w: 0 | 1) {
  if (d.value.matchOver) return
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
const bestOf = computed(() => data.value.config.setsToWin * 2 - 1)
// 发球员在示意图中的左右（以裁判椅为参照的左区/右区）
const serverLeft = computed(() => (d.value.serverTeam === 0 ? d.value.team0Left : !d.value.team0Left))

// 提示条内容
const alert = computed<{ text: string; kind: 'warn' | 'info' | 'ok' }>(() => {
  const dv = d.value
  const doublesV = doubles.value
  if (dv.matchOver && dv.matchWinner !== null) {
    const end = data.value.ended
    const how = end ? `（${END_REASON_LABELS[end.reason]}${end.note ? '：' + end.note : ''}）` : ''
    return {
      text: `比赛结束 · ${teamName(data.value.players, dv.matchWinner, doublesV)} 获胜${how}`,
      kind: 'ok',
    }
  }
  if (dv.changeEndsPending) {
    return {
      text: '请换边（场地图站位已交换）' + (dv.inTiebreak ? '（抢七每 6 分换边）' : ''),
      kind: 'warn',
    }
  }
  const parts: string[] = []
  if (dv.matchPointFor !== null) parts.push(`赛点 · ${teamName(data.value.players, dv.matchPointFor, doublesV)}`)
  else if (dv.setPointFor !== null) parts.push(`盘点 · ${teamName(data.value.players, dv.setPointFor, doublesV)}`)
  else if (dv.breakPointFor !== null) parts.push(`破发点 · ${teamName(data.value.players, dv.breakPointFor, doublesV)}`)
  else if (dv.decidingPoint) parts.push('决胜分（平分决胜一分）')
  else if (dv.gamePointFor !== null) parts.push(`局点 · ${teamName(data.value.players, dv.gamePointFor, doublesV)}`)
  if (dv.inTiebreak) {
    const n = dv.points[0] + dv.points[1] + 1
    parts.push(`抢七第 ${n} 分`)
  } else if (dv.nextGameChangeEnds) {
    parts.push('下一局结束后换边')
  }
  if (paused.value) parts.push('计时已暂停')
  const text = parts.join(' ｜ ')
  if (text) return { text, kind: 'warn' }
  return { text: scoreCallText(dv, data.value.config.noAd, serverName.value), kind: 'info' }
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
    const note = t === 0 ? data.value.players[0].note : dbl ? data.value.players[2].note : data.value.players[1].note
    return {
      color: t === 0 ? c1.value : c2.value,
      avatar: p.name.slice(0, 1),
      photo: p.avatar,
      name: teamName(data.value.players, t, dbl),
      traits: [...traits, ...(note ? [note] : [])].join(' · '),
    }
  }
  return [rowInfo(0), rowInfo(1)]
})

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
      <span class="sb-mode">{{ doubles ? '双打' : '单打' }}</span>
      <span class="sb-meta">
        {{ bestOf }} 盘 {{ data.config.setsToWin }} 胜 · {{ data.config.noAd ? '无占先' : '占先制' }}
      </span>
      <span class="sb-clock" :class="{ paused }" title="比赛用时（暂停时间不计入）">
        {{ paused ? '⏸ ' : '' }}{{ fmtDur(elapsed) }}
      </span>
      <button
        class="sb-undo"
        :disabled="d.matchOver"
        @click="paused ? store.resumeClock() : store.pauseClock()"
      >
        {{ paused ? '继续计时' : '暂停计时' }}
      </button>
      <button
        class="sb-undo"
        :disabled="!lastPoint && !data.ended"
        @click="store.undo(); sheet = null"
      >
        撤销一分
      </button>
    </header>

    <div class="scoreboard">
      <div class="sb-cols">
        <span class="sb-col" style="grid-column: 1 / 3"></span>
        <span class="sb-col">盘</span>
        <span class="sb-col">局</span>
        <span class="sb-col">分</span>
      </div>
      <div
        v-for="(row, t) in rows"
        :key="t"
        class="sb-row"
        :class="{
          serving: d.serverTeam === t,
          win: d.matchOver && d.matchWinner === t,
        }"
        :style="{ '--tc': row.color.main }"
      >
        <span class="sb-avatar" :style="{ background: row.color.main, color: row.color.deep }">
          <img v-if="row.photo" class="sb-avatar-img" :src="row.photo" alt="" />
          <template v-else>{{ row.avatar }}</template>
        </span>
        <div class="sb-player">
          <div class="sb-name">
            {{ row.name }}
            <span v-if="d.serverTeam === t && !d.matchOver" class="sb-serve-tag">发球</span>
          </div>
          <div class="sb-traits">{{ row.traits }}</div>
        </div>
        <span class="sb-val v-sets">{{ setsWon[t] }}</span>
        <span class="sb-val v-games">{{ d.games[t] }}</span>
        <span class="sb-val v-points">{{ pointsLabel(t) }}</span>
      </div>
      <div class="sb-foot">
        <span class="sb-call">
          {{ scoreCallText(d, data.config.noAd, serverName) }} ·
          {{ d.serveSide === 'deuce' ? '平分区' : '占先区' }}（{{ serverLeft ? '左区' : '右区' }}，以裁判椅为参照）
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
            <span class="big-label">{{ teamName(data.players, 0, doubles) }} 得分</span>
            <span class="big-sub">{{ store.uiMode === 'quick' ? '点击后可补细分标记' : '点击后选择该分细节' }}</span>
          </button>
          <button
            class="big-btn"
            :style="{ background: c2.deep, borderColor: c2.main }"
            :disabled="d.matchOver || paused"
            @click="onBigButton(1)"
          >
            <span class="big-label">{{ teamName(data.players, 1, doubles) }} 得分</span>
            <span class="big-sub">{{ store.uiMode === 'quick' ? '点击后可补细分标记' : '点击后选择该分细节' }}</span>
          </button>
        </div>

        <div class="chips-rows">
          <div class="chips-title">
            <span class="chips-title-label">标记上一分</span>
            <span v-if="lastPoint" class="chips-target">
              第 {{ lastPoint.seq }} 分 · {{ winnerName(lastPoint.winner).split(' / ')[0] }} 得分 · 当前：{{
                END_TYPE_LABELS[lastPoint.endType]
              }}
              <template v-if="!lastPoint.firstServeIn"> · 一发失误</template>
              <template v-if="lastPoint.lets > 0"> · 擦网×{{ lastPoint.lets }}</template>
            </span>
            <span v-else class="chips-target">暂无得分记录，先点上方大按钮记分</span>
          </div>
          <div class="chips-hint">得分方式（以得分方视角标记这一分如何结束）</div>
          <div class="chip-row">
            <button
              v-for="c in END_CHIPS.slice(0, 4)"
              :key="c.key"
              class="chip action"
              :class="{ on: lastPoint?.endType === c.key }"
              :disabled="!chipAllowed(c.key, lastPoint)"
              @click="setEnd(c.key)"
            >
              {{ c.label }}
            </button>
          </div>
          <div class="chip-row">
            <button
              v-for="c in END_CHIPS.slice(4, 6)"
              :key="c.key"
              class="chip action"
              :class="{ on: lastPoint?.endType === c.key }"
              :disabled="!chipAllowed(c.key, lastPoint)"
              @click="setEnd(c.key)"
            >
              {{ c.label }}
            </button>
            <button
              class="chip action"
              :disabled="!lastPoint || lastPoint.firstServeIn === false"
              @click="store.updateLastPoint({ firstServeIn: false })"
            >
              一发失误
            </button>
            <button
              class="chip action"
              :disabled="!lastPoint"
              @click="store.updateLastPoint({ lets: (lastPoint?.lets ?? 0) + 1 })"
            >
              擦网 +1
            </button>
          </div>
          <div class="chips-hint">下面两项是发球事件，同样记录到上一分</div>
        </div>

        <div class="recent-strip">
          <span class="recent-label">本局</span>
          <span v-if="recent.length === 0" class="recent-empty">暂无记录</span>
          <span v-else class="recent-text">
            {{
              recent
                .map(
                  (p) =>
                    `${data.players[winnerIndex(p.winner)].name.split(' / ')[0]}${
                      END_TYPE_LABELS[p.endType] === '未标记' ? '得分' : END_TYPE_LABELS[p.endType]
                    }`
                )
                .join(' ← ')
            }}
          </span>
        </div>

        <div class="mini-stats">
          <div class="mini-card">
            <span class="mini-label">一发成功率</span>
            <span class="mini-val">{{ pct(stats[0].firstServeIn, stats[0].servePoints) }} / {{ pct(stats[1].firstServeIn, stats[1].servePoints) }}</span>
          </div>
          <div class="mini-card">
            <span class="mini-label">ACE / 双误</span>
            <span class="mini-val">{{ stats[0].aces }}/{{ stats[0].doubleFaults }} · {{ stats[1].aces }}/{{ stats[1].doubleFaults }}</span>
          </div>
          <div class="mini-card">
            <span class="mini-label">制胜 / 失误</span>
            <span class="mini-val">{{ stats[0].winners }}/{{ stats[0].unforcedErrors }} · {{ stats[1].winners }}/{{ stats[1].unforcedErrors }}</span>
          </div>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="sheet === 'supplement' && lastPoint" class="sheet-wrap" @click="closeSheet()">
        <div class="sheet" @click.stop>
          <div class="sheet-title">
            补充标记 · 第 {{ lastPoint.seq }} 分（{{ winnerName(lastPoint.winner) }} 得分）
          </div>
          <div class="sheet-note">所有标记都作用于刚才这一分，以得分方视角记录，选完点「完成」收起。</div>
          <div class="sheet-label">得分方式（这一分如何结束）</div>
          <div class="sheet-row">
            <button
              v-for="c in END_CHIPS"
              :key="c.key"
              class="chip action"
              :class="{ on: lastPoint.endType === c.key }"
              :disabled="!chipAllowed(c.key, lastPoint)"
              @click="setEnd(c.key)"
            >
              {{ c.key === 'unknown' ? '清除标记' : c.label }}
            </button>
          </div>
          <div class="sheet-label">发球事件（这一分的发球过程）</div>
          <div class="sheet-row">
            <button
              class="chip action"
              :class="{ on: !lastPoint.firstServeIn }"
              @click="store.updateLastPoint({ firstServeIn: !lastPoint.firstServeIn })"
            >
              一发{{ lastPoint.firstServeIn ? '失误' : '进球' }}
            </button>
            <button class="chip action" @click="store.updateLastPoint({ lets: lastPoint.lets + 1 })">
              擦网重发 +1（当前 {{ lastPoint.lets }}）
            </button>
          </div>
          <div class="sheet-label">纠正</div>
          <div class="sheet-row">
            <button class="chip action danger" @click="store.undo(); closeSheet()">撤销本分</button>
          </div>
          <div class="sheet-actions">
            <button class="btn primary small" @click="closeSheet()">完成</button>
          </div>
        </div>
      </div>

      <div v-if="sheet === 'draft' && draft" class="sheet-wrap" @click="closeSheet()">
        <div class="sheet" @click.stop>
          <div class="sheet-title">
            记一分 · {{ winnerName(draft.winner) }}得分
          </div>
          <div class="sheet-label">发球（{{ serverName }}发球）</div>
          <div class="sheet-row">
            <button
              class="chip action"
              :class="{ on: draft.firstServeIn }"
              @click="setDraft({ firstServeIn: true, secondServeIn: null, endType: draft.endType === 'double_fault' ? 'unknown' : draft.endType })"
            >
              一发进球
            </button>
            <button
              class="chip action"
              :class="{ on: !draft.firstServeIn }"
              @click="draftFirstServeFault"
            >
              一发失误
            </button>
            <button class="chip action" @click="setDraft({ lets: draft.lets + 1 })">
              擦网重发 +1（{{ draft.lets }}）
            </button>
          </div>
          <div v-if="!draft.firstServeIn" class="sheet-row">
            <button
              class="chip action"
              :class="{ on: draft.secondServeIn === true }"
              @click="setDraft({ secondServeIn: true, endType: draft.endType === 'double_fault' ? 'unknown' : draft.endType })"
            >
              二发进球
            </button>
            <button
              class="chip action"
              :class="{ on: draft.secondServeIn === false }"
              :disabled="draftServerWon"
              :title="draftServerWon ? '发球方得分，不可能是双误' : ''"
              @click="setDraft({ secondServeIn: false, endType: 'double_fault' })"
            >
              二发失误（双误）
            </button>
          </div>
          <template v-if="draft.secondServeIn !== false">
            <div class="sheet-label">该分结束方式</div>
            <div class="sheet-row">
              <button
                v-for="c in END_CHIPS.filter((x) => x.key !== 'double_fault')"
                :key="c.key"
                class="chip action"
                :class="{ on: draft.endType === c.key }"
                :disabled="!endTypeAllowed(c.key, draftServerWon)"
                @click="setDraft({ endType: c.key })"
              >
                {{ c.label }}
              </button>
            </div>
          </template>
          <div class="sheet-actions">
            <button
              class="btn primary"
              :disabled="!draft.firstServeIn && draft.secondServeIn === null"
              @click="confirmDraft"
            >
              确认记录
            </button>
            <button class="btn ghost" @click="closeSheet()">取消</button>
          </div>
          <div v-if="store.speechOn" class="sheet-note">记录后自动语音报分</div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
