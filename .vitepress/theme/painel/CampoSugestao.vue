<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { norm } from '../lib/search'
import { listaDeTags } from './registro'

/*
  Um campo que procura, enquanto se digita, no que os outros registros já usam. Algo novo também vale.
  Com `varios`, cada escolha vira uma etiqueta, e o valor continua sendo um texto separado por vírgulas.
*/
export interface Usado {
  valor: string
  vezes: number
}
defineOptions({ inheritAttrs: false })
const { nome, usados, varios = false, contagem = (n: number) => String(n) } = defineProps<{
  nome: string
  usados: Usado[]
  varios?: boolean
  contagem?: (vezes: number) => string
}>()
const valor = defineModel<string>({ required: true })

const MAXIMO = 7
const id = useId()
const campo = useTemplateRef<HTMLInputElement>('campo')
const lista = useTemplateRef<HTMLElement>('lista')
const aberta = shallowRef(false)
const procurando = shallowRef(false)
const marcada = shallowRef(-1)
const digitado = shallowRef('')

const escolhidos = computed(() => (varios ? listaDeTags(valor.value) : []))
const escrito = computed({
  get: () => (varios ? digitado.value : valor.value),
  set: (v) => {
    if (varios) digitado.value = v
    else valor.value = v
  }
})

/* sem digitar nada, os mais usados; ao digitar, primeiro o que começa igual */
const achados = computed(() => {
  const q = procurando.value ? norm(escrito.value.trim().replace(/^#/, '')) : ''
  const livres = usados.filter((u) => !escolhidos.value.includes(u.valor))
  if (!q) return livres.slice(0, MAXIMO)
  const comeca = (u: Usado) => (norm(u.valor).startsWith(q) ? 0 : 1)
  return livres.filter((u) => norm(u.valor).includes(q)).sort((a, b) => comeca(a) - comeca(b)).slice(0, MAXIMO)
})
const mostrar = computed(() => aberta.value && achados.value.length > 0)
watch(achados, () => (marcada.value = -1))

async function abrir() {
  aberta.value = true
  marcada.value = -1
  await nextTick()
  lista.value?.scrollIntoView({ block: 'nearest' })
}

/* "Solidao" e "solidão" são o mesmo: vale como já foi escrito antes */
const comoAntes = (s: string) => usados.find((u) => norm(u.valor) === norm(s))?.valor ?? s

function escolher(v: string) {
  if (varios) {
    valor.value = listaDeTags([...escolhidos.value, v].join(', ')).join(', ')
    digitado.value = ''
  } else {
    valor.value = v
    aberta.value = false
  }
  procurando.value = false
}
function confirmar() {
  const partes = listaDeTags(varios ? digitado.value : '')
  if (varios) {
    if (partes.length) escolher(partes.map(comoAntes).join(', '))
  } else if (valor.value.trim()) valor.value = comoAntes(valor.value.trim())
}
function tirar(v: string) {
  valor.value = escolhidos.value.filter((x) => x !== v).join(', ')
}

function aoDigitar() {
  procurando.value = true
  if (varios && digitado.value.includes(',')) confirmar()
  void abrir()
}
function aoSair() {
  confirmar()
  aberta.value = false
  procurando.value = false
}
function aoTeclar(e: KeyboardEvent) {
  const n = achados.value.length
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
    e.preventDefault()
    if (!aberta.value) void abrir()
    else marcada.value = e.key === 'ArrowDown' ? (marcada.value + 1) % n : (marcada.value <= 0 ? n : marcada.value) - 1
  } else if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault()
    if (mostrar.value && marcada.value >= 0) escolher(achados.value[marcada.value].valor)
    else {
      confirmar()
      if (!varios) aberta.value = false
    }
  } else if (e.key === 'Escape') aberta.value = false
  else if (e.key === 'Backspace' && varios && !digitado.value && escolhidos.value.length) tirar(escolhidos.value.at(-1)!)
}
</script>

