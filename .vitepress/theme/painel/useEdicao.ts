import { computed, onBeforeUnmount, reactive, shallowRef, watch } from 'vue'
import { bilhetes, registros, type Pedido, type TextoSalvo } from './api'
import { apagarCopia, guardarCopia, lerCopia } from './copiaLocal'
import { esquecerFotos, fotosUsadas } from './fotos'
import { agora, chaveDe, type Item } from './itens'

/*
  Uma sessão de escrita, igual para bilhetes e registros: o que está salvo, o que está na tela, a cópia de segurança
  neste aparelho e as gravações. A versão do site e o rascunho podem existir juntos, e a tela edita o rascunho.
*/
export interface Opcoes<F extends object> {
  nome: 'bilhete' | 'registro'
  original?: Item
  novo: string // a chave da cópia local de um texto que ainda não foi salvo
  ler(arquivo: string): F // lança erro se o topo estiver ilegível
  escrever(form: F, original?: string): string
  corpoIlegivel(arquivo: string): F // o que mostrar quando não dá para ler
  banner?(form: F): string
  /* o que falta para cada gravação; vazio quando está pronto */
  falta(form: F, acao: 'rascunho' | 'publicar'): string
  extra?(form: F): Partial<Pedido>
  confirmar(titulo: string, texto: string, sim: string): Promise<boolean>
  mudou(sairam: string[], salvo?: TextoSalvo): void
  terminou(como: 'publicado' | 'apagado'): void
}

