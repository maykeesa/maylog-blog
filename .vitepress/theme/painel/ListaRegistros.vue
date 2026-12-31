<script setup lang="ts">
import { computed } from 'vue'
import { dataValida } from '../../../api/_painel/regras'
import { comPontos, haQuanto } from '../lib/datas'
import { agora, type Item } from './itens'
import ListaTextos, { type Linha } from './ListaTextos.vue'
import { lerRegistro, type RegistroForm } from './registro'

/* Aba dos arquivos: cada linha é o número, a data e o título. Rascunho só ganha número ao publicar, e mostra há quanto tempo começou. */
const { itens } = defineProps<{ itens: Item[] }>()
const emit = defineEmits<{ abrir: [item: Item] }>()

function campos(texto: string) {
  try {
    return lerRegistro(texto)
  } catch {
    return undefined
  }
}
const { data: hoje } = agora()
function quando(item: Item, c?: RegistroForm) {
  if (c && !item.publicado && dataValida(c.inicio)) return haQuanto(c.inicio, hoje)
  return c?.data ? comPontos(c.data) : 'sem data'
}
const linhas = computed(() =>
  itens.map((item): Linha => {
    const pasta = item.chave.split('/')[1]
    const c = campos((item.rascunho ?? item.publicado)!.texto)
    return { item, marca: pasta.match(/^\d{3}(?=-)/)?.[0] ?? '···', extra: quando(item, c), texto: c?.titulo || pasta }
  })
)
</script>

<template>
  <ListaTextos id="painel-arquivos" :linhas="linhas" vazio="Nenhum registro ainda." @abrir="emit('abrir', $event)" />
</template>
