<script setup lang="ts">
defineProps<{ label?: string }>()
</script>
<template>
  <svg
    class="postmark"
    viewBox="0 0 130 88"
    fill="none"
    :class="{ earned: label }"
    role="img"
    :aria-label="label ? '已收集' + label : '尚未收集'"
  >
    <g stroke="currentColor" stroke-linecap="round">
      <circle cx="44" cy="44" r="40" stroke-width="1.65" stroke-dasharray="55 1 38 1 26 1 4 1" />
      <circle cx="44" cy="44" r="34" stroke-width="1" stroke-dasharray="5 3" />
      <path
        v-for="i in 4"
        :key="i"
        :transform="'translate(0 ' + (i * 10 - 25) + ')'"
        d="M79 46 C101 57 108 31 128 40"
        stroke-width="1.2"
      />
    </g>
    <g v-if="label" transform="rotate(-12 44 44)" fill="currentColor">
      <text x="44" y="54" text-anchor="middle" font-size="28" class="brush">{{ label }}</text>
      <path d="M31 26h26M32 62h24" stroke="currentColor" />
    </g>
  </svg>
</template>
