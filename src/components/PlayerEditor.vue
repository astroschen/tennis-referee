<script setup lang="ts">
import { PALETTE } from '../palette'
import AvatarPicker from './AvatarPicker.vue'

export interface PlayerDraft {
  name: string
  color: string
  traits: string[]
  note: string
  customTrait: string
  avatar?: string
}

const props = defineProps<{
  p: PlayerDraft
  idx: number
  team: 0 | 1
  doubles: boolean
}>()

const emit = defineEmits<{
  (e: 'change', patch: Partial<PlayerDraft>): void
}>()

const PRESET_TRAITS = [
  '左手拍',
  '右手拍',
  '戴眼镜',
  '帽子',
  '长发',
  '胡须',
  '发带',
  '护腕',
  '反手切削',
  '上网型',
  '底线型',
]

const teamLabel = () =>
  props.doubles ? `${props.team === 0 ? 'A' : 'B'}队 ${props.idx % 2 === 0 ? 1 : 2}` : props.team === 0 ? 'A 方' : 'B 方'

function toggleTrait(t: string) {
  const has = props.p.traits.includes(t)
  emit('change', { traits: has ? props.p.traits.filter((x) => x !== t) : [...props.p.traits, t] })
}

function addCustom() {
  const t = props.p.customTrait.trim()
  if (t && !props.p.traits.includes(t)) emit('change', { traits: [...props.p.traits, t], customTrait: '' })
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') addCustom()
}
</script>

<template>
  <div class="card player-editor">
    <div class="player-editor-head">
      <span class="team-badge" :class="`t${team}`">{{ teamLabel() }}</span>
    </div>
    <AvatarPicker
      :avatar="p.avatar"
      :name="p.name"
      :color="p.color"
      @change="(v) => emit('change', { avatar: v })"
    />
    <div class="field-row">
      <input
        class="input name-input"
        placeholder="输入名字"
        :value="p.name"
        @input="emit('change', { name: ($event.target as HTMLInputElement).value })"
      />
    </div>
    <div class="swatches">
      <button
        v-for="c in PALETTE"
        :key="c.key"
        :title="c.name"
        class="swatch"
        :class="{ sel: p.color === c.key }"
        :style="{ background: c.main }"
        @click="emit('change', { color: c.key })"
      ></button>
    </div>
    <div class="traits">
      <button
        v-for="t in PRESET_TRAITS"
        :key="t"
        class="chip"
        :class="{ on: p.traits.includes(t) }"
        @click="toggleTrait(t)"
      >
        {{ t }}
      </button>
      <button
        v-for="t in p.traits.filter((x) => !PRESET_TRAITS.includes(x))"
        :key="t"
        class="chip on"
        @click="toggleTrait(t)"
      >
        {{ t }} ×
      </button>
    </div>
    <div class="field-row">
      <input
        class="input"
        placeholder="自定义特征，回车添加"
        :value="p.customTrait"
        @input="emit('change', { customTrait: ($event.target as HTMLInputElement).value })"
        @keydown="onKeydown"
      />
      <button class="btn small" @click="addCustom">添加</button>
    </div>
    <input
      class="input"
      placeholder="备注（选填），如：红衣、发球上网多"
      :value="p.note"
      @input="emit('change', { note: ($event.target as HTMLInputElement).value })"
    />
  </div>
</template>
