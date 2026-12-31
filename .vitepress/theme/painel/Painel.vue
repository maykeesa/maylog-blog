<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import SeletorTema from '../components/SeletorTema.vue'
import Wordmark from '../components/Wordmark.vue'
import BilheteEditor from './BilheteEditor.vue'
import { lerCopia, NOVO } from './copiaLocal'
import Entrada from './Entrada.vue'
import ListaBilhetes from './ListaBilhetes.vue'
import type { TextoSalvo } from './api'
import { chaveDe, type Item } from './itens'
import ListaRegistros from './ListaRegistros.vue'
import RegistroEditor from './RegistroEditor.vue'
import SiteEditor from './SiteEditor.vue'
import { usePainel } from './usePainel'

/* Painel para escrever pelo navegador (/admin): entrada, uma aba para cada tipo de texto e o editor. */
const { estado, local, erro, itens, recarregar, trocar, sair } = usePainel()

const aviso = shallowRef('')

/* a aba site é o site.yml; as outras seguem os nomes e a ordem do menu do site, e os registros dos arquivos ficam na pasta posts/ */
const ABAS = ['site', 'bilhetes', 'arquivos'] as const
type Aba = (typeof ABAS)[number]
type Tipo = Exclude<Aba, 'site'>
const NOMES: Record<Tipo, string> = { bilhetes: 'bilhete', arquivos: 'registro' }
const aba = shallowRef<Aba>('bilhetes')
const editando = shallowRef<{ tipo: Tipo; original?: Item }>()

/* o editor entra no histórico, para o botão de voltar do celular fechar o editor e não o painel */
const ANCORA = '#editar'
function abrir(original?: Item) {
  if (aba.value === 'site') return
  aviso.value = ''
  editando.value = { tipo: aba.value, original }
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

/* recarregar a página volta para a mesma aba e o mesmo texto; vale só para esta aba do navegador */
const LEMBRETE = 'maylog-painel-aberto'
interface Lembrete {
  aba: Aba
  editando: boolean
  chave?: string // sem ela, é um texto que ainda não foi salvo
}
function lembrar(chave = editando.value?.original?.chave) {
  try {
    sessionStorage.setItem(LEMBRETE, JSON.stringify({ aba: aba.value, editando: !!editando.value, chave } satisfies Lembrete))
  } catch {
    /* sem permissão: ao recarregar, volta para a lista */
  }
}
function lerLembrete(): Lembrete | undefined {
  try {
    const l = JSON.parse(sessionStorage.getItem(LEMBRETE) ?? 'null') as Lembrete | null
    return l && ABAS.includes(l.aba) ? l : undefined
  } catch {
    return undefined
  }
}
const parar = watch(estado, (e) => {
  if (e !== 'dentro') return
  parar()
  const l = lerLembrete()
  if (l) aba.value = l.aba
  const tipo = l && l.aba !== 'site' ? l.aba : undefined
  const original = tipo && l?.chave ? itens.value[tipo].find((i) => i.chave === l.chave) : undefined
  if (location.hash === ANCORA) {
    if (tipo && l?.editando && (original || !l.chave)) editando.value = { tipo, original }
    else history.replaceState(history.state, '', location.pathname)
  }
  watch([aba, editando], () => lembrar())
})

function aoMudar(sairam: string[], salvo?: TextoSalvo) {
  trocar(sairam, salvo)
  if (salvo) lembrar(chaveDe(salvo.caminho))
}

/* a aba site abre de novo, para buscar o arquivo */
const vez = shallowRef(0)
function atualizar() {
  vez.value++
  recarregar()
}

onMounted(() => {
  window.addEventListener('popstate', aoVoltar)
})
onBeforeUnmount(() => window.removeEventListener('popstate', aoVoltar))

function aoPublicar() {
  aviso.value = local.value ? 'Salvo na pasta conteudo/. Falta o commit e o push.' : 'Publicado. O site mostra assim que a Vercel terminar, em um ou dois minutos.'
  fechar()
}
function aoApagar() {
  aviso.value = `${editando.value?.tipo === 'arquivos' ? 'Registro' : 'Bilhete'} apagado.`
  fechar()
}
</script>

<template>
  <div class="painel" :class="{ largo: editando }">
    <div class="faixa">
      <span>painel{{ local ? ' · local' : '' }}</span>
      <SeletorTema />
    </div>
    <header class="topo">
      <Wordmark class="marca" />
      <template v-if="estado === 'dentro' && !editando">
        <button type="button" class="linkbtn" @click="atualizar">atualizar</button>
        <button v-if="!local" type="button" class="linkbtn" @click="sair">sair</button>
      </template>
    </header>

    <p v-if="erro && !editando" class="erro" role="alert">{{ erro }}</p>
    <p v-if="aviso && !editando" class="aviso" role="status">{{ aviso }}</p>

    <p v-if="estado === 'abrindo'" class="mudo">abrindo…</p>

    <Entrada v-else-if="estado === 'fora'" />

    <BilheteEditor v-else-if="editando?.tipo === 'bilhetes'" :original="editando.original" @fechar="fechar" @mudou="aoMudar" @publicado="aoPublicar" @apagado="aoApagar" />

    <RegistroEditor v-else-if="editando" :original="editando.original" :todos="itens.arquivos" @fechar="fechar" @mudou="aoMudar" @publicado="aoPublicar" @apagado="aoApagar" />

    <main v-else>
      <nav aria-label="o que editar">
        <button v-for="a in ABAS" :key="a" type="button" :aria-pressed="aba === a" @click="aba = a">{{ a }}</button>
        <button v-if="aba !== 'site'" type="button" class="linkbtn novo" @click="abrir()">
          {{ lerCopia(NOVO[aba]) ? 'continuar o' : '+ novo' }} {{ NOMES[aba] }}
        </button>
      </nav>
      <SiteEditor v-if="aba === 'site'" :key="vez" :local="local" />
      <ListaRegistros v-else-if="aba === 'arquivos'" :itens="itens.arquivos" @abrir="abrir" />
      <ListaBilhetes v-else :itens="itens.bilhetes" @abrir="abrir" />
    </main>
  </div>
</template>

<style>
/* peças que o editor também usa */
.painel .botao {
  display: inline-block;
  min-height: 32px;
  padding: 4px 12px;
  font: 400 13px/22px var(--mono);
  color: var(--ink);
  background: transparent;
  border: 1px solid var(--ink);
  text-decoration: none;
  cursor: pointer;
}
/* no toque, um pouco mais alto, para o dedo acertar */
@media (pointer: coarse) {
  .painel .botao {
    min-height: 40px;
    padding-block: 8px;
  }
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
  overflow-x: clip;
  padding: 20px max(16px, env(safe-area-inset-right, 0px)) 48px max(16px, env(safe-area-inset-left, 0px));
}
/* o Safari conta o conteúdo do campo de arquivo, mais largo que o botão que o esconde, e a página andava de lado */
.painel :deep(input[type='file']) {
  overflow: hidden;
  contain: paint;
}
.painel.largo {
  max-width: 1160px;
}
/* a mesma faixa do topo do site */
.faixa {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
  margin-bottom: 14px;
  padding-bottom: 8px;
  font: 400 12px/1.5 var(--mono);
  color: var(--muted);
  border-bottom: 1px solid var(--rule);
}
@media (pointer: coarse) {
  .faixa :deep(button) {
    padding: 8px 5px;
  }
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
  margin-right: auto;
  font-size: 28px;
}
.marca :deep(.log) {
  font-size: 11px;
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