export const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function useEdicao<F extends { corpo: string }>(o: Opcoes<F>) {
  const api = o.nome === 'bilhete' ? bilhetes : registros

  const salvos = shallowRef<Item | undefined>(o.original)
  const publicado = computed(() => salvos.value?.publicado)
  const rascunho = computed(() => salvos.value?.rascunho)
  const atual = computed(() => rascunho.value ?? publicado.value)
  const id = computed(() => salvos.value?.chave ?? o.novo)
  const situacao = computed(() => (publicado.value ? 'publicado' : rascunho.value ? 'rascunho' : 'novo'))

  /* com as duas versões, dá para alternar entre elas; a do site é só para leitura, porque publicar o rascunho a substitui */
  const versao = shallowRef<string | null>('rascunho')
  const temDuas = computed(() => !!publicado.value && !!rascunho.value)
  const vendoSite = computed(() => temDuas.value && versao.value === 'site')

  const ilegivel = shallowRef('')
  function abrirTexto(arquivo: string): F {
    try {
      return o.ler(arquivo)
    } catch (e) {
      ilegivel.value = `Não deu para ler o topo deste ${o.nome} (${mensagem(e).split('\n')[0]}). Corrija o arquivo pelo computador.`
      return o.corpoIlegivel(arquivo)
    }
  }

  const inicial = atual.value
  const copia = lerCopia(id.value)
  const recuperado = shallowRef(!!copia && copia.arquivo !== (inicial?.texto ?? ''))
  const form = reactive(abrirTexto(recuperado.value ? copia!.arquivo : (inicial?.texto ?? ''))) as F
  /* a cópia deste aparelho foi escrita sobre uma versão que já mudou em outro lugar */
  const desatualizada = recuperado.value && !!inicial && copia?.versao !== inicial.versao

  const arquivo = computed(() => (ilegivel.value ? (atual.value?.texto ?? '') : o.escrever(form, atual.value?.texto)))
  /* o que está salvo, escrito do mesmo jeito, para comparar */
  const salvoComo = computed(() => (ilegivel.value ? '' : o.escrever(o.ler(atual.value?.texto ?? ''), atual.value?.texto)))
  const mudou = computed(() => !ilegivel.value && arquivo.value !== salvoComo.value)

  /* quando a escrita de um texto novo começou, mesmo que só seja salva em outro dia */
  let desde = recuperado.value ? copia?.desde : undefined

  /* segurança: o texto fica neste aparelho enquanto não é salvo */
  let espera: ReturnType<typeof setTimeout> | undefined
  let apagado = false
  function guardar() {
    if (apagado) return
    clearTimeout(espera)
    espera = undefined
    if (mudou.value) guardarCopia(id.value, { arquivo: arquivo.value, versao: atual.value?.versao, desde })
    else apagarCopia(id.value)
  }
  watch(arquivo, () => {
    desde ??= agora()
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
  /* o servidor anota datas no topo; o que foi digitado enquanto salvava continua na tela */
  function trazerDoServidor(enviado: string, salvo: string) {
    if (salvo === enviado) return
    const antes = o.ler(enviado) as Record<string, unknown>
    const depois = o.ler(salvo) as Record<string, unknown>
    const tela = form as Record<string, unknown>
    for (const [campo, valor] of Object.entries(depois)) {
      const atual = tela[campo]
      if (typeof valor === 'string' && valor !== antes[campo] && typeof atual === 'string' && atual.trim() === antes[campo]) tela[campo] = valor
    }
  }
  function mostrarSalvo() {
    ilegivel.value = ''
    Object.assign(form, abrirTexto(atual.value?.texto ?? ''))
    esquecerCopia()
    desde = undefined
  }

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

  const salvar = (acao: Pedido['acao']) =>
    fazer({ rascunho: 'salvando…', publicar: 'publicando…', tirar: 'tirando do site…' }[acao], async () => {
      const enviado = arquivo.value
      o.ler(enviado)
      const fotos = fotosUsadas(form.corpo, o.banner?.(form))
      const antes = atual.value
      const { salvo, sairam } = await api.salvar({
        ...o.extra?.(form),
        original: antes && { caminho: antes.caminho, versao: antes.versao },
        noAr: rascunho.value && publicado.value?.versao,
        agora: agora(),
        desde: antes ? undefined : desde,
        acao,
        texto: enviado,
        fotos
      })
      esquecerFotos(fotos)
      esquecerCopia()
      const chave = chaveDe(salvo.caminho)
      salvos.value = acao === 'publicar' ? { chave, publicado: salvo } : { chave, rascunho: salvo, publicado: acao === 'rascunho' ? publicado.value : undefined }
      versao.value = 'rascunho'
      trazerDoServidor(enviado, salvo.texto)
      guardar()
      o.mudou(sairam, salvo)
      if (acao === 'publicar') o.terminou('publicado')
      else if (acao === 'tirar') aviso.value = 'Saiu do site e virou rascunho.'
      else aviso.value = publicado.value ? 'Rascunho salvo. O site continua com a versão de antes.' : 'Rascunho salvo.'
    })

  async function voltarAoSalvo() {
    if (await o.confirmar('voltar ao salvo', 'O texto recuperado se perde.', 'voltar ao salvo')) mostrarSalvo()
  }

  async function apagar() {
    const alvo = publicado.value ?? rascunho.value
    if (!alvo) return
    const texto = temDuas.value
      ? `O ${o.nome} sai do site, e o rascunho da alteração vai junto.`
      : publicado.value
        ? `O ${o.nome} sai do site.`
        : 'O rascunho deixa de existir no painel.'
    if (!(await o.confirmar(publicado.value ? `apagar ${o.nome}` : 'apagar rascunho', texto, 'apagar'))) return
    await fazer('apagando…', async () => {
      const { sairam } = await api.apagar(alvo)
      esquecerCopia()
      apagado = true
      o.mudou(sairam)
      o.terminou('apagado')
    })
  }

  async function descartarRascunho() {
    const alvo = rascunho.value
    if (!alvo || !(await o.confirmar('descartar rascunho', `A alteração se perde. O ${o.nome} continua no site como está.`, 'descartar'))) return
    await fazer('descartando…', async () => {
      const { sairam } = await api.apagar(alvo)
      salvos.value = salvos.value && { ...salvos.value, rascunho: undefined }
      mostrarSalvo()
      aviso.value = 'Rascunho descartado. Esta é a versão que está no site.'
      o.mudou(sairam)
    })
  }

  async function tirarDoSite() {
    const texto = `O ${o.nome} vira rascunho. Ao publicar de novo, ele volta com a mesma data e o mesmo link.`
    if (await o.confirmar('tirar do site', texto, 'tirar do site')) await salvar('tirar')
  }

  return reactive({
    form, chave: id, arquivo, atual, publicado, rascunho, situacao, versao, temDuas, vendoSite, mudou, ilegivel, recuperado, desatualizada, ocupado, erro, aviso,
    faltaPublicar: computed(() => o.falta(form, 'publicar')),
    faltaRascunho: computed(() => o.falta(form, 'rascunho')),
    fazer, salvar, voltarAoSalvo, apagar, descartarRascunho, tirarDoSite
  })
}

/* o que a moldura do editor precisa saber, seja qual for o formulário */
export type Edicao = Omit<ReturnType<typeof useEdicao<{ corpo: string }>>, 'form'>
