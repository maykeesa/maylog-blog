import { computed, onBeforeUnmount, onMounted, reactive, shallowRef, watch } from 'vue'
import { siteYml, type SiteSalvo } from './api'
import { apagarCopia, guardarCopia, lerCopia } from './copiaLocal'
import { agora } from './itens'
import { escreverSite, faltaNoSite, lerSite, type SiteForm } from './siteYml'
import { mensagem } from './useEdicao'

const COPIA = 'site'
/* o arquivo de onde a cópia partiu, para saber quais blocos foram mexidos aqui */
const ORIGEM = 'site-origem'

const semChave = (v: unknown) => JSON.stringify(v, (k, x) => (k === 'chave' ? undefined : x))

/* O arquivo de agora, com os blocos mexidos neste aparelho por cima. */
function juntar(copia: string, origem: string, atual: string): SiteForm {
  const [meu, antes, novo] = [lerSite(copia), lerSite(origem), lerSite(atual)]
  const mexidos = Object.entries(meu).filter(([k, v]) => semChave(v) !== semChave(antes[k as keyof SiteForm]))
  return { ...novo, ...Object.fromEntries(mexidos) }
}

/* Os textos do site.yml na tela: o que está salvo, o que mudou e a cópia de segurança neste aparelho. Aqui não há rascunho. */
export function useSiteYml() {
  const salvo = shallowRef<SiteSalvo>()
  const form = reactive<SiteForm>({ agora: [], acompanhando: [], redes: [], ficha: [], colofao: [], frase: '', email: '', imagem: '' })
  const ocupado = shallowRef('abrindo…')
  const erro = shallowRef('')
  const aviso = shallowRef('')
  const recuperado = shallowRef<'' | 'copia' | 'juntou'>('')

  const arquivo = computed(() => (salvo.value ? escreverSite(form, salvo.value.texto, agora().data) : ''))
  const mudou = computed(() => !!salvo.value && arquivo.value !== salvo.value.texto)
  const falta = computed(() => (mudou.value ? faltaNoSite(form) : ''))

  async function fazer(nome: string, fn: () => Promise<void>) {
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

  const abrir = () =>
    fazer('abrindo…', async () => {
      const lido = await siteYml.abrir()
      const copia = lerCopia(COPIA)
      const origem = lerCopia(ORIGEM)
      Object.assign(form, copia && origem ? juntar(copia.arquivo, origem.arquivo, lido.texto) : lerSite(lido.texto))
      recuperado.value = !copia || !origem ? '' : copia.versao === lido.versao ? 'copia' : 'juntou'
      salvo.value = lido
    })

  const salvar = () =>
    fazer('publicando…', async () => {
      salvo.value = await siteYml.salvar({ versao: salvo.value!.versao, texto: arquivo.value })
      recuperado.value = ''
      guardar()
    })

  function desfazer() {
    Object.assign(form, lerSite(salvo.value!.texto))
    recuperado.value = ''
    aviso.value = ''
    guardar()
  }

  let espera: ReturnType<typeof setTimeout> | undefined
  function guardar() {
    clearTimeout(espera)
    espera = undefined
    if (!salvo.value) return
    const { versao, texto } = salvo.value
    if (mudou.value) {
      guardarCopia(ORIGEM, { arquivo: texto, versao })
      guardarCopia(COPIA, { arquivo: arquivo.value, versao })
    } else {
      apagarCopia(COPIA)
      apagarCopia(ORIGEM)
    }
  }
  watch(arquivo, () => {
    clearTimeout(espera)
    espera = setTimeout(guardar, 400)
  })
  const aoEsconder = () => espera && guardar()
  onMounted(() => {
    document.addEventListener('visibilitychange', aoEsconder)
    abrir()
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', aoEsconder)
    if (espera) guardar()
  })

  return { form, pronto: computed(() => !!salvo.value), ocupado, erro, aviso, recuperado, mudou, falta, salvar, desfazer }
}
