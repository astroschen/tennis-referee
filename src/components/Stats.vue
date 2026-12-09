<script setup lang="ts">
import { computed } from 'vue'
import { useStore, teamName } from '../store'
import { pct } from '../stats'
import { paletteOf } from '../palette'
import { END_REASON_LABELS } from '../types'

const store = useStore()
const data = computed(() => store.data!)
const d = computed(() => store.derived!)
const stats = computed(() => store.stats!)
const doubles = computed(() => data.value.config.mode === 'doubles')
const c1 = computed(() => paletteOf(data.value.players[0].color))
const c2 = computed(() => paletteOf(data.value.players[doubles.value ? 2 : 1].color))
const bestOf = computed(() => data.value.config.setsToWin * 2 - 1)

const s = computed(() => stats.value)
const saveRate = (t: number) =>
  s.value[t].serviceGames ? `${s.value[t].serviceGamesWon}/${s.value[t].serviceGames}` : '—'
const bpRate = (t: number) =>
  s.value[t].breakPointsTotal ? `${s.value[t].breakPointsConverted}/${s.value[t].breakPointsTotal}` : '—'

const num = (n: number) => String(n)

const metrics = computed(() => [
  { label: '总得分', a: num(s.value[0].pointsWon), b: num(s.value[1].pointsWon) },
  // 整场总局数（抢七也算一局），不是当前盘局数
  { label: '局数', a: num(s.value[0].gamesWon), b: num(s.value[1].gamesWon) },
  {
    label: '盘数',
    a: num(d.value.setResults.filter((r) => r.winner === 0).length),
    b: num(d.value.setResults.filter((r) => r.winner === 1).length),
  },
  {
    label: '一发成功率',
    a: pct(s.value[0].firstServeIn, s.value[0].servePoints),
    b: pct(s.value[1].firstServeIn, s.value[1].servePoints),
  },
  {
    label: '一发得分率',
    a: pct(s.value[0].firstServePtsWon, s.value[0].firstServePtsTotal),
    b: pct(s.value[1].firstServePtsWon, s.value[1].firstServePtsTotal),
  },
  {
    label: '二发得分率',
    a: pct(s.value[0].secondServePtsWon, s.value[0].secondServePtsTotal),
    b: pct(s.value[1].secondServePtsWon, s.value[1].secondServePtsTotal),
  },
  { label: 'ACE', a: num(s.value[0].aces), b: num(s.value[1].aces) },
  { label: '双误', a: num(s.value[0].doubleFaults), b: num(s.value[1].doubleFaults) },
  { label: '发球直得', a: num(s.value[0].serveWinners), b: num(s.value[1].serveWinners) },
  { label: '制胜分', a: num(s.value[0].winners), b: num(s.value[1].winners) },
  { label: '非受迫失误', a: num(s.value[0].unforcedErrors), b: num(s.value[1].unforcedErrors) },
  { label: '受迫失误', a: num(s.value[0].forcedErrors), b: num(s.value[1].forcedErrors) },
  { label: '发球局保发', a: saveRate(0), b: saveRate(1) },
  { label: '破发点转化', a: bpRate(0), b: bpRate(1) },
])
</script>

<template>
  <div class="stats-page">
    <header class="page-header">
      <h2>整场统计</h2>
      <span class="meta">
        {{ doubles ? '双打' : '单打' }} · {{ bestOf }} 盘 {{ data.config.setsToWin }} 胜 · 共 {{ data.log.length }} 分
        {{ d.matchOver ? ' · 已结束' : ' · 进行中' }}
        <template v-if="data.ended">
          · {{ END_REASON_LABELS[data.ended.reason] }}<template v-if="data.ended.note">（{{ data.ended.note }}）</template>
        </template>
      </span>
    </header>

    <div class="stats-teams">
      <span class="stats-team" :style="{ color: c1.main, borderColor: c1.main }">
        {{ teamName(data.players, 0, doubles) }}
      </span>
      <span class="stats-team" :style="{ color: c2.main, borderColor: c2.main }">
        {{ teamName(data.players, 1, doubles) }}
      </span>
    </div>

    <div v-if="d.setResults.length > 0" class="card set-summary">
      <div class="card-title">各盘比分</div>
      <div v-for="(r, i) in d.setResults" :key="i" class="set-row">
        <span>第 {{ i + 1 }} 盘</span>
        <span>
          {{ r.games[0] }} - {{ r.games[1] }}
          <template v-if="r.tiebreak && r.tbPoints">（抢七 {{ r.tbPoints[0] }}-{{ r.tbPoints[1] }}）</template>
        </span>
        <span :style="{ color: r.winner === 0 ? c1.main : c2.main }">
          {{ teamName(data.players, r.winner as 0 | 1, doubles) }} 胜
        </span>
      </div>
    </div>

    <div class="metrics-grid">
      <div v-for="m in metrics" :key="m.label" class="metric">
        <span class="metric-label">{{ m.label }}</span>
        <div class="metric-vals">
          <span class="v0">{{ m.a }}</span>
          <span class="v1">{{ m.b }}</span>
        </div>
      </div>
    </div>

    <p v-if="data.log.length === 0" class="hint">还没有记录任何一分，先去记分页开始吧。</p>
  </div>
</template>
