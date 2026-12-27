<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowUpRight,
  Feather,
  MapPin,
  PenLine,
  Search,
  X,
  SlidersHorizontal,
  RotateCw,
} from 'lucide-vue-next'
import { useWander } from '../stores/wander'
import { useCommunity } from '../stores/community'
import { field } from '../services/community'
import SpotArt from '../components/SpotArt.vue'
import CommunityGrid from '../components/CommunityGrid.vue'
import { campuses, campusOf, isCampus, spotsForCampus } from '../domain/campuses'
import { boards, isBoard, initialState } from '../domain/community'
const route = useRoute(),
  router = useRouter(),
  store = useWander(),
  feed = useCommunity()

const { q, spot, topic, tab, category, state, campus } = route.query
const board = isBoard(category) ? category : ''
const mutual = !board || initialState(board) === 'OPEN'
const point = campusOf(field(spot))
const selected = isCampus(campus) ? campus : point
const params = {
  q: field(q),
  spot: point && point === selected ? field(spot) : '',
  topic: field(topic),
  tab: tab === 'hot' ? 'hot' : 'latest',
  category: board,
  campus: selected,
  state: mutual && state === 'OPEN' ? 'OPEN' : '',
}
const search = ref(params.q),
  advanced = ref(!!(params.spot || params.topic || route.query.filters))
