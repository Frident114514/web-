<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { MapPin, Map as MapIcon, Plus, Notebook, Stamp, Compass, UserRound } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { useWander } from './stores/wander'
const route = useRoute()
const store = useWander()
const nav = [
  { name: 'explore', label: '校园墙', icon: Compass },
  { name: 'map', label: '地图', icon: MapIcon },
  { name: 'compose', label: '发布', icon: Plus },
  { name: 'journal', label: '手账', icon: Notebook },
  { name: 'me', label: '我的', icon: UserRound },
]
const communitySection = computed(() =>
  ['explore', 'compose', 'post', 'edit-post', 'me', 'author'].includes(String(route.name)),
)
const section = computed(() => {
  if (route.name === 'me' || route.name === 'auth') return 'me'
  if (route.name === 'compose' || route.name === 'edit-post') return 'compose'
  if (communitySection.value) return 'explore'
  return ['visit', 'map', 'route'].includes(String(route.name)) ? 'map' : 'journal'
})
onMounted(store.hydrate)
function shine(e: PointerEvent) {
  const el = (e.target as Element).closest<HTMLElement>('.shine')
  if (!el || e.pointerType === 'touch') return
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--pointer', e.clientX - rect.left + 'px ' + (e.clientY - rect.top) + 'px')
}
</script>
<template>
  <div class="book" @pointermove.passive="shine">
    <a class="skip" href="#content" @click.prevent="$el.querySelector('main')?.focus()">进入正文</a>
    <header class="mast">
      <RouterLink to="/explore" class="brand"
        ><img src="/mark.svg" width="44" height="40" alt="" />拾光漫游</RouterLink
      >
      <nav aria-label="主导航">
        <RouterLink
          v-for="tab in nav"
          :key="tab.name"
          :to="{
            name: tab.name,
            query:
              tab.name === 'compose' && route.name === 'explore'
                ? {
                    category: route.query.category,
                    campus: route.query.campus,
                    spot: route.query.spot,
                    topic: route.query.topic,
                  }
                : undefined,
          }"
          :class="{ active: section === tab.name, publish: tab.name === 'compose' }"
          :aria-current="section === tab.name ? 'page' : undefined"
          ><component :is="tab.icon" />{{ tab.label }}</RouterLink
        >
      </nav>
      <span class="location"><MapPin />深圳大学</span>
    </header>
    <main id="content" tabindex="-1">
      <section v-if="!store.ready && !communitySection && route.name !== 'auth'" class="empty">
        <Stamp class="empty-icon" />
        <h2>{{ store.error || '正在铺开校园地图…' }}</h2>
        <button v-if="store.error" class="primary" :disabled="store.loading" @click="store.hydrate">
          重新加载
        </button>
      </section>
      <RouterView v-else v-slot="{ Component }"
        ><component
          :is="Component"
          :key="
            route.name === 'journal' || route.name === 'map' || route.name === 'auth'
              ? route.name
              : route.fullPath
          "
      /></RouterView>
    </main>
    <div aria-live="polite" role="status">
      <Transition name="fade"
        ><div v-if="store.message" class="toast" :key="store.message">
          <span v-if="store.newStamp" class="ink-seal">{{ store.newStamp }}</span
          >{{ store.message }}
        </div></Transition
      >
    </div>
  </div>
</template>
