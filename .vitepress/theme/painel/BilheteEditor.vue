<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, shallowRef, useTemplateRef, watch } from 'vue'
import { jaPublicado } from '../../../api/_painel/regras'
import BilheteCard from '../components/BilheteCard.vue'
import FilterDropdown, { type Option } from '../components/FilterDropdown.vue'
import Section from '../components/Section.vue'
import { apagarBilhete, type BilheteSalvo, type Pedido, salvarBilhete } from './api'
import BarraFormatacao from './BarraFormatacao.vue'
import Confirmar from './Confirmar.vue'
import { apagarCopia, guardarCopia, lerCopia, NOVO } from './copiaLocal'
import { agora, type Bilhete, conferir, escreverArquivo, type Formulario, lerArquivo, midiaVazia, nomeDe, semMarca } from './formulario'
import { fotosDoTexto, fotosNovas, prepararFoto } from './fotos'
import MidiaCampos from './MidiaCampos.vue'
import { montarPrevia } from './previa'

/* Escrever ou editar um bilhete. No celular, a prévia fica em outra aba; no PC, ao lado. */
const { original } = defineProps<{ original?: Bilhete }>()
const emit = defineEmits<{
  fechar: []
  mudou: [sairam: string[], salvo?: BilheteSalvo]
  publicado: []
  apagado: []
}>()

const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e))

/* o que está salvo: a versão do site e o rascunho podem existir juntos, e a tela edita o rascunho */
const salvos = shallowRef<Bilhete | undefined>(original)
const publicado = computed(() => salvos.value?.publicado)
const rascunho = computed(() => salvos.value?.rascunho)
const atual = computed(() => rascunho.value ?? publicado.value)
const id = computed(() => salvos.value?.chave ?? NOVO)
const situacao = computed(() => {
  if (publicado.value) return 'publicado'
  return rascunho.value ? 'rascunho' : 'novo'
})

/* com as duas versões, dá para alternar entre elas; a do site é só para leitura, porque publicar o rascunho a substitui */
const VERSOES: Option[] = [
  { value: 'site', label: 'no site' },
  { value: 'rascunho', label: 'rascunho' }
]
const versao = shallowRef<string | null>('rascunho')
const temDuas = computed(() => !!publicado.value && !!rascunho.value)
const vendoSite = computed(() => temDuas.value && versao.value === 'site')

const ilegivel = shallowRef('')
function abrirTexto(arquivo: string): Formulario {
  try {
    return lerArquivo(arquivo)
  } catch (e) {
    ilegivel.value = `Não deu para ler o topo deste bilhete (${mensagem(e).split('\n')[0]}). Corrija o arquivo pelo computador.`
    return { corpo: arquivo, midias: [] }
  }
}

const inicial = atual.value
const copia = lerCopia(id.value)
const recuperado = shallowRef(!!copia && copia.arquivo !== (inicial?.texto ?? ''))
const form = reactive(abrirTexto(recuperado.value ? copia!.arquivo : (inicial?.texto ?? '')))
/* a cópia deste aparelho foi escrita sobre uma versão que já mudou em outro lugar */
const desatualizada = recuperado.value && !!inicial && copia?.versao !== inicial.versao

