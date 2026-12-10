<script setup lang="ts">
import { useStore, type Page } from '../store'
import { t, type MessageKey } from '../i18n'

const store = useStore()

const TABS: Page[] = ['scoring', 'stats', 'history', 'more']
const TAB_LABEL: Record<Page, MessageKey> = {
  scoring: 'nav.scoring',
  stats: 'nav.stats',
  history: 'nav.history',
  more: 'nav.more',
}
</script>

<template>
  <nav class="navbar">
    <button
      v-for="tab in TABS"
      :key="tab"
      class="navtab"
      :class="{ active: store.page === tab }"
      @click="store.setPage(tab)"
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <template v-if="tab === 'scoring'">
          <circle cx="12" cy="12" r="8.2" />
          <path d="M5.5 8.5c4 2.6 9 2.6 13 0" />
          <path d="M5.5 15.5c4-2.6 9-2.6 13 0" />
        </template>
        <template v-else-if="tab === 'stats'">
          <path d="M5 19V11" />
          <path d="M12 19V5" />
          <path d="M19 19V14" />
        </template>
        <template v-else-if="tab === 'history'">
          <circle cx="12" cy="12" r="8.2" />
          <path d="M12 7.5V12l3.2 2.2" />
        </template>
        <template v-else>
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle cx="15" cy="7" r="2" />
          <circle cx="9" cy="17" r="2" />
        </template>
      </svg>
      <span>{{ t(TAB_LABEL[tab]) }}</span>
    </button>
  </nav>
</template>