const compose = {
  name: 'compose',
  query: {
    spot: params.spot || undefined,
    topic: params.topic || undefined,
    campus: params.campus || undefined,
    category: board || undefined,
  },
}
const load = (append = false) => feed.feed(params, append)
function filter(key: string, value: string) {
  const next = { ...params, [key]: value }
  if (key === 'category' && isBoard(value) && initialState(value) !== 'OPEN') next.state = ''
  if (key === 'campus' && next.spot && value !== campusOf(next.spot)) next.spot = ''
  if (key === 'spot' && value) next.campus = campusOf(value)
  const query = Object.fromEntries(
    Object.entries({ ...next, filters: advanced.value ? '1' : '' }).filter(
      ([name, v]) => v && !(name === 'tab' && v === 'latest'),
    ),
  )
  const target = { name: 'explore', query }
  if (router.resolve(target).fullPath === route.fullPath) load()
  else router.replace(target)
}
function clearSearch() {
  search.value = ''
  filter('q', '')
}
const prompts = [
  {
    spot: selected === 'YUEHAI' ? 'SZU-YH-05' : 'SZU-LH-01',
    topic: '花开时分',
    prompt: '哪条路的花开了？',
    board: 'PHOTO',
  },
  {
    spot: selected === 'LIHU' ? 'SZU-LH-04' : 'SZU-YH-10',
    topic: '日落收集',
    prompt: '给晚霞取个名字',
    board: 'DAILY',
  },
  selected === 'LIHU'
    ? { spot: 'SZU-LH-07', topic: '运动搭子', prompt: '今晚一起跑步吗？', board: 'BUDDY' }
    : { spot: 'SZU-YH-12', topic: '食堂日记', prompt: '下课后最想吃什么？', board: 'FOOD' },
]
const topics = Array.from(
  new Set([params.topic, ...prompts.map((p) => p.topic), '自习搭子', '随手拍'].filter(Boolean)),
)
const categories = ref<HTMLElement>()
onMounted(() => {
  const list = categories.value,
    active = list?.querySelector<HTMLElement>('[aria-pressed="true"]')
  if (list && active && list.scrollWidth > list.clientWidth)
    list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2
})
load()
</script>
<template>
  <section class="community explore">
    <header class="community-head">
      <div>
        <h1 class="brush">校园墙<span class="ink-seal">深大</span></h1>
        <p class="muted">找同伴，聊近况，分享日常。</p>
      </div>
      <div class="wall-search">
        <form class="search-box" role="search" @submit.prevent="filter('q', search.trim())">
          <button class="icon" aria-label="搜索"><Search /></button
          ><input
            v-model="search"
            aria-label="搜索动态"
            placeholder="搜动态、话题、昵称"
            maxlength="100"
          /><button
            v-if="params.q || search"
            type="button"
            class="icon"
            aria-label="清空搜索"
            @click="clearSearch"
          >
            <X />
          </button>
        </form>
        <button class="link more-filters" :aria-expanded="advanced" @click="advanced = !advanced">
          <SlidersHorizontal />筛选
        </button>
      </div>
      <RouterLink :to="compose" class="primary"><PenLine />发动态</RouterLink>
    </header>
    <div class="feed-bar">
      <div class="feed-tabs campus-tabs">
        <button
          v-for="(name, key) in { '': '全部校区', ...campuses }"
          :key="key"
          :aria-pressed="params.campus === key"
          @click="filter('campus', key)"
        >
          {{ name }}
        </button>
      </div>
      <RouterLink v-if="store.current" to="/route" class="link resume-walk"
        >继续行程<ArrowUpRight
      /></RouterLink>
      <div class="sort-tabs">
        <button
          v-for="(name, k) in { latest: '最新', hot: '热门' }"
          :key="k"
          :aria-pressed="params.tab === k"
          @click="filter('tab', k)"
        >
          {{ name }}
        </button>
        <button aria-label="刷新动态" class="icon" :disabled="feed.loading" @click="load()">
          <RotateCw />
        </button>
      </div>
    </div>
    <div class="topic-strip boards">
      <div class="category-scroll" ref="categories">
        <button
          class="small-btn"
          v-for="(name, k) in { '': '全部', ...boards }"
          :key="k"
          :aria-pressed="board === k"
          @click="filter('category', k)"
        >
          {{ name }}
        </button>
      </div>
      <button
        class="small-btn only-open"
        v-if="mutual"
        :aria-pressed="!!params.state"
        @click="filter('state', params.state ? '' : 'OPEN')"
      >
        只看进行中
      </button>
    </div>
    <div v-if="advanced" class="topic-strip more-strip">
      <label class="campus-filter"
        ><MapPin /><select
          aria-label="按地点筛选"
          :value="params.spot"
          @change="filter('spot', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">全部地点</option>
          <option v-for="s in spotsForCampus(store.spots, params.campus)" :key="s.code" :value="s.code">
            {{ s.name }}
          </option>
        </select></label
      >
      <button
        class="small-btn"
        v-for="t in topics"
        :key="t"
        :aria-pressed="params.topic === t"
        @click="filter('topic', params.topic === t ? '' : t)"
      >
        # {{ t }}
      </button>
      <RouterLink class="link" v-if="params.spot" :to="{ name: 'map', query: { spot: params.spot } }"
        >查看地点<ArrowUpRight
      /></RouterLink>
      <RouterLink class="link" v-if="params.topic || params.spot || params.q" to="/explore"
        >清除筛选</RouterLink
      >
    </div>
    <div v-else-if="params.topic || params.spot" class="topic-strip more-strip">
      <button class="small-btn" v-if="params.spot" @click="filter('spot', '')">
        {{ store.lookup[params.spot]?.name || '校园地点' }}<X />
      </button>
      <button class="small-btn" v-if="params.topic" @click="filter('topic', '')">
        #{{ params.topic }}<X />
      </button>
    </div>
    <CommunityGrid @load="load">
      <div class="no-posts" v-if="params.q || params.spot || params.topic || params.state || board">
        <h2>还没有符合条件的动态</h2>
        <RouterLink to="/explore" class="link">清除筛选</RouterLink>
        <RouterLink class="small-btn" :to="compose"><PenLine />写一条</RouterLink>
      </div>
      <div v-else class="inspire">
        <h2><Feather />写作灵感</h2>
        <p class="muted ideas">
          这里还没有公开动态。<RouterLink class="link" :to="compose">发第一条</RouterLink><span>或</span
          ><RouterLink class="link" :to="{ name: 'map', query: { campus: selected || undefined } }"
            >逛逛地图<ArrowUpRight
          /></RouterLink>
        </p>
        <div class="prompts">
          <RouterLink
            class="prompt shine"
            v-for="idea in prompts"
            :key="idea.spot"
            :to="{
              name: 'compose',
              query: { ...compose.query, topic: idea.topic, category: idea.board },
            }"
          >
            <SpotArt v-if="store.lookup[idea.spot]" :spot="store.lookup[idea.spot]" />
            <strong># {{ idea.topic }}</strong
            ><span>{{ idea.prompt }}<ArrowUpRight /></span>
          </RouterLink>
        </div>
      </div>
    </CommunityGrid>
  </section>
</template>
