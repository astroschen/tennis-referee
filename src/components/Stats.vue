<script setup lang="ts">
import { computed } from 'vue'
import { useStore, teamName } from '../store'
import { pct } from '../stats'
import { paletteOf } from '../palette'
import { endReasonLabel, formatLabel, modeLabel, t } from '../i18n'

const store = useStore()
const data = computed(() => store.data!)
const d = computed(() => store.derived!)
const stats = computed(() => store.stats!)
const doubles = computed(() => data.value.config.mode === 'doubles')
const c1 = computed(() => paletteOf(data.value.players[0].color))
const c2 = computed(() => paletteOf(data.value.players[doubles.value ? 2 : 1].color))

const s = computed(() => stats.value)
const saveRate = (t: number) =>
  s.value[t].serviceGames ? `${s.value[t].serviceGamesWon}/${s.value[t].serviceGames}` : '—'
const bpRate = (t: number) =>
  s.value[t].breakPointsTotal ? `${s.value[t].breakPointsConverted}/${s.value[t].breakPointsTotal}` : '—'

const num = (n: number) => String(n)

// kind: higher=越高越好，lower=越低越好，count=计数（不给优劣色）
// ratio: 0-1，用于细进度条（仅百分比类指标）
type Metric = {
  label: string
  a: string
  b: string
  kind?: 'higher' | 'lower'
  ratioA?: number | null
  ratioB?: number | null
}
const ratio = (won: number, total: number) => (total > 0 ? won / total : null)
const metrics = computed<Metric[]>(() => [
  { label: t('stats.m.points'), a: num(s.value[0].pointsWon), b: num(s.value[1].pointsWon), kind: 'higher' },
  // 整场总局数（抢七也算一局），不是当前盘局数
  { label: t('stats.m.games'), a: num(s.value[0].gamesWon), b: num(s.value[1].gamesWon), kind: 'higher' },
  {
    label: t('stats.m.sets'),
    a: num(d.value.setResults.filter((r) => r.winner === 0).length),
    b: num(d.value.setResults.filter((r) => r.winner === 1).length),
    kind: 'higher',
  },
  {
    label: t('stats.m.firstIn'),
    a: pct(s.value[0].firstServeIn, s.value[0].servePoints),
    b: pct(s.value[1].firstServeIn, s.value[1].servePoints),
    kind: 'higher',
    ratioA: ratio(s.value[0].firstServeIn, s.value[0].servePoints),
    ratioB: ratio(s.value[1].firstServeIn, s.value[1].servePoints),
  },
  {
    label: t('stats.m.firstWon'),
    a: pct(s.value[0].firstServePtsWon, s.value[0].firstServePtsTotal),
    b: pct(s.value[1].firstServePtsWon, s.value[1].firstServePtsTotal),
    kind: 'higher',
    ratioA: ratio(s.value[0].firstServePtsWon, s.value[0].firstServePtsTotal),
    ratioB: ratio(s.value[1].firstServePtsWon, s.value[1].firstServePtsTotal),
  },
  {
    label: t('stats.m.secondWon'),
    a: pct(s.value[0].secondServePtsWon, s.value[0].secondServePtsTotal),
    b: pct(s.value[1].secondServePtsWon, s.value[1].secondServePtsTotal),
    kind: 'higher',
    ratioA: ratio(s.value[0].secondServePtsWon, s.value[0].secondServePtsTotal),
    ratioB: ratio(s.value[1].secondServePtsWon, s.value[1].secondServePtsTotal),
  },
  { label: t('stats.m.ace'), a: num(s.value[0].aces), b: num(s.value[1].aces), kind: 'higher' },
  { label: t('stats.m.df'), a: num(s.value[0].doubleFaults), b: num(s.value[1].doubleFaults), kind: 'lower' },
  { label: t('stats.m.sw'), a: num(s.value[0].serveWinners), b: num(s.value[1].serveWinners), kind: 'higher' },
  { label: t('stats.m.winners'), a: num(s.value[0].winners), b: num(s.value[1].winners), kind: 'higher' },
  { label: t('stats.m.ue'), a: num(s.value[0].unforcedErrors), b: num(s.value[1].unforcedErrors), kind: 'lower' },
  { label: t('stats.m.fe'), a: num(s.value[0].forcedErrors), b: num(s.value[1].forcedErrors), kind: 'lower' },
  { label: t('stats.m.hold'), a: saveRate(0), b: saveRate(1) },
  { label: t('stats.m.bp'), a: bpRate(0), b: bpRate(1) },
])

