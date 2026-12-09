<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStore, teamName } from '../store'
import { scoreProgression } from '../engine'
import { paletteOf } from '../palette'
import { END_TYPE_LABELS, endTypeAllowed, type EndType } from '../types'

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
const doubles = computed(() => data.value.config.mode === 'doubles')
const c1 = computed(() => paletteOf(data.value.players[0].color))
const c2 = computed(() => paletteOf(data.value.players[doubles.value ? 2 : 1].color))

// snapshots[i] = 第 i+1 分结束后的比分（盘 / 局 / 分）
const snapshots = computed(() =>
  scoreProgression(data.value.config, data.value.log, data.value.ended)
)

// 从新到旧
const items = computed(() =>
  data.value.log
    .map((p, i) => ({ p, snap: snapshots.value[i] }))
    .reverse()
)

const editingSeq = ref<number | null>(null)
const editing = computed(() => data.value.log.find((p) => p.seq === editingSeq.value) ?? null)

function scoreText(snap: (typeof items.value)[number]['snap'] | undefined): string {
  if (!snap) return ''
  const sets = `${snap.sets[0]}-${snap.sets[1]}`
  const games = `${snap.games[0]}-${snap.games[1]}`
  if (!snap.points) return `盘 ${sets} · 局 ${games} · 本局结束`
  const pts = `${snap.points[0]}-${snap.points[1]}`
  return snap.inTiebreak
    ? `盘 ${sets} · 局 ${games} · 抢七 ${pts}`
    : `盘 ${sets} · 局 ${games} · 分 ${pts}`
}

function winnerName(w: 0 | 1): string {
  return teamName(data.value.players, w, doubles.value)
}
</script>

<template>
  <div class="history-page">
    <header class="page-header">
      <h2>逐分历史</h2>
      <span class="meta">共 {{ data.log.length }} 分 · 从新到旧 · 点任意一条可修改标记</span>
    </header>
    <p v-if="items.length === 0" class="hint">暂无记录。</p>
    <div class="history-list">
      <button v-for="{ p, snap } in items" :key="p.seq" class="history-item" @click="editingSeq = p.seq">
        <span class="hi-seq">#{{ p.seq }}</span>
        <span class="hi-game">第{{ p.set + 1 }}盘 第{{ p.game + 1 }}局</span>
        <span class="hi-main" :style="{ color: p.winner === 0 ? c1.main : c2.main }">
          {{ winnerName(p.winner) }} · {{ END_TYPE_LABELS[p.endType] }}
        </span>
        <span class="hi-sub">
          {{ data.players[p.serverPlayer]?.name ?? '—' }}发球
          <template v-if="!p.firstServeIn"> · 一发失误</template>
          <template v-if="p.lets > 0"> · 擦网×{{ p.lets }}</template>
        </span>
        <span class="hi-score">{{ scoreText(snap) }}</span>
      </button>
    </div>
    <div v-if="d.matchOver" class="hint" style="margin-top: 12px">
      比赛已结束，{{ winnerName(d.matchWinner as 0 | 1) }} 获胜。
    </div>

    <Teleport to="body">
      <div v-if="editing" class="sheet-wrap" @click="editingSeq = null">
        <div class="sheet" @click.stop>
          <div class="sheet-title">
            修改第 {{ editing.seq }} 分 · {{ winnerName(editing.winner) }} 得分
          </div>
          <div class="sheet-note">
            只能改这一分的标记（结束方式 / 发球事件），得分方和顺序不能改；改错了请到「更多」撤销或清空。
          </div>
          <div class="sheet-label">得分方式（以得分方视角）</div>
          <div class="sheet-row">
            <button
              v-for="c in END_CHIPS"
              :key="c.key"
              class="chip action"
              :class="{ on: editing.endType === c.key }"
              :disabled="!endTypeAllowed(c.key, editing.winner === editing.server)"
              @click="store.updatePoint(editing.seq, { endType: c.key })"
            >
              {{ c.key === 'unknown' ? '清除标记' : c.label }}
            </button>
          </div>
          <div class="sheet-label">发球事件</div>
          <div class="sheet-row">
            <button
              class="chip action"
              :class="{ on: !editing.firstServeIn }"
              @click="store.updatePoint(editing.seq, { firstServeIn: !editing.firstServeIn })"
            >
              一发{{ editing.firstServeIn ? '失误' : '进球' }}
            </button>
            <button
              class="chip action"
              @click="store.updatePoint(editing.seq, { lets: editing.lets + 1 })"
            >
              擦网重发 +1（当前 {{ editing.lets }}）
            </button>
            <button
              class="chip action"
              :disabled="editing.lets === 0"
              @click="store.updatePoint(editing.seq, { lets: 0 })"
            >
              擦网清零
            </button>
          </div>
          <div class="sheet-actions">
            <button class="btn primary small" @click="editingSeq = null">完成</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
