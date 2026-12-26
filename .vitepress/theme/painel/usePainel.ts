import { computed, onMounted, readonly, shallowRef } from 'vue'
import { bilhetes, ErroPainel, lerSessao, registros, sair as sairDaConta, type TextoSalvo } from './api'
import { ehDePosts, type Item, juntar, nomeDe } from './itens'

/* Quem está no painel e os textos salvos, do mais novo para o mais antigo. */

type Estado = 'abrindo' | 'fora' | 'dentro'

const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e))
const ordem = (i: Item) => nomeDe(i.chave)?.id ?? i.chave
const emOrdem = (textos: TextoSalvo[]) => juntar(textos).sort((a, b) => ordem(b).localeCompare(ordem(a)))

export function usePainel() {
  const estado = shallowRef<Estado>('abrindo')
  const local = shallowRef(false)
  const erro = shallowRef('')
  const lista = shallowRef<TextoSalvo[]>([])
  const itens = computed(() => ({
    bilhetes: emOrdem(lista.value.filter((t) => !ehDePosts(t.caminho))),
    arquivos: emOrdem(lista.value.filter((t) => ehDePosts(t.caminho)))
  }))

  async function recarregar() {
    erro.value = ''
    try {
      lista.value = (await Promise.all([bilhetes.listar(), registros.listar()])).flat()
    } catch (e) {
      erro.value = mensagem(e)
      if (e instanceof ErroPainel && e.status === 401) estado.value = 'fora'
    }
  }

  async function abrir() {
    /* a volta do GitHub traz o motivo quando a entrada não dá certo */
    const url = new URL(location.href)
    const motivo = url.searchParams.get('erro')
    if (motivo) {
      url.searchParams.delete('erro')
      history.replaceState(history.state, '', url)
    }
    try {
      const sessao = await lerSessao()
      local.value = sessao.local ?? false
      if (sessao.dentro) {
        await recarregar()
        estado.value = 'dentro'
      } else estado.value = 'fora'
    } catch (e) {
      erro.value = mensagem(e)
      estado.value = 'fora'
    }
    if (motivo) erro.value = motivo
  }

  /* aplica na lista o que mudou, sem precisar buscar tudo de novo */
  function trocar(sairam: string[], salvo?: TextoSalvo) {
    lista.value = [...lista.value.filter((b) => !sairam.includes(b.caminho) && b.caminho !== salvo?.caminho), ...(salvo ? [salvo] : [])]
  }

  async function sair() {
    try {
      await sairDaConta()
      lista.value = []
      estado.value = 'fora'
    } catch (e) {
      erro.value = mensagem(e)
    }
  }

  onMounted(abrir)
  return { estado: readonly(estado), local: readonly(local), erro: readonly(erro), itens, recarregar, trocar, sair }
}
