<script lang="ts">
/* o último sorteado, para não sair duas vezes seguidas */
let ultimo = ''
</script>

<script setup lang="ts">
import { useRouter, withBase } from 'vitepress'
import { data as posts } from '../data/posts.data'
import { t } from '../lib/textos'

/* Abre um registro sorteado. Com menos de dois, não há o que sortear, e o botão não aparece. */
const router = useRouter()

function sortear() {
  const opcoes = posts.filter((p) => p.url !== ultimo)
  const { url } = opcoes[Math.floor(Math.random() * opcoes.length)]
  ultimo = url
  router.go(withBase(url))
}
</script>

<template>
  <button v-if="posts.length > 1" type="button" class="linkbtn" :title="t('acaso.title')" @click="sortear">{{ t('acaso.go') }}</button>
</template>
