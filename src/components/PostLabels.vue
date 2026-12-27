<script setup lang="ts">
import { CheckCircle2, Clock3 } from 'lucide-vue-next'
import { type Post, categoryLabel, stateLabel } from '../domain/community'
import { campuses } from '../domain/campuses'
defineProps<{ post: Post }>()
</script>
<template>
  <div class="post-flags">
    <strong>{{ categoryLabel(post.category) }}</strong>
    <span>{{ post.campus ? campuses[post.campus] : '全校通用' }}</span>
    <span v-if="post.state !== 'NONE'" class="status" :class="{ closed: post.state === 'CLOSED' }">
      <Clock3 v-if="post.state === 'OPEN'" /><CheckCircle2 v-else />{{
        stateLabel(post.category, post.state)
      }}</span
    >
  </div>
</template>
