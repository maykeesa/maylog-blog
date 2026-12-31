import yaml from 'js-yaml'
import { type Armazem, BaseAntiga, Falha } from './armazem.js'
import { versaoDe } from './comum.js'

/*
  O site.yml pelo painel. O texto chega pronto; aqui se confere se ele ainda faz sentido, porque um arquivo quebrado
  para a publicação do site, e se a parte técnica (endereço, contador, comentários) continua como estava.
*/

const CAMINHO = 'site.yml'
const MAX_TEXTO = 60_000
const IMAGENS = ['pontilhado', 'foto', 'foto-pb']
const PERIODOS = ['7 dias', '4 semanas', '6 meses', 'sempre']

export interface SiteSalvo {
  versao: string
  texto: string
}

type Bloco = Record<string, unknown>
const objeto = (v: unknown): v is Bloco => typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date)
const ruim = (motivo: string) => new Falha(422, motivo)

function abrir(texto: string): Bloco {
  let dados: unknown
  try {
    dados = yaml.load(texto)
  } catch (e) {
    throw ruim(`O site.yml ficaria ilegível (${e instanceof Error ? e.message.split('\n')[0] : e}).`)
  }
  if (!objeto(dados)) throw ruim('O site.yml ficaria vazio.')
  return dados
}

/* o que o painel não edita */
function tecnica({ site, previa, agora: _a, acompanhando: _b, redes: _c, contato: _d, ficha: _e, colofao: _f, ...resto }: Bloco): string {
  const { frase: _g, ...dados } = objeto(site) ? site : {}
  const { imagem: _h, ...outros } = objeto(previa) ? previa : {}
  return JSON.stringify([dados, outros, resto])
}

function conferir(antes: Bloco, depois: Bloco) {
  if (tecnica(antes) !== tecnica(depois)) throw ruim('O painel só muda os textos do site.yml; a parte técnica se edita no arquivo.')
  const itens = (nome: string, lista: unknown, campos: string[]) => {
    if (lista == null) return []
    if (!Array.isArray(lista) || !lista.every(objeto)) throw ruim(`A lista "${nome}" está fora do formato.`)
    for (const item of lista) for (const c of campos) if (item[c] == null || item[c] === '') throw ruim(`Falta "${c}" em um item de "${nome}".`)
    return lista
  }
  if (!objeto(depois.agora)) throw ruim('Falta o bloco "agora".')
  for (const i of itens('agora', depois.agora.itens, ['rotulo', 'valor'])) {
    if (i.statsfm != null && !PERIODOS.includes(String(i.periodo))) throw ruim(`O período "${String(i.periodo)}" não existe.`)
  }
  itens('ficha', depois.ficha, ['rotulo', 'valor'])
  itens('colofao', depois.colofao, ['rotulo', 'valor'])
  for (const l of [...itens('acompanhando', depois.acompanhando, ['nome', 'url']), ...itens('redes', depois.redes, ['nome', 'url'])]) {
    if (!/^https?:\/\/\S+$/i.test(String(l.url))) throw ruim(`O endereço "${String(l.url)}" precisa começar com https://.`)
  }
  if (objeto(depois.previa) && depois.previa.imagem != null && !IMAGENS.includes(String(depois.previa.imagem))) throw ruim('Esse estilo de imagem não existe.')
}

async function ler(armazem: Armazem) {
  const atual = await armazem.texto(CAMINHO)
  if (!atual) throw new Falha(404, 'O site.yml não está no repositório dos textos.')
  return atual
}

export async function abrirSite(armazem: Armazem): Promise<SiteSalvo> {
  const { versao, texto } = await ler(armazem)
  return { versao, texto }
}

export async function salvarSite(armazem: Armazem, corpo: unknown): Promise<SiteSalvo> {
  if (!objeto(corpo) || typeof corpo.texto !== 'string' || typeof corpo.versao !== 'string') throw new Falha(400, 'Pedido inválido.')
  const { texto, versao } = corpo
  if (texto.length > MAX_TEXTO) throw new Falha(400, 'O site.yml ficaria grande demais.')
  const conteudo = Buffer.from(texto, 'utf8')
  /* se outro texto for salvo no meio, lê de novo e tenta mais duas vezes */
  for (let vez = 1; ; vez++) {
    const atual = await ler(armazem)
    if (atual.versao !== versao) throw new Falha(409, 'O site.yml mudou em outro lugar depois que você abriu. Toque em atualizar: o que você mudou continua guardado neste aparelho.')
    conferir(abrir(atual.texto), abrir(texto))
    const salvo = { versao: versaoDe(conteudo), texto }
    if (salvo.versao === versao) return salvo
    try {
      await armazem.gravar({ mensagem: 'site: atualiza os textos pelo painel', gravar: [{ caminho: CAMINHO, base64: conteudo.toString('base64') }], apagar: [] }, atual.base)
      return salvo
    } catch (e) {
      if (!(e instanceof BaseAntiga)) throw e
      if (vez === 3) throw new Falha(409, 'Outra gravação aconteceu ao mesmo tempo. Tente de novo.')
    }
  }
}
