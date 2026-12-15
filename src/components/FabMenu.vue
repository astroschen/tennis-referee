<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useStore } from '../store'
import { setLang, getLang, t, locale } from '../i18n'

const store = useStore()

// ---- 位置状态（独立 localStorage key，不污染比赛导出数据） ----
const FAB_KEY = 'tennis-referee-fab-v1'
type FabPos = { side: 'left' | 'right'; yRatio: number; docked: boolean }
const FAB_SIZE = 52
const PEEK = 18 // 收起时露出的宽度

const side = ref<'left' | 'right'>('right')
// 默认贴边收起，不遮挡记分牌 / 球场内容；用户拖动后记住位置
const yRatio = ref(0.3) // 球心 y / 视口高
const docked = ref(true) // 是否收起（贴边半露）
const menuOpen = ref(false)
const toast = ref<string | null>(null)

let toastTimer: number | undefined
function showToast(text: string) {
  toast.value = text
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = null), 1800)
}

function loadPos() {
  try {
    const raw = localStorage.getItem(FAB_KEY)
    if (!raw) return
    const p = JSON.parse(raw)
    if (p && (p.side === 'left' || p.side === 'right')) {
      side.value = p.side
      yRatio.value = typeof p.yRatio === 'number' ? Math.min(0.95, Math.max(0.05, p.yRatio)) : 0.3
      docked.value = !!p.docked
    }
  } catch {
    /* 损坏即用默认位置 */
  }
}
function savePos() {
  // 用球的当前纵向位置更新比例，刷新后停在同一高度
  if (window.innerHeight > 0) {
    yRatio.value = Math.min(0.95, Math.max(0.05, (y.value + FAB_SIZE / 2) / window.innerHeight))
  }
  try {
    localStorage.setItem(
      FAB_KEY,
      JSON.stringify({ side: side.value, yRatio: yRatio.value, docked: docked.value } satisfies FabPos)
    )
  } catch {
    /* 存不上就算了 */
  }
}

const x = ref(0) // 球左缘 px
const y = ref(0) // 球上缘 px
const dragging = ref(false)
const style = computed(() => ({
  left: `${x.value}px`,
  top: `${y.value}px`,
  width: `${FAB_SIZE}px`,
  height: `${FAB_SIZE}px`,
}))

function clampY(centerY: number): number {
  const vh = window.innerHeight
  return Math.min(vh - FAB_SIZE - 70, Math.max(70, centerY - FAB_SIZE / 2))
}
function placeAt(sideV: 'left' | 'right', centerY: number) {
  if (docked.value) {
    // 收起：大部分滑出屏幕，只在边缘露出一条 PEEK 宽的边
    x.value = sideV === 'left' ? -(FAB_SIZE - PEEK) : window.innerWidth - PEEK
  } else {
    x.value = sideV === 'left' ? 8 : window.innerWidth - FAB_SIZE - 8
  }
  y.value = clampY(centerY)
}

function onResize() {
  placeAt(side.value, y.value + FAB_SIZE / 2)
}

// ---- 拖拽（Pointer Events，兼容鼠标与触摸） ----
let pid = -1
let startX = 0
let startY = 0
let moved = false
let menuWasOpen = false
let dockedOnDown = false
let dockedBeforeMenu = false

function onDown(e: PointerEvent) {
  if (pid !== -1) return
  pid = e.pointerId
  startX = e.clientX
  startY = e.clientY
  moved = false
  menuWasOpen = menuOpen.value
  dockedOnDown = docked.value
  dragging.value = true
  menuOpen.value = false
  docked.value = false // 拖动 / 点按都先完整露出（从边缘拉出）
  placeAt(side.value, e.clientY)
  // 把球放到手指位置，方便从边缘拉出
  x.value = Math.min(Math.max(8, e.clientX - FAB_SIZE / 2), window.innerWidth - FAB_SIZE - 8)
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (e.pointerId !== pid) return
  if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 6) moved = true
  if (!moved) return
  x.value = Math.min(Math.max(8, e.clientX - FAB_SIZE / 2), window.innerWidth - FAB_SIZE - 8)
  y.value = clampY(e.clientY)
}
function onUp(e: PointerEvent) {
  if (e.pointerId !== pid) return
  pid = -1
  dragging.value = false
  if (!moved) {
    // 视为点击：原来菜单开着 → 收起菜单；否则展开菜单
    const opening = !menuWasOpen
    menuOpen.value = opening
    if (opening) {
      dockedBeforeMenu = dockedOnDown
    } else if (dockedBeforeMenu) {
      // 点按拉出后关闭菜单：自动收回边缘
      dockedBeforeMenu = false
      docked.value = true
      placeAt(side.value, y.value + FAB_SIZE / 2)
    }
    savePos()
    return
  }
  // 吸附到较近的一侧；球心靠近屏幕边缘则收起
  const centerX = x.value + FAB_SIZE / 2
  side.value = centerX < window.innerWidth / 2 ? 'left' : 'right'
  const overEdge = side.value === 'left' ? centerX < FAB_SIZE * 0.8 : centerX > window.innerWidth - FAB_SIZE * 0.8
  docked.value = overEdge
  placeAt(side.value, y.value + FAB_SIZE / 2)
  savePos()
}

