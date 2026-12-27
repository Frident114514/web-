<script setup lang="ts">
import { useMediaUrl } from '../services/ui'
import type { Spot } from '../domain/spots'
import SpotArt from './SpotArt.vue'
const props = defineProps<{ media?: string; spot: Spot }>()
const { url } = useMediaUrl(() => props.media)
</script>
<template>
  <img v-if="url" class="art" :src="url" :alt="spot.name" loading="lazy" /><SpotArt
    v-else
    :spot="spot"
  />
</template>
<style scoped>
img {
  object-fit: cover;
}
</style>
