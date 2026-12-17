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

// 按局分组（组间也从新到旧），组名做粘性标题，长比赛可快速定位
interface GameGroup {
  key: string
  set: number
  game: number
  entries: { p: (typeof data.value.log)[number]; snap: Snap | undefined }[]
}
const groups = computed<GameGroup[]>(() => {
  const out: GameGroup[] = []
  const byKey = new Map<string, GameGroup>()
  for (const e of items.value) {
    const key = `${e.p.set}-${e.p.game}`
    let g = byKey.get(key)
    if (!g) {
      g = { key, set: e.p.set + 1, game: e.p.game + 1, entries: [] }
      byKey.set(key, g)
      out.push(g)
    }
    g.entries.push(e)
  }
  return out
})

const editingSeq = ref<number | null>(null)
const editing = computed(() => data.value.log.find((p) => p.seq === editingSeq.value) ?? null)

function winnerName(w: 0 | 1): string {
  return teamName(data.value.players, w, doubles.value)
}

/** 比分左右两栏固定为 A 方 / B 方，与记分牌、统计页一致 */
function sideName(team: 0 | 1): string {
  return teamName(data.value.players, team, doubles.value)
}

type Snap = NonNullable<(typeof items.value)[number]['snap']>

function pointsLabel(snap: Snap): string {
  return snap.points ? snap.points[0] : '·'
}

function pointsLabel2(snap: Snap): string {
  return snap.points ? snap.points[1] : '·'
}

/** 局内比分（30:15）是否值得放大展示：局刚结束的“·”不放大 */
function hasPointScore(snap: Snap | undefined): boolean {
  return !!snap?.points
}
</script>

<template>
  <div class="history-page">
    <header class="page-header">
      <h2>{{ t('history.title') }}</h2>
      <span class="meta">{{ t('history.meta', { n: data.log.length }) }}</span>
    </header>
    <p v-if="items.length === 0" class="hint">{{ t('history.empty') }}</p>
    <p v-else-if="store.pureMode" class="hint">{{ t('history.pureHint') }}</p>
    <div v-if="items.length > 0" class="hi-legend">
      <span class="hi-legend-side" :style="{ color: c1.main }">
        <span class="hi-dot" :style="{ background: c1.main }"></span>{{ sideName(0) }}
        <i class="hi-legend-pos">{{ t('history.posLeft') }}</i>
      </span>
      <span class="hi-legend-side" :style="{ color: c2.main }">
        <span class="hi-dot" :style="{ background: c2.main }"></span>{{ sideName(1) }}
        <i class="hi-legend-pos">{{ t('history.posRight') }}</i>
      </span>
    </div>
    <div class="history-list">
      <template v-for="g in groups" :key="g.key">
        <div class="hi-group-title">{{ t('history.gameHeading', { set: g.set, game: g.game }) }}</div>
        <component
          v-for="{ p, snap } in g.entries"
          :key="p.seq"
          :is="store.pureMode ? 'div' : 'button'"
          class="history-item"
          :class="{ 'winner-0': p.winner === 0, 'winner-1': p.winner === 1, plain: store.pureMode }"
          :style="{ '--hc': p.winner === 0 ? c1.main : c2.main }"
          @click="store.pureMode ? null : (editingSeq = p.seq)"
        >
        <span class="hi-top">
          <span class="hi-seq">#{{ p.seq }}</span>
          <span class="hi-game">{{ t('history.setGame', { set: p.set + 1, game: p.game + 1 }) }}</span>
          <span class="hi-serve">
            {{ t('history.serving', { name: data.players[p.serverPlayer]?.name ?? '—' }) }}
            <template v-if="!store.pureMode && !p.firstServeIn"> · {{ t('scoring.firstServeFault') }}</template>
            <template v-if="!store.pureMode && p.lets > 0"> · {{ t('scoring.lets', { n: p.lets }) }}</template>
          </span>
        </span>
        <span class="hi-main">
          <span class="hi-dot" :style="{ background: p.winner === 0 ? c1.main : c2.main }"></span>
          <span class="hi-winner" :style="{ color: p.winner === 0 ? c1.main : c2.main }">
            {{ winnerName(p.winner) }}
          </span>
          <span v-if="!store.pureMode" class="hi-how" :class="{ untagged: p.endType === 'unknown' }">
            {{ endTypeLabel(p.endType) }}
          </span>
          <span v-if="hasPointScore(snap)" class="hi-score" :class="{ tb: snap?.inTiebreak }">
            <span class="hi-p0" :style="{ color: c1.main }">{{ pointsLabel(snap!) }}</span>
            <span class="hi-cc">:</span>
            <span class="hi-p1" :style="{ color: c2.main }">{{ pointsLabel2(snap!) }}</span>
          </span>
          <span v-else class="hi-over">{{ t('history.gameOver') }}</span>
        </span>
        <span class="hi-sub">
          <span>{{ t('scoring.colSets') }} {{ snap?.sets[0] ?? 0 }}-{{ snap?.sets[1] ?? 0 }}</span>
          <span>{{ t('scoring.colGames') }} {{ snap?.games[0] ?? 0 }}-{{ snap?.games[1] ?? 0 }}</span>
          <span v-if="snap?.inTiebreak" class="hi-tb-badge">{{ snap.tbTarget === 7 ? t('history.tiebreakTag') : t('history.tiebreakTagN', { n: snap.tbTarget }) }}</span>
        </span>
        </component>
      </template>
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
              @click="store.updatePoint(editing.seq, { lets: Math.max(0, editing.lets - 1) })"
            >
              {{ t('scoring.letMinus') }}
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
