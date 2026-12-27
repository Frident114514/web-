<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronLeft } from 'lucide-vue-next'
import { useBack } from '../services/ui'
import { api, field } from '../services/community'
import { validKey } from '../domain/community'
import { explain } from '../services/api'
import { useCommunity } from '../stores/community'
import CommunityGrid from '../components/CommunityGrid.vue'
const author = field(useRoute().params.publicId),
  feed = useCommunity(),
  back = useBack(() => '/explore')
const name = ref(''),
  error = ref('')
let active = true
onUnmounted(() => {
  active = false
})
const load = (append = false) => feed.feed({ author }, append)
async function init() {
  error.value = ''
  try {
    if (!validKey(author)) throw new Error('主页地址无效。')
    const user = await api<{ nickname: string }>('authors/' + author)
    if (!active) return
    name.value = user.nickname
    load()
  } catch (e) {
    error.value = explain(e)
  }
}
init()
</script>
<template>
  <section class="community author">
    <button class="link" @click="back"><ChevronLeft />返回</button>
    <p class="error" v-if="error" role="alert">
      {{ error }} <button class="link" @click="init">重试</button>
    </p>
    <template v-else-if="name"
      ><h1>{{ name }}</h1>
      <p class="muted">公开动态</p>
      <CommunityGrid @load="load"><p class="no-posts">暂无公开动态</p></CommunityGrid></template
    >
    <p v-else>正在打开主页…</p>
  </section>
</template>
