<script setup lang="ts">
import { computed } from 'vue'
import Section from '../components/Section.vue'
import { plain } from '../data/plainText'
import { semImagens } from '../lib/bilheteTexto'
import { lerCopia } from './copiaLocal'
import { type Bilhete, nomeDe } from './formulario'

/* Aba dos bilhetes: rascunhos em cima, publicados embaixo, uma linha para cada, como no log da home.
   Publicado com alteração em rascunho continua embaixo, com uma etiqueta. */
const { bilhetes } = defineProps<{ bilhetes: Bilhete[] }>()
const emit = defineEmits<{ abrir: [bilhete: Bilhete] }>()

function linha(b: Bilhete) {
  const nome = nomeDe(b.chave)
  /* o começo do texto, sem o topo nem as marcas; o que não couber some na borda */
  const corpo = (b.rascunho ?? b.publicado)!.texto.replace(/^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/, '')
  return {
    bilhete: b,
    data: nome ? nome.data.replace(/-/g, '.') : '—',
    hora: nome?.hora ?? '',
    texto: plain(semImagens(corpo)).slice(0, 160) || '(só foto)',
    etiquetas: [...(b.publicado && b.rascunho ? ['alteração em rascunho'] : []), ...(lerCopia(b.chave) ? ['não salvo'] : [])]
  }
}

const grupos = computed(() =>
  [
    { id: 'painel-rascunhos', nome: 'rascunhos', linhas: bilhetes.filter((b) => !b.publicado).map(linha) },
    { id: 'painel-publicados', nome: 'publicados', linhas: bilhetes.filter((b) => b.publicado).map(linha) }
  ].filter((g) => g.linhas.length)
)
</script>

<template>
  <Section v-for="g in grupos" :id="g.id" :key="g.id" class="grupo" :label="g.nome" :side="String(g.linhas.length)">
    <ul>
      <li v-for="l in g.linhas" :key="l.bilhete.chave">
        <button type="button" @click="emit('abrir', l.bilhete)">
          <span class="d">{{ l.data }} <span class="h">{{ l.hora }}</span></span>
          <span class="t"><b>{{ l.texto }}</b><small v-for="e in l.etiquetas" :key="e">{{ e }}</small><i></i>→</span>
        </button>
      </li>
    </ul>
  </Section>
  <p v-if="!grupos.length" class="mudo">Nenhum bilhete ainda.</p>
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
