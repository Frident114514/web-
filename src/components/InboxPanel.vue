<script setup lang="ts">
import { ref } from 'vue'
import { Mail, ArrowUpRight } from 'lucide-vue-next'
import { useCommunity } from '../stores/community'
import { api, dateLabel } from '../services/community'
import { explain } from '../services/api'
import type { Notification } from '../domain/community'
const feed = useCommunity(),
  busy = ref(false),
  opened = ref(false),
  error = ref('')
const inbox = ref<{ unread: number; items: Notification[] }>({ unread: 0, items: [] })
async function act(action: 'refresh' | 'read' | 'profile') {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (action === 'profile') {
      const enabled = !feed.viewer.publicId
      if (
        !confirm(
          enabled
            ? '开启后，任何人都能在主页集中浏览你的昵称和全部公开动态，包括之前的帖子。草稿、收藏和手账仍然私密。确认开启吗？'
            : '关闭后主页旧链接将失效，已发布的动态仍可单独浏览。确认关闭吗？',
        )
      )
        return
      await api('me/public', 'PUT', { enabled })
      await feed.identify()
    } else
      inbox.value = await api(
        action === 'read' ? 'inbox/read' : 'inbox',
        action === 'read' ? 'PUT' : 'GET',
      )
  } catch (e) {
    error.value = explain(e)
  } finally {
    busy.value = false
  }
}
function toggle() {
  opened.value = !opened.value
  if (opened.value) act('refresh')
}
act('refresh')
</script>
<template>
  <section class="inbox">
    <div class="inbox-nav">
      <button class="link" :aria-expanded="opened" @click="toggle">
        <Mail />收到的评论与回复 <b v-if="inbox.unread">{{ inbox.unread }} 条未读</b>
      </button>
      <RouterLink class="link" v-if="feed.viewer.publicId" :to="'/author/' + feed.viewer.publicId"
        >查看公开主页<ArrowUpRight
      /></RouterLink>
      <button :disabled="busy" class="link" @click="act('profile')">
        {{ feed.viewer.publicId ? '关闭' : '开启' }}公开主页
      </button>
    </div>
    <p v-if="error" role="alert" class="error">
      {{ error }} <button class="link" @click="act('refresh')">刷新</button>
    </p>
    <div v-if="opened" class="letters paper">
      <button class="link" :disabled="busy || !inbox.unread" @click="act('read')">全部标为已读</button>
      <p class="muted" v-if="!inbox.items.length">还没有收到评论或回复。</p>
      <RouterLink
        v-for="n in inbox.items"
        :key="n.id"
        :to="{ name: 'post', params: { id: n.post }, query: { comment: n.id } }"
      >
        <small v-if="n.unread">未读 · </small><strong>{{ n.author }}</strong>
        {{ n.isReply ? '回复了你' : '评论了你的动态' }} · {{ dateLabel(n.created) }}
        <p>{{ n.content }}</p>
        <small class="muted">{{ n.title }}</small>
      </RouterLink>
    </div>
  </section>
</template>
