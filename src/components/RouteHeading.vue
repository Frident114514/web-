<script setup lang="ts">
import { winter, lihuWalk } from '../domain/presets'
defineProps<{ title: string }>()
</script>
<template>
  <h1 class="trip-title">
    <span class="brush">{{ title }}</span
    ><span v-if="title === winter.title" class="ink-seal" aria-hidden="true">冬</span
    ><span v-else-if="title === lihuWalk.title" class="ink-seal" aria-hidden="true">暮</span>
  </h1>
</template>
