<script setup lang="ts">
import { ref, watch } from 'vue'
import type { Spot } from '../domain/spots'
import { sourceRect } from '../domain/spotArt'
const props = defineProps<{ spot: Spot }>()
const broken = ref(false)
watch(
  () => props.spot.art,
  () => {
    broken.value = false
  },
)
const base = import.meta.env.BASE_URL
function box() {
  const { x, y, w, h } = sourceRect(props.spot, 400, 300)
  return [x + 1, y + 1, w - 2, h - 2].join(' ')
}
</script>
<template>
  <span class="art" aria-hidden="true">
    <span v-if="broken" class="brush">{{ spot.stamp }}</span>
    <img v-else-if="spot.campus === 'LIHU'" :src="base + spot.art" alt="" @error="broken = true" />
    <svg v-else :viewBox="box()" preserveAspectRatio="xMidYMid slice">
      <image :href="base + spot.art" width="400" height="300" @error="broken = true" />
    </svg>
  </span>
</template>
<style scoped>
.art img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.7s var(--ease);
}
</style>
