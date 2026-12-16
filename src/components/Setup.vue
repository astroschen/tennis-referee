<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useStore } from '../store'
import { presetSummary, t, teamSideLabel } from '../i18n'
import { changeEndsRuleOf, tiebreakTargetOf } from '../engine'
import type { ChangeEndsRule, FormatPreset, MatchConfig, Mode, Player } from '../types'
import PlayerEditor, { type PlayerDraft } from './PlayerEditor.vue'

const store = useStore()

const DEFAULT_PLAYERS_SINGLES = [
  { name: '', color: 'red', traits: [] as string[], note: '' },
  { name: '', color: 'blue', traits: [] as string[], note: '' },
]

const DEFAULT_PLAYERS_DOUBLES = [
  { name: '', color: 'red', traits: [] as string[], note: '' },
  { name: '', color: 'amber', traits: [] as string[], note: '' },
  { name: '', color: 'blue', traits: [] as string[], note: '' },
  { name: '', color: 'teal', traits: [] as string[], note: '' },
]

function toDraft(ps: typeof DEFAULT_PLAYERS_SINGLES): PlayerDraft[] {
  return ps.map((p) => ({ ...p, traits: [...p.traits], customTrait: '' }))
}

const step = ref(0)
const mode = ref<Mode>('singles')
const players = ref<PlayerDraft[]>(toDraft(DEFAULT_PLAYERS_SINGLES))
const setsToWin = ref(2)
const gamesPerSet = ref(6)
const noAd = ref(false)
const tbRule = ref<'winBy2' | 'firstTo'>('winBy2')
const tbTarget = ref(7)
const tiebreakSets = ref(false)
const changeEndsRule = ref<ChangeEndsRule>('standard')
const finalSetFormat = ref<MatchConfig['finalSetFormat']>('tiebreak')
const firstServer = ref<0 | 1>(0)
const firstServerPlayer = ref<[number, number]>([0, 0])
const team0Left = ref(true)
const toast = ref('')
// 折叠区：更多规则 / 预设赛制（保持首屏精简）
const moreOpen = ref(false)
const presetsOpen = ref(false)
const newPresetOpen = ref(false)
// 长盘没有抢局目标分/决胜规则，不适用
const tbRuleApplies = computed(() => finalSetFormat.value !== 'long')

function currentFormat(): FormatPreset['config'] {
  return {
    mode: mode.value,
    setsToWin: setsToWin.value,
    gamesPerSet: gamesPerSet.value,
    noAd: noAd.value,
    tbRule: tbRule.value,
    tbTarget: tbTarget.value,
    tiebreakSets: tiebreakSets.value,
    finalSetFormat: finalSetFormat.value,
    changeEndsRule: changeEndsRule.value,
  }
}

function applyFormat(f: FormatPreset['config']) {
  moreOpen.value = false
  presetsOpen.value = false
  newPresetOpen.value = false
  mode.value = f.mode
  setsToWin.value = f.setsToWin
  gamesPerSet.value = f.gamesPerSet
  noAd.value = f.noAd
  tbRule.value = f.tbRule ?? 'winBy2'
  tbTarget.value = typeof f.tbTarget === 'number' && f.tbTarget >= 1 ? f.tbTarget : tiebreakTargetOf(f.finalSetFormat)
  tiebreakSets.value = f.tiebreakSets ?? false
  finalSetFormat.value = f.finalSetFormat
  changeEndsRule.value = f.changeEndsRule ?? changeEndsRuleOf({ ...f, tiebreakSets: f.tiebreakSets ?? false } as MatchConfig)
}

function formatSummary(): string {
  const base = presetSummary(currentFormat())
  const ad = noAd.value ? t('format.noAdLong') : t('format.adLong')
  // 整盘抢局时 presetSummary 已含目标分与决胜规则，不再重复追加
  const tb = tbRuleApplies.value && !tiebreakSets.value
    ? tbRule.value === 'firstTo' ? t('format.tbNoAd') : t('format.tbWinBy2')
    : ''
  return [base, ad, tb].filter(Boolean).join(' · ')
}

