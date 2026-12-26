<script setup lang="ts">
import { nextTick } from 'vue'

/* Botões que escrevem as marcas do Markdown no texto, em volta do que estiver selecionado. */
const { campo, completa = false } = defineProps<{ campo: HTMLTextAreaElement | null; completa?: boolean }>()
const emit = defineEmits<{ fotos: [arquivos: File[]] }>()

/* troca um trecho e deixa outro selecionado; pelo insertText, o Ctrl+Z continua funcionando */
function trocar(inicio: number, fim: number, novo: string, selInicio: number, selFim = selInicio) {
  if (!campo) return
  campo.focus()
  campo.setSelectionRange(inicio, fim)
  if (!document.execCommand('insertText', false, novo)) {
    campo.setRangeText(novo, inicio, fim, 'end')
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  }
  campo.setSelectionRange(selInicio, selFim)
}

function envolver(marca: string) {
  if (!campo) return
  const { selectionStart: a, selectionEnd: b, value } = campo
  /* "**palavra **" não funciona no Markdown: os espaços ficam para fora */
  const trecho = value.slice(a, b)
  const i = a + (trecho.length - trecho.trimStart().length)
  const miolo = trecho.trim()
  trocar(i, i + miolo.length, marca + miolo + marca, i + marca.length, i + marca.length + miolo.length)
}

function linhas(marca: string) {
  if (!campo) return
  const { selectionStart, selectionEnd, value } = campo
  const a = value.lastIndexOf('\n', selectionStart - 1) + 1
  const proxima = value.indexOf('\n', selectionEnd)
  const b = proxima < 0 ? value.length : proxima
  const novo = value.slice(a, b).split('\n').map((l) => marca + l).join('\n')
  trocar(a, b, novo, a + novo.length)
}

function link() {
  if (!campo) return
  const { selectionStart: a, selectionEnd: b, value } = campo
  const texto = value.slice(a, b) || 'texto'
  const url = a + texto.length + 3
  trocar(a, b, `[${texto}](https://)`, url, url + 8)
}

/* um trecho em linhas só dele, com linha em branco antes e depois; o que estava selecionado vai para o meio */
function bloco(abre: string, fecha: string, exemplo: string) {
  if (!campo) return
  const { selectionStart: a, selectionEnd: b, value } = campo
  const miolo = value.slice(a, b).trim() || exemplo
  const antes = value.slice(0, a).trimEnd()
  const depois = value.slice(b).trimStart()
  const inicio = (antes ? '\n\n' : '') + abre + '\n'
  const p = antes.length + inicio.length
  trocar(antes.length, value.length - depois.length, `${inicio}${miolo}\n${fecha}${depois ? '\n\n' : '\n'}`, p, p + miolo.length)
}

function codigo() {
  if (!campo) return
  const trecho = campo.value.slice(campo.selectionStart, campo.selectionEnd)
  if (trecho && !trecho.includes('\n')) envolver('`')
  else bloco('```', '```', 'código')
}

/* a marca fica no texto, e a nota, no fim dele, pronta para escrever */
function nota() {
  if (!campo) return
  const { selectionEnd: p, value } = campo
  const n = Math.max(0, ...[...value.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1]))) + 1
  const corpo = `${value.slice(0, p)}[^${n}]${value.slice(p)}`.trimEnd()
  const novo = `${corpo}${/\n\[\^[^\]]+\]:.*$/.test(corpo) ? '\n' : '\n\n'}[^${n}]: `
  trocar(0, value.length, novo, novo.length)
}

async function inserirFotos(nomes: string[]) {
  if (!campo || !nomes.length) return
  await nextTick()
  const { selectionEnd: p, value } = campo
  const antes = value.slice(0, p).trimEnd()
  const depois = value.slice(p).trimStart()
  const meio = (antes ? '\n\n' : '') + nomes.map((n) => `![](imagens/${n})`).join('\n') + '\n\n'
  trocar(antes.length, value.length, meio + depois, antes.length + meio.length)
}
defineExpose({ inserirFotos })

function escolher(e: Event) {
  const input = e.target as HTMLInputElement
  const arquivos = [...(input.files ?? [])]
  input.value = ''
  if (arquivos.length) emit('fotos', arquivos)
}

