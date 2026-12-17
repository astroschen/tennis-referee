<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useStore, matchTitle } from '../store'
import type { ChangeEndsRule, MatchConfig, MatchEnd } from '../types'
import { endReasonLabel, locale, modeLabel, t, teamLabel } from '../i18n'
import { changeEndsRuleOf, tbRuleOf, tbTargetOf } from '../engine'
import AvatarPicker from './AvatarPicker.vue'

const store = useStore()
const data = computed(() => store.data!)
const d = computed(() => store.derived!)
const doubles = computed(() => data.value.config.mode === 'doubles')

const importText = ref('')
const msg = ref<{ ok: boolean; text: string } | null>(null)
const confirmReset = ref(false)
// 导出 JSON 默认折叠：textarea 常驻会把页面拉得很长
const exportOpen = ref(false)
// 存档删除两步确认（与清空比分一致）
const deleteConfirmId = ref<string | null>(null)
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
    msg.value = { ok: true, text: t('more.copied') }
  } catch {
    const ta = document.getElementById('export-ta') as HTMLTextAreaElement | null
    if (ta) {
      ta.select()
      document.execCommand('copy')
      msg.value = { ok: true, text: t('more.copiedCompat') }
    } else {
      msg.value = { ok: false, text: t('more.copyFailed') }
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
    const extra = `${r.archived ? t('more.importArchived') : ''}${
      r.dropped ? t('more.importDropped', { n: r.dropped }) : ''
    }`
    msg.value = { ok: true, text: t('more.importOk', { extra }) }
    // 先让提示渲染出来，再跳转记分页
    window.setTimeout(() => store.setPage('scoring'), 900)
  } else {
    msg.value = { ok: false, text: r.error || t('more.importFailed') }
  }
}

function onFilePicked(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (!f) return
  const reader = new FileReader()
  reader.onload = () => {
    importText.value = String(reader.result ?? '')
    msg.value = { ok: true, text: t('more.fileLoaded', { name: f.name }) }
  }
  reader.onerror = () => {
    msg.value = { ok: false, text: t('more.fileFailed') }
  }
  reader.readAsText(f)
  input.value = ''
}

// ---- 新开比赛面板：决定当前比赛去留 + 新比赛沿用哪些数据 ----
const newMatchOpen = ref(false)
const nmKeepMatch = ref(true)
const nmKeepPlayers = ref(true)
const nmKeepFormat = ref(true)

function openNewMatch() {
  nmKeepMatch.value = true
  nmKeepPlayers.value = true
  nmKeepFormat.value = true
  newMatchOpen.value = true
}

function confirmNewMatch() {
  store.newMatch({
    keepMatch: nmKeepMatch.value,
    keepPlayers: nmKeepPlayers.value,
    keepFormat: nmKeepFormat.value,
  })
  newMatchOpen.value = false
}

// ---- 赛制调整 ----
// 草稿里这些可选字段一定有值（MatchConfig 里是可选的）
type ConfigDraft = Omit<
  MatchConfig,
  'mode' | 'tbRule' | 'tbTarget' | 'tiebreakSets' | 'firstServerPlayer' | 'team0Left' | 'changeEndsRule'
> & {
  tbRule: 'winBy2' | 'firstTo'
  tbTarget: number
  tiebreakSets: boolean
  changeEndsRule: ChangeEndsRule
  firstServerPlayer: [number, number]
  team0Left: boolean
}

const cfg = ref<ConfigDraft>({
  setsToWin: 2,
  gamesPerSet: 6,
  noAd: false,
  tbRule: 'winBy2',
  tbTarget: 7,
  tiebreakSets: false,
  changeEndsRule: 'standard',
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
      tbRule: tbRuleOf(c),
      tbTarget: tbTargetOf(c),
      tiebreakSets: c.tiebreakSets ?? false,
      changeEndsRule: changeEndsRuleOf(c),
      finalSetFormat: c.finalSetFormat,
      firstServer: c.firstServer,
      firstServerPlayer: [c.firstServerPlayer?.[0] ?? 0, c.firstServerPlayer?.[1] ?? 0],
      team0Left: c.team0Left ?? true,
    }
  },
  { immediate: true }
)