// 换边规则的可读说明（随所选规则变化）
function changeEndsHint(): string {
  switch (changeEndsRule.value) {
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

function switchMode(m: Mode) {
  if (mode.value === m) return
  mode.value = m
  // 切换单双打时选手人数不同，用默认名单重建（保留过的选手在进入本页时已恢复）
  players.value = toDraft(m === 'singles' ? DEFAULT_PLAYERS_SINGLES : DEFAULT_PLAYERS_DOUBLES)
  firstServerPlayer.value = [0, 0]
}

// 新开比赛带来的预填（保留选手 / 保留赛制 / 预设赛制）
onMounted(() => {
  const pre = store.takeSetupPrefill()
  if (!pre) return
  if (pre.format) applyFormat(pre.format)
  if (pre.players?.length) {
    mode.value = pre.players.length === 4 ? 'doubles' : 'singles'
    players.value = pre.players.map((p) => ({
      name: p.name,
      color: p.color,
      traits: [...p.traits],
      note: p.note,
      customTrait: '',
      ...(p.avatar ? { avatar: p.avatar } : {}),
    }))
    firstServerPlayer.value = [0, 0]
  }
})

// ---- 预设赛制 ----
const presetName = ref('')
function savePreset() {
  const name = presetName.value.trim()
  store.savePreset(name, currentFormat())
  toast.value = t('setup.presetApplied', { name: name || t('preset.defaultName') })
  presetName.value = ''
  window.setTimeout(() => (toast.value = ''), 2500)
}
function applyPreset(p: FormatPreset) {
  applyFormat(p.config)
  toast.value = t('setup.presetApplied', { name: p.name })
  window.setTimeout(() => (toast.value = ''), 2500)
}
function deletePreset(id: string) {
  store.deletePreset(id)
}

function patchPlayer(i: number, patch: Partial<PlayerDraft>) {
  players.value = players.value.map((p, j) => (j === i ? { ...p, ...patch } : p))
}

function teamOfIndex(i: number): 0 | 1 {
  return (mode.value === 'singles' ? i : i < 2 ? 0 : 1) as 0 | 1
}

function start() {
  const built: Player[] = players.value.map((p, i) => ({
    name:
      p.name.trim() ||
      (mode.value === 'singles'
        ? t('setup.defaultPlayer', { n: i + 1 })
        : t('team.teamPlayerShort', { team: i < 2 ? 'A' : 'B', n: i % 2 === 0 ? 1 : 2 })),
    color: p.color,
    traits: p.traits,
    note: p.note.trim(),
    ...(p.avatar ? { avatar: p.avatar } : {}),
  }))
  store.startMatch(
    {
      mode: mode.value,
      setsToWin: setsToWin.value,
      gamesPerSet: gamesPerSet.value,
      noAd: noAd.value,
      tbRule: tbRule.value,
      tbTarget: tbTarget.value,
      tiebreakSets: tiebreakSets.value,
      finalSetFormat: finalSetFormat.value,
      firstServer: firstServer.value,
      firstServerPlayer: [firstServerPlayer.value[0], firstServerPlayer.value[1]],
      team0Left: team0Left.value,
      changeEndsRule: changeEndsRule.value,
    },
    built
  )
}
</script>

<template>
  <div class="setup">
    <header class="setup-header">
      <div class="setup-lang" role="group" :aria-label="t('more.langLabel')">
        <button type="button" :class="{ on: store.lang === 'zh' }" @click="store.setLang('zh')">中文</button>
        <button type="button" :class="{ on: store.lang === 'en' }" @click="store.setLang('en')">English</button>
      </div>
      <h1>{{ t('app.title') }}</h1>
      <div class="steps">
        <span :class="{ on: step === 0 }">{{ t('setup.step1') }}</span>
        <span :class="{ on: step === 1 }">{{ t('setup.step2') }}</span>
        <span :class="{ on: step === 2 }">{{ t('setup.step3') }}</span>
      </div>
    </header>

    <template v-if="step === 0">
      <div class="card setup-form">
        <label class="form-label">{{ t('mode.singles') }} / {{ t('mode.doubles') }}</label>
        <div class="seg">
          <button :class="{ on: mode === 'singles' }" @click="switchMode('singles')">{{ t('mode.singles') }}</button>
          <button :class="{ on: mode === 'doubles' }" @click="switchMode('doubles')">{{ t('mode.doubles') }}</button>
        </div>
        <label class="form-label">{{ t('format.setsLabel') }}</label>
        <div class="seg">
          <button :class="{ on: setsToWin === 1 }" @click="setsToWin = 1">{{ t('format.set1') }}</button>
          <button :class="{ on: setsToWin === 2 }" @click="setsToWin = 2">{{ t('format.set2') }}</button>
          <button :class="{ on: setsToWin === 3 }" @click="setsToWin = 3">{{ t('format.set3') }}</button>
        </div>
        <template v-if="!tiebreakSets">
          <label class="form-label">{{ t('format.gamesLabelTb', { n: gamesPerSet }) }}</label>
          <div class="seg">
            <button :class="{ on: gamesPerSet === 3 }" @click="gamesPerSet = 3">{{ t('format.first3') }}</button>
            <button :class="{ on: gamesPerSet === 4 }" @click="gamesPerSet = 4">{{ t('format.first4') }}</button>
            <button :class="{ on: gamesPerSet === 6 }" @click="gamesPerSet = 6">{{ t('format.first6') }}</button>
          </div>
        </template>
        <label class="form-label">{{ t('format.adLabel') }}</label>
        <div class="seg">
          <button :class="{ on: !noAd }" @click="noAd = false">{{ t('format.adLong') }}</button>
          <button :class="{ on: noAd }" @click="noAd = true">{{ t('format.noAdLong') }}</button>
        </div>
        <label class="form-label">{{ t('format.tbSetsLabel') }}</label>
        <div class="seg">
          <button :class="{ on: !tiebreakSets }" @click="tiebreakSets = false">{{ t('format.tbSetsOff') }}</button>
          <button :class="{ on: tiebreakSets }" @click="tiebreakSets = true">{{ t('format.tbSetsOn') }}</button>
        </div>
        <template v-if="tiebreakSets">
          <p class="hint">{{ t('format.tbSetsHint') }}</p>
          <label class="form-label">{{ t('format.tbTargetLabel') }}</label>
          <div class="seg">
            <button :class="{ on: tbTarget === 7 }" @click="tbTarget = 7">{{ t('format.tb7Short') }}</button>
            <button :class="{ on: tbTarget === 10 }" @click="tbTarget = 10">{{ t('format.superTb') }}</button>
            <button :class="{ on: tbTarget === 11 }" @click="tbTarget = 11">{{ t('format.tb11') }}</button>
            <button :class="{ on: tbTarget !== 7 && tbTarget !== 10 && tbTarget !== 11 }" @click="tbTarget = 5">{{ t('format.custom') }}</button>
          </div>
          <div v-if="tbTarget !== 7 && tbTarget !== 10 && tbTarget !== 11" class="seg custom-target">
            <button type="button" @click="tbTarget = Math.max(1, tbTarget - 1)">−</button>
            <span class="custom-val">{{ tbTarget }}</span>
            <button type="button" @click="tbTarget = Math.min(99, tbTarget + 1)">＋</button>
          </div>
        </template>
        <template v-else>
          <label class="form-label">{{ t('format.finalLabel') }}{{ setsToWin === 1 ? t('format.finalOnly') : '' }}</label>
          <div class="seg">
            <button :class="{ on: finalSetFormat === 'tb5' }" @click="finalSetFormat = 'tb5'">{{ t('format.tb5') }}</button>
            <button :class="{ on: finalSetFormat === 'tiebreak' }" @click="finalSetFormat = 'tiebreak'">{{ t('format.tb7') }}</button>
            <button :class="{ on: finalSetFormat === 'super_tb' }" @click="finalSetFormat = 'super_tb'">{{ t('format.superTb10') }}</button>
            <button :class="{ on: finalSetFormat === 'long' }" @click="finalSetFormat = 'long'">{{ t('format.long2') }}</button>
          </div>
        </template>

        <button class="fold-toggle" type="button" @click="moreOpen = !moreOpen">
          <span class="fold-arrow" :class="{ open: moreOpen }">▸</span>{{ t('setup.moreRules') }}
          <span v-if="!moreOpen" class="fold-summary">{{ tbRuleApplies ? presetSummary(currentFormat()) : '' }}</span>
        </button>
        <template v-if="moreOpen">
          <p v-if="!tbRuleApplies && !tiebreakSets" class="hint">{{ t('setup.moreRulesHint') }}</p>
          <template v-if="tbRuleApplies || tiebreakSets">
            <label class="form-label">{{ t('format.tbRuleLabel') }}</label>
            <div class="seg">
              <button :class="{ on: tbRule === 'winBy2' }" @click="tbRule = 'winBy2'">{{ t('format.tbWinBy2') }}</button>
              <button :class="{ on: tbRule === 'firstTo' }" @click="tbRule = 'firstTo'">{{ t('format.tbNoAd') }}</button>
            </div>
          </template>
          <label class="form-label">{{ t('format.changeEndsLabel') }}</label>
          <div class="seg ce-seg">
            <button :class="{ on: changeEndsRule === 'standard' }" @click="changeEndsRule = 'standard'">{{ t('format.ceStandard') }}</button>
            <button :class="{ on: changeEndsRule === 'perSet' }" @click="changeEndsRule = 'perSet'">{{ t('format.cePerSet') }}</button>
            <button :class="{ on: changeEndsRule === 'tbOnly' }" @click="changeEndsRule = 'tbOnly'">{{ t('format.ceTbOnly') }}</button>
            <button :class="{ on: changeEndsRule === 'never' }" @click="changeEndsRule = 'never'">{{ t('format.ceNever') }}</button>
          </div>
          <p class="hint ce-hint">{{ changeEndsHint() }}</p>
          <label class="form-label">{{ t('setup.pure') }}</label>
          <div class="seg">
            <button :class="{ on: !store.pureMode }" @click="store.setPureMode(false)">{{ t('common.off') }}</button>
            <button :class="{ on: store.pureMode }" @click="store.setPureMode(true)">{{ t('common.on') }}</button>
          </div>
        </template>

        <button class="fold-toggle" type="button" @click="presetsOpen = !presetsOpen">
          <span class="fold-arrow" :class="{ open: presetsOpen }">▸</span>
          {{ store.presets.length ? t('setup.presetsTitle') : t('setup.presetsShow') }}
          <span v-if="!presetsOpen && store.presets.length" class="fold-summary">{{ store.presets.length }}</span>
        </button>
        <template v-if="presetsOpen">
          <p class="hint">{{ t('preset.hint') }}</p>
          <template v-if="store.presets.length">
            <div v-for="p in store.presets" :key="p.id" class="preset-row">
              <span class="preset-name">{{ p.name }}</span>
              <span class="preset-desc">{{ presetSummary(p.config) }}</span>
              <button class="btn small" @click="applyPreset(p)">{{ t('setup.presetUse') }}</button>
              <button class="btn small ghost danger" @click="deletePreset(p.id)">{{ t('setup.presetDelete') }}</button>
            </div>
          </template>
          <button v-if="!newPresetOpen" class="btn small ghost" type="button" @click="newPresetOpen = true">
            {{ t('setup.saveCurrentAsPreset') }}
          </button>
          <div v-else class="field-row preset-save">
            <input class="input" :placeholder="t('setup.presetNamePlaceholder')" v-model="presetName" />
            <button class="btn small" @click="savePreset">{{ t('setup.presetSave') }}</button>
          </div>
        </template>
        <p v-if="toast" class="hint ok">{{ toast }}</p>
      </div>
    </template>

    <template v-if="step === 1">
      <div class="setup-players">
        <PlayerEditor
          v-for="(p, i) in players"
          :key="i"
          :p="p"
          :idx="i"
          :team="teamOfIndex(i)"
          :doubles="mode === 'doubles'"
          @change="(patch) => patchPlayer(i, patch)"
        />
      </div>
    </template>

    <template v-if="step === 2">
      <div class="card setup-form">
        <p class="format-summary">
          <span class="format-summary-label">{{ t('setup.formatSummaryLabel') }}</span>
          <span class="format-summary-text">{{ formatSummary() }}</span>
        </p>
        <label class="form-label">{{ t('setup.whoServes') }}</label>
        <div class="seg">
          <button :class="{ on: firstServer === 0 }" @click="firstServer = 0">
            {{ players[0].name.trim() || teamSideLabel(0) }}{{ mode === 'doubles' ? t('setup.whoServesTeamA') : '' }}
          </button>
          <button :class="{ on: firstServer === 1 }" @click="firstServer = 1">
            {{ players[mode === 'doubles' ? 2 : 1].name.trim() || teamSideLabel(1) }}
          </button>
        </div>
        <template v-if="mode === 'doubles'">
          <label class="form-label">{{ t('setup.firstServerTeamA') }}</label>
          <div class="seg">
            <button
              v-for="i in [0, 1]"
              :key="i"
              :class="{ on: firstServerPlayer[0] === i }"
              @click="firstServerPlayer = [i, firstServerPlayer[1]]"
            >
              {{ players[i].name.trim() || t('team.teamPlayerShort', { team: 'A', n: i + 1 }) }}
            </button>
          </div>
          <label class="form-label">{{ t('setup.firstServerTeamB') }}</label>
          <div class="seg">
            <button
              v-for="i in [0, 1]"
              :key="i"
              :class="{ on: firstServerPlayer[1] === i }"
              @click="firstServerPlayer = [firstServerPlayer[0], i]"
            >
              {{ players[2 + i].name.trim() || t('team.teamPlayerShort', { team: 'B', n: i + 1 }) }}
            </button>
          </div>
        </template>
        <label class="form-label">{{ t('setup.sidesLabel') }}</label>
        <div class="seg">
          <button :class="{ on: team0Left }" @click="team0Left = true">
            {{ t('setup.sideLeft', { name: players[0].name.trim() || teamSideLabel(0) }) }}
          </button>
          <button :class="{ on: !team0Left }" @click="team0Left = false">
            {{ t('setup.sideRight', { name: players[0].name.trim() || teamSideLabel(0) }) }}
          </button>
        </div>
        <p class="hint">{{ t('setup.hint') }}</p>
      </div>
    </template>

    <div class="setup-nav">
      <button v-if="step > 0" class="btn ghost" @click="step = step - 1">{{ t('setup.back') }}</button>
      <button v-if="step < 2" class="btn primary" @click="step = step + 1">{{ t('setup.next') }}</button>
      <button v-else class="btn primary start" @click="start">{{ t('setup.start') }}</button>
    </div>
  </div>
</template>
