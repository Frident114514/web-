<script setup lang="ts">
import PostLabels from './PostLabels.vue'
import { Heart, MapPin, Images } from 'lucide-vue-next'
import { pictureUrl } from '../domain/community'
import { useCommunity } from '../stores/community'
import { useWander } from '../stores/wander'
const feed = useCommunity(),
  wander = useWander()
// Reserve the measured space for each card, so the newest entries also
// come first visually and in keyboard order, even with mixed image ratios.
const measure = (el: HTMLElement) => {
  const gap = matchMedia('(max-width:720px)').matches ? 12 : 20
  el.style.gridRowEnd = 'span ' + Math.ceil((el.offsetHeight + gap) / 4)
}
const observer = new ResizeObserver((entries) =>
  entries.forEach(({ target }) => measure(target as HTMLElement)),
)
const vFit = {
  mounted(el: HTMLElement) {
    measure(el)
    observer.observe(el)
  },
  unmounted(el: HTMLElement) {
    observer.unobserve(el)
  },
}
defineEmits<{ load: [append: boolean] }>()
</script>
<template>
  <div v-if="feed.items.length" class="post-grid">
    <RouterLink
      v-fit
      class="post-tile paper shine"
      v-for="(post, i) in feed.items"
      :key="post.id"
      :to="'/post/' + post.id"
      :style="{ '--delay': (i % 6) * 0.045 + 's' }"
    >
      <PostLabels :post="post" />
      <div class="tile-photo" v-if="post.photos.length">
        <img :src="pictureUrl(post.photos[0])" :alt="post.title || '动态配图'" /><span
          v-if="post.photos.length > 1"
          ><Images />{{ post.photos.length }}</span
        >
      </div>
      <div v-else class="tile-text">
        <p>{{ post.content }}</p>
      </div>
      <div class="tile-caption">
        <strong v-if="post.title">{{ post.title }}</strong>
        <p v-else-if="post.photos.length && post.content">{{ post.content }}</p>
        <p class="tile-tags" v-if="post.topics.length">
          {{ post.topics.map((t) => '#' + t).join('  ') }}
        </p>
        <p class="tile-place" v-if="post.spot || post.location">
          <MapPin />{{ wander.lookup[post.spot]?.name || post.location || '校园地点' }}
        </p>
        <footer>
          <span class="initial">{{ Array.from(post.author)[0] }}</span
          ><span>{{ post.author }}</span
          ><Heart :class="{ liked: post.liked }" />{{ post.likes }}
        </footer>
      </div></RouterLink
    >
  </div>
  <p v-if="feed.error" role="alert" class="error feed-status">
    {{ feed.error }} <button class="link" @click="$emit('load', false)">重新加载</button>
  </p>
  <p v-else-if="feed.loading" class="feed-status muted" role="status">正在翻阅动态…</p>
  <div v-else-if="feed.more" class="feed-status">
    <button class="small-btn" @click="$emit('load', true)">加载更多</button>
  </div>
  <slot v-else-if="!feed.items.length" />
</template>
