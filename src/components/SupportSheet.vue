<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../store'
import { t } from '../i18n'

const store = useStore()

// public/ 下的静态资源：拼 BASE_URL 以兼容 GitHub Pages 子路径
const wechatUrl = computed(() => `${import.meta.env.BASE_URL}qr/wechat.png`)
const alipayUrl = computed(() => `${import.meta.env.BASE_URL}qr/alipay.png`)
</script>

<template>
  <Teleport to="body">
    <div v-if="store.supportOpen" class="sheet-wrap" @click.self="store.closeSupport()">
      <div class="sheet support-sheet">
        <div class="sheet-title">{{ t('support.title') }}</div>
        <p class="support-sub">{{ t('support.sub') }}</p>
        <div class="pay-grid">
          <div class="pay-card">
            <div class="pay-label pay-label-wechat">{{ t('support.wechat') }}</div>
            <img class="pay-qr" :src="wechatUrl" :alt="t('support.wechat')" />
            <div class="pay-hint">{{ t('support.wechatHint') }}</div>
          </div>
          <div class="pay-card">
            <div class="pay-label pay-label-alipay">{{ t('support.alipay') }}</div>
            <img class="pay-qr" :src="alipayUrl" :alt="t('support.alipay')" />
            <div class="pay-hint">{{ t('support.alipayHint') }}</div>
          </div>
        </div>
        <p class="support-hint">{{ t('support.hint') }}</p>
        <div class="sheet-actions">
          <button class="btn" type="button" @click="store.closeSupport()">
            {{ t('support.close') }}
          </button>
          <button class="btn ghost" type="button" @click="store.openLetter()">
            {{ t('support.readLetter') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
