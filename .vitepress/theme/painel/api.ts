import type { BilheteSalvo, Pedido, Resposta } from '../../../api/_painel/bilhetes'

/* Conversa do painel com as funções de api/painel/. */

export type { BilheteSalvo, Pedido }

export class ErroPainel extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
  }
}

async function chamar<T>(rota: string, init?: RequestInit): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api/painel/${rota}`, init)
  } catch {
    throw new ErroPainel(0, 'Sem internet. O texto continua guardado neste aparelho.')
  }
  const corpo = (await r.json().catch(() => undefined)) as (T & { erro?: string }) | undefined
  if (r.status === 413) throw new ErroPainel(413, 'As fotos somam mais do que cabe em um envio. Salve com menos fotos e adicione as outras depois.')
  if (!r.ok || !corpo) throw new ErroPainel(r.status, corpo?.erro ?? 'O painel não respondeu. Tente de novo em instantes.')
  return corpo
}

export const lerSessao = () => chamar<{ dentro: boolean; local?: boolean }>('sessao')
export const sair = () => chamar('sessao', { method: 'DELETE' })

/* se o acesso venceu com a página aberta, renova uma vez e repete */
async function comAcesso<T>(rota: string, init?: RequestInit): Promise<T> {
  try {
    return await chamar<T>(rota, init)
  } catch (e) {
    if (!(e instanceof ErroPainel) || e.status !== 401 || !(await lerSessao()).dentro) throw e
    return chamar<T>(rota, init)
  }
}

export const listarBilhetes = () => comAcesso<BilheteSalvo[]>('bilhetes')
export const salvarBilhete = (pedido: Pedido) =>
  comAcesso<Resposta>('bilhetes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido) })
export const apagarBilhete = ({ caminho, versao }: BilheteSalvo) =>
  comAcesso<Pick<Resposta, 'sairam'>>('bilhetes?' + new URLSearchParams({ caminho, versao }), { method: 'DELETE' })

export const enderecoDaFoto = (caminho: string) => '/api/painel/imagem?' + new URLSearchParams({ caminho }).toString().replace(/[()]/g, encodeURIComponent)
