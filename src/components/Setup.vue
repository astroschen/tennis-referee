<script setup lang="ts">
import { ref } from 'vue'
import { useStore } from '../store'
import { t, teamSideLabel } from '../i18n'
import type { MatchConfig, Mode, Player } from '../types'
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
const tbNoAd = ref(false)
const finalSetFormat = ref<MatchConfig['finalSetFormat']>('tiebreak')
const firstServer = ref<0 | 1>(0)
const firstServerPlayer = ref<[number, number]>([0, 0])
const team0Left = ref(true)
const changeEnds = ref(true)

function switchMode(m: Mode) {
  mode.value = m
  players.value = toDraft(m === 'singles' ? DEFAULT_PLAYERS_SINGLES : DEFAULT_PLAYERS_DOUBLES)
  firstServerPlayer.value = [0, 0]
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
      tbNoAd: tbNoAd.value,
      finalSetFormat: finalSetFormat.value,
      firstServer: firstServer.value,
      firstServerPlayer: [firstServerPlayer.value[0], firstServerPlayer.value[1]],
      team0Left: team0Left.value,
      changeEnds: changeEnds.value,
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
      <div class="seg">
        <button :class="{ on: mode === 'singles' }" @click="switchMode('singles')">{{ t('mode.singles') }}</button>
        <button :class="{ on: mode === 'doubles' }" @click="switchMode('doubles')">{{ t('mode.doubles') }}</button>
      </div>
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

    <template v-if="step === 1">
      <div class="card setup-form">
        <label class="form-label">{{ t('format.setsLabel') }}</label>
        <div class="seg">
          <button :class="{ on: setsToWin === 1 }" @click="setsToWin = 1">{{ t('format.set1') }}</button>
          <button :class="{ on: setsToWin === 2 }" @click="setsToWin = 2">{{ t('format.set2') }}</button>
          <button :class="{ on: setsToWin === 3 }" @click="setsToWin = 3">{{ t('format.set3') }}</button>
        </div>
        <label class="form-label">{{ t('format.gamesLabelTb', { n: gamesPerSet }) }}</label>
        <div class="seg">
          <button :class="{ on: gamesPerSet === 3 }" @click="gamesPerSet = 3">{{ t('format.first3') }}</button>
          <button :class="{ on: gamesPerSet === 4 }" @click="gamesPerSet = 4">{{ t('format.first4') }}</button>
          <button :class="{ on: gamesPerSet === 6 }" @click="gamesPerSet = 6">{{ t('format.first6') }}</button>
        </div>
        <label class="form-label">{{ t('format.adLabel') }}</label>
        <div class="seg">
          <button :class="{ on: !noAd }" @click="noAd = false">{{ t('format.adLong') }}</button>
          <button :class="{ on: noAd }" @click="noAd = true">{{ t('format.noAdLong') }}</button>
        </div>
        <label class="form-label">{{ t('format.finalLabel') }}{{ setsToWin === 1 ? t('format.finalOnly') : '' }}</label>
        <div class="seg">
          <button :class="{ on: finalSetFormat === 'tb5' }" @click="finalSetFormat = 'tb5'">{{ t('format.tb5') }}</button>
          <button :class="{ on: finalSetFormat === 'tiebreak' }" @click="finalSetFormat = 'tiebreak'">{{ t('format.tb7') }}</button>
          <button :class="{ on: finalSetFormat === 'super_tb' }" @click="finalSetFormat = 'super_tb'">{{ t('format.superTb10') }}</button>
          <button :class="{ on: finalSetFormat === 'long' }" @click="finalSetFormat = 'long'">{{ t('format.long2') }}</button>
        </div>
        <label class="form-label">{{ t('format.tbRuleLabel') }}</label>
        <div class="seg">
          <button :class="{ on: !tbNoAd }" @click="tbNoAd = false">{{ t('format.tbWinBy2') }}</button>
          <button :class="{ on: tbNoAd }" @click="tbNoAd = true">{{ t('format.tbNoAd') }}</button>
        </div>
        <label class="form-label">{{ t('format.changeEndsLabel') }}</label>
        <div class="seg">
          <button :class="{ on: changeEnds }" @click="changeEnds = true">{{ t('format.changeEndsOn') }}</button>
          <button :class="{ on: !changeEnds }" @click="changeEnds = false">{{ t('format.changeEndsOff') }}</button>
        </div>
      </div>
    </template>

    <template v-if="step === 2">
      <div class="card setup-form">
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
