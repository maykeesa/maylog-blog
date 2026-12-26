<script setup lang="ts">
import { computed } from 'vue'
import { plain } from '../data/plainText'
import { semImagens } from '../lib/bilheteTexto'
import { separar } from './formulario'
import { type Item, nomeDe } from './itens'
import ListaTextos, { type Linha } from './ListaTextos.vue'

/* Aba dos bilhetes: cada linha é a data e o começo do texto; o que não couber some na borda. */
const { itens } = defineProps<{ itens: Item[] }>()
const emit = defineEmits<{ abrir: [item: Item] }>()

const linhas = computed(() =>
  itens.map((item): Linha => {
    const nome = nomeDe(item.chave)
    const { corpo } = separar((item.rascunho ?? item.publicado)!.texto)
    return { item, marca: nome?.data.replace(/-/g, '.') ?? '—', extra: nome?.hora ?? '', texto: plain(semImagens(corpo)).slice(0, 160) || '(só foto)' }
  })
)
</script>

<template>
  <ListaTextos id="painel" :linhas="linhas" vazio="Nenhum bilhete ainda." @abrir="emit('abrir', $event)" />
</template>
