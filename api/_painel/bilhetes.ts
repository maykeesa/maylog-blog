import { createHash } from 'node:crypto'
import { posix as path } from 'node:path'
import { type Armazem, type Arquivo, BaseAntiga, Falha, type Mudanca } from './armazem.js'
import { IMAGEM, jaPublicado, lerNome, marcarPublicado } from './regras.js'

/*
  O que o painel faz com os bilhetes. O texto chega pronto, com o topo das mídias; aqui se decide o nome
  do arquivo, a pasta do ano e o que fazer com as fotos.
    - Rascunho tem _ no começo do nome e fica fora do site.
    - Ao publicar pela primeira vez, o bilhete recebe a data e a hora de agora. Depois disso o nome, que é o link dele,
      não muda mais: nem ao editar, nem ao voltar a rascunho e publicar de novo.
    - Foto que nenhum bilhete usa mais é apagada junto.
*/

const PASTA = 'bilhetes'
const MAX_TEXTO = 60_000

export interface BilheteSalvo {
  caminho: string
  versao: string
  texto: string
}

export interface Pedido {
  original?: { caminho: string; versao: string }
  agora: { data: string; hora: string } // do relógio de quem escreve
  rascunho: boolean
  texto: string
  fotos: { nome: string; base64: string }[]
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

/* fotos do bilhete que nenhum outro usa */
function semUso(arquivos: Arquivo[], antes: Arquivo | undefined, depois?: { caminho: string; texto: string }): string[] {
  if (antes?.texto == null) return []
  const usadas = new Set(
    [...arquivos.filter((a) => a !== antes && ehBilhete(a)), ...(depois ? [depois] : [])].flatMap((a) =>
      citadas(a.texto ?? '', path.dirname(a.caminho)).flatMap((c) => c.caminhos)
    )
  )
  const velhas = new Set(citadas(antes.texto, path.dirname(antes.caminho)).flatMap((c) => c.caminhos))
  return arquivos.map((a) => a.caminho).filter((c) => c.startsWith(`${PASTA}/`) && velhas.has(c) && !usadas.has(c))
}

function achar(arquivos: Arquivo[], original: { caminho: string; versao: string }): Arquivo {
  const achado = arquivos.find((a) => a.caminho === original.caminho && ehBilhete(a))
  if (!achado) throw new Falha(409, 'Este bilhete não existe mais: foi publicado, renomeado ou apagado em outro lugar. Copie o texto e recarregue a página.')
  if (achado.versao !== original.versao) throw new Falha(409, 'Este bilhete foi alterado em outro lugar depois que você abriu. Copie o texto e recarregue a página.')
  return achado
}

/* dois bilhetes não podem ter o mesmo minuto: anda para o próximo livre */
function caminhoNovo(arquivos: Arquivo[], agora: Pedido['agora'], rascunho: boolean): string {
  const ocupados = new Set(arquivos.map((a) => lerNome(path.basename(a.caminho))?.id))
  const relogio = new Date(`${agora.data}T${agora.hora}:00Z`)
  for (;;) {
    const id = relogio.toISOString().slice(0, 16).replace('T', '-').replace(':', '')
    if (!ocupados.has(id)) return `${PASTA}/${id.slice(0, 4)}/${rascunho ? '_' : ''}${id}.md`
    relogio.setUTCMinutes(relogio.getUTCMinutes() + 1)
  }
}

function destinoDe(arquivos: Arquivo[], antes: Arquivo | undefined, pedido: Pedido): string {
  if (!antes) return caminhoNovo(arquivos, pedido.agora, pedido.rascunho)
  const { caminho } = antes
  if (ehRascunho(caminho) === pedido.rascunho) return caminho
  if (!pedido.rascunho && antes.texto !== null && jaPublicado(antes.texto)) return path.join(path.dirname(caminho), path.basename(caminho).replace(/^_/, ''))
  if (!pedido.rascunho) return caminhoNovo(arquivos.filter((a) => a !== antes), pedido.agora, false)
  return path.join(path.dirname(caminho), `_${path.basename(caminho)}`)
}

function montar(arquivos: Arquivo[], pedido: Pedido): { mudanca?: Mudanca; salvo: BilheteSalvo } {
  const antes = pedido.original && achar(arquivos, pedido.original)
  const caminho = destinoDe(arquivos, antes, pedido)
  const pasta = path.dirname(caminho)
  const novas = new Map(pedido.fotos.map((f) => [`${pasta}/imagens/${f.nome}`, f.base64]))

  /* rascunho de um ano publicado no outro: as fotos ficam onde estão, e o caminho no texto se ajusta */
  const eraPublico = !!antes && (!ehRascunho(antes.caminho) || jaPublicado(antes.texto ?? ''))
  let texto = marcarPublicado(pedido.texto, pedido.rascunho && eraPublico)
  const pastaAntes = antes ? path.dirname(antes.caminho) : pasta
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
  if (antes && antes.caminho === caminho && antes.versao === salvo.versao && !novas.size) return { salvo }

  const id = path.basename(caminho, '.md').replace(/^_/, '')
  const acao = pedido.rascunho ? (antes && !ehRascunho(antes.caminho) ? 'volta a rascunho' : 'rascunho') : antes && !ehRascunho(antes.caminho) ? 'edita' : 'publica'
  return {
    salvo,
    mudanca: {
      mensagem: `bilhete: ${acao} ${id}`,
      gravar: [{ caminho, base64: conteudo.toString('base64') }, ...[...novas].map(([c, base64]) => ({ caminho: c, base64 }))],
      apagar: [...(antes && antes.caminho !== caminho ? [antes.caminho] : []), ...semUso(arquivos, antes, salvo)]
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

export async function salvar(armazem: Armazem, corpo: unknown): Promise<BilheteSalvo> {
  const pedido = lerPedido(corpo)
  return tentar(armazem, (arquivos) => {
    const { mudanca, salvo } = montar(arquivos, pedido)
    return { mudanca, resposta: salvo }
  })
}

export async function apagar(armazem: Armazem, original: { caminho: string; versao: string }): Promise<void> {
  await tentar(armazem, (arquivos) => {
    const antes = achar(arquivos, original)
    const id = path.basename(antes.caminho, '.md')
    return { mudanca: { mensagem: `bilhete: apaga ${id}`, gravar: [], apagar: [antes.caminho, ...semUso(arquivos, antes)] }, resposta: undefined }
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
  const { original, agora, rascunho, texto, fotos } = corpo
  if (typeof texto !== 'string' || typeof rascunho !== 'boolean' || !objeto(agora) || !Array.isArray(fotos)) throw ruim('Pedido inválido.')
  if (!texto.replace(/^---\n[\s\S]*?\n---(\n|$)/, '').trim()) throw ruim('O bilhete está vazio.')
  if (texto.length > MAX_TEXTO) throw ruim('O texto é grande demais para um bilhete.')
  const { data, hora } = agora
  if (typeof data !== 'string' || typeof hora !== 'string' || !lerNome(`${data}-${hora.replace(':', '')}.md`)) throw ruim('Data ou hora inválida.')
  if (original !== undefined && !(objeto(original) && typeof original.caminho === 'string' && typeof original.versao === 'string')) throw ruim('Pedido inválido.')
  return {
    original: objeto(original) ? { caminho: String(original.caminho), versao: String(original.versao) } : undefined,
    agora: { data, hora },
    rascunho,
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
