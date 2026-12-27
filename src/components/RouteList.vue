<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { GripVertical, ChevronUp, ChevronDown, X } from 'lucide-vue-next'
import { pad } from '../domain/presets'
import type { Spot } from '../domain/spots'
import { moveStop, removeStop } from '../domain/trips'
import SpotArt from './SpotArt.vue'
const props = defineProps<{ stops: Spot[]; active: string; focus?: string; disabled: boolean }>()
const emit = defineEmits<{ save: [codes: string[]]; hover: [code: string] }>()
const list = ref<HTMLOListElement>()
const from = ref(-1),
  to = ref(-1),
  dy = ref(0)
let y = 0
function begin(e: PointerEvent, i: number) {
  if (props.disabled || e.button !== 0) return
  from.value = to.value = i
  y = e.clientY
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (from.value < 0 || !list.value) return
  dy.value = e.clientY - y
  const items = [...list.value.children]
  let distance = Infinity
  items.forEach((node, i) => {
    const el = node as HTMLElement
    const middle =
      el.getBoundingClientRect().top + el.offsetHeight / 2 - (from.value === i ? dy.value : 0)
    if (Math.abs(e.clientY - middle) < distance) {
      to.value = i
      distance = Math.abs(e.clientY - middle)
    }
  })
}
function cancel() {
  from.value = -1
  to.value = -1
  dy.value = 0
}
function drop() {
  if (from.value >= 0 && from.value !== to.value) reorder(from.value, to.value)
  cancel()
}
const codes = () => props.stops.map((s) => s.code)
function reorder(a: number, b: number) {
  emit('save', moveStop(codes(), a, b))
}
watch(
  () => props.focus,
  async (code) => {
    if (!code) return
    await nextTick()
    const row = Array.from(list.value?.querySelectorAll<HTMLElement>('li') || []).find(
      (el) => el.dataset.code === code,
    )
    row?.scrollIntoView({ block: 'nearest' })
    row?.focus({ preventScroll: true })
  },
  { immediate: true },
)
</script>
<template>
  <ol ref="list" class="stop-list" aria-label="站点顺序">
    <li
      v-for="(s, i) in stops"
      :key="s.code"
      :data-code="s.code"
      :class="{ on: active === s.code, held: from === i, target: to === i && from !== i }"
      :style="{ transform: from === i ? 'translateY(' + dy + 'px)' : '' }"
      tabindex="-1"
      @mouseenter="emit('hover', s.code)"
      @mouseleave="emit('hover', '')"
      @focusin="emit('hover', s.code)"
      @focusout="emit('hover', '')"
    >
      <span
        class="grip"
        aria-hidden="true"
        @pointerdown="begin($event, i)"
        @pointermove="move"
        @pointerup="drop"
        @pointercancel="cancel"
        ><GripVertical
      /></span>
      <em>{{ pad(i + 1) }}</em
      ><SpotArt :spot="s" />
      <strong>{{ s.name }}</strong>
      <button
        class="icon"
        :disabled="i === 0 || disabled"
        :aria-label="'上移' + s.name"
        @click="reorder(i, i - 1)"
      >
        <ChevronUp />
      </button>
      <button
        class="icon"
        :disabled="i === stops.length - 1 || disabled"
        :aria-label="'下移' + s.name"
        @click="reorder(i, i + 1)"
      >
        <ChevronDown />
      </button>
      <button
        class="icon"
        :disabled="disabled"
        :aria-label="'移除' + s.name"
        @click="emit('save', removeStop(codes(), s.code))"
      >
        <X />
      </button>
    </li>
  </ol>
</template>
<style scoped>
.stop-list {
  overflow: auto;
  min-height: 0;
  scrollbar-width: thin;
}
.stop-list li {
  position: relative;
  display: flex;
  align-items: center;
  padding: 13px 0;
  border-radius: 10px;
}
.stop-list li + li {
  border-top: 1px solid var(--line);
}
.grip {
  color: var(--muted);
  cursor: grab;
  touch-action: none;
  padding: 10px 5px 10px 0;
  user-select: none;
}
.grip:active {
  cursor: grabbing;
}
em {
  font: italic 600 1.1rem Georgia;
  margin-right: 3%;
}
.art {
  width: 16%;
  aspect-ratio: 1;
}
strong {
  font-size: clamp(1rem, 1.24vw, 1.4rem);
  margin-inline: 4% auto;
  letter-spacing: 0.03em;
}
.held {
  background: #fffaf1;
  box-shadow: 0 5px 20px #182e1c35;
  z-index: 3;
}
.on,
.stop-list li:focus {
  background: #f5ecdc;
}
.target {
  box-shadow: inset 0 -3px 0 var(--green);
}
@media (max-width: 1160px) {
  .art {
    width: 14%;
  }
  em {
    display: none;
  }
  .icon {
    width: 34px;
  }
  strong {
    font-size: 1rem;
    margin-left: 2%;
    letter-spacing: 0;
  }
}
@media (max-width: 900px) {
  .art {
    width: clamp(43px, 13vw, 81px);
  }
  .stop-list {
    overflow: visible;
  }
  .stop-list li {
    padding: 10px 0;
  }
  .icon {
    width: 36px;
  }
}
@media (max-width: 369px) {
  .art {
    display: none;
  }
}
</style>
