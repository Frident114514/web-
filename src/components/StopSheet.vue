<script setup lang="ts">
import { ref } from 'vue'
const expanded = defineModel<boolean>({ default: false })
const drag = ref(0)
let start: number | undefined
let moved = false
function down(e: PointerEvent) {
  start = e.clientY
  moved = false
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (start === undefined) return
  const delta = e.clientY - start
  if (Math.abs(delta) > 6) moved = true
  if (moved) drag.value = Math.max(-36, Math.min(36, delta * 0.4))
}
function release() {
  if (Math.abs(drag.value) > 12) expanded.value = drag.value < 0
  start = undefined
  drag.value = 0
}
function toggle(e: MouseEvent) {
  if (!moved || !e.detail) expanded.value = !expanded.value
  moved = false
}
</script>
<template>
  <section class="sheet" :class="{ expanded }" :style="{ '--drag': drag + 'px' }">
    <button
      type="button"
      class="sheet-handle"
      :aria-expanded="expanded"
      :aria-label="expanded ? '收起面板' : '展开面板'"
      @click="toggle"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="release"
      @pointercancel="release"
    >
      <span />
    </button>
    <slot :expanded="expanded" />
  </section>
</template>
