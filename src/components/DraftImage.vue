<script setup lang="ts">
import { useMediaUrl } from '../services/ui'
import { pictureUrl, type DraftPhoto } from '../domain/community'
const props = defineProps<{ photo: DraftPhoto }>()
const { url } = useMediaUrl(() => props.photo.blob)
</script>
<template><img v-if="url || !photo.blob" :src="url || pictureUrl(photo.id)" alt="动态配图" /></template>
