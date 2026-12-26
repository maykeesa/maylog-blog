<script setup lang="ts">
import LogList from '../components/LogList.vue'
import Section from '../components/Section.vue'
import { useI18n } from '../composables/useI18n'

/* Aba dos posts. Por enquanto só mostra os publicados: escrever e editar é a etapa 2 (TODO.md). */
const { posts } = useI18n()
</script>

<template>
  <Section id="painel-posts" class="grupo" label="publicados" :side="String(posts.length)">
    <LogList :posts="posts" />
  </Section>
  <p class="mudo nota">Escrever e editar posts por aqui é a próxima etapa. Por enquanto, cada linha abre o post no site.</p>
</template>

<style scoped>
.grupo {
  margin-top: 24px;
}
.grupo :deep(.sec-body) {
  padding-top: 2px;
}
.nota {
  margin-top: 16px;
  font-size: 13px;
}
</style>