// 换边规则的可读说明
function ceHint(): string {
  switch (cfg.value.changeEndsRule) {
    case 'standard':
      return t('format.ceHintStandard')
    case 'perSet':
      return t('format.ceHintPerSet')
    case 'tbOnly':
      return t('format.ceHintTbOnly')
    case 'never':
      return t('format.ceHintNever')
  }
}

function applyConfig() {
  const r = store.updateConfig({ ...cfg.value })
  if (!r.ok) {
    msg.value = { ok: false, text: r.error || t('format.updateFailed') }
    return
  }
  if (!r.archived && r.dropped === 0) {
    msg.value = { ok: true, text: t('format.updated') }
    return
  }
  const parts = [t('format.updated')]
  if (r.archived) parts.push(t('format.archived'))
  if (r.dropped > 0) parts.push(t('format.dropped', { n: r.dropped }))
  msg.value = { ok: true, text: parts.join(locale() === 'zh-CN' ? '，' : ', ') }
}

// ---- 提前结束（退赛 / 弃权） ----
const earlyWinner = ref<0 | 1>(0)
const earlyReason = ref<MatchEnd['reason']>('retired')
const earlyNote = ref('')

function endEarly() {
  store.endMatchEarly(earlyWinner.value, earlyReason.value, earlyNote.value)
  earlyNote.value = ''
  msg.value = { ok: true, text: t('more.earlyDone') }
}

function clearEarly() {
  store.clearEarlyEnd()
  msg.value = { ok: true, text: t('more.earlyCleared') }
}

// ---- 存档 ----
function saveArchive() {
  const id = store.archiveCurrent()
  msg.value = id ? { ok: true, text: t('more.archived') } : { ok: false, text: t('more.archiveNone') }
}

function restoreEntry(id: string) {
  store.restoreArchived(id)
}

function exportEntry(id: string) {
  const text = store.exportArchived(id)
  if (text) downloadText(text, `tennis-archive-${stamp()}.json`)
}

function removeEntry(id: string) {
  const a = store.archive.find((x) => x.id === id)
  if (deleteConfirmId.value !== id) {
    // 第一步：先进入确认态，按钮变「确认删除」
    deleteConfirmId.value = id
    return
  }
  store.deleteArchived(id)
  deleteConfirmId.value = null
  msg.value = { ok: true, text: t('more.archiveDeleted', { name: a?.name || '' }) }
}

function fmtTime(ts: number): string {
  return new Date(ts).toLocaleString(locale(), { hour12: false })
}
</script>

