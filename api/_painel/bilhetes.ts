import { createHash } from 'node:crypto'
import { posix as path } from 'node:path'
import { type Armazem, type Arquivo, BaseAntiga, Falha, type Mudanca } from './armazem.js'
import { IMAGEM, jaPublicado, lerNome, marcarPublicado } from './regras.js'

/*
  O que o painel faz com os bilhetes. O texto chega pronto, com o topo das mídias; aqui se decide o nome
  do arquivo, a pasta do ano e o que fazer com as fotos.
    - Rascunho tem _ no começo do nome e fica fora do site.
    - Salvar rascunho de um publicado não mexe no site: a alteração fica em um segundo arquivo, com o mesmo nome e
      o _ na frente, até ser publicada (entra no lugar do outro) ou descartada.
    - Ao publicar pela primeira vez, o bilhete recebe a data e a hora de agora. Depois disso o nome, que é o link dele,
      não muda mais: nem ao editar, nem ao sair do site e voltar.
    - Foto que nenhum bilhete usa mais é apagada junto.
*/

const PASTA = 'bilhetes'
const MAX_TEXTO = 60_000

export interface BilheteSalvo {
  caminho: string
  versao: string
  texto: string
}

interface Original {
  caminho: string
  versao: string
}

const ACOES = ['rascunho', 'publicar', 'tirar'] as const
export type Acao = (typeof ACOES)[number]

export interface Pedido {
  original?: Original // o arquivo aberto na tela: o rascunho, se houver, ou o publicado
  noAr?: string // a versão do publicado, quando o aberto é o rascunho de uma alteração
  agora: { data: string; hora: string } // do relógio de quem escreve
  acao: Acao
  texto: string
  fotos: { nome: string; base64: string }[]
}

export interface Resposta {
  salvo: BilheteSalvo
  sairam: string[] // arquivos que deixaram de existir
}

const ehBilhete = (a: Arquivo): a is Arquivo & { texto: string } => a.texto !== null && !path.basename(a.caminho).startsWith('.')
const ehRascunho = (caminho: string) => path.basename(caminho).startsWith('_')

export async function listar(armazem: Armazem): Promise<BilheteSalvo[]> {
  const { arquivos } = await armazem.listar(PASTA)
  return arquivos.filter(ehBilhete).map(({ caminho, versao, texto }) => ({ caminho, versao, texto }))
}

