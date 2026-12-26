<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, shallowRef, useTemplateRef, watch } from 'vue'
import { jaPublicado } from '../../../api/_painel/regras'
import BilheteCard from '../components/BilheteCard.vue'
import Section from '../components/Section.vue'
import { apagarBilhete, salvarBilhete, type BilheteSalvo } from './api'
import BarraFormatacao from './BarraFormatacao.vue'
import { apagarCopia, guardarCopia, lerCopia, NOVO } from './copiaLocal'
import { agora, conferir, ehRascunho, escreverArquivo, type Formulario, lerArquivo, midiaVazia, nomeDe } from './formulario'
import { fotosDoTexto, fotosNovas, prepararFoto } from './fotos'
import MidiaCampos from './MidiaCampos.vue'
import { montarPrevia } from './previa'

/* Escrever ou editar um bilhete. No celular, a prévia fica em outra aba; no PC, ao lado. */
const { original, local } = defineProps<{ original?: BilheteSalvo; local: boolean }>()
const emit = defineEmits<{
  fechar: []
  salvo: [antigo: string | undefined, salvo: BilheteSalvo, noAr: boolean]
  apagado: [antigo: string]
}>()

const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e))

/* o que está salvo; muda a cada rascunho gravado */
const atual = shallowRef(original)
const id = computed(() => atual.value?.caminho ?? NOVO)
const publicado = computed(() => !!atual.value && !ehRascunho(atual.value.caminho))

const ilegivel = shallowRef('')
function abrirTexto(arquivo: string): Formulario {
  try {
    return lerArquivo(arquivo)
  } catch (e) {
    ilegivel.value = `Não deu para ler o topo deste bilhete (${mensagem(e).split('\n')[0]}). Corrija o arquivo pelo computador.`
    return { corpo: arquivo, midias: [] }
  }
}

const copia = lerCopia(id.value)
const recuperado = shallowRef(!!copia && copia.arquivo !== (original?.texto ?? ''))
const form = reactive(abrirTexto(recuperado.value ? copia!.arquivo : (original?.texto ?? '')))
/* a cópia deste aparelho foi escrita sobre uma versão que já mudou em outro lugar */
const desatualizada = recuperado.value && !!original && copia?.versao !== original.versao

const arquivo = computed(() => (ilegivel.value ? (original?.texto ?? '') : escreverArquivo(form, atual.value?.texto)))
/* com a seção fechada, a barra ainda conta o que há dentro */
const citadas = computed(() => (form.midias.length ? `${form.midias.length} ${form.midias.length === 1 ? 'mídia' : 'mídias'}` : 'opcional'))
const vazio = computed(() => !form.corpo.trim())
const salvoComo = computed(() => (atual.value ? escreverArquivo(lerArquivoSalvo(), atual.value.texto) : '\n'))
function lerArquivoSalvo(): Formulario {
  return ilegivel.value ? { corpo: '', midias: [] } : lerArquivo(atual.value!.texto)
}
const mudou = computed(() => !ilegivel.value && arquivo.value !== salvoComo.value)

/* segurança: o texto fica neste aparelho enquanto não é salvo */
let espera: ReturnType<typeof setTimeout> | undefined
function guardar() {
  clearTimeout(espera)
  espera = undefined
  if (mudou.value) guardarCopia(id.value, { arquivo: arquivo.value, versao: atual.value?.versao })
  else apagarCopia(id.value)
}
watch(arquivo, () => {
  clearTimeout(espera)
  espera = setTimeout(guardar, 400)
})
/* o celular pode encerrar a aba assim que ela sai da tela */
const aoEsconder = () => espera && guardar()
document.addEventListener('visibilitychange', aoEsconder)
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', aoEsconder)
  if (espera) guardar()
})

function descartar() {
  if (!confirm('Descartar o que não foi salvo?')) return
  Object.assign(form, abrirTexto(atual.value?.texto ?? ''))
  recuperado.value = false
  apagarCopia(id.value)
}

const aba = shallowRef<'escrever' | 'previa'>('escrever')
const hoje = agora()
const quando = computed(
  () => (atual.value && (publicado.value || jaPublicado(atual.value.texto)) && nomeDe(atual.value.caminho)) || { id: `${hoje.data}-${hoje.hora.replace(':', '')}`, ...hoje }
)
const previa = computed(() => (ilegivel.value ? undefined : montarPrevia(arquivo.value, atual.value?.caminho, quando.value)))

const campo = useTemplateRef<HTMLTextAreaElement>('campo')
const barra = useTemplateRef<InstanceType<typeof BarraFormatacao>>('barra')
const ocupado = shallowRef('')
const erro = shallowRef('')
const aviso = shallowRef('')

async function fazer(nome: string, fn: () => Promise<void>) {
  if (ocupado.value) return
  ocupado.value = nome
  erro.value = ''
  aviso.value = ''
  try {
    await fn()
  } catch (e) {
    erro.value = mensagem(e)
  } finally {
    ocupado.value = ''
  }
}

const adicionarFotos = (arquivos: File[]) =>
  fazer('preparando a foto…', async () => {
    const nomes: string[] = []
    for (const a of arquivos) nomes.push(await prepararFoto(a))
    barra.value?.inserirFotos(nomes)
  })

