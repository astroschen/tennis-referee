<script setup lang="ts">
import { ref } from 'vue'
import { useStore } from '../store'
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
const finalSetFormat = ref<MatchConfig['finalSetFormat']>('tiebreak')
const firstServer = ref<0 | 1>(0)
const firstServerPlayer = ref<[number, number]>([0, 0])
const team0Left = ref(true)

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
      (mode.value === 'singles' ? `选手${i + 1}` : `${i < 2 ? 'A' : 'B'}队${i % 2 === 0 ? 1 : 2}`),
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
      finalSetFormat: finalSetFormat.value,
      firstServer: firstServer.value,
      firstServerPlayer: [firstServerPlayer.value[0], firstServerPlayer.value[1]],
      team0Left: team0Left.value,
    },
    built
  )
}
</script>

<template>
  <div class="setup">
    <header class="setup-header">
      <h1>网球裁判记分</h1>
      <div class="steps">
        <span :class="{ on: step === 0 }">1 选手</span>
        <span :class="{ on: step === 1 }">2 赛制</span>
        <span :class="{ on: step === 2 }">3 开赛</span>
      </div>
    </header>

    <template v-if="step === 0">
      <div class="seg">
        <button :class="{ on: mode === 'singles' }" @click="switchMode('singles')">单打</button>
        <button :class="{ on: mode === 'doubles' }" @click="switchMode('doubles')">双打</button>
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
        <label class="form-label">盘制</label>
        <div class="seg">
          <button :class="{ on: setsToWin === 1 }" @click="setsToWin = 1">1 盘决胜</button>
          <button :class="{ on: setsToWin === 2 }" @click="setsToWin = 2">3 盘 2 胜</button>
          <button :class="{ on: setsToWin === 3 }" @click="setsToWin = 3">5 盘 3 胜</button>
        </div>
        <label class="form-label">每盘局数（6-6 时进入抢七）</label>
        <div class="seg">
          <button :class="{ on: gamesPerSet === 4 }" @click="gamesPerSet = 4">先胜 4 局</button>
          <button :class="{ on: gamesPerSet === 6 }" @click="gamesPerSet = 6">先胜 6 局</button>
        </div>
        <label class="form-label">占先规则</label>
        <div class="seg">
          <button :class="{ on: !noAd }" @click="noAd = false">占先制（AD）</button>
          <button :class="{ on: noAd }" @click="noAd = true">无占先（平分决胜一分）</button>
        </div>
        <label class="form-label">决胜盘格式{{ setsToWin === 1 ? '（本场唯一一盘）' : '' }}</label>
        <div class="seg">
          <button :class="{ on: finalSetFormat === 'tiebreak' }" @click="finalSetFormat = 'tiebreak'">抢七（7 分）</button>
          <button :class="{ on: finalSetFormat === 'super_tb' }" @click="finalSetFormat = 'super_tb'">超级抢十（10 分）</button>
          <button :class="{ on: finalSetFormat === 'long' }" @click="finalSetFormat = 'long'">长盘（净胜 2 局）</button>
        </div>
      </div>
    </template>

    <template v-if="step === 2">
      <div class="card setup-form">
        <label class="form-label">谁先发球</label>
        <div class="seg">
          <button :class="{ on: firstServer === 0 }" @click="firstServer = 0">
            {{ players[0].name.trim() || 'A 方' }}{{ mode === 'doubles' ? '（A 队）' : '' }}
          </button>
          <button :class="{ on: firstServer === 1 }" @click="firstServer = 1">
            {{ mode === 'doubles' ? players[2].name.trim() || 'B 队' : players[1].name.trim() || 'B 方' }}
          </button>
        </div>
        <template v-if="mode === 'doubles'">
          <label class="form-label">A 队先发球的选手</label>
          <div class="seg">
            <button
              v-for="i in [0, 1]"
              :key="i"
              :class="{ on: firstServerPlayer[0] === i }"
              @click="firstServerPlayer = [i, firstServerPlayer[1]]"
            >
              {{ players[i].name.trim() || `A队${i + 1}` }}
            </button>
          </div>
          <label class="form-label">B 队先发球的选手</label>
          <div class="seg">
            <button
              v-for="i in [0, 1]"
              :key="i"
              :class="{ on: firstServerPlayer[1] === i }"
              @click="firstServerPlayer = [firstServerPlayer[0], i]"
            >
              {{ players[2 + i].name.trim() || `B队${i + 1}` }}
            </button>
          </div>
        </template>
        <label class="form-label">场地站位（示意图视角，换边后自动交换）</label>
        <div class="seg">
          <button :class="{ on: team0Left }" @click="team0Left = true">
            {{ players[0].name.trim() || 'A 方' }} 在左半场
          </button>
          <button :class="{ on: !team0Left }" @click="team0Left = false">
            {{ players[0].name.trim() || 'A 方' }} 在右半场
          </button>
        </div>
        <p class="hint">
          提示：记分中可随时点「撤销一分」纠正误操作；换边、发球方、局点等状态会自动提示，场地图会随换边自动交换站位。
        </p>
      </div>
    </template>

    <div class="setup-nav">
      <button v-if="step > 0" class="btn ghost" @click="step = step - 1">上一步</button>
      <button v-if="step < 2" class="btn primary" @click="step = step + 1">下一步</button>
      <button v-else class="btn primary start" @click="start">开始比赛</button>
    </div>
  </div>
</template>
