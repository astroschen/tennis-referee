<script setup lang="ts">
import { watchEffect } from 'vue'
import { useStore } from './store'
import Setup from './components/Setup.vue'
import Scoring from './components/Scoring.vue'
import Stats from './components/Stats.vue'
import History from './components/History.vue'
import More from './components/More.vue'
import NavBar from './components/NavBar.vue'

const store = useStore()

watchEffect(() => {
  document.documentElement.dataset.theme = store.theme
})
</script>

<template>
  <Setup v-if="!store.data" />
  <div v-else class="app">
    <div v-if="store.storageWarning" class="storage-warning">{{ store.storageWarning }}</div>
    <div class="app-body">
      <Scoring v-if="store.page === 'scoring'" />
      <Stats v-else-if="store.page === 'stats'" />
      <History v-else-if="store.page === 'history'" />
      <More v-else-if="store.page === 'more'" />
    </div>
    <NavBar />
  </div>
</template>
