<script setup lang="ts">
import { campusOf } from '../domain/campuses'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, Footprints } from 'lucide-vue-next'
import CampusMap from '../components/CampusMap.vue'
import RouteList from '../components/RouteList.vue'
import CurrentStop from '../components/CurrentStop.vue'
import RouteHeading from '../components/RouteHeading.vue'
import EmptyState from '../components/EmptyState.vue'
import { useWander } from '../stores/wander'
import { guardForm } from '../services/ui'
import { startTrip } from '../domain/trips'
import type { Spot } from '../domain/spots'
import { explain } from '../services/api'
const store = useWander(),
  router = useRouter(),
  route = useRoute()
const trip = computed(() => store.current)
const walking = computed(() => trip.value?.status === 'active')
const stops = computed(() => trip.value?.codes.map((code) => store.lookup[code]) || [])
const hover = ref(''),
  focus = ref(String(route.query.focus || '')),
  expanded = ref(false)
const error = ref(''),
  pending = ref<string[]>()
guardForm(
  () => false,
  () => store.busy,
)
function select(s: Spot) {
  if (walking.value) {
    expanded.value = true
    const i = stops.value.indexOf(s)
    if (i !== store.progress?.count)
      store.notice(s.name + ' · ' + (i < store.progress!.count ? '已到访' : '请先在当前站打卡'))
    return
  }
  focus.value = s.code
  hover.value = s.code
}
async function edit(codes: string[]) {
  if (!trip.value || store.busy) return
  error.value = ''
  try {
    await store.saveTrip({
      ...trip.value,
      codes,
      title: codes.length === trip.value.codes.length ? trip.value.title : '我的路线',
    })
    pending.value = undefined
  } catch (e) {
    error.value = explain(e)
    pending.value = codes
  }
}
async function start() {
  if (!trip.value || pending.value || store.busy) return
  error.value = ''
  try {
    await store.saveTrip(startTrip(trip.value))
    hover.value = ''
    window.scrollTo(0, 0)
  } catch (e) {
    error.value = explain(e)
  }
}
async function end() {
  if (
    !trip.value ||
    !confirm('提前结束这趟漫游？已保存的足迹和邮戳会保留，未走完的路线无法制作整趟明信片。')
  )
    return
  try {
    const saved = await store.saveTrip({ ...trip.value, status: 'ended', endedAt: Date.now() })
    router.replace('/trip/' + saved.id)
  } catch (e) {
    error.value = explain(e)
  }
}
</script>
<template>
  <div v-if="trip" class="spread route-view" :class="{ walking, expanded }">
    <div class="map-slot">
      <CampusMap
        :stops="stops"
        :count="store.progress?.count"
        :walking="walking"
        :active="hover"
        @hover="hover = $event"
        @select="select"
      />
    </div>
    <div class="side">
      <div class="route-top">
        <p class="eyebrow">CAMPUS WALK&emsp; /&emsp;{{ walking ? 'ON THE WAY' : 'PLAN' }}</p>
        <RouteHeading :title="trip.title" />
        <span class="progress">{{
          walking
            ? '已走 ' + store.progress?.count + ' / ' + stops.length + ' 站'
            : '草稿 · ' + stops.length + ' 站'
        }}</span>
      </div>
      <p v-if="error" role="alert" class="error">
        {{ error }} <button v-if="pending" class="link" @click="edit(pending)">重试保存</button>
      </p>
      <CurrentStop v-if="walking" v-model="expanded" :stops="stops" @end="end" />
      <template v-else>
        <p class="caption" aria-live="polite">
          {{
            store.busy
              ? '正在保存路线…'
              : stops.length < 2
                ? '至少选择两个不同地点才能出发。'
                : '拖动左侧手柄或用上下按钮调整站序，修改后自动保存。'
          }}
        </p>
        <RouteList
          :stops="stops"
          :focus="focus"
          :active="hover"
          :disabled="store.busy"
          @save="edit"
          @hover="hover = $event"
        />
        <div class="action-row">
          <RouterLink
            class="secondary"
            :to="{ name: 'map', query: { campus: campusOf(trip?.codes[0]) || store.campus } }"
            ><Plus />添加地点</RouterLink
          >
          <button class="primary" :disabled="stops.length < 2 || store.busy || !!pending" @click="start">
            <Footprints />开始漫游
          </button>
        </div>
      </template>
    </div>
  </div>
  <EmptyState
    v-else
    title="选一条路线出发"
    hint="从「冬日三色」开始，或自己选两个喜欢的地方。"
    target="/map"
    label="去地图选点"
  />
</template>
<style scoped>
.route-view .side {
  gap: 1.25rem;
}
.route-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  row-gap: 1rem;
}
.eyebrow {
  width: 100%;
}
.trip-title {
  font-size: clamp(47px, 4.9vw, 86px);
}
.progress {
  font-size: clamp(16px, 1.3vw, 23px);
  font-weight: 550;
  letter-spacing: 0.08em;
  border-left: 1px solid #163e3969;
  padding-left: 1.2em;
}
.action-row {
  flex-wrap: nowrap;
}
.action-row > * {
  padding-inline: 0.85em;
  flex: 1;
}
@media (max-width: 900px) {
  .route-view {
    padding-bottom: clamp(12px, 2dvh, 22px);
    --map-h: min(98vw, 42dvh);
  }
  .route-view.walking {
    --map-h: min(98vw, 46dvh);
  }
  .side {
    display: contents;
  }
  .route-top {
    order: -1;
    padding: 0 calc(var(--side) + 2px);
    height: clamp(68px, 9.1dvh, 96px);
  }
  .eyebrow {
    display: none;
  }
  .trip-title {
    font-size: clamp(38px, 11.3vw, 67px);
  }
  .progress {
    font-size: clamp(15px, 3.94vw, 21px);
    padding-left: 1.3em;
  }
  .map-slot {
    height: var(--map-h);
    transition: height 0.38s var(--ease);
  }
  .route-view.walking.expanded .map-slot {
    height: 32dvh;
    min-height: 235px;
  }
  .route-view :deep(.stop-list),
  .caption,
  .action-row,
  .error {
    margin: 0 var(--side);
  }
  .caption {
    padding: 10px 0;
  }
  .action-row {
    margin-top: 1rem;
  }
  .route-view :deep(.current-sheet) {
    width: calc(100% - 2 * var(--side));
    margin-top: 4px;
  }
  .route-view.walking :deep(.map-tools) {
    bottom: 2%;
  }
}
@media (max-width: 360px) {
  .progress {
    padding-left: 0.55em;
  }
}
</style>
