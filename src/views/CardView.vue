<script setup lang="ts">
import { useRoute } from 'vue-router'
import { Download, ChevronLeft, Send } from 'lucide-vue-next'
import { useMediaUrl } from '../services/ui'
import { useWander } from '../stores/wander'
import EmptyState from '../components/EmptyState.vue'
import { dateText } from '../domain/presets'
const route = useRoute(),
  store = useWander()
const card = store.data.cards.find((c) => c.id === route.params.id)
const { url, missing } = useMediaUrl(() => card?.image)
</script>
<template>
  <section v-if="card" class="page studio">
    <RouterLink class="back link" to="/journal?tab=cards"><ChevronLeft />回到明信片</RouterLink>
    <div class="workbench">
      <div class="proof">
        <img v-if="url" :src="url" :alt="card.title + '明信片成图'" />
        <span v-else>{{ missing ? '找不到本地成图，请返回原记录重新制卡。' : '正在取出明信片…' }}</span>
      </div>
      <div class="controls">
        <p class="eyebrow">POSTCARD &nbsp; / &nbsp; {{ dateText(card.time) }}</p>
        <h1>{{ card.title }}</h1>
        <p>{{ card.stops.map((s) => s.name).join(' · ') }}</p>
        <p class="greeting">{{ card.greeting }}</p>
        <a
          v-if="url"
          class="primary"
          :href="url"
          :download="'拾光漫游-' + card.title + '-' + dateText(card.time) + '.jpg'"
          ><Download />下载明信片</a
        >
        <RouterLink v-if="url" class="secondary" :to="{ name: 'compose', query: { card: card.id } }"
          ><Send />分享成图</RouterLink
        >
        <p class="caption">
          已归档至本地手账。若浏览器没有开始下载，可长按或右键保存图片，也可回到手账重新下载。
        </p>
        <RouterLink
          class="link"
          :to="card.source === 'trip' ? '/trip/' + card.sourceId : '/journal?visit=' + card.sourceId"
          >查看原记录</RouterLink
        >
      </div>
    </div>
  </section>
  <EmptyState v-else title="没有找到这张明信片" />
</template>
<style scoped>
h1 {
  font-size: clamp(1.8rem, 3vw, 3rem);
  margin: 1rem 0;
}
.greeting {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 1.22rem;
  margin: 1rem 0;
}
.primary,
.link {
  margin: 1rem 0;
}
</style>
