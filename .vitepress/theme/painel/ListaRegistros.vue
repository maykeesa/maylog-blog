<script setup lang="ts">
import { computed } from 'vue'
import type { Item } from './itens'
import ListaTextos, { type Linha } from './ListaTextos.vue'
import { lerRegistro } from './registro'

/* Aba dos arquivos: cada linha é o número, a data e o título. Rascunho só ganha número ao publicar. */
const { itens } = defineProps<{ itens: Item[] }>()
const emit = defineEmits<{ abrir: [item: Item] }>()

function campos(texto: string) {
  try {
    return lerRegistro(texto)
  } catch {
    return undefined
  }
}
const linhas = computed(() =>
  itens.map((item): Linha => {
    const pasta = item.chave.split('/')[1]
    const c = campos((item.rascunho ?? item.publicado)!.texto)
    return { item, marca: pasta.match(/^\d{3}(?=-)/)?.[0] ?? '···', extra: c?.data.replace(/-/g, '.') || 'sem data', texto: c?.titulo || pasta }
  })
)
</script>

<template>
  <ListaTextos id="painel-arquivos" :linhas="linhas" vazio="Nenhum registro ainda." @abrir="emit('abrir', $event)" />
</template>
