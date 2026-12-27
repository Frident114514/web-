<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ArrowRight, Plus, Check } from 'lucide-vue-next'
import { campusOf, campuses, directory, isCampus } from '../domain/campuses'
import { categories, winter, lihuWalk, pad } from '../domain/presets'
import { useWander } from '../stores/wander'
import type { Spot } from '../domain/spots'
import { addStop } from '../domain/trips'
import { guardForm } from '../services/ui'
import { explain } from '../services/api'
import SpotPanel from '../components/SpotPanel.vue'
import RouteHeading from '../components/RouteHeading.vue'
import CampusMap from '../components/CampusMap.vue'
import SpotArt from '../components/SpotArt.vue'
import PostMark from '../components/PostMark.vue'
const store = useWander(),
  route = useRoute(),
  router = useRouter()
const preset = computed(() => (store.campus === 'LIHU' ? lihuWalk : winter))
const filter = ref('全部'),
  hover = ref(''),
  selected = ref<Spot>(),
  error = ref('')
const all = computed(() =>
  store.campusSpots.filter((s) => filter.value === '全部' || s.category === filter.value),
)
const walking = computed(() => store.current?.status === 'active')
const tripCampus = computed(() => campusOf(store.current?.codes[0]))
const ongoing = computed(() => !!tripCampus.value && tripCampus.value === store.campus)
const browse = computed(() => route.query.preview !== '1' || !!route.query.spot)
const previewTrip = computed(() => ongoing.value && route.query.preset !== '1')
const stops = computed(() => {
  const codes =
    !browse.value && !previewTrip.value ? preset.value.codes : ongoing.value ? store.current!.codes : []
  return codes.map((code) => store.lookup[code])
})
const title = computed(() => (previewTrip.value ? store.current!.title : preset.value.title))
const count = computed(() => (previewTrip.value ? store.progress?.count || 0 : 0))
watch(
  () => route.query,
  (query) => {
    store.switchCampus(
      campusOf(String(query.spot)) ||
        (isCampus(query.campus) ? query.campus : tripCampus.value || store.campus),
    )
    selected.value = store.lookup[String(query.spot)]
    if (query.spot && !selected.value) store.notice('找不到该地点，请从清单选择。')
    hover.value = ''
    error.value = ''
    filter.value = '全部'
  },
  { immediate: true },
)
guardForm(
  () => false,
  () => store.busy,
)
function close() {
  selected.value = undefined
  error.value = ''
  if (route.query.spot) router.replace({ name: 'map', query: { campus: store.campus } })
}
function select(s: Spot) {
  selected.value = s
  error.value = ''
}
async function save(codes: string[], name: string, go = false) {
  if (store.busy || walking.value) return
  error.value = ''
  try {
    const draft = store.current ?? { id: crypto.randomUUID(), revision: 0, status: 'draft' as const }
    await store.saveTrip({ ...draft, codes, title: name })
    if (go) await router.push('/route')
    else {
      close()
      store.notice('已加入路线 · 第 ' + codes.length + ' 站')
    }
  } catch (e) {
    error.value = explain(e)
  }
}
function add(s: Spot) {
  let codes = store.current?.codes || []
  if (walking.value) return router.push('/route')
  if (tripCampus.value && tripCampus.value !== s.campus) {
    if (
      !confirm(
        '已有' +
          campuses[tripCampus.value] +
          '校区路线草稿。单条路线只能在一个校区，确认用新选点替换原草稿吗？',
      )
    )
      return
    codes = []
  }
  if (codes.includes(s.code)) return router.push('/route?focus=' + s.code)
  return save(addStop(codes, s.code), '我的路线')
}
function usePreset() {
  if (
    tripCampus.value &&
    !confirm('用「' + preset.value.title + '」替换当前草稿？原来的选点和顺序将被覆盖。')
  )
    return
  return save([...preset.value.codes], preset.value.title, true)
}
</script>
<template>
  <div class="spread home" :class="{ browse, ongoing }">
    <div class="map-slot">
      <CampusMap
        :key="store.campus"
        :campus="store.campus"
        :stops="stops"
        :candidates="browse ? all : undefined"
        :active="selected?.code || hover"
        :count="count"
        :walking="walking && ongoing"
        @select="select"
        @hover="hover = $event"
      />
    </div>
    <section v-if="!browse" class="side preview">
      <div class="intro">
        <div class="eyebrow">
          CAMPUS WALK&emsp; /&emsp;
          {{ walking && previewTrip ? '途中' : previewTrip ? '草稿' : campuses[store.campus] }}
        </div>
        <RouteHeading :title="title" />
        <p v-if="walking && previewTrip">
          已走 {{ count }} / {{ stops.length }} 站&emsp;·&emsp;下一站 {{ stops[count]?.name }}
        </p>
        <p v-else-if="previewTrip">草稿已保存，出发前还可以调整顺序。</p>
        <p v-else-if="store.campus === 'LIHU'">从启明楼到厚德广场，沿湖收藏暮色。</p>
        <p v-else>从花廊走到湖畔，收集三枚冬日邮戳。</p>
      </div>
      <ol class="preview-list" :class="{ many: stops.length > 3 }">
        <li v-for="(spot, i) in stops" :key="spot.code" :style="{ '--i': Math.min(i, 4) }">
          <button
            class="shine preview-item"
            :class="{ hot: hover === spot.code }"
            @focus="hover = spot.code"
            @blur="hover = ''"
            @mouseenter="hover = spot.code"
            @mouseleave="hover = ''"
            @click="select(spot)"
          >
            <span class="num"
              ><Check v-if="i < count" /><i v-else>{{ pad(i + 1) }}</i></span
            >
            <SpotArt :spot="spot" /><span class="name">{{ spot.name }}</span>
            <PostMark :label="store.stampFor(spot.code) ? spot.stamp : ''" />
          </button>
        </li>
      </ol>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="preview-actions">
        <RouterLink v-if="previewTrip || walking" to="/route" class="primary"
          >{{ walking ? '继续漫游' : '继续编辑' }} <ArrowRight
        /></RouterLink>
        <button v-else class="primary" :disabled="store.busy" @click="usePreset">
          用这条路线 <ArrowRight />
        </button>
        <RouterLink class="secondary" :to="{ name: 'map', query: { campus: store.campus } }">{{
          walking ? '探索地点' : '自己选点'
        }}</RouterLink>
      </div>
    </section>
    <section v-else class="side explorer">
      <div class="page-head">
        <RouterLink to="/route" class="link">我的路线<ArrowRight /></RouterLink>
        <RouterLink
          class="link"
          :to="{ name: 'map', query: { preview: '1', preset: '1', campus: store.campus } }"
          >推荐路线 · {{ preset.title }}</RouterLink
        >
      </div>
      <h1>校园选点</h1>
      <div class="areas" aria-label="切换校区">
        <button
          v-for="(label, key) in campuses"
          :key="key"
          :aria-pressed="store.campus === key"
          @click="router.replace({ name: 'map', query: { campus: key } })"
        >
          {{ label }} {{ directory[key].length }} 处
        </button>
      </div>
      <p class="caption" v-if="tripCampus && !ongoing">
        {{ campuses[tripCampus] }}行程已保留。{{
          walking ? '结束后可另建路线。' : '换校区加站前会再确认。'
        }}
      </p>
      <div class="switches">
        <button
          v-for="f in ['全部', ...categories]"
          :key="f"
          :class="{ selected: filter === f }"
          :aria-pressed="filter === f"
          @click="filter = f"
        >
          {{ f }}
        </button>
      </div>
      <ul class="options" :key="store.campus">
        <li
          v-for="s in all"
          :key="s.code"
          :class="{ hot: hover === s.code }"
          @mouseenter="hover = s.code"
          @mouseleave="hover = ''"
        >
          <button class="place" @focus="hover = s.code" @blur="hover = ''" @click="select(s)">
            <SpotArt :spot="s" /><span
              ><strong>{{ s.name }}</strong
              ><small>{{ s.location }}</small></span
            >
          </button>
          <button
            v-if="!walking"
            class="icon"
            :aria-label="(store.current?.codes.includes(s.code) ? '定位站点' : '加入路线') + s.name"
            @click="add(s)"
          >
            <Check v-if="store.current?.codes.includes(s.code)" /><Plus v-else />
          </button>
        </li>
      </ul>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <RouterLink v-if="store.current" class="primary" to="/route">{{
        walking ? '继续漫游' : '编辑路线 · ' + store.current.codes.length + ' 站'
      }}</RouterLink>
      <p v-else class="caption">点开地点可单独记一笔。用 ＋ 把想去的地点连成路线。</p>
    </section>
    <SpotPanel
      v-if="selected"
      :key="selected.code"
      :spot="selected"
      :error="error"
      @close="close"
      @add="add(selected)"
    />
  </div>
