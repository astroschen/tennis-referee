<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useStore, matchTitle } from '../store'
import { END_REASON_LABELS, type MatchConfig, type MatchEnd } from '../types'
import AvatarPicker from './AvatarPicker.vue'

const store = useStore()
const data = computed(() => store.data!)
const d = computed(() => store.derived!)
const doubles = computed(() => data.value.config.mode === 'doubles')

const importText = ref('')
const msg = ref<{ ok: boolean; text: string } | null>(null)
const confirmReset = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const exportJson = computed(() =>
  JSON.stringify(
    { ...data.value, app: 'tennis-referee', exportedAt: new Date().toISOString() },
    null,
    2
  )
)

function downloadText(text: string, filename: string) {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function stamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
}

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
  downloadText(exportJson.value, `tennis-match-${stamp()}.json`)
}

// ---- 导入 ----
function doImport() {
  const r = store.importData(importText.value)
  if (r.ok) {
    importText.value = ''
    const extra = `${r.archived ? '（原比赛已自动存档）' : ''}${
      r.dropped ? `，丢弃 ${r.dropped} 分多余记录` : ''
    }`
    msg.value = { ok: true, text: `导入成功，已恢复比赛${extra}，正在跳转到记分页…` }
    // 先让提示渲染出来，再跳转记分页
    window.setTimeout(() => store.setPage('scoring'), 900)
  } else {
    msg.value = { ok: false, text: r.error || '导入失败' }
  }
}

function onFilePicked(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (!f) return
  const reader = new FileReader()
  reader.onload = () => {
    importText.value = String(reader.result ?? '')
    msg.value = { ok: true, text: `已读取文件 ${f.name}，确认内容后点「导入并恢复」` }
  }
  reader.onerror = () => {
    msg.value = { ok: false, text: '读取文件失败' }
  }
  reader.readAsText(f)
  input.value = ''
}

function confirmNewMatch() {
  if (window.confirm('确定开始新比赛吗？当前比赛会自动存入存档，之后可在「存档」里恢复。')) store.newMatch()
}

// ---- 赛制调整 ----
// 草稿里 firstServerPlayer / team0Left 一定有值（MatchConfig 里是可选的）
type ConfigDraft = Omit<MatchConfig, 'mode' | 'firstServerPlayer' | 'team0Left'> & {
  firstServerPlayer: [number, number]
  team0Left: boolean
}

const cfg = ref<ConfigDraft>({
  setsToWin: 2,
  gamesPerSet: 6,
  noAd: false,
  finalSetFormat: 'tiebreak',
  firstServer: 0,
  firstServerPlayer: [0, 0],
  team0Left: true,
})

watch(
  () => store.data,
  (v) => {
    if (!v) return
    const c = v.config
    cfg.value = {
      setsToWin: c.setsToWin,
      gamesPerSet: c.gamesPerSet,
      noAd: c.noAd,
      finalSetFormat: c.finalSetFormat,
      firstServer: c.firstServer,
      firstServerPlayer: [c.firstServerPlayer?.[0] ?? 0, c.firstServerPlayer?.[1] ?? 0],
      team0Left: c.team0Left ?? true,
    }
  },
  { immediate: true }
)

function applyConfig() {
  const r = store.updateConfig({ ...cfg.value })
  if (!r.ok) {
    msg.value = { ok: false, text: r.error || '赛制更新失败' }
    return
  }
  if (!r.archived && r.dropped === 0) {
    msg.value = { ok: true, text: '赛制已更新' }
    return
  }
  const parts = ['赛制已更新']
  if (r.archived) parts.push('原比赛已自动存档')
  if (r.dropped > 0) parts.push(`按新赛制比赛提前结束，丢弃了最后 ${r.dropped} 分`)
  msg.value = { ok: true, text: parts.join('，') }
}

// ---- 提前结束（退赛 / 弃权） ----
const earlyWinner = ref<0 | 1>(0)
const earlyReason = ref<MatchEnd['reason']>('retired')
const earlyNote = ref('')

function endEarly() {
  store.endMatchEarly(earlyWinner.value, earlyReason.value, earlyNote.value)
  earlyNote.value = ''
  msg.value = { ok: true, text: '已登记提前结束；点「撤销一分」或下面的按钮可以取消' }
}

function clearEarly() {
  store.clearEarlyEnd()
  msg.value = { ok: true, text: '已取消提前结束，比赛继续' }
}

// ---- 存档 ----
function saveArchive() {
  const id = store.archiveCurrent()
  msg.value = id ? { ok: true, text: '已存入存档' } : { ok: false, text: '没有可存档的比赛' }
}

