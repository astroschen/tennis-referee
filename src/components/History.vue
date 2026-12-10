<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStore, teamName } from '../store'
import { scoreProgression } from '../engine'
import { paletteOf } from '../palette'
import { endTypeAllowed, type EndType } from '../types'
import { endChipLabel, endTypeLabel, t } from '../i18n'

// 结束方式标记按钮（文字按语言取自 i18n）
const END_CHIPS: EndType[] = ['ace', 'double_fault', 'serve_winner', 'winner', 'unforced_error', 'forced_error', 'unknown']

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
  if (!snap.points) return t('history.scoreGameOver', { sets, games })
  const pts = `${snap.points[0]}-${snap.points[1]}`
  return snap.inTiebreak
    ? t('history.scoreTb', { sets, games, pts })
    : t('history.scorePts', { sets, games, pts })
}

function winnerName(w: 0 | 1): string {
  return teamName(data.value.players, w, doubles.value)
}
</script>

<template>
  <div class="history-page">
    <header class="page-header">
      <h2>{{ t('history.title') }}</h2>
      <span class="meta">{{ t('history.meta', { n: data.log.length }) }}</span>
    </header>
    <p v-if="items.length === 0" class="hint">{{ t('history.empty') }}</p>
    <div class="history-list">
      <button v-for="{ p, snap } in items" :key="p.seq" class="history-item" @click="editingSeq = p.seq">
        <span class="hi-seq">#{{ p.seq }}</span>
        <span class="hi-game">{{ t('history.setGame', { set: p.set + 1, game: p.game + 1 }) }}</span>
        <span class="hi-main" :style="{ color: p.winner === 0 ? c1.main : c2.main }">
          {{ winnerName(p.winner) }} · {{ endTypeLabel(p.endType) }}
        </span>
        <span class="hi-sub">
          {{ t('history.serving', { name: data.players[p.serverPlayer]?.name ?? '—' }) }}
          <template v-if="!p.firstServeIn"> · {{ t('scoring.firstServeFault') }}</template>
          <template v-if="p.lets > 0"> · {{ t('scoring.lets', { n: p.lets }) }}</template>
        </span>
        <span class="hi-score">{{ scoreText(snap) }}</span>
      </button>
    </div>
    <div v-if="d.matchOver" class="hint" style="margin-top: 12px">
      {{ t('history.matchOver', { name: winnerName(d.matchWinner as 0 | 1) }) }}
    </div>

    <Teleport to="body">
      <div v-if="editing" class="sheet-wrap" @click="editingSeq = null">
        <div class="sheet" @click.stop>
          <div class="sheet-title">
            {{ t('history.editTitle', { seq: editing.seq, name: winnerName(editing.winner) }) }}
          </div>
          <div class="sheet-note">{{ t('history.editNote') }}</div>
          <div class="sheet-label">{{ t('history.howLabel') }}</div>
          <div class="sheet-row">
            <button
              v-for="c in END_CHIPS"
              :key="c"
              class="chip action"
              :class="{ on: editing.endType === c }"
              :disabled="!endTypeAllowed(c, editing.winner === editing.server)"
              @click="store.updatePoint(editing.seq, { endType: c })"
            >
              {{ c === 'unknown' ? t('chip.clear') : endChipLabel(c) }}
            </button>
          </div>
          <div class="sheet-label">{{ t('history.serveLabel') }}</div>
          <div class="sheet-row">
            <button
              class="chip action"
              :class="{ on: !editing.firstServeIn }"
              @click="store.updatePoint(editing.seq, { firstServeIn: !editing.firstServeIn })"
            >
              {{ editing.firstServeIn ? t('scoring.firstServeFault') : t('scoring.firstServeIn') }}
            </button>
            <button
              class="chip action"
              @click="store.updatePoint(editing.seq, { lets: editing.lets + 1 })"
            >
              {{ t('supp.letPlus', { n: editing.lets }) }}
            </button>
            <button
              class="chip action"
              :disabled="editing.lets === 0"
              @click="store.updatePoint(editing.seq, { lets: 0 })"
            >
              {{ t('history.clearLets') }}
            </button>
          </div>
          <div class="sheet-actions">
            <button class="btn primary small" @click="editingSeq = null">{{ t('common.done') }}</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