// 数值大小比较：百分比按 % 前的数，计数按数值；相等或含 — 则无优势方
function parseVal(v: string): number | null {
  if (v === '—') return null
  return parseFloat(v.replace('%', ''))
}
function leader(m: Metric): 0 | 1 | null {
  const a = parseVal(m.a)
  const b = parseVal(m.b)
  if (a === null || b === null || a === b || m.kind === undefined) return null
  const aBetter = m.kind === 'higher' ? a > b : a < b
  return aBetter ? 0 : 1
}
</script>

<template>
  <div class="stats-page">
    <header class="page-header">
      <h2>{{ t('stats.title') }}</h2>
      <span class="meta">
        {{ modeLabel(data.config.mode) }} · {{ formatLabel(data.config) }} · {{ t('stats.points', { n: data.log.length }) }}
        {{ d.matchOver ? ` · ${t('stats.finished')}` : ` · ${t('stats.inProgress')}` }}
        <template v-if="data.ended">
          · {{ endReasonLabel(data.ended.reason) }}<template v-if="data.ended.note">（{{ data.ended.note }}）</template>
        </template>
      </span>
    </header>

    <div class="stats-teams">
      <span class="stats-team" :style="{ '--dot': c1.main }">
        <span class="stats-dot" aria-hidden="true"></span>{{ teamName(data.players, 0, doubles) }}
      </span>
      <span class="stats-team" :style="{ '--dot': c2.main }">
        <span class="stats-dot" aria-hidden="true"></span>{{ teamName(data.players, 1, doubles) }}
      </span>
    </div>

    <div v-if="d.setResults.length > 0" class="card set-summary">
      <div class="card-title">{{ t('stats.setScores') }}</div>
      <div v-for="(r, i) in d.setResults" :key="i" class="set-row">
        <span>{{ t('stats.setN', { n: i + 1 }) }}</span>
        <span>
          {{ r.games[0] }} - {{ r.games[1] }}
          <template v-if="r.tiebreak && r.tbPoints">{{
            r.tbTarget === undefined || r.tbTarget === 7
              ? t('stats.tb', { a: r.tbPoints[0], b: r.tbPoints[1] })
              : t('stats.tbN', { n: r.tbTarget, a: r.tbPoints[0], b: r.tbPoints[1] })
          }}</template>
        </span>
        <span :style="{ color: r.winner === 0 ? c1.main : c2.main }">
          {{ t('stats.won', { name: teamName(data.players, r.winner as 0 | 1, doubles) }) }}
        </span>
      </div>
    </div>

    <div v-if="store.pureMode" class="card">
      <div class="card-title">{{ t('more.pure') }}</div>
      <p class="hint">{{ t('stats.pureHint') }}</p>
    </div>
    <div v-else-if="data.log.length === 0" class="card stats-empty-card">
      <p class="hint">{{ t('stats.empty') }}</p>
    </div>
    <div v-else class="metrics-grid">
      <div v-for="m in metrics" :key="m.label" class="metric">
        <span class="metric-label">{{ m.label }}</span>
        <div class="metric-vals">
          <span class="v0" :class="{ lead: leader(m) === 0, 'lead-lower': leader(m) === 0 && m.kind === 'lower' }">{{ m.a }}</span>
          <span class="v1" :class="{ lead: leader(m) === 1, 'lead-lower': leader(m) === 1 && m.kind === 'lower' }">{{ m.b }}</span>
        </div>
        <div v-if="m.ratioA != null || m.ratioB != null" class="metric-bars">
          <div class="metric-bar"><div class="metric-bar-fill" :style="{ width: (m.ratioA ?? 0) * 100 + '%', background: c1.main }"></div></div>
          <div class="metric-bar"><div class="metric-bar-fill" :style="{ width: (m.ratioB ?? 0) * 100 + '%', background: c2.main }"></div></div>
        </div>
      </div>
    </div>
  </div>
</template>
