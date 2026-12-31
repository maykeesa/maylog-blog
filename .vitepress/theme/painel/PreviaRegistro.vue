<script setup lang="ts">
import { t } from '../lib/textos'
import type { PreviaRegistro } from './previaRegistro'

/* A prévia de um registro, com as mesmas classes da página do post (pages/Post.vue). */
const { registro } = defineProps<{ registro: PreviaRegistro }>()

/* os links abrem em outra aba (emOutraAba.ts); a nota de rodapé só rola até ela */
function aoClicar(e: MouseEvent) {
  const href = (e.target as Element).closest('a')?.getAttribute('href')
  if (!href?.startsWith('#')) return
  e.preventDefault()
  ;(e.currentTarget as Element).querySelector(`[id="${CSS.escape(decodeURIComponent(href.slice(1)))}"]`)?.scrollIntoView({ block: 'center' })
}
</script>

<template>
  <article class="post folha" @click="aoClicar">
    <div class="meta">
      <span>nº {{ registro.numero }}</span>
      <template v-if="registro.inicio">
        <span>{{ t('post.start') }} {{ registro.inicio }}</span>
        <span>{{ t('post.published') }} {{ registro.data }}</span>
      </template>
      <span v-else>{{ registro.data }}</span>
      <span>tema: {{ registro.tema }}</span>
      <span>{{ registro.minutos }} min</span>
      <span v-if="registro.serie">série: {{ registro.serie }}</span>
    </div>
    <h1>{{ registro.titulo }}</h1>
    <p v-if="registro.subtitulo" class="dek">{{ registro.subtitulo }}</p>
    <p v-if="registro.tags.length" class="post-tags">
      <span class="post-tags-h">tags:</span>
      <span v-for="tag in registro.tags" :key="tag">#{{ tag }}</span>
    </p>
    <figure v-if="registro.banner" class="post-banner">
      <img :src="registro.banner.url" :style="{ objectPosition: registro.banner.posicao }" alt="" />
      <figcaption>vira pontilhado na publicação</figcaption>
    </figure>
    <div class="post-body">
      <!-- o HTML sai do texto que a própria pessoa está escrevendo; as duas div são as que o VitePress põe em volta -->
      <div><div v-html="registro.html"></div></div>
    </div>
  </article>
</template>

<style scoped>
.folha {
  padding: 18px 20px 24px;
  border: 1px solid var(--rule);
  overflow-wrap: anywhere;
}
.folha .meta {
  margin-top: 0;
}
.folha h1 {
  font-size: 32px;
}
.post-banner img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 4px;
}
.post-body :deep(img) {
  max-width: 100%;
}
</style>