</template>
<style scoped>
.preview {
  --row: clamp(97px, calc(var(--u) * 9.15), 174px);
  padding-top: 0;
  padding-bottom: 3.2vh;
  padding-left: 0.3vw;
  margin-right: 2.2vw;
}
.intro {
  padding-left: calc(var(--u) * 2);
  margin-bottom: calc(var(--u) * 1.28);
}
.intro .eyebrow {
  font-size: clamp(0.86rem, calc(var(--u) * 1.36), 1.65rem);
  letter-spacing: 0.28em;
  margin-left: 0.8em;
  color: var(--ink);
}
.intro .trip-title {
  margin: 0.06em 0 0.08em;
}
.intro p {
  font-size: clamp(1rem, calc(var(--u) * 1.53), 1.9rem);
  letter-spacing: 0.14em;
  font-weight: 500;
}
.preview-list {
  max-height: calc(var(--row) * 3);
  overflow-y: auto;
  scrollbar-width: thin;
  min-height: 0;
  scrollbar-color: #26593752 transparent;
}
.preview-list li {
  animation: lift 0.46s var(--ease) both;
  animation-delay: calc(var(--i) * 0.08s);
}
.preview-item {
  width: 100%;
  height: var(--row);
  display: grid;
  grid-template-columns: 12.8% 22.6% 1fr 21%;
  align-items: center;
  text-align: left;
  border-radius: 12px;
  transition: background 0.35s;
}
.preview-item:focus-visible {
  outline-offset: -3px;
}
.preview-item .num {
  font:
    600 clamp(18px, calc(var(--u) * 1.85), 36px) 'Times New Roman',
    serif;
  position: relative;
  padding-left: 5%;
  align-self: stretch;
  display: flex;
  align-items: center;
}
.num:before,
.num:after {
  content: '';
  position: absolute;
  left: 71%;
  background: #38644e;
}
.num:before {
  width: 1px;
  top: 0;
  height: 100%;
  opacity: 0.55;
}
.num:after {
  width: 0.38em;
  height: 0.38em;
  transform: translateX(-44%);
  border-radius: 50%;
}
li:first-child .num:before {
  top: 50%;
  height: 50%;
}
li:last-child .num:before {
  height: 50%;
}
li:only-child .num:before {
  display: none;
}
.preview-item .art {
  height: 84%;
  width: 100%;
  border-radius: 9px;
}
.preview-item .name {
  font-size: clamp(17px, calc(var(--u) * 1.81), 36px);
  letter-spacing: 0.065em;
  font-weight: 650;
  padding-left: 10%;
  white-space: nowrap;
}
li + li .preview-item:after {
  content: '';
  position: absolute;
  inset: 0 0 auto 12.8%;
  height: 1px;
  background: var(--line);
}
.preview-item.hot,
.options .hot {
  background: #efdfc557;
}
.preview-item.hot :deep(.art svg) {
  transform: scale(1.075);
}
.preview-actions {
  display: grid;
  grid-template-columns: 1.7fr 1fr;
  align-items: center;
  gap: 5%;
  padding-right: 4%;
  margin-top: calc(var(--u) * 3.25);
}
.preview-actions > * {
  padding: 0.52em 0.6em;
}
.preview-actions .primary {
  font-size: clamp(20px, calc(var(--u) * 2.05), 38px);
  gap: 0.36em;
}
.preview-actions .secondary {
  font-size: clamp(18px, calc(var(--u) * 1.72), 32px);
  padding-block: 0.31em;
  letter-spacing: 0.1em;
}
.explorer {
  gap: 0.85rem;
  padding-top: 0;
}
.explorer .page-head {
  margin: 0;
}
.areas {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 1.12rem;
  border-bottom: 1px solid var(--line);
}
.areas button {
  padding: 0.4rem 0.25rem 0.5rem;
  color: var(--muted);
  border-bottom: 3px solid transparent;
}
.areas button[aria-pressed='true'] {
  color: var(--green);
  font-weight: 650;
  border-color: var(--green);
}
.explorer h1 {
  font: 3rem var(--brush);
}
.options {
  overflow: auto;
  scrollbar-width: thin;
  padding-right: 5px;
  scrollbar-color: #49665151 transparent;
}
.options li,
.place {
  display: flex;
  align-items: center;
}
.options li + li {
  border-top: 1px solid var(--line);
}
.options button:focus-visible {
  outline-offset: -3px;
}
.place {
  flex: 1;
  gap: 1rem;
  text-align: left;
  padding: 10px 0;
}
.place .art {
  width: 62px;
  height: 62px;
}
.place small {
  display: block;
  font-size: 14px;
  margin-top: 4px;
}
.options .icon {
  border: 1px solid var(--line);
}
@media (max-width: 900px) {
  .preview {
    display: contents;
    --row: clamp(64px, 8.65dvh, 92px);
  }
  .intro {
    order: -1;
    margin: 0.4rem var(--side) 0.1rem;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
  }
  .intro .eyebrow {
    display: none;
  }
  .intro .trip-title {
    font-size: clamp(40px, 10.8vw, 70px);
  }
  .intro p {
    font-size: clamp(14px, 3.6vw, 18px);
    letter-spacing: 0.075em;
    padding: 0.45em 0 0;
  }
  .home .map-slot {
    height: min(97vw, 39dvh);
  }
  .preview-list {
    margin: 0 var(--side);
  }
  .preview-item {
    grid-template-columns: 12% 19% 1fr 19%;
  }
  .preview-item .art {
    height: 83%;
    max-width: 95px;
  }
  .preview-item .name {
    font-size: clamp(16px, 4.35vw, 22px);
    padding-left: 7%;
    letter-spacing: 0.03em;
  }
  .preview-item .num {
    font-size: 16px;
  }
  .postmark {
    max-width: 93px;
  }
  .preview-actions {
    margin: clamp(10px, 1.8dvh, 20px) var(--side);
    padding: 0;
    gap: 12px;
  }
  .preview-actions .primary {
    font-size: 18px;
  }
  .preview-actions .secondary {
    font-size: 16px;
  }
  .explorer {
    gap: 0.45rem;
  }
  .explorer h1 {
    display: none;
  }
  .explorer .switches {
    justify-content: space-between;
  }
  .explorer .switches button {
    padding: 0.45rem 0.75rem;
  }
  .options {
    overflow: visible;
  }
  .explorer .primary {
    position: sticky;
    bottom: calc(var(--foot) + 10px);
    z-index: 3;
    box-shadow: 0 0 0 6px #fff9ee;
  }
}
</style>