const arquivo = computed(() => (ilegivel.value ? (atual.value?.texto ?? '') : escreverArquivo(form, atual.value?.texto)))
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
let apagado = false
function guardar() {
  if (apagado) return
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

function esquecerCopia() {
  clearTimeout(espera)
  espera = undefined
  recuperado.value = false
  apagarCopia(id.value)
}

function mostrarSalvo() {
  ilegivel.value = ''
  Object.assign(form, abrirTexto(atual.value?.texto ?? ''))
  esquecerCopia()
}
const janela = useTemplateRef<InstanceType<typeof Confirmar>>('janela')
const confirmar = async (titulo: string, texto: string, sim: string) => (await janela.value?.perguntar({ titulo, texto, sim })) ?? false

const voltarAoSalvo = async () => {
  if (await confirmar('voltar ao salvo', 'O texto recuperado se perde.', 'voltar ao salvo')) mostrarSalvo()
}

const aba = shallowRef<'escrever' | 'previa'>('escrever')
const hoje = agora()
const quando = computed(
  () => (atual.value && (publicado.value || jaPublicado(atual.value.texto)) && nomeDe(atual.value.caminho)) || { id: `${hoje.data}-${hoje.hora.replace(':', '')}`, ...hoje }
)
const doSite = computed(() => {
  if (!vendoSite.value) return undefined
  const { texto, caminho } = publicado.value!
  try {
    return { corpo: conferir(texto).corpo, previa: montarPrevia(texto, caminho, quando.value) }
  } catch {
    return { corpo: texto, previa: undefined }
  }
})
const previa = computed(() => {
  if (doSite.value) return doSite.value.previa
  return ilegivel.value || vazio.value ? undefined : montarPrevia(arquivo.value, atual.value?.caminho, quando.value)
})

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

const salvar = (acao: Pedido['acao']) =>
  fazer({ rascunho: 'salvando…', publicar: 'publicando…', tirar: 'tirando do site…' }[acao], async () => {
    const enviado = arquivo.value
    conferir(enviado)
    const fotos = fotosDoTexto(form.corpo)
    const antes = atual.value
    const { salvo, sairam } = await salvarBilhete({
      original: antes && { caminho: antes.caminho, versao: antes.versao },
      noAr: rascunho.value && publicado.value?.versao,
      agora: agora(),
      acao,
      texto: enviado,
      fotos
    })
    for (const { nome } of fotos) {
      URL.revokeObjectURL(fotosNovas.get(nome)!.url)
      fotosNovas.delete(nome)
    }
    esquecerCopia()
    const chave = semMarca(salvo.caminho)
    salvos.value = acao === 'publicar' ? { chave, publicado: salvo } : { chave, rascunho: salvo, publicado: acao === 'rascunho' ? publicado.value : undefined }
    /* o que foi digitado enquanto salvava continua na tela, e na cópia deste aparelho */
    if (arquivo.value !== enviado) guardar()
    emit('mudou', sairam, salvo)
    if (acao === 'publicar') emit('publicado')
    else if (acao === 'tirar') aviso.value = 'Saiu do site e virou rascunho.'
    else aviso.value = publicado.value ? 'Rascunho salvo. O site continua com a versão de antes.' : 'Rascunho salvo.'
  })

const apagar = async () => {
  const alvo = publicado.value ?? rascunho.value
  if (!alvo) return
  const texto = temDuas.value ? 'O bilhete sai do site, e o rascunho da alteração vai junto.' : publicado.value ? 'O bilhete sai do site.' : 'O rascunho deixa de existir no painel.'
  if (!(await confirmar(publicado.value ? 'apagar bilhete' : 'apagar rascunho', texto, 'apagar'))) return
  return fazer('apagando…', async () => {
    const { sairam } = await apagarBilhete(alvo)
    esquecerCopia()
    apagado = true
    emit('mudou', sairam)
    emit('apagado')
  })
}

const descartarRascunho = async () => {
  const alvo = rascunho.value
  if (!alvo || !(await confirmar('descartar rascunho', 'A alteração se perde. O bilhete continua no site como está.', 'descartar'))) return
  return fazer('descartando…', async () => {
    const { sairam } = await apagarBilhete(alvo)
    salvos.value = salvos.value && { ...salvos.value, rascunho: undefined }
    mostrarSalvo()
    aviso.value = 'Rascunho descartado. Esta é a versão que está no site.'
    emit('mudou', sairam)
  })
}

const tirarDoSite = async () => {
  if (await confirmar('tirar do site', 'O bilhete vira rascunho. Ao publicar de novo, ele volta com a mesma data e o mesmo link.', 'tirar do site')) return salvar('tirar')
}
</script>

<template>
  <main class="editor">
    <div class="linha">
      <button type="button" class="linkbtn" @click="emit('fechar')">← bilhetes</button>
      <span class="situacao">
        <FilterDropdown v-if="temDuas" v-model="versao" label="versão" title="versões do bilhete" :options="VERSOES" />
        <template v-else>{{ situacao }}</template>
        <template v-if="mudou && !vendoSite"> · não salvo</template>
      </span>
    </div>

    <p v-if="ilegivel && !vendoSite" class="erro" role="alert">{{ ilegivel }}</p>
    <p v-if="recuperado && !vendoSite" class="aviso">
      Recuperei o texto que não tinha sido salvo neste aparelho.
      <template v-if="desatualizada">O bilhete mudou em outro lugar depois disso: confira antes de salvar, porque este texto vai ficar no lugar daquele.</template>
      <button type="button" class="linkbtn" @click="voltarAoSalvo">voltar ao salvo</button>
    </p>

    <div class="abas" role="group" aria-label="o que mostrar">
      <button type="button" :aria-pressed="aba === 'escrever'" @click="aba = 'escrever'">{{ vendoSite ? 'texto' : 'escrever' }}</button>
      <button type="button" :aria-pressed="aba === 'previa'" @click="aba = 'previa'">prévia</button>
    </div>

    <div class="colunas" :class="[aba, { leitura: vendoSite }]">
      <div v-if="doSite" class="escrita">
        <div class="folha">
          <textarea :value="doSite.corpo" readonly data-lenis-prevent aria-label="texto que está no site"></textarea>
        </div>
      </div>
      <!-- só escondido, para não perder o que foi digitado nem o desfazer -->
      <fieldset v-show="!vendoSite" class="escrita" :disabled="!!ilegivel">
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
        <BilheteCard v-if="previa" class="cartao" :bilhete="previa.bilhete" previa />
        <p v-else class="mudo">A prévia aparece aqui.</p>
      </section>
    </div>

    <!-- o que se usa pouco fica fora do rodapé fixo -->
    <div v-if="atual && !vendoSite" class="raras">
      <button v-if="publicado && rascunho" type="button" class="linkbtn" :disabled="!!ocupado" @click="descartarRascunho">descartar rascunho</button>
      <button v-if="publicado" type="button" class="linkbtn" :disabled="!!ocupado || vazio || !!ilegivel" @click="tirarDoSite">tirar do site</button>
      <button type="button" class="linkbtn" :disabled="!!ocupado" @click="apagar">apagar</button>
    </div>

    <footer>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <p v-else-if="ocupado || (aviso && !vendoSite)" class="mudo estado" role="status">{{ ocupado || aviso }}</p>
      <template v-if="vendoSite">
        <p class="mudo estado">Esta é a versão que está no site, só para leitura. Para mudar algo, edite o rascunho.</p>
        <button type="button" class="botao" @click="versao = 'rascunho'">voltar ao rascunho</button>
      </template>
      <div v-else class="botoes">
        <button type="button" class="botao forte" :disabled="!!ocupado || vazio || !!ilegivel || (!!publicado && !rascunho && !mudou)" @click="salvar('publicar')">
          {{ publicado ? 'publicar alterações' : 'publicar' }}
        </button>
        <button type="button" class="botao" :disabled="!!ocupado || vazio || !mudou" @click="salvar('rascunho')">salvar rascunho</button>
      </div>
    </footer>

    <Confirmar ref="janela" />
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
textarea[readonly] {
  background: var(--bar);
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
.raras {
  display: flex;
  flex-wrap: wrap;
  gap: 0 20px;
  margin-top: 20px;
}
.raras button {
  min-height: 44px;
  font: 400 13px/1.5 var(--mono);
}
@media (max-width: 560px) {
  .botoes {
    flex-wrap: nowrap;
  }
  .botoes .botao {
    flex: 1 1 auto;
    padding-inline: 8px;
    font-size: 13px;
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
  .leitura .cartao {
    flex: 1;
  }
  .leitura .folha {
    display: flex;
  }
  .leitura textarea {
    resize: none;
  }
}
</style>
