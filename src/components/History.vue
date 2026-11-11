<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../store'
import { derive } from '../engine'
import { paletteOf } from '../palette'
import { END_TYPE_LABELS } from '../types'

const store = useStore()
const data = computed(() => store.data!)
const d = computed(() => derive(data.value.config, data.value.log))
const doubles = computed(() => data.value.config.mode === 'doubles')
const c1 = computed(() => paletteOf(data.value.players[0].color))
const c2 = computed(() => paletteOf(data.value.players[doubles.value ? 2 : 1].color))

const items = computed(() => [...data.value.log].reverse())

function winnerIndex(w: 0 | 1): number {
  return w === 0 ? 0 : doubles.value ? 2 : 1
}
</script>

<template>
  <div class="history-page">
    <header class="page-header">
      <h2>逐分历史</h2>
      <span class="meta">共 {{ data.log.length }} 分 · 从新到旧</span>
    </header>
    <p v-if="items.length === 0" class="hint">暂无记录。</p>
    <div class="history-list">
      <div v-for="p in items" :key="p.seq" class="history-item">
        <span class="hi-seq">#{{ p.seq }}</span>
        <span class="hi-game">第{{ p.set + 1 }}盘 第{{ p.game + 1 }}局</span>
        <span class="hi-main" :style="{ color: p.winner === 0 ? c1.main : c2.main }">
          {{ data.players[winnerIndex(p.winner)].name.split(' / ')[0] }} · {{ END_TYPE_LABELS[p.endType] }}
        </span>
        <span class="hi-sub">
          {{ data.players[p.serverPlayer]?.name ?? '—' }}发球
          <template v-if="!p.firstServeIn"> · 一发失误</template>
          <template v-if="p.lets > 0"> · 擦网×{{ p.lets }}</template>
        </span>
      </div>
    </div>
    <div v-if="d.matchOver" class="hint" style="margin-top: 12px">
      比赛已结束，{{ d.matchWinner === 0 ? data.players[0].name : data.players[winnerIndex(1)].name }} 方获胜。
    </div>
  </div>
</template>
