import type { Pedido, Resposta, TextoSalvo } from '../../../api/_painel/comum'
import type { SiteSalvo } from '../../../api/_painel/site'

/* Conversa do painel com as funções de api/painel/. */

export type { Pedido, SiteSalvo, TextoSalvo }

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

const textos = (rota: 'bilhetes' | 'registros') => ({
  listar: () => comAcesso<TextoSalvo[]>(rota),
  salvar: (pedido: Pedido) =>
    comAcesso<Resposta>(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido) }),
  apagar: ({ caminho, versao }: TextoSalvo) => comAcesso<Pick<Resposta, 'sairam'>>(`${rota}?` + new URLSearchParams({ caminho, versao }), { method: 'DELETE' })
})
export const bilhetes = textos('bilhetes')
export const registros = textos('registros')
export const siteYml = {
  abrir: () => comAcesso<SiteSalvo>('site'),
  salvar: (pedido: SiteSalvo) => comAcesso<SiteSalvo>('site', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido) })
}

export const enderecoDaFoto = (caminho: string) => '/api/painel/imagem?' + new URLSearchParams({ caminho }).toString().replace(/[()]/g, encodeURIComponent)