function decodificar(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/* fotos do texto que ficam junto dos bilhetes: como estão escritas e os caminhos possíveis */
function citadas(texto: string, pasta: string) {
  return [...texto.matchAll(IMAGEM)]
    .map((m) => m[2])
    .filter((src) => !/^https?:/i.test(src))
    .map((src) => ({ src, caminhos: [src, decodificar(src)].map((s) => path.join(pasta, s)) }))
}

/* o mesmo código que o Git dá ao arquivo, para continuar editando depois de salvar */
export function versaoDe(conteudo: Uint8Array): string {
  return createHash('sha1').update(`blob ${conteudo.length}\0`).update(conteudo).digest('hex')
}

/* o rascunho de um publicado mora ao lado dele, com o mesmo nome e um _ na frente */
const semMarca = (caminho: string) => path.join(path.dirname(caminho), path.basename(caminho).replace(/^_/, ''))
const comMarca = (caminho: string) => path.join(path.dirname(caminho), `_${path.basename(semMarca(caminho))}`)

/* fotos dos textos que saem e que nenhum bilhete que fica usa */
function semUso(arquivos: Arquivo[], saem: Set<string>, entra?: { caminho: string; texto: string }): string[] {
  const fotos = (lista: { caminho: string; texto: string }[]) =>
    new Set(lista.flatMap((a) => citadas(a.texto, path.dirname(a.caminho)).flatMap((c) => c.caminhos)))
  const bilhetes = arquivos.filter(ehBilhete)
  const velhas = fotos(bilhetes.filter((a) => saem.has(a.caminho)))
  const usadas = fotos([...bilhetes.filter((a) => !saem.has(a.caminho)), ...(entra ? [entra] : [])])
  return arquivos.map((a) => a.caminho).filter((c) => c.startsWith(`${PASTA}/`) && velhas.has(c) && !usadas.has(c))
}

function achar(arquivos: Arquivo[], original: Original): Arquivo & { texto: string } {
  const achado = arquivos.filter(ehBilhete).find((a) => a.caminho === original.caminho)
  if (!achado) throw new Falha(409, 'Este bilhete não existe mais: foi publicado, renomeado ou apagado em outro lugar. Copie o texto e recarregue a página.')
  if (achado.versao !== original.versao) throw new Falha(409, 'Este bilhete foi alterado em outro lugar depois que você abriu. Copie o texto e recarregue a página.')
  return achado
}

/* dois bilhetes não podem ter o mesmo minuto: anda para o próximo livre */
function caminhoNovo(arquivos: Arquivo[], agora: Pedido['agora']): string {
  const ocupados = new Set(arquivos.map((a) => lerNome(path.basename(a.caminho))?.id))
  const relogio = new Date(`${agora.data}T${agora.hora}:00Z`)
  for (;;) {
    const id = relogio.toISOString().slice(0, 16).replace('T', '-').replace(':', '')
    if (!ocupados.has(id)) return `${PASTA}/${id.slice(0, 4)}/${id}.md`
    relogio.setUTCMinutes(relogio.getUTCMinutes() + 1)
  }
}

/* o que está no site e o que está em rascunho, conferindo se é o mesmo que a tela mostrava */
function lerPar(arquivos: Arquivo[], { original, noAr }: Pedido) {
  if (!original) return {}
  const aberto = achar(arquivos, original)
  if (ehRascunho(aberto.caminho)) {
    const publicado = arquivos.find((a) => a.caminho === semMarca(aberto.caminho))
    if (publicado?.versao !== noAr) throw new Falha(409, 'A versão que está no site mudou em outro lugar depois que você abriu. Copie o texto e recarregue a página.')
    return { aberto, publicado }
  }
  if (arquivos.some((a) => a.caminho === comMarca(aberto.caminho))) throw new Falha(409, 'Este bilhete já tem uma alteração em rascunho, feita em outro lugar. Copie o texto e recarregue a página.')
  return { aberto, publicado: aberto }
}

function montar(arquivos: Arquivo[], pedido: Pedido): { mudanca?: Mudanca; resposta: Resposta } {
  const { acao } = pedido
  const { aberto, publicado } = lerPar(arquivos, pedido)
  if (acao === 'tirar' && !publicado) throw new Falha(409, 'Este bilhete não está no site.')

  /* só quem nunca foi ao site ganha a data de agora */
  const jaFoi = !!aberto && (!!publicado || jaPublicado(aberto.texto))
  const nome =
    aberto && (jaFoi || acao === 'rascunho') ? semMarca(aberto.caminho) : caminhoNovo(arquivos.filter((a) => a !== aberto), pedido.agora)
  const caminho = acao === 'publicar' ? nome : comMarca(nome)
  const pasta = path.dirname(caminho)
  const novas = new Map(pedido.fotos.map((f) => [`${pasta}/imagens/${f.nome}`, f.base64]))

  /* rascunho de um ano publicado no outro: as fotos ficam onde estão, e o caminho no texto se ajusta */
  let texto = marcarPublicado(pedido.texto, acao === 'tirar' || (acao === 'rascunho' && jaFoi && !publicado))
  const pastaAntes = aberto ? path.dirname(aberto.caminho) : pasta
  if (pastaAntes !== pasta) {
    texto = texto.replace(IMAGEM, (tudo: string, _alt: string, src: string) =>
      /^https?:/i.test(src) || novas.has(path.join(pasta, src)) ? tudo : tudo.replace(src, () => path.relative(pasta, path.join(pastaAntes, src)))
    )
  }

  const existentes = new Set(arquivos.map((a) => a.caminho))
  for (const { src, caminhos } of citadas(texto, pasta)) {
    if (!caminhos.some((c) => existentes.has(c) || novas.has(c))) throw new Falha(422, `A foto "${src}" não está mais aqui. Tire do texto ou adicione de novo.`)
  }

  const conteudo = Buffer.from(texto, 'utf8')
  const salvo = { caminho, versao: versaoDe(conteudo), texto }

  /* o publicado só sai do lugar quando se pede: salvar rascunho não mexe nele */
  const sairam = [aberto, publicado]
    .flatMap((a) => (a && a.caminho !== caminho && !(acao === 'rascunho' && a === publicado) ? [a.caminho] : []))
    .filter((c, i, todos) => todos.indexOf(c) === i)
  const resposta = { salvo, sairam }
  if (aberto?.caminho === caminho && aberto.versao === salvo.versao && !novas.size && !sairam.length) return { resposta }

  const feito = { rascunho: 'rascunho', tirar: 'tira do site', publicar: publicado ? 'edita' : 'publica' }[acao]
  return {
    resposta,
    mudanca: {
      mensagem: `bilhete: ${feito} ${path.basename(semMarca(caminho), '.md')}`,
      gravar: [{ caminho, base64: conteudo.toString('base64') }, ...[...novas].map(([c, base64]) => ({ caminho: c, base64 }))],
      apagar: [...sairam, ...semUso(arquivos, new Set([caminho, ...sairam]), salvo)]
    }
  }
}

/* se outra gravação entrar no meio, lê tudo de novo e tenta mais duas vezes */
async function tentar<T>(armazem: Armazem, preparar: (arquivos: Arquivo[]) => { mudanca?: Mudanca; resposta: T }): Promise<T> {
  for (let vez = 1; ; vez++) {
    const { base, arquivos } = await armazem.listar(PASTA)
    const { mudanca, resposta } = preparar(arquivos)
    try {
      if (mudanca) await armazem.gravar(mudanca, base)
      return resposta
    } catch (e) {
      if (!(e instanceof BaseAntiga)) throw e
      if (vez === 3) throw new Falha(409, 'Outra gravação aconteceu ao mesmo tempo. Tente de novo.')
    }
  }
}

export async function salvar(armazem: Armazem, corpo: unknown): Promise<Resposta> {
  const pedido = lerPedido(corpo)
  return tentar(armazem, (arquivos) => montar(arquivos, pedido))
}

/* apagar o publicado leva junto o rascunho da alteração; apagar o rascunho deixa o publicado como está */
export async function apagar(armazem: Armazem, original: Original): Promise<{ sairam: string[] }> {
  return tentar(armazem, (arquivos) => {
    const antes = achar(arquivos, original)
    const par = [antes.caminho, comMarca(antes.caminho)]
    const sairam = arquivos.map((a) => a.caminho).filter((c) => par.includes(c))
    const mensagem = `bilhete: apaga ${path.basename(antes.caminho, '.md')}`
    return { mudanca: { mensagem, gravar: [], apagar: [...sairam, ...semUso(arquivos, new Set(sairam))] }, resposta: { sairam } }
  })
}

/* caminho de uma foto dos bilhetes, sem deixar sair da pasta */
export function caminhoDeFoto(caminho: string): string {
  if (path.normalize(caminho) !== caminho || !caminho.startsWith(`${PASTA}/`) || !/\.(jpe?g|png|webp|gif)$/i.test(caminho)) throw new Falha(400, 'Foto inválida.')
  return caminho
}

const objeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/* confere tudo que chega do navegador */
function lerPedido(corpo: unknown): Pedido {
  const ruim = (motivo: string) => new Falha(400, motivo)
  if (!objeto(corpo)) throw ruim('Pedido inválido.')
  const { original, noAr, agora, texto, fotos } = corpo
  const acao = ACOES.find((a) => a === corpo.acao)
  if (typeof texto !== 'string' || !acao || !objeto(agora) || !Array.isArray(fotos)) throw ruim('Pedido inválido.')
  if (!texto.replace(/^---\n[\s\S]*?\n---(\n|$)/, '').trim()) throw ruim('O bilhete está vazio.')
  if (texto.length > MAX_TEXTO) throw ruim('O texto é grande demais para um bilhete.')
  const { data, hora } = agora
  if (typeof data !== 'string' || typeof hora !== 'string' || !lerNome(`${data}-${hora.replace(':', '')}.md`)) throw ruim('Data ou hora inválida.')
  if (original !== undefined && !(objeto(original) && typeof original.caminho === 'string' && typeof original.versao === 'string')) throw ruim('Pedido inválido.')
  if (noAr !== undefined && typeof noAr !== 'string') throw ruim('Pedido inválido.')
  return {
    original: objeto(original) ? { caminho: String(original.caminho), versao: String(original.versao) } : undefined,
    noAr,
    agora: { data, hora },
    acao,
    texto,
    fotos: fotos.map((f: unknown) => {
      if (!objeto(f) || typeof f.nome !== 'string' || typeof f.base64 !== 'string') throw ruim('Foto inválida.')
      const inicio = Buffer.from(f.base64.slice(0, 16), 'base64')
      const jpg = inicio[0] === 0xff && inicio[1] === 0xd8 && /^[a-z0-9-]{1,80}\.jpg$/.test(f.nome)
      const gif = inicio.toString('latin1').startsWith('GIF8') && /^[a-z0-9-]{1,80}\.gif$/.test(f.nome)
      if (!jpg && !gif) throw ruim(`A foto "${f.nome}" não é um jpg nem um gif.`)
      return { nome: f.nome, base64: f.base64 }
    })
  }
}
