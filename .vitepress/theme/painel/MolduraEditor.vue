<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import FilterDropdown, { type Option } from '../components/FilterDropdown.vue'
import { separar } from './formulario'
import FolhaTexto from './FolhaTexto.vue'
import type { Edicao } from './useEdicao'

/*
  O que há em volta de qualquer texto do painel: situação e versão em cima, escrita e prévia lado a lado
  (no celular, uma de cada vez) e as gravações embaixo. Os campos e a prévia vêm de quem usa.
*/
const { edicao, voltar } = defineProps<{ edicao: Edicao; voltar: string }>()
const emit = defineEmits<{ fechar: []; versao: [versao: string | null] }>()

const VERSOES: Option[] = [
  { value: 'site', label: 'no site' },
  { value: 'rascunho', label: 'rascunho' }
]
const aba = shallowRef<'escrever' | 'previa'>('escrever')
const textoDoSite = computed(() => (edicao.vendoSite ? separar(edicao.publicado?.texto ?? '').corpo : ''))
const podePublicar = computed(() => !edicao.ocupado && !edicao.ilegivel && !edicao.faltaPublicar && (!edicao.publicado || edicao.temDuas || edicao.mudou))
const podeSalvar = computed(() => !edicao.ocupado && !edicao.faltaRascunho && edicao.mudou)
/* só depois que já há algo escrito: numa folha em branco, não há o que cobrar */
const falta = computed(() => (edicao.mudou ? edicao.faltaRascunho || edicao.faltaPublicar : ''))
</script>

<template>
  <main class="editor">
    <div class="linha">
      <button type="button" class="linkbtn" @click="emit('fechar')">← {{ voltar }}</button>
      <span class="situacao">
        <FilterDropdown v-if="edicao.temDuas" :model-value="edicao.versao" label="versão" title="versões do texto" :options="VERSOES" @update:model-value="emit('versao', $event)" />
        <template v-else>{{ edicao.situacao }}</template>
        <template v-if="edicao.mudou && !edicao.vendoSite"> · não salvo</template>
      </span>
    </div>

    <template v-if="!edicao.vendoSite">
      <p v-if="edicao.ilegivel" class="erro" role="alert">{{ edicao.ilegivel }}</p>
      <p v-if="edicao.recuperado" class="aviso">
        Recuperei o texto que não tinha sido salvo neste aparelho.
        <template v-if="edicao.desatualizada">Ele mudou em outro lugar depois disso: confira antes de salvar, porque este texto vai ficar no lugar daquele.</template>
        <button type="button" class="linkbtn" @click="edicao.voltarAoSalvo">voltar ao salvo</button>
      </p>
    </template>

    <div class="abas" role="group" aria-label="o que mostrar">
      <button type="button" :aria-pressed="aba === 'escrever'" @click="aba = 'escrever'">{{ edicao.vendoSite ? 'texto' : 'escrever' }}</button>
      <button type="button" :aria-pressed="aba === 'previa'" @click="aba = 'previa'">prévia</button>
    </div>

    <div class="colunas" :class="[aba, { leitura: edicao.vendoSite }]">
      <div v-if="edicao.vendoSite" class="escrita">
        <FolhaTexto class="folha" :model-value="textoDoSite" rotulo="texto que está no site" leitura />
      </div>
      <!-- só escondido, para não perder o que foi digitado nem o desfazer -->
      <fieldset v-show="!edicao.vendoSite" class="escrita" :disabled="!!edicao.ilegivel">
        <slot name="escrita" />
      </fieldset>
      <section class="previa" aria-label="prévia">
        <slot name="previa" />
      </section>
    </div>

    <footer>
      <p v-if="edicao.erro" class="erro" role="alert">{{ edicao.erro }}</p>
      <template v-if="edicao.vendoSite">
        <p class="mudo estado">Esta é a versão que está no site, só para leitura. Para mudar algo, edite o rascunho.</p>
        <button type="button" class="botao" @click="emit('versao', 'rascunho')">voltar ao rascunho</button>
      </template>
      <template v-else>
        <p v-if="!edicao.erro && (edicao.ocupado || edicao.aviso || falta)" class="mudo estado" role="status">{{ edicao.ocupado || falta || edicao.aviso }}</p>
        <div class="botoes">
          <button type="button" class="botao forte" :disabled="!podePublicar" @click="edicao.salvar('publicar')">{{ edicao.publicado ? 'publicar alterações' : 'publicar' }}</button>
          <button type="button" class="botao" :disabled="!podeSalvar" @click="edicao.salvar('rascunho')">salvar rascunho</button>
          <div v-if="edicao.atual" class="raras">
            <button v-if="edicao.temDuas" type="button" class="linkbtn" :disabled="!!edicao.ocupado" @click="edicao.descartarRascunho">descartar rascunho</button>
            <button v-if="edicao.publicado" type="button" class="linkbtn" :disabled="!!edicao.ocupado || !!edicao.faltaPublicar || !!edicao.ilegivel" @click="edicao.tirarDoSite">tirar do site</button>
            <button type="button" class="linkbtn" :disabled="!!edicao.ocupado" @click="edicao.apagar">apagar</button>
          </div>
        </div>
      </template>
    </footer>
  </main>
</template>

<style scoped>
.linha {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  font: 400 13px/1.5 var(--mono);
}
.situacao {
  display: flex;
  gap: 0.6ch;
  align-items: center;
  color: var(--muted);
}
.abas {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-bottom: 14px;
  border: 1px solid var(--ink);
}
.abas button {
  min-height: 42px;
  font: 400 14px/1 var(--mono);
  color: var(--ink);
  background: none;
  border: 0;
  cursor: pointer;
}
.abas button[aria-pressed='true'] {
  color: var(--bg);
  background: var(--ink);
}
.colunas > * {
  min-width: 0;
}
.colunas.escrever .previa,
.colunas.previa .escrita {
  display: none;
}
.escrita {
  margin: 0;
  padding: 0;
  border: 0;
}
footer {
  position: sticky;
  bottom: 0;
  margin-top: 20px;
  padding: 12px 0 max(12px, env(safe-area-inset-bottom, 0px));
  background: var(--bg);
  border-top: 1px solid var(--rule);
}
.estado {
  margin: 0 0 8px;
}
.botoes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.raras {
  display: flex;
  gap: 0 20px;
  margin-left: auto;
}
.raras button {
  min-height: 44px;
  font: 400 13px/1.5 var(--mono);
}
/* em tela estreita, uma linha em cima dos dois botões */
@media (max-width: 760px) {
  .botoes {
    gap: 4px 10px;
  }
  .botoes .botao {
    flex: 1 1 auto;
    padding-inline: 8px;
    font-size: 13px;
  }
  .raras {
    flex: 1 0 100%;
    order: -1;
    margin: -6px 0 0;
  }
  .raras button {
    min-height: 40px;
  }
}
@media (min-width: 900px) {
  .abas {
    display: none;
  }
  .colunas {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 32px;
    align-items: start;
  }
  .colunas.escrever .previa,
  .colunas.previa .escrita {
    display: block;
  }
  /* a prévia acompanha a rolagem */
  .colunas .previa {
    position: sticky;
    top: 20px;
  }
  /* vendo a versão do site: a caixa do texto e a prévia sempre com a mesma altura */
  .colunas.leitura {
    align-items: stretch;
  }
  .colunas.leitura > .escrita,
  .colunas.leitura > .previa {
    display: flex;
    flex-direction: column;
  }
  .leitura .folha,
  .leitura .previa :slotted(.cartao) {
    flex: 1;
  }
}
</style>
