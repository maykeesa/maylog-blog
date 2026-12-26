import { computed, onMounted, readonly, shallowRef } from 'vue'
import { type BilheteSalvo, ErroPainel, lerSessao, listarBilhetes, sair as sairDaConta } from './api'
import { type Bilhete, juntar, nomeDe } from './formulario'

/* Quem está no painel e a lista de bilhetes, do mais novo para o mais antigo. */

type Estado = 'abrindo' | 'fora' | 'dentro'

const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e))
const ordem = (b: Bilhete) => nomeDe(b.chave)?.id ?? b.chave

export function usePainel() {
  const estado = shallowRef<Estado>('abrindo')
  const local = shallowRef(false)
  const erro = shallowRef('')
  const lista = shallowRef<BilheteSalvo[]>([])
  const bilhetes = computed(() => juntar(lista.value).sort((a, b) => ordem(b).localeCompare(ordem(a))))

  async function recarregar() {
    erro.value = ''
    try {
      lista.value = await listarBilhetes()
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
  function trocar(sairam: string[], salvo?: BilheteSalvo) {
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
  return { estado: readonly(estado), local: readonly(local), erro: readonly(erro), bilhetes, recarregar, trocar, sair }
}