function closeMenu() {
  menuOpen.value = false
  if (dockedBeforeMenu) {
    dockedBeforeMenu = false
    docked.value = true
    placeAt(side.value, y.value + FAB_SIZE / 2)
    savePos()
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && menuOpen.value) closeMenu()
}

onMounted(() => {
  loadPos()
  placeAt(side.value, yRatio.value * window.innerHeight)
  // 收起态按保存的 yRatio 摆放
  if (docked.value) {
    y.value = clampY(yRatio.value * window.innerHeight)
    docked.value = true
  }
  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKey)
  if (toastTimer) window.clearTimeout(toastTimer)
})

// ---- 菜单动作 ----
function toggleTheme() {
  store.setTheme(store.theme === 'dark' ? 'light' : 'dark')
  closeMenu()
}
function toggleLang() {
  setLang(getLang() === 'zh' ? 'en' : 'zh')
  closeMenu()
}
function openCharge() {
  closeMenu()
  store.openSupport()
}
function openAuthorSite() {
  closeMenu()
  window.open('https://astroschen.github.io/', '_blank', 'noopener')
}
async function share() {
  closeMenu()
  const url = window.location.href
  try {
    if (navigator.share) {
      await navigator.share({ title: document.title, url })
      return
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      showToast(t('fab.linkCopied'))
      return
    }
    throw new Error('no clipboard')
  } catch (err: any) {
    if (err?.name === 'AbortError') return
    // 兜底：隐藏 textarea + execCommand
    const ta = document.createElement('textarea')
    ta.value = url
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    ta.remove()
    showToast(ok ? t('fab.linkCopied') : t('fab.shareFail'))
  }
}

const langLabel = computed(() => (locale() === 'zh' ? 'EN' : '中'))
</script>

<template>
  <div v-if="store.data" class="fab-root" :class="{ 'fab-docked': docked && !dragging }">
    <div class="fab-menu" v-if="menuOpen" :class="side === 'left' ? 'fab-menu-left' : 'fab-menu-right'">
      <button class="fab-item" type="button" @click="openCharge">
        <span class="fab-item-icon">❤️</span>
        <span>{{ t('fab.charge') }}</span>
      </button>
      <button class="fab-item" type="button" @click="toggleTheme">
        <span class="fab-item-icon">{{ store.theme === 'dark' ? '☀️' : '🌙' }}</span>
        <span>{{ t('fab.theme') }}</span>
      </button>
      <button class="fab-item" type="button" @click="toggleLang">
        <span class="fab-item-icon fab-item-text">{{ langLabel }}</span>
        <span>{{ t('fab.lang') }}</span>
      </button>
      <button class="fab-item" type="button" @click="share">
        <span class="fab-item-icon">↗</span>
        <span>{{ t('fab.share') }}</span>
      </button>
      <button class="fab-item" type="button" @click="openAuthorSite">
        <span class="fab-item-icon">🌐</span>
        <span>{{ t('fab.authorSite') }}</span>
      </button>
    </div>
    <button
      class="fab-btn"
      type="button"
      :class="{ 'fab-dragging': dragging }"
      :style="style"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    >
      <span class="fab-heart">❤</span>
    </button>
    <Teleport to="body">
      <Transition name="fab-fade">
        <div v-if="toast" class="fab-toast">{{ toast }}</div>
      </Transition>
    </Teleport>
  </div>
</template>
