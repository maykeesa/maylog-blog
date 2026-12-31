import { createHash } from 'node:crypto'
import { posix as path } from 'node:path'
import { type Armazem, type Arquivo, BaseAntiga, Falha, type Mudanca } from './armazem.js'
import { IMAGEM, lerNome } from './regras.js'

/* O que bilhetes e registros têm em comum: como o pedido chega, como se acha o que está salvo e como se grava. */

export interface TextoSalvo {
  caminho: string
  versao: string
  texto: string
}

export interface Original {
  caminho: string
  versao: string
}

const ACOES = ['rascunho', 'publicar', 'tirar'] as const
export type Acao = (typeof ACOES)[number]

const PASTAS_DE_FOTO = ['imagens', 'banner'] as const
export interface FotoEnviada {
  nome: string
  base64: string
  pasta: (typeof PASTAS_DE_FOTO)[number]
}

export interface Momento {
  data: string // 2026-12-31
  hora: string // 22:15
}

export interface Pedido {
  original?: Original // o arquivo aberto na tela: o rascunho, se houver, ou o publicado
  noAr?: string // a versão do publicado, quando o aberto é o rascunho de uma alteração
  agora: Momento // do relógio de quem escreve
  desde?: Momento // quando a escrita começou, em um texto que ainda não foi salvo
  acao: Acao
  texto: string
  fotos: FotoEnviada[]
  endereco?: string // só nos registros que ainda não foram ao site: o nome da pasta, sem o número
}

export interface Resposta {
  salvo: TextoSalvo
  sairam: string[] // arquivos de texto que deixaram de existir
}

export type Texto = Arquivo & { texto: string }

function decodificar(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/* fotos do texto que ficam junto dele: como estão escritas e os caminhos possíveis */
export function citadas(texto: string, pasta: string) {
  return [...texto.matchAll(IMAGEM)]
    .map((m) => m[2])
    .filter((src) => !/^(https?:|\/)/i.test(src))
    .map((src) => ({ src, caminhos: [src, decodificar(src)].map((s) => path.join(pasta, s)) }))
}

/* o mesmo código que o Git dá ao arquivo, para continuar editando depois de salvar */
export function versaoDe(conteudo: Uint8Array): string {
  return createHash('sha1').update(`blob ${conteudo.length}\0`).update(conteudo).digest('hex')
}

export function achar(textos: Texto[], original: Original, nome: string): Texto {
  const achado = textos.find((a) => a.caminho === original.caminho)
  if (!achado) throw new Falha(409, `Este ${nome} não existe mais: foi publicado, renomeado ou apagado em outro lugar. Copie o texto e recarregue a página.`)
  if (achado.versao !== original.versao) throw new Falha(409, `Este ${nome} foi alterado em outro lugar depois que você abriu. Copie o texto e recarregue a página.`)
  return achado
}

/* se outra gravação entrar no meio, lê tudo de novo e tenta mais duas vezes */
export async function tentar<T>(armazem: Armazem, pasta: string, preparar: (arquivos: Arquivo[]) => { mudanca?: Mudanca; resposta: T }): Promise<T> {
  for (let vez = 1; ; vez++) {
    const { base, arquivos } = await armazem.listar(pasta)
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

/* caminho de uma foto dos textos, sem deixar sair das pastas deles */
export function caminhoDeFoto(caminho: string): string {
  if (path.normalize(caminho) !== caminho || !/^(bilhetes|posts)\//.test(caminho) || !/\.(jpe?g|png|webp|gif)$/i.test(caminho)) throw new Falha(400, 'Foto inválida.')
  return caminho
}

const objeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/* o texto sem o topo */
export const corpoDe = (texto: string) => texto.replace(/^---[ \t]*\n[\s\S]*?\n---[ \t]*(\n|$)/, '').trim()

/* confere tudo que chega do navegador */
export function lerPedido(corpo: unknown, nome: string, maximo: number): Pedido {
  const ruim = (motivo: string) => new Falha(400, motivo)
  if (!objeto(corpo)) throw ruim('Pedido inválido.')
  const { original, noAr, agora, desde, texto, fotos, endereco } = corpo
  const acao = ACOES.find((a) => a === corpo.acao)
  if (typeof texto !== 'string' || !acao || !objeto(agora) || !Array.isArray(fotos)) throw ruim('Pedido inválido.')
  if (texto.length > maximo) throw ruim(`O texto é grande demais para um ${nome}.`)
  const momento = ({ data, hora }: Record<string, unknown>): Momento => {
    if (typeof data !== 'string' || typeof hora !== 'string') throw ruim('Data ou hora inválida.')
    const lido = lerNome(`${data}-${hora.replace(':', '')}.md`)
    if (!lido) throw ruim('Data ou hora inválida.')
    return { data: lido.data, hora: lido.hora }
  }
  if (desde !== undefined && !objeto(desde)) throw ruim('Pedido inválido.')
  if (original !== undefined && !(objeto(original) && typeof original.caminho === 'string' && typeof original.versao === 'string')) throw ruim('Pedido inválido.')
  if (noAr !== undefined && typeof noAr !== 'string') throw ruim('Pedido inválido.')
  if (endereco !== undefined && typeof endereco !== 'string') throw ruim('Pedido inválido.')
  return {
    original: objeto(original) ? { caminho: String(original.caminho), versao: String(original.versao) } : undefined,
    noAr,
    agora: momento(agora),
    desde: desde && momento(desde),
    acao,
    texto,
    endereco,
    fotos: fotos.map((f: unknown) => {
      if (!objeto(f) || typeof f.nome !== 'string' || typeof f.base64 !== 'string') throw ruim('Foto inválida.')
      const inicio = Buffer.from(f.base64.slice(0, 16), 'base64')
      const jpg = inicio[0] === 0xff && inicio[1] === 0xd8 && /^[a-z0-9-]{1,80}\.jpg$/.test(f.nome)
      const gif = inicio.toString('latin1').startsWith('GIF8') && /^[a-z0-9-]{1,80}\.gif$/.test(f.nome)
      if (!jpg && !gif) throw ruim(`A foto "${f.nome}" não é um jpg nem um gif.`)
      const pasta = PASTAS_DE_FOTO.find((p) => p === (f.pasta ?? 'imagens'))
      if (!pasta) throw ruim('Foto inválida.')
      return { nome: f.nome, base64: f.base64, pasta }
    })
  }
}
