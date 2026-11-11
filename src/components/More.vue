<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStore } from '../store'

const store = useStore()
const data = computed(() => store.data!)

const importText = ref('')
const msg = ref<{ ok: boolean; text: string } | null>(null)
const confirmReset = ref(false)

const exportJson = computed(() =>
  JSON.stringify(
    { ...data.value, app: 'tennis-referee', exportedAt: new Date().toISOString() },
    null,
    2
  )
)

async function copy() {
  try {
    await navigator.clipboard.writeText(exportJson.value)
    msg.value = { ok: true, text: '已复制到剪贴板' }
  } catch {
    const ta = document.getElementById('export-ta') as HTMLTextAreaElement | null
    if (ta) {
      ta.select()
      document.execCommand('copy')
      msg.value = { ok: true, text: '已复制（兼容模式）' }
    } else {
      msg.value = { ok: false, text: '复制失败，请手动全选复制' }
    }
  }
}

function download() {
  const blob = new Blob([exportJson.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  a.href = url
  a.download = `tennis-match-${ts}.json`
  a.click()
  URL.revokeObjectURL(url)
}

function doImport() {
  const r = store.importData(importText.value)
  if (r.ok) {
    importText.value = ''
    msg.value = { ok: true, text: '导入成功，已恢复比赛，正在跳转到记分页…' }
    // 先让提示渲染出来，再跳转记分页
    window.setTimeout(() => store.setPage('scoring'), 900)
  } else {
    msg.value = { ok: false, text: r.error || '导入失败' }
  }
}

function confirmNewMatch() {
  if (window.confirm('确定开始新比赛吗？当前数据将清除（如需保留请先导出）。')) store.newMatch()
}
</script>

<template>
  <div class="more-page">
    <header class="page-header">
      <h2>设置与数据</h2>
    </header>

    <div class="card">
      <div class="card-title">记分模式</div>
      <div class="seg">
        <button :class="{ on: store.uiMode === 'quick' }" @click="store.setUiMode('quick')">
          快速模式（先记分后补标记）
        </button>
        <button :class="{ on: store.uiMode === 'detailed' }" @click="store.setUiMode('detailed')">
          详细模式（每分先选细节）
        </button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">辅助功能</div>
      <label class="switch-row">
        <span>语音报分（每分结束后朗读比分）</span>
        <input type="checkbox" :checked="store.speechOn" @change="store.setSpeech(($event.target as HTMLInputElement).checked)" />
      </label>
      <label class="switch-row">
        <span>浅色模式（户外阳光下更清晰）</span>
        <input
          type="checkbox"
          :checked="store.theme === 'light'"
          @change="store.setTheme(($event.target as HTMLInputElement).checked ? 'light' : 'dark')"
        />
      </label>
      <p class="hint">数据会自动暂存在本浏览器（localStorage），刷新不丢失；可随时导出 JSON 自行保存。</p>
    </div>

    <div class="card">
      <div class="card-title">导出比赛数据</div>
      <textarea id="export-ta" class="textarea" readonly :value="exportJson"></textarea>
      <div class="btn-row">
        <button class="btn primary small" @click="copy">复制 JSON</button>
        <button class="btn small" @click="download">下载 .json 文件</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">导入比赛数据</div>
      <textarea
        class="textarea"
        placeholder="粘贴之前导出的 JSON 文本"
        :value="importText"
        @input="importText = ($event.target as HTMLTextAreaElement).value"
      ></textarea>
      <div class="btn-row">
        <button class="btn primary small" :disabled="!importText.trim()" @click="doImport">导入并恢复</button>
      </div>
    </div>

    <div class="card danger-zone">
      <div class="card-title">比赛操作</div>
      <div class="btn-row">
        <button class="btn small" :disabled="!data.log.length" @click="store.undo()">撤销最近一分</button>
        <template v-if="confirmReset">
          <button class="btn danger small" @click="store.resetMatch(); confirmReset = false">确认清空比分</button>
          <button class="btn ghost small" @click="confirmReset = false">取消</button>
        </template>
        <button
          v-else
          class="btn small"
          :disabled="!data.log.length"
          @click="confirmReset = true"
        >
          清空比分（保留选手与赛制）
        </button>
        <button
          class="btn danger small"
          @click="confirmNewMatch"
        >
          开始新比赛
        </button>
      </div>
    </div>

    <div v-if="msg" class="toast" :class="msg.ok ? 'ok' : 'err'">{{ msg.text }}</div>
  </div>
</template>
