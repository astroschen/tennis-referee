<script setup lang="ts">
import { PALETTE } from '../palette'
import { PRESET_TRAITS, colorName, t, traitLabel } from '../i18n'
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

// 预设特征定义在 i18n.ts：数据里存中文原文，英文界面下只翻译显示

const teamLabel = () => {
  const letter = props.team === 0 ? 'A' : 'B'
  return props.doubles
    ? t('team.teamPlayer', { team: letter, n: props.idx % 2 === 0 ? 1 : 2 })
    : t('team.side', { team: letter })
}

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
        :placeholder="t('editor.namePlaceholder')"
        :value="p.name"
        @input="emit('change', { name: ($event.target as HTMLInputElement).value })"
      />
    </div>
    <div class="swatches">
      <button
        v-for="c in PALETTE"
        :key="c.key"
        :title="colorName(c.key)"
        class="swatch"
        :class="{ sel: p.color === c.key }"
        :style="{ background: c.main }"
        @click="emit('change', { color: c.key })"
      ></button>
    </div>
    <div class="traits">
      <button
        v-for="trait in PRESET_TRAITS"
        :key="trait"
        class="chip"
        :class="{ on: p.traits.includes(trait) }"
        @click="toggleTrait(trait)"
      >
        {{ traitLabel(trait) }}
      </button>
      <button
        v-for="trait in p.traits.filter((x) => !PRESET_TRAITS.includes(x))"
        :key="trait"
        class="chip on"
        @click="toggleTrait(trait)"
      >
        {{ traitLabel(trait) }} ×
      </button>
    </div>
    <div class="field-row">
      <input
        class="input"
        :placeholder="t('editor.customPlaceholder')"
        :value="p.customTrait"
        @input="emit('change', { customTrait: ($event.target as HTMLInputElement).value })"
        @keydown="onKeydown"
      />
      <button class="btn small" @click="addCustom">{{ t('editor.add') }}</button>
    </div>
    <input
      class="input"
      :placeholder="t('editor.notePlaceholder')"
      :value="p.note"
      @input="emit('change', { note: ($event.target as HTMLInputElement).value })"
    />
  </div>
</template>
