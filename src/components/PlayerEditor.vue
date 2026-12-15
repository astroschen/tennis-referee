<script setup lang="ts">
import { traitLabel, t } from '../i18n'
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

const teamLabel = () => {
  const letter = props.team === 0 ? 'A' : 'B'
  return props.doubles
    ? t('team.teamPlayer', { team: letter, n: props.idx % 2 === 0 ? 1 : 2 })
    : t('team.side', { team: letter })
}

function addCustom() {
  const t = props.p.customTrait.trim()
  if (t && !props.p.traits.includes(t)) emit('change', { traits: [...props.p.traits, t], customTrait: '' })
}

function removeTrait(trait: string) {
  emit('change', { traits: props.p.traits.filter((x) => x !== trait) })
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
    <div class="avatar-name-row">
      <AvatarPicker
        :avatar="p.avatar"
        :name="p.name || '?'"
        :color="p.color"
        @change="(v) => emit('change', { avatar: v })"
        @color-change="(c) => emit('change', { color: c })"
      />
      <input
        class="input name-input"
        :placeholder="t('editor.namePlaceholder')"
        :value="p.name"
        @input="emit('change', { name: ($event.target as HTMLInputElement).value })"
      />
    </div>
    <p class="hint avatar-hint">{{ t('editor.avatarHint') }}</p>
    <div v-if="p.traits.length" class="traits">
      <button v-for="trait in p.traits" :key="trait" class="chip on" @click="removeTrait(trait)">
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
