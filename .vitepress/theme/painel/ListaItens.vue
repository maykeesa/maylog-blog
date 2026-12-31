<script setup lang="ts">
import type { ItemSite } from './siteYml'

/* Uma lista do site.yml: cada item pode subir, descer ou sair. Os campos vêm de quem usa. */
const { nome } = defineProps<{ nome: string; mais: string }>()
const itens = defineModel<ItemSite[]>({ required: true })
const emit = defineEmits<{ novo: [] }>()

function mover(i: number, passo: number) {
  const lista = [...itens.value]
  lista.splice(i + passo, 0, ...lista.splice(i, 1))
  itens.value = lista
}
const tirar = (i: number) => (itens.value = itens.value.filter((_, n) => n !== i))
const comoChama = (item: ItemSite) => String(item.rotulo || item.nome || 'item novo')
</script>

<template>
  <ul :aria-label="nome">
    <li v-for="(item, i) in itens" :key="item.chave">
      <div class="campos"><slot :item="item" /></div>
      <div class="acoes" role="group" :aria-label="comoChama(item)">
        <button type="button" :disabled="!i" aria-label="subir" title="subir" @click="mover(i, -1)">↑</button>
        <button type="button" :disabled="i === itens.length - 1" aria-label="descer" title="descer" @click="mover(i, 1)">↓</button>
        <button type="button" aria-label="tirar" title="tirar" @click="tirar(i)">×</button>
      </div>
    </li>
  </ul>
  <button type="button" class="linkbtn mais" @click="emit('novo')">+ {{ mais }}</button>
</template>

<style scoped>
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: start;
  padding: 8px 0 12px;
  border-bottom: 1px solid var(--rule);
}
.acoes {
  display: flex;
}
.acoes button {
  min-width: 28px;
  min-height: 32px;
  padding: 0;
  font: 400 15px/1 var(--mono);
  color: var(--link);
  background: none;
  border: 0;
  cursor: pointer;
}
.acoes button:hover:not(:disabled) {
  background: var(--bar);
}
.acoes button:disabled {
  color: var(--muted);
  opacity: 0.4;
  cursor: default;
}
.mais {
  margin-top: 10px;
}
@media (pointer: coarse) {
  .acoes button {
    min-width: 34px;
    min-height: 42px;
  }
  .mais {
    min-height: 44px;
  }
}
/* em tela estreita, as ações ficam em uma linha própria e os campos usam a largura toda */
@media (max-width: 560px) {
  li {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .acoes {
    justify-content: flex-end;
  }
}
</style>
