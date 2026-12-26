<script setup lang="ts">
import { computed } from 'vue'
import Section from '../components/Section.vue'
import { lerCopia } from './copiaLocal'
import type { Item } from './itens'

/*
  Uma aba do painel: rascunhos em cima, publicados embaixo, uma linha para cada, como no log da home.
  Publicado com alteração em rascunho continua embaixo, com uma etiqueta.
*/
export interface Linha {
  item: Item
  marca: string // o que identifica: a data ou o número
  extra: string
  texto: string
}
const { id, linhas, vazio } = defineProps<{ id: string; linhas: Linha[]; vazio: string }>()
const emit = defineEmits<{ abrir: [item: Item] }>()

const etiquetas = ({ chave, publicado, rascunho }: Item) => [...(publicado && rascunho ? ['alteração em rascunho'] : []), ...(lerCopia(chave) ? ['não salvo'] : [])]

const grupos = computed(() =>
  [
    { id: `${id}-rascunhos`, nome: 'rascunhos', linhas: linhas.filter((l) => !l.item.publicado) },
    { id: `${id}-publicados`, nome: 'publicados', linhas: linhas.filter((l) => l.item.publicado) }
  ].filter((g) => g.linhas.length)
)
</script>

<template>
  <Section v-for="g in grupos" :id="g.id" :key="g.id" class="grupo" :label="g.nome" :side="String(g.linhas.length)">
    <ul>
      <li v-for="l in g.linhas" :key="l.item.chave">
        <button type="button" @click="emit('abrir', l.item)">
          <span class="d">{{ l.marca }} <span class="h">{{ l.extra }}</span></span>
          <span class="t"><b>{{ l.texto }}</b><small v-for="e in etiquetas(l.item)" :key="e">{{ e }}</small><i></i>→</span>
        </button>
      </li>
    </ul>
  </Section>
  <p v-if="!grupos.length" class="mudo">{{ vazio }}</p>
</template>

<style scoped>
.grupo {
  margin-top: 24px;
}
.grupo :deep(.sec-body) {
  padding-top: 2px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  font: 400 14px/1.65 var(--mono);
  font-variant-numeric: tabular-nums;
}
li {
  border-bottom: 1px dotted var(--rule);
}
button {
  display: grid;
  grid-template-columns: 9.6em minmax(0, 1fr);
  gap: 0 12px;
  align-items: baseline;
  width: 100%;
  padding: 9px 2px;
  font: inherit;
  text-align: left;
  color: var(--link);
  background: none;
  border: 0;
  cursor: pointer;
}
button:hover {
  background: var(--bar);
}
button:hover b {
  text-decoration: underline;
}
.d {
  color: var(--muted);
}
.h {
  opacity: 0.75;
}
.t {
  display: flex;
  gap: 8px;
  align-items: baseline;
}
.t b {
  min-width: 0;
  overflow: hidden;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.t small {
  flex: none;
  padding: 0 4px;
  font-size: 11px;
  color: var(--ink);
  background: var(--sel);
}
.t i {
  flex: 1;
  min-width: 12px;
  border-bottom: 1px dotted currentColor;
  opacity: 0.35;
  transform: translateY(-4px);
}
@media (max-width: 560px) {
  button {
    grid-template-columns: minmax(0, 1fr);
  }
  .d {
    font-size: 12px;
  }
}
</style>
