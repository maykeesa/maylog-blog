<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import type { Bilhete } from '../data/bilhetes.data'
import { useI18n } from '../composables/useI18n'
import BilheteInfo from './BilheteInfo.vue'
import MidiaList from './MidiaList.vue'

/*
  O bilhete na home, sempre pequeno: o curto sai inteiro; o longo, só o começo;
  o que tem foto, com uma miniatura em preto e branco ao lado. O resto fica na página dos bilhetes.
*/
const { bilhete } = defineProps<{ bilhete: Bilhete }>()
const { t, href } = useI18n()

const CURTO = 200
const curto = computed(() => bilhete.letras <= CURTO)
const inteiro = computed(() => curto.value && !bilhete.fotos)
const link = computed(() => withBase(`${href('/bilhetes')}#${bilhete.id}`))
</script>

<template>
  <article class="resumo">
    <!-- a miniatura repete o link de baixo, então o teclado e o leitor de tela pulam ela -->
    <a v-if="bilhete.foto" class="foto" :href="link" tabindex="-1" aria-hidden="true">
      <img :src="bilhete.foto" alt="" loading="lazy" />
      <span v-if="bilhete.fotos > 1">+{{ bilhete.fotos - 1 }}</span>
    </a>
    <div class="corpo">
      <!-- o HTML sai do Markdown dos arquivos em conteudo/bilhetes/, montado no build -->
      <div v-if="inteiro" class="txt" lang="pt-BR" v-html="bilhete.html"></div>
      <template v-else>
        <p v-if="bilhete.resumo" class="txt trecho" :class="{ citacao: bilhete.citacao }" lang="pt-BR"><span>{{ bilhete.resumo }}</span></p>
        <p v-if="bilhete.autor && !bilhete.midias.length" class="autor">— {{ bilhete.autor }}</p>
      </template>
      <MidiaList v-if="bilhete.midias.length" :midias="bilhete.midias.slice(0, 1)" />
      <footer>
        <BilheteInfo :bilhete="bilhete" />
        <a v-if="!inteiro" :href="link">{{ t(bilhete.letras ? 'bil.read' : 'bil.photo') }}</a>
      </footer>
    </div>
  </article>
</template>

<style scoped>
.resumo {
  background: var(--bar);
  padding: 16px 20px 12px;
  display: flex;
  gap: 18px;
}
.corpo {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.foto {
  position: relative;
  flex: none;
  width: 104px;
  height: 104px;
  margin-bottom: 4px;
}
.foto img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* colorida, só na página dos bilhetes */
  filter: grayscale(1);
}
.foto span {
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 1px 6px;
  background: var(--bar);
  color: var(--ink);
  font-family: var(--mono);
  font-size: 12px;
}
.txt {
  margin: 0;
  font-size: 18px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.txt :deep(p),
.txt :deep(blockquote) {
  margin: 0 0 8px;
}
.txt :deep(:last-child) {
  margin-bottom: 0;
}
.txt :deep(blockquote),
.citacao {
  padding-left: 18px;
  border-left: 3px double var(--ink);
  font-style: italic;
}
.trecho span {
  white-space: pre-line;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.autor {
  margin: 0;
  font-style: italic;
}
.resumo footer {
  margin-top: auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
  font-family: var(--mono);
  font-size: 12px;
}
@media (max-width: 480px) {
  .resumo {
    padding: 14px 14px 12px;
    gap: 12px;
  }
  .foto {
    width: 80px;
    height: 80px;
  }
}
</style>
