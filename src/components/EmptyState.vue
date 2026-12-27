<script setup lang="ts">
import { Map as MapIcon } from 'lucide-vue-next'
defineProps<{ title: string; hint?: string; target?: string; label?: string }>()
</script>
<template>
  <section class="empty">
    <MapIcon class="empty-icon" />
    <h2>{{ title }}</h2>
    <p v-if="hint">{{ hint }}</p>
    <RouterLink class="primary" :to="target || '/journal'">{{ label || '回到手账' }}</RouterLink>
  </section>
</template>
