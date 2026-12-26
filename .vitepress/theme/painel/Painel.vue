<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import Wordmark from '../components/Wordmark.vue'
import type { BilheteSalvo } from './api'
import BilheteEditor from './BilheteEditor.vue'
import { lerCopia, NOVO } from './copiaLocal'
import ListaBilhetes from './ListaBilhetes.vue'
import ListaPosts from './ListaPosts.vue'
import { usePainel } from './usePainel'

/* Painel para escrever pelo navegador (/admin): entrada, uma aba para cada tipo de texto e o editor. */
const { estado, local, erro, bilhetes, recarregar, trocar, sair } = usePainel()

const editando = shallowRef<{ original?: BilheteSalvo }>()
const aviso = shallowRef('')

const ABAS = ['posts', 'bilhetes'] as const
const aba = shallowRef<(typeof ABAS)[number]>('bilhetes')

/* o editor entra no histórico, para o botão de voltar do celular fechar o editor e não o painel */
const ANCORA = '#editar'
function abrir(original?: BilheteSalvo) {
  aviso.value = ''
  editando.value = { original }
  if (location.hash !== ANCORA) location.hash = ANCORA
  window.scrollTo(0, 0)
}
function fechar() {
  if (location.hash === ANCORA) history.back()
  editando.value = undefined
}
function aoVoltar() {
  if (location.hash !== ANCORA) editando.value = undefined
}
onMounted(() => {
  if (location.hash === ANCORA) history.replaceState(history.state, '', location.pathname)
  window.addEventListener('popstate', aoVoltar)
})
onBeforeUnmount(() => window.removeEventListener('popstate', aoVoltar))

function aoSalvar(antigo: string | undefined, salvo: BilheteSalvo, noAr: boolean) {
  trocar(antigo, salvo)
  if (!noAr) return
  aviso.value = local.value ? 'Salvo na pasta conteudo/. Falta o commit e o push.' : 'Publicado. O site mostra assim que a Vercel terminar, em um ou dois minutos.'
  fechar()
}
function aoApagar(antigo: string) {
  trocar(antigo)
  aviso.value = 'Bilhete apagado.'
  fechar()
}
</script>

<template>
  <div class="painel" :class="{ largo: editando }">
    <header class="topo">
      <Wordmark class="marca" />
      <span class="nome">painel{{ local ? ' · local' : '' }}</span>
      <template v-if="estado === 'dentro' && !editando">
        <button type="button" class="linkbtn" @click="recarregar">atualizar</button>
        <button v-if="!local" type="button" class="linkbtn" @click="sair">sair</button>
      </template>
    </header>

    <p v-if="erro && !editando" class="erro" role="alert">{{ erro }}</p>
    <p v-if="aviso && !editando" class="aviso" role="status">{{ aviso }}</p>

    <p v-if="estado === 'abrindo'" class="mudo">abrindo…</p>

    <main v-else-if="estado === 'fora'" class="entrar">
      <p>Só quem escreve o blog entra aqui.</p>
      <!-- o target impede o VitePress de tratar o endereço como uma página do site -->
      <a class="botao forte" href="/api/painel/entrar" target="_self">entrar com o GitHub</a>
    </main>

    <BilheteEditor v-else-if="editando" :original="editando.original" :local="local" @fechar="fechar" @salvo="aoSalvar" @apagado="aoApagar" />

    <main v-else>
      <nav aria-label="tipo de texto">
        <button v-for="a in ABAS" :key="a" type="button" :aria-pressed="aba === a" @click="aba = a">{{ a }}</button>
        <button v-if="aba === 'bilhetes'" type="button" class="linkbtn novo" @click="abrir()">
          {{ lerCopia(NOVO) ? 'continuar o bilhete' : '+ novo bilhete' }}
        </button>
      </nav>
      <ListaPosts v-if="aba === 'posts'" />
      <ListaBilhetes v-else :bilhetes="bilhetes" @abrir="abrir" />
    </main>
  </div>
</template>

<style>
/* peças que o editor também usa */
.painel .botao {
  display: inline-block;
  min-height: 44px;
  padding: 9px 16px;
  font: 400 14px/24px var(--mono);
  color: var(--ink);
  background: transparent;
  border: 1px solid var(--ink);
  text-decoration: none;
  cursor: pointer;
}
.painel .botao.forte {
  color: var(--bg);
  background: var(--ink);
}
.painel .botao:disabled {
  opacity: 0.5;
  cursor: default;
}
.painel .erro,
.painel .aviso {
  margin: 0 0 16px;
  padding: 10px 14px;
  font: 400 14px/1.5 var(--mono);
  background: var(--bar);
  border-left: 3px solid var(--ink);
  overflow-wrap: anywhere;
}
.painel .erro {
  border-left-color: var(--c-num);
}
.painel .mudo {
  color: var(--muted);
  font: 400 14px/1.5 var(--mono);
}
</style>
<style scoped>
.painel {
  max-width: 680px;
  margin: 0 auto;
  padding: 20px max(16px, env(safe-area-inset-right, 0px)) 48px max(16px, env(safe-area-inset-left, 0px));
}
.painel.largo {
  max-width: 1160px;
}
.topo {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--rule);
  font: 400 13px/1.5 var(--mono);
}
.painel .marca {
  font-size: 28px;
}
.marca :deep(.log) {
  font-size: 11px;
}
.nome {
  flex: 1;
  color: var(--muted);
}
.entrar {
  padding: 32px 0;
}
/* o mesmo menu do site: a aba atual em negrito, com » */
nav {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 18px;
  font: 400 14px/1.65 var(--mono);
}
nav button {
  padding: 4px 0;
  font: inherit;
  color: var(--ink);
  background: none;
  border: 0;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
nav button[aria-pressed='true'] {
  font-weight: 700;
  text-decoration: none;
}
nav button[aria-pressed='true']::before {
  content: '» ';
}
nav .novo {
  margin-left: auto;
  color: var(--link);
}
@media (pointer: coarse) {
  nav button {
    min-height: 44px;
  }
}
</style>
