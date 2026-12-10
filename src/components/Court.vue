<script setup lang="ts">
import { computed } from 'vue'
import type { DerivedState } from '../engine'
import type { Player } from '../types'
import { paletteOf } from '../palette'
import { t } from '../i18n'

/**
 * 标准网球场俯视图（横向，网在中央竖直，裁判椅在下方）：
 * - A 方（0 队）起始半场由 config.team0Left 决定，随换边事件自动交换（引擎推导 d.team0Left）
 * - 发球员站在自己「右手边」的平分区（或左手边占先区）底线后
 * - 高亮对角接发服务区（发球必须落入的 box），用接发方队色高饱和填充
 * 注意：SVG 的 var() 一律走 style 属性（部分浏览器不支持 presentation attribute 里的 var()）
 */
const props = defineProps<{
  d: DerivedState
  players: Player[]
  doubles: boolean
}>()

const t1 = computed(() => paletteOf(props.players[0].color))
const t2 = computed(() => paletteOf(props.players[props.doubles ? 2 : 1].color))
const t0Left = computed(() => props.d.team0Left)
// 发球方在左还是右（结合 A 方守位）；颜色永远绑定队伍，与站位无关
const serverLeft = computed(() => (props.d.serverTeam === 0 ? t0Left.value : !t0Left.value))
const sc = computed(() => (props.d.serverTeam === 0 ? t1.value : t2.value))
const rc = computed(() => (props.d.serverTeam === 0 ? t2.value : t1.value))
const deuce = computed(() => props.d.serveSide === 'deuce')

const serveX = computed(() => (serverLeft.value ? 28 : 312))
const serveY = computed(() =>
  serverLeft.value ? (deuce.value ? 122 : 68) : deuce.value ? 68 : 122
)

const tx0 = computed(() => (serverLeft.value ? 170 : 89))
const ty0 = computed(() => (serverLeft.value ? (deuce.value ? 43 : 95) : deuce.value ? 95 : 43))

const leftColor = computed(() => (t0Left.value ? t1.value : t2.value))
const rightColor = computed(() => (t0Left.value ? t2.value : t1.value))

function sideNames(team: 0 | 1): string {
  const raw = props.doubles
    ? (() => {
        const base = team === 0 ? 0 : 2
        return props.players
          .slice(base, base + 2)
          .map((p) => p.name.split(' / ')[0])
          .join(' / ')
      })()
    : props.players[team].name.split(' / ')[0]
  // 底部标注宽度有限，超长名字截断，避免溢出 viewBox
  return raw.length > 9 ? raw.slice(0, 8) + '…' : raw
}
</script>

<template>
  <div class="court-wrap">
    <svg
      class="court"
      viewBox="0 0 340 200"
      role="img"
      :aria-label="t('court.aria', { side: deuce ? t('court.sideDeuce') : t('court.sideAd') })"
    >
      <!-- 场地底色 -->
      <rect x="20" y="25" width="300" height="140" style="fill: var(--court)" />

    <!-- 高亮对角接发服务区：高不透明度队色 + 实线描边，避免发灰 -->
    <rect
      :x="tx0"
      :y="ty0"
      width="81"
      height="52"
      :fill="rc.main"
      fill-opacity="0.55"
      :stroke="rc.main"
      stroke-width="1.5"
    />
    <text
      :x="tx0 + 40"
      :y="ty0 + 31"
      text-anchor="middle"
      font-size="11"
      style="fill: var(--text); font-weight: 500"
    >
      {{ t('court.serviceBox') }}
    </text>

    <!-- 场地画线（颜色通过 style 继承） -->
    <g style="stroke: var(--court-line)" stroke-width="1" fill="none">
      <rect x="20" y="25" width="300" height="140" />
      <line x1="20" x2="320" y1="43" y2="43" />
      <line x1="20" x2="320" y1="147" y2="147" />
      <line x1="89" x2="89" y1="43" y2="147" />
      <line x1="251" x2="251" y1="43" y2="147" />
      <line x1="89" x2="251" y1="95" y2="95" />
      <line x1="20" x2="27" y1="95" y2="95" />
      <line x1="313" x2="320" y1="95" y2="95" />
    </g>

    <!-- 球网（止于场地边缘，不与裁判椅交叠） -->
    <line x1="170" x2="170" y1="25" y2="170" style="stroke: var(--text)" stroke-width="2.5" stroke-opacity="0.85" />
    <circle cx="170" cy="25" r="2" style="fill: var(--text)" />
    <circle cx="170" cy="170" r="2" style="fill: var(--text)" />

    <!-- 发球轨迹：从发球位指向对角接发区（虚线 + 箭头，颜色 = 发球方） -->
    <defs>
      <marker id="srvArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path
          d="M2 1L8 5L2 9"
          fill="none"
          :stroke="sc.main"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </marker>
    </defs>
    <line
      :x1="serveX"
      :y1="serveY"
      :x2="tx0 + 40"
      :y2="ty0 + 26"
      :stroke="sc.main"
      stroke-width="1.5"
      stroke-dasharray="6 4"
      fill="none"
      marker-end="url(#srvArrow)"
    />

    <!-- 发球位 -->
    <circle :cx="serveX" :cy="serveY" r="5.5" :fill="sc.main" />
    <text
      :x="serverLeft ? 36 : 304"
      :y="serveY + 3"
      font-size="10"
      :text-anchor="serverLeft ? 'start' : 'end'"
      :fill="sc.main"
    >
      {{ t('court.server') }}
    </text>

    <!-- 双方守位：底线色条 + 选手名（随换边自动交换） -->
    <rect x="20" y="25" width="5" height="140" :fill="leftColor.main" fill-opacity="0.85" />
    <rect x="315" y="25" width="5" height="140" :fill="rightColor.main" fill-opacity="0.85" />
    <text x="30" y="180" font-size="10" :fill="leftColor.main">
      ◀ {{ sideNames(t0Left ? 0 : 1) }}
    </text>
    <text x="310" y="180" font-size="10" text-anchor="end" :fill="rightColor.main">
      {{ sideNames(t0Left ? 1 : 0) }} ▶
    </text>

    <!-- 裁判椅：固定中性色，两主题下都不突兀；位于网延长线下方、与网错开 -->
    <g>
      <line x1="163" x2="163" y1="172" y2="183" stroke="#6b6a66" stroke-width="2" />
      <line x1="177" x2="177" y1="172" y2="183" stroke="#6b6a66" stroke-width="2" />
      <rect x="158" y="183" width="24" height="8" rx="2" fill="#6b6a66" />
      <rect x="161" y="176" width="18" height="3" rx="1.5" fill="#8a8985" />
    </g>
    <text x="190" y="190" font-size="10" style="fill: var(--hint)">{{ t('court.umpire') }}</text>
    </svg>

    <div class="court-legend">
      <span>{{ t('court.legend1') }}</span>
      <span>{{ t('court.legend2') }}</span>
    </div>
  </div>
</template>