<template>
  <div class="more-page">
    <header class="page-header">
      <h2>{{ t('more.title') }}</h2>
    </header>

    <div class="card">
      <div class="card-title">{{ t('more.modeTitle') }}</div>
      <div class="seg">
        <button :class="{ on: store.uiMode === 'quick' }" :disabled="store.pureMode" @click="store.setUiMode('quick')">
          {{ t('more.modeQuick') }}
        </button>
        <button :class="{ on: store.uiMode === 'detailed' }" :disabled="store.pureMode" @click="store.setUiMode('detailed')">
          {{ t('more.modeDetailed') }}
        </button>
      </div>
      <p v-if="store.pureMode" class="hint">{{ t('more.modePureHint') }}</p>
    </div>

    <div class="card">
      <div class="card-title">{{ t('more.extras') }}</div>
      <label class="form-label">{{ t('more.langLabel') }}</label>
      <div class="seg lang-seg">
        <button :class="{ on: store.lang === 'zh' }" @click="store.setLang('zh')">中文</button>
        <button :class="{ on: store.lang === 'en' }" @click="store.setLang('en')">English</button>
      </div>
      <label class="switch-row">
        <span>{{ t('more.speech') }}</span>
        <input type="checkbox" :checked="store.speechOn" @change="store.setSpeech(($event.target as HTMLInputElement).checked)" />
      </label>
      <label class="switch-row">
        <span>{{ t('more.light') }}</span>
        <input
          type="checkbox"
          :checked="store.theme === 'light'"
          @change="store.setTheme(($event.target as HTMLInputElement).checked ? 'light' : 'dark')"
        />
      </label>
      <label v-if="!store.pureMode && store.uiMode === 'quick'" class="switch-row">
        <span>{{ t('more.autoSheet') }}</span>
        <input
          type="checkbox"
          :checked="store.autoSheet"
          @change="store.setAutoSheet(($event.target as HTMLInputElement).checked)"
        />
      </label>
      <label class="switch-row">
        <span>{{ t('more.pure') }}</span>
        <input
          type="checkbox"
          :checked="store.pureMode"
          @change="store.setPureMode(($event.target as HTMLInputElement).checked)"
        />
      </label>
      <p v-if="store.pureMode" class="hint">{{ t('more.pureHint') }}</p>
      <p class="hint">{{ t('more.autoHint') }}</p>
    </div>

    <div class="card">
      <div class="card-title">{{ t('more.avatarTitle') }}</div>
      <div v-for="(p, i) in data.players" :key="i" class="avatar-row">
        <span class="avatar-row-name">{{ p.name }}</span>
        <AvatarPicker
          :avatar="p.avatar"
          :name="p.name"
          :color="p.color"
          @change="(v) => store.setPlayerAvatar(i, v)"
          @color-change="(c) => store.updatePlayer(i, { color: c })"
        />
      </div>
    </div>

    <div class="card">
      <div class="card-title">{{ t('format.configTitle') }}</div>
      <label class="form-label">{{ t('format.setsLabel') }}</label>
      <div class="seg">
        <button :class="{ on: cfg.setsToWin === 1 }" @click="cfg.setsToWin = 1">{{ t('format.set1') }}</button>
        <button :class="{ on: cfg.setsToWin === 2 }" @click="cfg.setsToWin = 2">{{ t('format.set2') }}</button>
        <button :class="{ on: cfg.setsToWin === 3 }" @click="cfg.setsToWin = 3">{{ t('format.set3') }}</button>
      </div>
      <template v-if="!cfg.tiebreakSets">
        <label class="form-label">{{ t('format.gamesLabel') }}</label>
        <div class="seg">
          <button :class="{ on: cfg.gamesPerSet === 3 }" @click="cfg.gamesPerSet = 3">{{ t('format.first3') }}</button>
          <button :class="{ on: cfg.gamesPerSet === 4 }" @click="cfg.gamesPerSet = 4">{{ t('format.first4') }}</button>
          <button :class="{ on: cfg.gamesPerSet === 6 }" @click="cfg.gamesPerSet = 6">{{ t('format.first6') }}</button>
        </div>
      </template>
      <label class="form-label">{{ t('format.adLabel') }}</label>
      <div class="seg">
        <button :class="{ on: !cfg.noAd }" @click="cfg.noAd = false">{{ t('format.adLong') }}</button>
        <button :class="{ on: cfg.noAd }" @click="cfg.noAd = true">{{ t('format.noAdShort') }}</button>
      </div>
      <label class="form-label">{{ t('format.tbSetsLabel') }}</label>
      <div class="seg">
        <button :class="{ on: !cfg.tiebreakSets }" @click="cfg.tiebreakSets = false">{{ t('format.tbSetsOff') }}</button>
        <button :class="{ on: cfg.tiebreakSets }" @click="cfg.tiebreakSets = true">{{ t('format.tbSetsOn') }}</button>
      </div>
      <template v-if="cfg.tiebreakSets">
        <label class="form-label">{{ t('format.tbTargetLabel') }}</label>
        <div class="seg">
          <button :class="{ on: cfg.tbTarget === 7 }" @click="cfg.tbTarget = 7">{{ t('format.tb7Short') }}</button>
          <button :class="{ on: cfg.tbTarget === 10 }" @click="cfg.tbTarget = 10">{{ t('format.superTb') }}</button>
          <button :class="{ on: cfg.tbTarget === 11 }" @click="cfg.tbTarget = 11">{{ t('format.tb11') }}</button>
          <button :class="{ on: cfg.tbTarget !== 7 && cfg.tbTarget !== 10 && cfg.tbTarget !== 11 }" @click="cfg.tbTarget = 5">{{ t('format.custom') }}</button>
        </div>
        <div v-if="cfg.tbTarget !== 7 && cfg.tbTarget !== 10 && cfg.tbTarget !== 11" class="seg custom-target">
          <button type="button" @click="cfg.tbTarget = Math.max(1, cfg.tbTarget - 1)">−</button>
          <span class="custom-val">{{ cfg.tbTarget }}</span>
          <button type="button" @click="cfg.tbTarget = Math.min(99, cfg.tbTarget + 1)">＋</button>
        </div>
      </template>
      <template v-else>
        <label class="form-label">{{ t('format.finalLabel') }}</label>
        <div class="seg">
          <button :class="{ on: cfg.finalSetFormat === 'tb5' }" @click="cfg.finalSetFormat = 'tb5'">{{ t('format.tb5Short') }}</button>
          <button :class="{ on: cfg.finalSetFormat === 'tiebreak' }" @click="cfg.finalSetFormat = 'tiebreak'">{{ t('format.tb') }}</button>
          <button :class="{ on: cfg.finalSetFormat === 'super_tb' }" @click="cfg.finalSetFormat = 'super_tb'">{{ t('format.superTb') }}</button>
          <button :class="{ on: cfg.finalSetFormat === 'long' }" @click="cfg.finalSetFormat = 'long'">{{ t('format.long') }}</button>
        </div>
      </template>
      <template v-if="cfg.tiebreakSets || cfg.finalSetFormat !== 'long'">
        <label class="form-label">{{ t('format.tbRuleLabel') }}</label>
        <div class="seg">
          <button :class="{ on: cfg.tbRule === 'winBy2' }" @click="cfg.tbRule = 'winBy2'">{{ t('format.tbWinBy2') }}</button>
          <button :class="{ on: cfg.tbRule === 'firstTo' }" @click="cfg.tbRule = 'firstTo'">{{ t('format.tbNoAd') }}</button>
        </div>
      </template>
      <label class="form-label">{{ t('format.changeEndsLabel') }}</label>
      <div class="seg ce-seg">
        <button :class="{ on: cfg.changeEndsRule === 'standard' }" @click="cfg.changeEndsRule = 'standard'">{{ t('format.ceStandard') }}</button>
        <button :class="{ on: cfg.changeEndsRule === 'perSet' }" @click="cfg.changeEndsRule = 'perSet'">{{ t('format.cePerSet') }}</button>
        <button :class="{ on: cfg.changeEndsRule === 'tbOnly' }" @click="cfg.changeEndsRule = 'tbOnly'">{{ t('format.ceTbOnly') }}</button>
        <button :class="{ on: cfg.changeEndsRule === 'never' }" @click="cfg.changeEndsRule = 'never'">{{ t('format.ceNever') }}</button>
      </div>
      <p class="hint ce-hint">{{ ceHint() }}</p>
      <label class="form-label">{{ t('format.firstServer') }}</label>
      <div class="seg">
        <button :class="{ on: cfg.firstServer === 0 }" @click="cfg.firstServer = 0">
          {{ doubles ? teamLabel(0) : data.players[0].name }}
        </button>
        <button :class="{ on: cfg.firstServer === 1 }" @click="cfg.firstServer = 1">
          {{ doubles ? teamLabel(1) : data.players[1].name }}
        </button>
      </div>
      <template v-if="doubles">
        <label class="form-label">{{ t('format.firstServerTeamA') }}</label>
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
        <label class="form-label">{{ t('format.firstServerTeamB') }}</label>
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
      <p class="hint">{{ t('format.configHint') }}</p>
      <div class="btn-row">
        <button class="btn primary small" @click="applyConfig">{{ t('format.apply') }}</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">{{ t('more.earlyTitle') }}</div>
      <template v-if="data.ended">
        <p class="hint">
          {{
            t('more.earlyRecorded', {
              reason: endReasonLabel(data.ended.reason),
              name: data.players[data.ended.winner === 0 ? 0 : doubles ? 2 : 1].name,
            })
          }}
          <template v-if="data.ended.note">{{ t('more.earlyNote', { note: data.ended.note }) }}</template>
        </p>
        <div class="btn-row">
          <button class="btn small" @click="clearEarly">{{ t('more.earlyCancel') }}</button>
        </div>
      </template>
      <template v-else>
        <label class="form-label">{{ t('more.earlyWinner') }}</label>
        <div class="seg">
          <button :class="{ on: earlyWinner === 0 }" @click="earlyWinner = 0">
            {{ doubles ? teamLabel(0) : data.players[0].name }}
          </button>
          <button :class="{ on: earlyWinner === 1 }" @click="earlyWinner = 1">
            {{ doubles ? teamLabel(1) : data.players[1].name }}
          </button>
        </div>
        <label class="form-label">{{ t('more.earlyReason') }}</label>
        <div class="seg">
          <button :class="{ on: earlyReason === 'retired' }" @click="earlyReason = 'retired'">{{ t('more.oppRetired') }}</button>
          <button :class="{ on: earlyReason === 'default' }" @click="earlyReason = 'default'">{{ t('more.oppDefault') }}</button>
        </div>
        <input
          class="text-input"
          type="text"
          :placeholder="t('more.earlyNotePlaceholder')"
          :value="earlyNote"
          @input="earlyNote = ($event.target as HTMLInputElement).value"
        />
        <div class="btn-row">
          <button class="btn small" :disabled="d.matchOver" @click="endEarly">{{ t('more.earlyRecord') }}</button>
        </div>
        <p v-if="d.matchOver" class="hint">{{ t('more.earlyNotNeeded') }}</p>
      </template>
    </div>

    <div class="card">
      <div class="card-title">{{ t('more.exportTitle') }}</div>
      <div class="btn-row">
        <button class="btn primary small" @click="copy">{{ t('more.copy') }}</button>
        <button class="btn small" @click="download">{{ t('more.download') }}</button>
        <button class="btn small ghost" @click="exportOpen = !exportOpen">{{ exportOpen ? t('more.hideJson') : t('more.showJson') }}</button>
      </div>
      <textarea v-if="exportOpen" id="export-ta" class="textarea" readonly :value="exportJson"></textarea>
    </div>

    <div class="card">
      <div class="card-title">{{ t('more.importTitle') }}</div>
      <textarea
        class="textarea"
        :placeholder="t('more.importPlaceholder')"
        :value="importText"
        @input="importText = ($event.target as HTMLTextAreaElement).value"
      ></textarea>
      <div class="btn-row">
        <button class="btn primary small" :disabled="!importText.trim()" @click="doImport">{{ t('more.importBtn') }}</button>
        <button class="btn small" @click="fileInput?.click()">{{ t('more.importFile') }}</button>
        <input
          ref="fileInput"
          class="file-input"
          type="file"
          accept=".json,application/json"
          @change="onFilePicked"
        />
      </div>
      <p class="hint">{{ t('more.importHint') }}</p>
    </div>

    <div class="card">
      <div class="card-title">{{ t('more.archiveTitle', { n: store.archive.length }) }}</div>
      <div class="btn-row">
        <button class="btn small" @click="saveArchive">{{ t('more.archiveSave') }}</button>
      </div>
      <p v-if="store.archive.length === 0" class="hint">{{ t('more.archiveEmpty') }}</p>
      <div v-else class="archive-list">
        <div v-for="a in store.archive" :key="a.id" class="archive-item">
          <div class="archive-info">
            <span class="archive-name">{{ a.name || matchTitle(a.data) }}</span>
            <span class="archive-meta">
              {{
                t('more.archiveMeta', {
                  time: fmtTime(a.savedAt),
                  mode: modeLabel(a.data.config.mode),
                  n: a.data.log.length,
                  ended: a.data.ended ? t('more.archiveEarly') : '',
                })
              }}
            </span>
          </div>
          <div class="archive-actions">
            <button class="btn primary small" @click="restoreEntry(a.id)">{{ t('more.restore') }}</button>
            <button class="btn small" @click="exportEntry(a.id)">{{ t('more.export') }}</button>
            <button
              v-if="deleteConfirmId === a.id"
              class="btn danger small"
              @click="removeEntry(a.id); deleteConfirmId = null"
            >
              {{ t('more.confirmDelete') }}
            </button>
            <button v-else class="btn danger small" @click="removeEntry(a.id)">{{ t('more.delete') }}</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card danger-zone">
      <div class="card-title">{{ t('more.actionsTitle') }}</div>
      <div class="btn-row">
        <button class="btn small" :disabled="!data.log.length && !data.ended" @click="store.undo()">
          {{ data.ended ? t('more.undoEarly') : t('more.undoLast') }}
        </button>
        <template v-if="confirmReset">
          <button class="btn danger small" @click="store.resetMatch(); confirmReset = false">{{ t('more.clearConfirm') }}</button>
          <button class="btn ghost small" @click="confirmReset = false">{{ t('common.cancel') }}</button>
        </template>
        <button
          v-else
          class="btn small"
          :disabled="!data.log.length"
          @click="confirmReset = true"
        >
          {{ t('more.clear') }}
        </button>
        <button
          class="btn danger small"
          @click="openNewMatch"
        >
          {{ t('more.newMatch') }}
        </button>
      </div>
      <p class="hint">{{ t('more.newMatchHint') }}</p>
    </div>

    <div class="card support-card">
      <div class="card-title">{{ t('support.title') }}</div>
      <p class="hint">{{ t('support.sub') }}</p>
      <button class="btn primary support-entry" type="button" @click="store.openSupport()">
        ❤️ {{ t('fab.charge') }}
      </button>
    </div>

    <Teleport to="body">
      <div v-if="newMatchOpen" class="sheet-wrap" @click.self="newMatchOpen = false">
        <div class="sheet">
          <div class="sheet-title">{{ t('newMatch.title') }}</div>

          <div class="sheet-label">{{ t('newMatch.curTitle') }}</div>
          <div class="seg">
            <button :class="{ on: nmKeepMatch }" @click="nmKeepMatch = true">{{ t('newMatch.keepMatch') }}</button>
            <button :class="{ on: !nmKeepMatch }" @click="nmKeepMatch = false">{{ t('newMatch.dropMatch') }}</button>
          </div>
          <p v-if="!nmKeepMatch" class="hint warn">{{ t('newMatch.dropWarn') }}</p>

          <div class="sheet-label">{{ t('newMatch.keepTitle') }}</div>
          <label class="switch-row">
            <span>{{ t('newMatch.keepPlayers') }}</span>
            <input type="checkbox" :checked="nmKeepPlayers" @change="nmKeepPlayers = ($event.target as HTMLInputElement).checked" />
          </label>
          <label class="switch-row">
            <span>{{ t('newMatch.keepFormat') }}</span>
            <input type="checkbox" :checked="nmKeepFormat" @change="nmKeepFormat = ($event.target as HTMLInputElement).checked" />
          </label>

          <div class="sheet-actions">
            <button class="btn ghost" @click="newMatchOpen = false">{{ t('common.cancel') }}</button>
            <button class="btn primary" @click="confirmNewMatch">{{ t('newMatch.go') }}</button>
          </div>
        </div>
      </div>
    </Teleport>

    <div v-if="msg" class="toast" :class="msg.ok ? 'ok' : 'err'">{{ msg.text }}</div>
  </div>
</template>
