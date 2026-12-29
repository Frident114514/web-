<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { PenLine, Trash2, LogIn, BookOpen, ArrowUpRight } from 'lucide-vue-next'
import { useWander } from '../stores/wander'
import { useCommunity } from '../stores/community'
import { logoutAccount, dateLabel } from '../services/community'
import { explain } from '../services/api'
import { listDrafts, removeDraft } from '../storage/drafts'
import type { Draft } from '../domain/community'
import InboxPanel from '../components/InboxPanel.vue'
import DraftImage from '../components/DraftImage.vue'
import CommunityGrid from '../components/CommunityGrid.vue'
const route = useRoute(),
  store = useWander(),
  feed = useCommunity()
const tab = route.query.tab === 'saved' ? 'saved' : route.query.tab === 'drafts' ? 'drafts' : 'mine'
const local = ref<Draft[]>([]),
  error = ref(''),
  name = ref(''),
  ready = ref(false),
  busy = ref(false),
  renaming = ref(false),
  signingOut = ref(false)
const load = (append = false) => feed.feed({ tab }, append)
let active = true
onUnmounted(() => {
  active = false
})
async function init() {
  error.value = ''
  try {
    await feed.identify()
    if (!active) return
    name.value = feed.viewer.nickname
    if (tab === 'drafts') local.value = await listDrafts(feed.viewer.profile)
    else if (feed.viewer.signedIn) load()
    ready.value = true
  } catch (e) {
    if (tab === 'drafts') {
      try {
        local.value = await listDrafts(feed.viewer.profile)
        ready.value = true
      } catch {
        error.value = '无法读取本机草稿，请允许浏览器存储。'
      }
    } else error.value = explain(e)
  }
}
async function erase(d: Draft) {
  if (!confirm('确定删除这份本机草稿吗？')) return
  try {
    await removeDraft(d.id)
    local.value = local.value.filter((item) => item.id !== d.id)
  } catch (e) {
    error.value = explain(e)
  }
}
async function signOut() {
  if (signingOut.value) return
  signingOut.value = true
  try {
    const platform = feed.viewer.signedIn && !feed.viewer.username
    await logoutAccount()
    if (platform) {
      window.location.assign('/signout-with-chatgpt?return_to=' + encodeURIComponent('/#/me'))
      return
    }
    await feed.identify()
    feed.invalidate()
    store.notice('已退出登录')
    await init()
  } catch (e) {
    store.notice(explain(e))
  } finally {
    signingOut.value = false
  }
}
async function rename() {
  if (busy.value) return
  busy.value = true
  try {
    await feed.setNickname(name.value)
    renaming.value = false
    store.notice('公开昵称已保存')
    await init()
  } catch (e) {
    store.notice(explain(e))
  } finally {
    busy.value = false
  }
}
init()
</script>
<template>
  <section class="community my-page">
    <header class="community-head">
      <h1 class="brush">我的<span class="ink-seal">拾光</span></h1>
      <RouterLink to="/post/new" class="primary"><PenLine />发动态</RouterLink>
    </header>
    <p role="alert" v-if="error" class="error">
      {{ error }} <button class="link" @click="init">重试</button>
    </p>
    <template v-if="ready">
      <div class="my-profile paper">
        <div class="profile-body">
          <span class="initial">{{ Array.from(feed.viewer.nickname)[0] || '游' }}</span>
          <div v-if="!feed.viewer.signedIn">
            <h2>游客</h2>
            <p class="muted">登录后可发布、评论和收藏。手账仅在本机可见。</p>
          </div>
          <form v-else-if="!feed.viewer.nickname || renaming" class="rename" @submit.prevent="rename">
            <input
              v-model="name"
              aria-label="公开昵称"
              maxlength="16"
              placeholder="先设置公开昵称，最多 16 字"
            /><button class="small-btn" :disabled="busy">保存昵称</button>
          </form>
          <div v-else>
            <h2>{{ feed.viewer.nickname }}</h2>
            <p v-if="feed.viewer.username" class="muted account-name">
              账号：{{ feed.viewer.username }}
            </p>
            <button class="link" @click="renaming = true">修改昵称</button>
          </div>
        </div>
        <RouterLink
          v-if="!feed.viewer.signedIn"
          class="secondary"
          :to="{ name: 'auth', query: { redirect: route.fullPath } }"
          ><LogIn />登录 / 注册</RouterLink
        >
        <div v-else class="account-actions">
          <RouterLink
            v-if="feed.viewer.username"
            class="link"
            :to="{ name: 'auth', query: { mode: 'recovery' } }"
            >更新恢复码</RouterLink
          >
          <button class="link" :disabled="signingOut" @click="signOut">退出登录</button>
        </div>
      </div>
      <InboxPanel v-if="feed.viewer.signedIn && feed.viewer.nickname" />
      <div class="feed-bar">
        <div class="feed-tabs">
          <RouterLink
            v-for="(title, k) in { mine: '已发布', drafts: '草稿', saved: '收藏' }"
            :key="k"
            :to="{ name: 'me', query: { tab: k } }"
            :class="{ chosen: tab === k }"
            >{{ title }}</RouterLink
          >
        </div>
        <RouterLink class="link to-journal" to="/journal"
          ><BookOpen />本机手账<ArrowUpRight
        /></RouterLink>
      </div>
      <template v-if="tab === 'drafts'">
        <p class="muted">草稿保存在当前浏览器。清除网站数据后无法恢复。</p>
        <div v-for="d in local" :key="d.id" class="draft-row">
          <RouterLink :to="{ name: 'compose', query: { draft: d.id } }" class="resume-draft"
            ><DraftImage v-if="d.photos[0]" :photo="d.photos[0]" />
            <div>
              <h3>{{ d.title || d.content || '未命名草稿' }}</h3>
              <small
                >{{ dateLabel(d.updated) }} · {{ d.photos.length }} 张照片 ·
                {{ d.editing ? '修改原帖' : '新动态' }}</small
              >
            </div>
            <PenLine
          /></RouterLink>
          <button class="icon" aria-label="删除草稿" @click="erase(d)"><Trash2 /></button>
        </div>
        <div class="no-posts" v-if="!local.length">
          本机还没有草稿。<RouterLink to="/post/new" class="link">去写一条</RouterLink>
        </div>
      </template>
      <CommunityGrid v-else-if="feed.viewer.signedIn" @load="load"
        ><div class="no-posts">
          {{ tab === 'saved' ? '还没收藏动态。' : '还没发布动态。'
          }}<RouterLink to="/explore" class="link">逛逛校园墙</RouterLink>
        </div></CommunityGrid
      >
      <div class="no-posts" v-else>
        登录后可查看{{ tab === 'saved' ? '收藏的' : '已发布的' }}动态。<RouterLink
          to="/explore"
          class="link"
          >随便看看</RouterLink
        >
      </div>
    </template>
    <p v-else-if="!error">正在打开个人页…</p>
  </section>
</template>

<style scoped>
.account-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}
</style>
