<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { Heart, Bookmark, MessageCircle, PenLine, Trash2, Flag } from 'lucide-vue-next'
import { type Post, type Reply, textLength } from '../domain/community'
import { useWander } from '../stores/wander'
import { useCommunity } from '../stores/community'
import { api, dateLabel, setPostState } from '../services/community'
import { explain } from '../services/api'
import { removeDraft } from '../storage/drafts'
const props = defineProps<{ post: Post; replies: Reply[] }>()
const emit = defineEmits<{ refresh: [] }>()
const store = useWander(),
  feed = useCommunity(),
  router = useRouter(),
  route = useRoute()
const pending = ref(false),
  error = ref(''),
  comment = ref(''),
  nickname = ref(''),
  input = ref<HTMLTextAreaElement>()
const parent = ref<Reply>()
function respond(r: Reply) {
  parent.value = r
  input.value?.focus()
}
const statusAction = computed(() =>
  props.post.state === 'CLOSED'
    ? '重新打开'
    : props.post.category === 'LOST'
      ? '标记已找回'
      : props.post.category === 'BUDDY'
        ? '结束招募'
        : '标记已解决',
)
function changeState() {
  if (!confirm('确认' + statusAction.value + '？原帖和评论都会保留。')) return
  act(async () => {
    try {
      await setPostState(props.post)
      store.notice('动态状态已更新')
    } finally {
      emit('refresh')
    }
  })
}
const path = 'posts/' + props.post.id
let commentId = crypto.randomUUID(),
  previous = ''
async function act(fn: () => Promise<void>) {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    await fn()
  } catch (e) {
    error.value = explain(e)
  } finally {
    pending.value = false
  }
}
function toggle(kind: 'like' | 'save', active: boolean) {
  act(async () => {
    await api(path + '/' + kind, active ? 'DELETE' : 'PUT')
    emit('refresh')
  })
}
function reply() {
  act(async () => {
    const content = comment.value.trim()
    if (!content || textLength(content) > 300) throw new Error('请填写 1 到 300 字的评论。')
    if (!feed.viewer.nickname) await feed.setNickname(nickname.value)
    const parentId = parent.value?.id || null
    const key = JSON.stringify([content, parentId])
    if (key !== previous) commentId = crypto.randomUUID()
    previous = key
    await api(path + '/comments', 'POST', { id: commentId, content, parentId })
    parent.value = undefined
    previous = ''
    comment.value = ''
    emit('refresh')
  })
}
function erase(id = '') {
  if (!confirm(id ? '确定删除这条评论吗？' : '删除这条动态和它的评论？原手账会保留。')) return
  act(async () => {
    await api(path + (id ? '/comments/' + id : ''), 'DELETE')
    if (id) emit('refresh')
    else {
      await removeDraft(props.post.id).catch(() => {})
      feed.invalidate()
      store.notice('动态已删除')
      await router.replace('/explore')
    }
  })
}
function report(id = '') {
  const reason = prompt('请描述举报原因（2 到 200 字）')
  if (!reason?.trim()) return
  act(async () => {
    await api(path + '/report' + (id ? '/' + id : ''), 'POST', { reason })
    store.notice('已收到举报')
    if (!id) {
      feed.invalidate()
      await router.replace('/explore')
    } else emit('refresh')
  })
}
</script>
<template>
  <div class="interaction">
    <div v-if="feed.viewer.signedIn" class="reactions">
      <button
        class="small-btn"
        :aria-pressed="post.liked"
        :disabled="pending"
        @click="toggle('like', post.liked)"
      >
        <Heart />{{ post.liked ? '已赞' : '点赞' }} {{ post.likes }}
      </button>
      <button
        class="small-btn"
        :aria-pressed="post.saved"
        :disabled="pending"
        @click="toggle('save', post.saved)"
      >
        <Bookmark />{{ post.saved ? '已收藏' : '收藏' }}
      </button>
      <button class="small-btn" @click="input?.focus()"><MessageCircle />{{ post.comments }}</button>
      <template v-if="post.mine"
        ><button v-if="post.state !== 'NONE'" class="small-btn" :disabled="pending" @click="changeState">
          {{ statusAction }}</button
        ><RouterLink :to="'/post/' + post.id + '/edit'" class="link"><PenLine />编辑</RouterLink>
        <button class="link danger" :disabled="pending" @click="erase()">
          <Trash2 />删除动态
        </button></template
      >
      <button v-else class="link report" :disabled="pending" @click="report()"><Flag />举报</button>
    </div>
    <div v-else class="reactions">
      <span><Heart />{{ post.likes }}</span
      ><span><MessageCircle />{{ post.comments }}</span
      ><RouterLink class="link" :to="{ name: 'auth', query: { redirect: route.fullPath } }"
        >登录后点赞、收藏或评论</RouterLink
      >
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <h3>评论 · {{ post.comments }}</h3>
    <form v-if="feed.viewer.signedIn" @submit.prevent="reply">
      <input
        v-if="!feed.viewer.nickname"
        v-model="nickname"
        class="place-field"
        maxlength="16"
        aria-label="公开昵称"
        placeholder="评论前设置公开昵称"
      />
      <div class="reply-target" v-if="parent">
        <span>回复 {{ parent.author }}</span
        ><button class="link" type="button" :disabled="pending" @click="parent = undefined">
          取消回复
        </button>
      </div>
      <textarea
        ref="input"
        v-model="comment"
        aria-label="评论内容"
        :disabled="pending"
        rows="2"
        maxlength="300"
        placeholder="说点什么…"
      ></textarea>
      <button class="small-btn" :disabled="pending || !comment.trim()">
        {{ parent ? '发送回复' : '发表评论' }}
      </button>
    </form>
    <p v-if="!replies.length" class="muted">还没有评论。</p>
    <p v-else-if="post.comments > replies.length" class="muted">显示 {{ replies.length }} 条评论</p>
    <div
      class="reply"
      :id="'reply-' + r.id"
      :class="{ highlight: route.query.comment === r.id }"
      v-for="r in replies"
      :key="r.id"
    >
      <div class="byline">
        <span class="initial">{{ Array.from(r.author)[0] }}</span
        >{{ r.author }}<small>{{ dateLabel(r.created) }}</small
        ><button
          v-if="!r.parentId && feed.viewer.signedIn"
          class="link"
          :disabled="pending"
          @click="respond(r)"
        >
          回复</button
        ><button v-if="r.mine" class="link danger" :disabled="pending" @click="erase(r.id)">
          删除评论</button
        ><button
          v-else-if="feed.viewer.signedIn"
          class="link report"
          :disabled="pending"
          @click="report(r.id)"
        >
          举报评论
        </button>
      </div>
      <p class="prose">
        <span v-if="r.parentId" class="muted">{{
          r.parentAuthor ? '回复 ' + r.parentAuthor + ' · ' : '原评论已不可见 · '
        }}</span
        >{{ r.content }}
      </p>
    </div>
  </div>
</template>
