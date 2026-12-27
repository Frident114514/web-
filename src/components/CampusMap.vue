<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { Check, Plus, Minus, MapPin, Scan, X } from 'lucide-vue-next'
import { campusMap, campuses, type Campus } from '../domain/campuses'
import type { Spot } from '../domain/spots'
import { groupNearbyPins, fitStops, segment } from '../domain/map'
import { useWander } from '../stores/wander'
const props = withDefaults(
  defineProps<{
    campus?: Campus
    stops: Spot[]
    candidates?: Spot[]
    active?: string
    count?: number
    walking?: boolean
  }>(),
  { count: 0 },
)
const area = computed(() => props.campus || props.stops[0]?.campus || 'YUEHAI')
const emit = defineEmits<{ select: [spot: Spot]; hover: [code: string] }>()
const store = useWander()
const container = ref<HTMLElement>()
const size = ref(0),
  zoom = ref(1),
  tx = ref(0),
  ty = ref(0),
  dragging = ref(false)
const failed = ref(false),
  group = ref<Spot[]>([])
const compact = computed(() => Boolean(props.candidates) || props.stops.length > 5)
const diameter = computed(() =>
  compact.value ? 38 : Math.round(Math.min(62, Math.max(35, size.value * 0.067))),
)
const pins = computed(() =>
  groupNearbyPins(
    [...new Set([...props.stops, ...(props.candidates || [])])],
    size.value || 800,
    zoom.value,
    diameter.value,
  ),
)
const line = computed(() =>
  props.stops.slice(1).map((s, i) => ({
    key: props.stops[i].code + s.code,
    d: segment(props.stops[i], s),
    future: props.walking && i >= props.count,
  })),
)
const index = (s: Spot) => props.stops.indexOf(s)
const isCurrent = (s: Spot) => props.walking && index(s) === props.count
function pinLabel(s: Spot) {
  const n = index(s)
  return (
    (n < 0 ? '' : (n < props.count ? '已走过' : isCurrent(s) ? '当前' : '') + '第' + (n + 1) + '站，') +
    s.name
  )
}
function pinStyle(s: Spot) {
  return { left: s.x + '%', top: s.y + '%' }
}
function clamp(n: number) {
  const max = (size.value * (zoom.value - 1)) / 2
  return Math.min(max, Math.max(-max, n))
}
function focusAt(x: number, y: number, z: number) {
  zoom.value = z
  tx.value = clamp(((50 - x) * size.value * z) / 100)
  ty.value = clamp(((50 - y) * size.value * z) / 100)
  group.value = []
}
function reset() {
  focusAt(50, 50, 1)
}
function fit() {
  const p = fitStops(props.stops)
  focusAt(p.x, p.y, p.zoom)
}
function scale(delta: number) {
  const next = Math.max(1, Math.min(3, zoom.value + delta)),
    factor = next / zoom.value
  zoom.value = next
  tx.value = clamp(tx.value * factor)
  ty.value = clamp(ty.value * factor)
  if (props.walking) follow(props.stops[props.count]?.code)
}
let x = 0,
  y = 0
