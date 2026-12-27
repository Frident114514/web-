<script setup lang="ts">
import PostLabels from '../components/PostLabels.vue'
import { ref, onUnmounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronLeft, MapPin, ArrowUpRight } from 'lucide-vue-next'
import { useCommunity } from '../stores/community'
import { useWander } from '../stores/wander'
import { postDetail, dateLabel, field } from '../services/community'
import { explain } from '../services/api'
import { useBack } from '../services/ui'
import type { Reply, Post } from '../domain/community'
import PostActions from '../components/PostActions.vue'
import GalleryView from '../components/GalleryView.vue'
const focus = field(useRoute().query.comment)
const id = field(useRoute().params.id),
  feed = useCommunity(),
  store = useWander()
const post = ref<Post>(),
  replies = ref<Reply[]>([]),
  error = ref(''),
  back = useBack(() => '/explore')
let request = 0
onUnmounted(() => request++)
async function load() {
  const current = ++request
  error.value = ''
  try {
    const [data] = await Promise.all([postDetail(id, focus), feed.identify()])
    if (current !== request) return
    post.value = data.post
    replies.value = data.replies
    if (focus && current === 1) {
      await nextTick()
      document.getElementById('reply-' + focus)?.scrollIntoView({ block: 'center' })
    }
  } catch (e) {
    if (current === request) {
      error.value = explain(e)
      post.value = undefined
    }
  }
}
load()
</script>
<template>
  <section class="community detail">
    <button class="link" @click="back"><ChevronLeft />返回</button>
    <p class="error" v-if="error" role="alert">
      {{ error }} <button class="link" @click="load">重试</button>
      <RouterLink to="/explore" class="link">回校园墙</RouterLink>
    </p>
    <div v-else-if="post" :class="{ 'detail-grid': post.photos.length }">
      <GalleryView v-if="post.photos.length" :photos="post.photos" :key="post.revision" />
      <article class="paper post-body">
        <PostLabels :post="post" />
        <div class="byline">
          <span class="initial">{{ Array.from(post.author)[0] }}</span
          ><RouterLink class="link" v-if="post.publicId" :to="'/author/' + post.publicId"
            >{{ post.author }}<ArrowUpRight /></RouterLink
          ><strong v-else>{{ post.author }}</strong
          ><small>{{ dateLabel(post.created) }}{{ post.revision > 1 ? ' · 已更新' : '' }}</small>
        </div>
        <h1 v-if="post.title">{{ post.title }}</h1>
        <p v-if="post.content" class="prose">{{ post.content }}</p>
        <div class="post-meta">
          <RouterLink v-for="t in post.topics" :key="t" :to="{ name: 'explore', query: { topic: t } }"
            >#{{ t }}</RouterLink
          >
          <RouterLink v-if="post.spot" :to="{ name: 'map', query: { spot: post.spot } }"
            ><MapPin />{{ store.lookup[post.spot]?.name || '校园地点' }}<ArrowUpRight
          /></RouterLink>
          <span v-else-if="post.location"><MapPin />{{ post.location }}</span>
        </div>
        <PostActions :post="post" :replies="replies" @refresh="load" />
      </article>
    </div>
    <p v-else class="muted">正在翻阅…</p>
  </section>
</template>
