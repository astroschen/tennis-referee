<script setup lang="ts">
import { useStore } from '../store'
import { t } from '../i18n'

const store = useStore()
</script>

<template>
  <Teleport to="body">
    <div v-if="store.letterOpen" class="letter-wrap">
      <div class="letter-modal">
        <div class="letter-stamp">🎾</div>
        <div class="letter-title">{{ t('letter.title') }}</div>
        <div class="letter-body">
          <p>{{ t('letter.p1') }}</p>
          <p>{{ t('letter.p2') }}</p>
          <p>{{ t('letter.p3') }}</p>
          <p>{{ t('letter.p4') }}</p>
          <p>{{ t('letter.p5') }}</p>
          <p class="letter-signature">{{ t('letter.signature') }}</p>
        </div>
        <div class="letter-actions">
          <button class="btn ghost" type="button" @click="store.dismissLetter()">
            {{ t('letter.later') }}
          </button>
          <button class="btn primary" type="button" @click="store.openSupport()">
            {{ t('letter.charge') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