function begin(e: PointerEvent) {
  if ((e.target as HTMLElement).closest('button') || zoom.value === 1) return
  x = e.clientX - tx.value
  y = e.clientY - ty.value
  dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (dragging.value) {
    tx.value = clamp(e.clientX - x)
    ty.value = clamp(e.clientY - y)
  }
}
function choose(s: Spot) {
  group.value = []
  if (zoom.value > 1) focusAt(s.x, s.y, zoom.value)
  emit('select', s)
}
function focusPin(code: string, event: FocusEvent) {
  emit('hover', code)
  if ((event.target as Element).matches(':focus-visible')) follow(code)
}
function follow(code?: string) {
  const spot = [...props.stops, ...(props.candidates || [])].find((s) => s.code === code)
  if (spot && zoom.value > 1) focusAt(spot.x, spot.y, zoom.value)
}
watch(
  () => props.active,
  (code) => {
    if (!container.value?.querySelector('.pin:hover')) follow(code)
  },
)
watch(
  () => props.stops[props.count],
  (s) => {
    if (s && props.walking) follow(s.code)
  },
)
watch(
  () => props.candidates,
  () => {
    group.value = []
  },
)
let observer: ResizeObserver
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    size.value = Math.floor(Math.min(width, height))
    tx.value = clamp(tx.value)
    ty.value = clamp(ty.value)
    if (props.walking) follow(props.stops[props.count]?.code)
  })
  observer.observe(container.value!)
})
onUnmounted(() => observer.disconnect())
</script>
<template>
  <div
    ref="container"
    :data-campus="area"
    class="campus-map"
    :class="{ zoomed: zoom > 1, dragging, compact }"
    :style="{ '--size': size + 'px', '--pin': diameter + 'px' }"
    @keydown.esc="group = []"
  >
    <div
      class="artboard"
      :style="{
        transform: 'translate(' + tx + 'px,' + ty + 'px) scale(' + zoom + ')',
        '--reverse': 1 / zoom,
      }"
      @pointerdown="begin"
      @pointermove="move"
      @lostpointercapture="dragging = false"
    >
      <img
        v-if="!failed"
        class="map-image"
        :src="campusMap(area)"
        draggable="false"
        :alt="campuses[area] + '校区水彩示意图'"
        @error="failed = true"
      />
      <span v-else class="map-unavailable">底图暂不可用，仍可选点</span>
      <svg class="paths" viewBox="0 0 1000 1000" aria-hidden="true">
        <g v-for="(p, i) in line" :key="p.key" :style="{ '--delay': Math.min(i, 4) * 0.22 + 's' }">
          <path :d="p.d" class="road" pathLength="1" />
          <path :d="p.d" :class="p.future ? 'future' : 'traced'" pathLength="1" />
        </g>
      </svg>
      <button
        v-for="pin in pins"
        :key="pin.map((p) => p.code).join()"
        type="button"
        class="pin"
        :class="{
          hot: pin.some((p) => active === p.code),
          cluster: pin.length > 1,
          waiting: walking && index(pin[0]) > count,
          current: pin.some(isCurrent),
          visited: index(pin[0]) < 0 && store.stampFor(pin[0].code),
          extra: index(pin[0]) < 0,
        }"
        :style="pinStyle(pin[0])"
        :aria-label="(pin.length > 1 ? '相邻地点，' : '') + pin.map(pinLabel).join('、')"
        :data-code="pin[0].code"
        @click="pin.length === 1 ? choose(pin[0]) : (group = pin)"
        @mouseenter="emit('hover', pin[0].code)"
        @mouseleave="emit('hover', '')"
        @focus="focusPin(pin[0].code, $event)"
        @blur="emit('hover', '')"
      >
        <span v-if="pin.length > 1">{{ pin.length }}处</span>
        <Check v-else-if="index(pin[0]) >= 0 && index(pin[0]) < count" :stroke-width="3.5" />
        <MapPin v-else-if="index(pin[0]) < 0" />
        <span v-else>{{ index(pin[0]) + 1 }}</span>
      </button>
    </div>
    <div class="map-tools">
      <div class="zooms">
        <button aria-label="放大地图" :disabled="zoom >= 3" @click="scale(0.5)"><Plus /></button>
        <button aria-label="缩小地图" :disabled="zoom <= 1" @click="scale(-0.5)"><Minus /></button>
        <button v-if="compact && stops.length >= 2" aria-label="适配路线" @click="fit"><Scan /></button>
      </div>
      <button class="north" aria-label="回到全图" title="回到全图" @click="reset">
        <span>N</span
        ><svg viewBox="0 0 50 50" aria-hidden="true">
          <circle cx="25" cy="25" r="23" fill="#fff9ef" stroke="currentColor" stroke-width="1.5" />
          <path d="M25 5L19 26 25 23 31 26Z" fill="#b83821" />
          <path d="M25 45L19 24 25 27 31 24Z" fill="#2c705a" />
        </svg>
      </button>
      <small v-if="area !== 'LIHU'">游览顺序示意</small>
    </div>
    <div v-if="group.length" class="pin-menu paper" role="group" aria-label="选择相邻地点">
      <button v-for="s in group" :key="s.code" @click="choose(s)">{{ s.name }}</button>
      <button aria-label="收起相邻地点" @click="group = []"><X /></button>
    </div>
  </div>