const salvar = (rascunho: boolean) =>
  fazer(rascunho ? 'salvando…' : 'publicando…', async () => {
    const enviado = arquivo.value
    conferir(enviado)
    const fotos = fotosDoTexto(form.corpo)
    const antes = atual.value
    const salvo = await salvarBilhete({
      original: antes && { caminho: antes.caminho, versao: antes.versao },
      agora: agora(),
      rascunho,
      texto: enviado,
      fotos
    })
    for (const { nome } of fotos) {
      URL.revokeObjectURL(fotosNovas.get(nome)!.url)
      fotosNovas.delete(nome)
    }
    clearTimeout(espera)
    espera = undefined
    apagarCopia(id.value)
    recuperado.value = false
    atual.value = salvo
    /* o que foi digitado enquanto salvava continua na tela, e na cópia deste aparelho */
    if (arquivo.value !== enviado) guardar()
    if (rascunho) aviso.value = 'Rascunho salvo.'
    emit('salvo', antes?.caminho, salvo, !rascunho)
  })

const apagar = () => {
  if (!atual.value || !confirm(publicado.value ? 'Apagar este bilhete? Ele sai do site.' : 'Apagar este rascunho?')) return
  return fazer('apagando…', async () => {
    const alvo = atual.value!
    await apagarBilhete(alvo)
    clearTimeout(espera)
    espera = undefined
    atual.value = undefined
    form.corpo = ''
    form.midias = []
    apagarCopia(alvo.caminho)
    emit('apagado', alvo.caminho)
  })
}

const despublicar = () => {
  if (confirm('Voltar a rascunho? O bilhete sai do site. Ao publicar de novo, ele volta com a mesma data e o mesmo link.')) return salvar(true)
}
</script>

<template>
  <main class="editor">
    <div class="linha">
      <button type="button" class="linkbtn" @click="emit('fechar')">← bilhetes</button>
      <span class="mudo">{{ publicado ? 'publicado' : atual ? 'rascunho' : 'novo' }}{{ mudou ? ' · não salvo' : '' }}</span>
    </div>

    <p v-if="ilegivel" class="erro" role="alert">{{ ilegivel }}</p>
    <p v-if="recuperado" class="aviso">
      Recuperei o texto que não tinha sido salvo neste aparelho.
      <template v-if="desatualizada">O bilhete mudou em outro lugar depois disso: confira antes de salvar, porque este texto vai ficar no lugar daquele.</template>
      <button type="button" class="linkbtn" @click="descartar">descartar</button>
    </p>

    <div class="abas" role="group" aria-label="o que mostrar">
      <button type="button" :aria-pressed="aba === 'escrever'" @click="aba = 'escrever'">escrever</button>
      <button type="button" :aria-pressed="aba === 'previa'" @click="aba = 'previa'">prévia</button>
    </div>

    <div class="colunas" :class="aba">
      <fieldset class="escrita" :disabled="!!ilegivel">
        <div class="folha">
          <BarraFormatacao ref="barra" :campo="campo" @fotos="adicionarFotos" />
          <textarea ref="campo" v-model="form.corpo" data-lenis-prevent aria-label="texto do bilhete" placeholder="Escreva aqui…"></textarea>
        </div>

        <Section id="referencias" class="referencias" label="de onde veio" :side="citadas" fechada>
          <MidiaCampos v-for="(m, i) in form.midias" :key="m.chave" v-model="form.midias[i]" @tirar="form.midias.splice(i, 1)" />
          <button type="button" class="linkbtn mais" @click="form.midias.push(midiaVazia())">+ livro, filme, música, link…</button>
        </Section>
      </fieldset>

      <section class="previa" aria-label="prévia">
        <p v-for="a in previa?.avisos" :key="a" class="aviso">{{ a }}</p>
        <BilheteCard v-if="previa && !vazio" :bilhete="previa.bilhete" previa />
        <p v-else class="mudo">A prévia aparece aqui.</p>
      </section>
    </div>

    <footer>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <p v-else-if="ocupado || aviso" class="mudo estado" role="status">{{ ocupado || aviso }}</p>
      <div class="botoes">
        <template v-if="publicado">
          <button type="button" class="botao forte" :disabled="!!ocupado || vazio || !mudou" @click="salvar(false)">salvar alterações</button>
          <button type="button" class="botao" :disabled="!!ocupado || vazio || !!ilegivel" @click="despublicar">voltar a rascunho</button>
        </template>
        <template v-else>
          <button type="button" class="botao forte" :disabled="!!ocupado || vazio || !!ilegivel" @click="salvar(false)">{{ local ? 'publicar no computador' : 'publicar' }}</button>
          <button type="button" class="botao" :disabled="!!ocupado || vazio || !mudou" @click="salvar(true)">salvar rascunho</button>
        </template>
        <button v-if="atual" type="button" class="linkbtn apagar" :disabled="!!ocupado" @click="apagar">apagar</button>
      </div>
    </footer>
  </main>
</template>

<style scoped>
.linha {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  font: 400 13px/1.5 var(--mono);
}
.linha .mudo {
  font-size: 13px;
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
/* mesma moldura das janelinhas do site; a sombra aparece enquanto se escreve */
.folha {
  border: 1px solid var(--ink);
}
.folha:has(textarea:focus) {
  box-shadow: 4px 4px 0 var(--ink);
}
textarea {
  display: block;
  width: 100%;
  min-height: 42vh;
  padding: 14px;
  resize: vertical;
  font: 400 18px/1.55 var(--serif);
  color: var(--ink);
  background: var(--bg);
  border: 0;
  border-radius: 0;
}
textarea:focus {
  outline: 0;
}
.referencias {
  margin-top: 24px;
}
.referencias :deep(.sec-body) {
  padding-top: 0;
}
.mais {
  min-height: 44px;
  padding: 0 8px;
  font: 400 13px/1.5 var(--mono);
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
.apagar {
  min-height: 44px;
  margin-left: auto;
  padding: 0 4px;
  font: 400 14px/1.5 var(--mono);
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
}
</style>