<template>
  <div class="campo">
    <label :for="id">{{ nome }}</label>
    <div class="valor" @click.self="campo?.focus()">
      <span v-for="v in escolhidos" :key="v" class="etiqueta">
        #{{ v }}<button type="button" :aria-label="`tirar ${v}`" @click="tirar(v)">×</button>
      </span>
      <input
        :id="id"
        ref="campo"
        v-model="escrito"
        type="text"
        role="combobox"
        autocomplete="off"
        autocapitalize="none"
        aria-autocomplete="list"
        :aria-expanded="mostrar"
        :aria-controls="`${id}-lista`"
        :aria-activedescendant="mostrar && marcada >= 0 ? `${id}-${marcada}` : undefined"
        v-bind="$attrs"
        @focus="abrir"
        @click="abrir"
        @input="aoDigitar"
        @blur="aoSair"
        @keydown="aoTeclar"
      />
      <!-- mousedown.prevent: tocar em uma opção não tira o foco do campo antes da escolha -->
      <ul v-if="mostrar" :id="`${id}-lista`" ref="lista" role="listbox" :aria-label="nome" @mousedown.prevent>
        <li
          v-for="(u, i) in achados"
          :id="`${id}-${i}`"
          :key="u.valor"
          role="option"
          :aria-selected="varios ? false : u.valor === valor"
          :class="{ marcada: i === marcada }"
          @click="escolher(u.valor)"
        >
          <span>{{ varios ? '#' : '' }}{{ u.valor }}</span><i></i><small>{{ contagem(u.vezes) }}</small>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.campo {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: baseline;
}
label {
  color: var(--muted);
}
/* a mesma linha pontilhada dos outros campos */
.valor {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: baseline;
  padding: 6px 2px 4px;
  border-bottom: 1px dotted var(--muted);
}
.valor:hover {
  border-bottom-color: var(--ink);
}
.valor:focus-within {
  background: var(--bar);
  border-bottom: 1px solid var(--ink);
}
input {
  flex: 1 1 4em;
  min-width: 0;
  padding: 0;
  font: inherit;
  color: var(--ink);
  background: none;
  border: 0;
}
input:focus {
  outline: 0;
}
input::placeholder {
  color: var(--muted);
  opacity: 0.6;
}
.etiqueta {
  padding-left: 4px;
  overflow-wrap: anywhere;
  background: var(--sel);
}
.etiqueta button {
  padding: 0 5px;
  font: inherit;
  color: var(--ink);
  background: none;
  border: 0;
  cursor: pointer;
}
/* a janelinha dos filtros do site */
ul {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 16;
  width: min(300px, 100%);
  margin: 0;
  padding: 4px 0;
  /* ao rolar até a lista, ela não fica atrás da barra fixa */
  scroll-margin-bottom: 170px;
  list-style: none;
  background: var(--bg);
  border: 1px solid var(--ink);
  box-shadow: 4px 4px 0 var(--ink);
}
li {
  display: flex;
  gap: 8px;
  align-items: baseline;
  padding: 4px 10px;
  color: var(--link);
  cursor: pointer;
}
li:hover,
.marcada {
  background: var(--bar);
}
.marcada span,
li:hover span {
  text-decoration: underline;
}
li[aria-selected='true'] {
  font-weight: 700;
  color: var(--ink);
}
li span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
li i {
  flex: 1;
  min-width: 12px;
  border-bottom: 1px dotted currentColor;
  opacity: 0.35;
  transform: translateY(-4px);
}
small {
  font-size: 11px;
  color: var(--muted);
}
@media (pointer: coarse) {
  .valor {
    min-height: 42px;
  }
  input {
    font-size: 16px;
  }
  .etiqueta button {
    min-width: 32px;
    min-height: 30px;
  }
  li {
    min-height: 40px;
    align-items: center;
  }
}
</style>