</template>
<style scoped>
.campus-map {
  width: 100%;
  height: 100%;
  position: relative;
  display: grid;
  place-items: center;
  overflow: hidden;
  isolation: auto;
  user-select: none;
  -webkit-user-select: none;
}
.artboard {
  position: absolute;
  width: var(--size);
  height: var(--size);
  transition: transform 0.38s var(--ease);
  touch-action: pan-y;
}
.zoomed .artboard {
  cursor: grab;
  touch-action: none;
}
.dragging .artboard {
  cursor: grabbing;
  transition: none;
}
.map-image,
.paths {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.map-image {
  object-fit: contain;
  mix-blend-mode: multiply;
  filter: saturate(0.9);
}
.map-unavailable {
  position: absolute;
  top: 5%;
  left: 30%;
  font-size: 14px;
}
.paths {
  fill: none;
  stroke: var(--green);
  stroke-width: 10;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.road,
.traced {
  stroke-dasharray: 1;
  animation: trace 0.78s var(--ease) var(--delay) both;
}
.road {
  stroke: #fffdf5;
  stroke-width: 18;
}
.future {
  stroke-dasharray: 0.023 0.033;
  animation: appear 0.5s ease var(--delay) both;
}
.compact .paths {
  stroke-width: 7;
}
.compact .road {
  stroke-width: 13;
}
@keyframes trace {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
.pin {
  --magnify: 1;
  position: absolute;
  transform: translate(-50%, -50%) scale(calc(var(--reverse) * var(--magnify)));
  border-radius: 100%;
  width: var(--pin);
  height: var(--pin);
  display: grid;
  place-items: center;
  color: white;
  border: calc(var(--pin) * 0.072) solid #fffef9;
  background: linear-gradient(135deg, #0b4b36, #21845d);
  box-shadow: 0 3px 9px #23473345;
  line-height: 1;
  font:
    700 calc(var(--pin) * 0.66)/1 'Times New Roman',
    serif;
  transition:
    transform 0.24s var(--ease),
    box-shadow 0.25s;
  z-index: 1;
  touch-action: manipulation;
}
.pin svg {
  width: 66%;
  height: 66%;
}
.pin.hot,
.pin:focus-visible {
  --magnify: 1.16;
  box-shadow:
    0 0 0 7px #fff9,
    0 4px 18px #0033236b;
  z-index: 3;
}
.pin.cluster {
  font: 600 13px var(--sans);
}
.pin.waiting,
.pin.extra {
  color: var(--ink);
  background: var(--paper);
  border-color: var(--ink);
}
.pin.visited {
  border-color: var(--red);
  color: var(--red);
}
.pin.current {
  --magnify: 1.07;
  z-index: 2;
  box-shadow:
    0 0 0 6px #d7f4e39c,
    0 0 0 8px #ffffffb5;
}
.pin.current:before,
.pin.current:after {
  content: '';
  position: absolute;
  inset: -20%;
  border-radius: 100%;
  pointer-events: none;
  border: 3px solid #d1ffe5;
  animation: ring 2.6s infinite ease-out;
}
.pin.current:after {
  animation-delay: -1.3s;
}
@keyframes ring {
  from {
    transform: scale(0.8);
    opacity: 1;
  }
  to {
    transform: scale(1.8);
    opacity: 0;
  }
}
.map-tools {
  position: absolute;
  left: 3.5%;
  bottom: 4%;
  display: flex;
  align-items: end;
  gap: clamp(12px, 1.6vw, 28px);
  z-index: 4;
}
.campus-map[data-campus='LIHU'] .map-tools {
  flex-direction: column-reverse;
  align-items: center;
}
.zooms {
  background: #fffefaed;
  border: 1px solid white;
  border-radius: 18px;
  box-shadow: 0 3px 15px #6c553931;
  display: grid;
  overflow: hidden;
}
.zooms button {
  display: grid;
  place-items: center;
  width: clamp(42px, 3vw, 56px);
  height: clamp(44px, 3.35vw, 62px);
  color: var(--green);
}
.zooms button:disabled {
  opacity: 0.65;
}
.zooms button:not(:disabled):hover {
  background: #dbece4;
}
.zooms svg {
  width: 55%;
  height: 55%;
  stroke-width: 2.7;
}
.north {
  font: bold 16px Georgia;
  display: grid;
  justify-items: center;
  margin-bottom: -2px;
}
.north svg {
  width: clamp(45px, 3.8vw, 64px);
  transition: transform 0.6s var(--ease);
}
.north:hover svg {
  transform: rotate(25deg);
}
.map-tools small {
  font-size: clamp(14px, 1.24vw, 20px);
  letter-spacing: 0.1em;
  border-left: 1px solid;
  padding-left: 0.9em;
  margin: 0 0 0.5em -4%;
  white-space: nowrap;
  text-shadow:
    0 0 5px white,
    0 0 4px white;
}
.pin-menu {
  position: absolute;
  inset: auto auto 8%;
  padding: 10px;
  display: flex;
  align-items: center;
  z-index: 5;
  max-width: 96%;
  flex-wrap: wrap;
}
.pin-menu button {
  padding: 12px;
  font-weight: 600;
}
.pin-menu button:hover {
  color: var(--red);
}
@media (max-width: 900px) {
  .map-tools {
    left: 2.5%;
    bottom: 3%;
    gap: 8px;
  }
  .map-tools small {
    margin: 0;
    font-size: 12px;
    letter-spacing: 0.02em;
    border: none;
    padding: 0 0 0.25rem;
  }
  .north {
    font-size: 12px;
  }
  .north svg {
    width: 34px;
  }
  .zooms {
    border-radius: 12px;
  }
  .zooms button {
    width: 34px;
    height: 36px;
  }
  .pin-menu button {
    padding: 8px;
    font-size: 14px;
  }
}
</style>
