<script setup lang="ts">
import { withBase } from 'vitepress'
import type { Post } from '../data/posts.data'

/* Uma linha do log: nº · data · tema · título ........ →  (os estilos ficam em LogList.vue) */
const { post } = defineProps<{ post: Post }>()
</script>

<template>
  <li>
    <a :href="withBase(post.url)" :data-n="post.n">
      <span class="n">{{ post.n }}</span>
      <span class="d">{{ post.dataLog }}</span>
      <span class="c">{{ post.tema }}</span>
      <span class="t">
        <b>{{ post.titulo }}</b>
        <slot name="extra" /><i></i>→
      </span>
    </a>
  </li>
</template>