function restoreEntry(id: string) {
  store.restoreArchived(id)
}

function exportEntry(id: string) {
  const text = store.exportArchived(id)
  if (text) downloadText(text, `tennis-archive-${stamp()}.json`)
}

function removeEntry(id: string) {
  store.deleteArchived(id)
  msg.value = { ok: true, text: '已删除存档' }
}

function fmtTime(ts: number): string {
  return new Date(ts).toLocaleString('zh-CN', { hour12: false })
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
      <label class="switch-row">
        <span>得分后自动弹出补标记抽屉（快速模式）</span>
        <input
          type="checkbox"
          :checked="store.autoSheet"
          @change="store.setAutoSheet(($event.target as HTMLInputElement).checked)"
        />
      </label>
      <p class="hint">数据会自动暂存在本浏览器（localStorage），刷新不丢失；可随时导出 JSON 自行保存。</p>
    </div>

    <div class="card">
      <div class="card-title">选手头像</div>
      <div v-for="(p, i) in data.players" :key="i" class="avatar-row">
        <span class="avatar-row-name">{{ p.name }}</span>
        <AvatarPicker
          :avatar="p.avatar"
          :name="p.name"
          :color="p.color"
          @change="(v) => store.setPlayerAvatar(i, v)"
        />
      </div>
      <p class="hint">照片会压缩成小图，只保存在本机浏览器，并随导出 / 存档的比赛数据一起保存。</p>
    </div>

    <div class="card">
      <div class="card-title">赛制与发球（开赛后可改）</div>
      <label class="form-label">盘制</label>
      <div class="seg">
        <button :class="{ on: cfg.setsToWin === 1 }" @click="cfg.setsToWin = 1">1 盘决胜</button>
        <button :class="{ on: cfg.setsToWin === 2 }" @click="cfg.setsToWin = 2">3 盘 2 胜</button>
        <button :class="{ on: cfg.setsToWin === 3 }" @click="cfg.setsToWin = 3">5 盘 3 胜</button>
      </div>
      <label class="form-label">每盘局数</label>
      <div class="seg">
        <button :class="{ on: cfg.gamesPerSet === 4 }" @click="cfg.gamesPerSet = 4">先胜 4 局</button>
        <button :class="{ on: cfg.gamesPerSet === 6 }" @click="cfg.gamesPerSet = 6">先胜 6 局</button>
      </div>
      <label class="form-label">占先规则</label>
      <div class="seg">
        <button :class="{ on: !cfg.noAd }" @click="cfg.noAd = false">占先制（AD）</button>
        <button :class="{ on: cfg.noAd }" @click="cfg.noAd = true">无占先</button>
      </div>
      <label class="form-label">决胜盘格式</label>
      <div class="seg">
        <button :class="{ on: cfg.finalSetFormat === 'tiebreak' }" @click="cfg.finalSetFormat = 'tiebreak'">抢七</button>
        <button :class="{ on: cfg.finalSetFormat === 'super_tb' }" @click="cfg.finalSetFormat = 'super_tb'">超级抢十</button>
        <button :class="{ on: cfg.finalSetFormat === 'long' }" @click="cfg.finalSetFormat = 'long'">长盘</button>
      </div>
      <label class="form-label">先发球方</label>
      <div class="seg">
        <button :class="{ on: cfg.firstServer === 0 }" @click="cfg.firstServer = 0">
          {{ doubles ? 'A 队' : data.players[0].name }}
        </button>
        <button :class="{ on: cfg.firstServer === 1 }" @click="cfg.firstServer = 1">
          {{ doubles ? 'B 队' : data.players[1].name }}
        </button>
      </div>
      <template v-if="doubles">
        <label class="form-label">A 队先发球员</label>
        <div class="seg">
          <button
            v-for="i in [0, 1]"
            :key="i"
            :class="{ on: cfg.firstServerPlayer[0] === i }"
            @click="cfg.firstServerPlayer = [i, cfg.firstServerPlayer[1]]"
          >
            {{ data.players[i].name }}
          </button>
        </div>
        <label class="form-label">B 队先发球员</label>
        <div class="seg">
          <button
            v-for="i in [0, 1]"
            :key="i"
            :class="{ on: cfg.firstServerPlayer[1] === i }"
            @click="cfg.firstServerPlayer = [cfg.firstServerPlayer[0], i]"
          >
            {{ data.players[2 + i].name }}
          </button>
        </div>
      </template>
      <p class="hint">
        修改后会按新赛制重放已有比分（发球方、局数、盘数重新计算）。已有分数时，原比赛会先自动存入存档；
        如果按新赛制比赛已经分出胜负，多余的分数会被丢弃。单打 / 双打不能在这里改。
      </p>
      <div class="btn-row">
        <button class="btn primary small" @click="applyConfig">应用赛制</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">提前结束（退赛 / 弃权）</div>
      <template v-if="data.ended">
        <p class="hint">
          本场已登记为{{ END_REASON_LABELS[data.ended.reason] }}，
          {{ data.players[data.ended.winner === 0 ? 0 : doubles ? 2 : 1].name }} 一方获胜。
          <template v-if="data.ended.note">备注：{{ data.ended.note }}</template>
        </p>
        <div class="btn-row">
          <button class="btn small" @click="clearEarly">取消提前结束，继续比赛</button>
        </div>
      </template>
      <template v-else>
        <label class="form-label">获胜方</label>
        <div class="seg">
          <button :class="{ on: earlyWinner === 0 }" @click="earlyWinner = 0">
            {{ doubles ? 'A 队' : data.players[0].name }}
          </button>
          <button :class="{ on: earlyWinner === 1 }" @click="earlyWinner = 1">
            {{ doubles ? 'B 队' : data.players[1].name }}
          </button>
        </div>
        <label class="form-label">原因</label>
        <div class="seg">
          <button :class="{ on: earlyReason === 'retired' }" @click="earlyReason = 'retired'">对手退赛</button>
          <button :class="{ on: earlyReason === 'default' }" @click="earlyReason = 'default'">对手弃权</button>
        </div>
        <input
          class="text-input"
          type="text"
          placeholder="备注（可选，如：第二盘 3-4 时因伤退赛）"
          :value="earlyNote"
          @input="earlyNote = ($event.target as HTMLInputElement).value"
        />
        <div class="btn-row">
          <button class="btn small" :disabled="d.matchOver" @click="endEarly">登记提前结束</button>
        </div>
        <p v-if="d.matchOver" class="hint">比赛已正常结束，无需登记。</p>
      </template>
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
        placeholder="粘贴之前导出的 JSON 文本，或用下面的按钮选择 .json 文件"
        :value="importText"
        @input="importText = ($event.target as HTMLTextAreaElement).value"
      ></textarea>
      <div class="btn-row">
        <button class="btn primary small" :disabled="!importText.trim()" @click="doImport">导入并恢复</button>
        <button class="btn small" @click="fileInput?.click()">选择 .json 文件</button>
        <input
          ref="fileInput"
          class="file-input"
          type="file"
          accept=".json,application/json"
          @change="onFilePicked"
        />
      </div>
      <p class="hint">
        导入会覆盖当前比赛；当前比赛已有分数时会先自动存入存档，不会直接丢失。格式不对的数据会被拒绝并说明原因。
      </p>
    </div>

    <div class="card">
      <div class="card-title">存档（{{ store.archive.length }} / 50）</div>
      <div class="btn-row">
        <button class="btn small" @click="saveArchive">把当前比赛存入存档</button>
      </div>
      <p v-if="store.archive.length === 0" class="hint">
        还没有存档。开始新比赛、导入、恢复存档或改赛制时，当前比赛都会自动存一份到这里。
      </p>
      <div v-else class="archive-list">
        <div v-for="a in store.archive" :key="a.id" class="archive-item">
          <div class="archive-info">
            <span class="archive-name">{{ a.name || matchTitle(a.data) }}</span>
            <span class="archive-meta">
              {{ fmtTime(a.savedAt) }} · {{ a.data.config.mode === 'doubles' ? '双打' : '单打' }} ·
              {{ a.data.log.length }} 分{{ a.data.ended ? ' · 提前结束' : '' }}
            </span>
          </div>
          <div class="archive-actions">
            <button class="btn primary small" @click="restoreEntry(a.id)">恢复</button>
            <button class="btn small" @click="exportEntry(a.id)">导出</button>
            <button class="btn danger small" @click="removeEntry(a.id)">删除</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card danger-zone">
      <div class="card-title">比赛操作</div>
      <div class="btn-row">
        <button class="btn small" :disabled="!data.log.length && !data.ended" @click="store.undo()">
          {{ data.ended ? '撤销提前结束' : '撤销最近一分' }}
        </button>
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
      <p class="hint">「开始新比赛」会把当前比赛存入存档，然后回到选手设置页。</p>
    </div>

    <div v-if="msg" class="toast" :class="msg.ok ? 'ok' : 'err'">{{ msg.text }}</div>
  </div>
</template>