/* desenhos em 16 × 16, no traço de quem está em volta */
const BOTOES = [
  { nome: 'negrito', traco: 'M4.5 2.5h4.2a2.7 2.7 0 0 1 0 5.4H4.5zM4.5 7.9h5a2.8 2.8 0 0 1 0 5.6h-5z', forte: true, usar: () => envolver('**') },
  { nome: 'itálico', traco: 'M6.5 2.5h6M3.5 13.5h6M9.8 2.5l-3.6 11', usar: () => envolver('*') },
  { nome: 'citação', traco: 'M2.5 2.5v11M6 4.5h7.5M6 8h7.5M6 11.5h4.5', usar: () => linhas('> ') },
  { nome: 'lista', traco: 'M2.5 3.5h1M2.5 8h1M2.5 12.5h1M6 3.5h7.5M6 8h7.5M6 12.5h7.5', usar: () => linhas('- ') },
  { nome: 'link', traco: 'M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-1 1M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9a2.6 2.6 0 0 0 3.7 3.7l1-1', usar: link }
]
const BOTOES_DE_POST = [
  { nome: 'subtítulo', traco: 'M3 3v10M10 3v10M3 8h7M13.5 6v7', forte: false, usar: () => linhas('## ') },
  { nome: 'código', traco: 'M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4', forte: false, usar: codigo },
  { nome: 'caixa de aviso', traco: 'M2.5 2.5h11v11h-11zM8 5v4M8 11v.6', forte: false, usar: () => bloco('::: tip', ':::', 'Uma dica.') },
  { nome: 'nota de rodapé', traco: 'M2.5 12.5 5.5 4l3 8.5M3.6 9.5h3.8M11 3.5l1.5-1v5', forte: false, usar: nota }
]
const FOTO = 'M2.5 3.5h11v9h-11zM2.5 11l3.2-3.2 2.6 2.6 1.9-1.9 3.3 3.2M10.4 6h.1'
</script>

<template>
  <!-- sem tirar o foco do texto: no celular, o teclado fecharia -->
  <div class="barra" role="toolbar" aria-label="formatação" @mousedown.prevent>
    <button v-for="b in completa ? [...BOTOES, ...BOTOES_DE_POST] : BOTOES" :key="b.nome" type="button" class="icone" :aria-label="b.nome" :data-nome="b.nome" @click="b.usar">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="b.traco" :class="{ forte: b.forte }" /></svg>
    </button>
    <label class="icone foto" data-nome="adicionar foto">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="FOTO" /></svg>
      <input type="file" accept="image/*" multiple aria-label="adicionar foto" @change="escolher" />
    </label>
  </div>
</template>

<style scoped>
/* a barrinha das janelas do site, com um ícone por marca */
.barra {
  display: flex;
  flex-wrap: wrap;
  padding: 2px 4px;
  background: var(--bar);
  border-bottom: 1px solid var(--ink);
}
.icone {
  position: relative;
  display: grid;
  place-items: center;
  width: 32px;
  height: 28px;
  padding: 0;
  color: var(--ink);
  background: none;
  border: 0;
  cursor: pointer;
}
svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
}
.forte {
  stroke-width: 2;
}
.foto {
  margin-left: auto;
}
.foto input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}
.icone:focus-visible,
.foto:has(:focus-visible) {
  outline: 2px dashed var(--link);
  outline-offset: -2px;
}
/* o que o ícone faz, ao passar o mouse ou chegar pelo teclado */
.icone::after {
  content: attr(data-nome);
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 5;
  display: none;
  padding: 1px 7px;
  font: 400 11px/1.6 var(--mono);
  white-space: nowrap;
  color: var(--ink);
  background: var(--bg);
  border: 1px solid var(--ink);
  box-shadow: 2px 2px 0 var(--ink);
  pointer-events: none;
}
.foto::after {
  right: 0;
  left: auto;
}
.icone:focus-visible::after,
.foto:has(:focus-visible)::after {
  display: block;
}
/* fora do toque, onde a legenda ficaria presa na tela depois do dedo sair */
@media not all and (pointer: coarse) {
  .icone:hover {
    color: var(--bg);
    background: var(--ink);
  }
  .icone:hover::after {
    display: block;
  }
}
@media (pointer: coarse) {
  .icone {
    width: 44px;
    height: 42px;
  }
  svg {
    width: 19px;
    height: 19px;
  }
}
</style>
