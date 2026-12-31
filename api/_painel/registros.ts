import { posix as path } from 'node:path'
import { type Armazem, type Arquivo, Falha, type Mudanca } from './armazem.js'
import { achar, citadas, corpoDe, lerPedido, type Original, type Pedido, type Resposta, tentar, type Texto, type TextoSalvo, versaoDe } from './comum.js'
import { dataValida, enderecoValido, inicioDe, TOPO } from './regras.js'

/*
  O que o painel faz com os registros, cada um em uma pasta de posts/:
    posts/_meu-texto/index.md       rascunho que nunca foi ao site
    posts/003-meu-texto/index.md    publicado; o nome da pasta é o endereço, e os comentários dependem dele
    posts/003-meu-texto/_index.md   alteração em rascunho: o site continua com o index.md
    posts/_003-meu-texto/index.md   saiu do site; ao voltar, recupera o mesmo número e o mesmo endereço
  O início é anotado na primeira vez que se salva; o número e a data, na primeira publicação. As fotos
  ficam em imagens/ e banner/, dentro da pasta, e mudam de lugar com ela.
*/

const PASTA = 'posts'
const MAX_TEXTO = 300_000
const LUGAR = /^posts\/([^/]+)\/(_?index\.md)$/
const JA_FOI = /^_\d{3}-/

function lugarDe(caminho: string) {
  const m = caminho.match(LUGAR)
  return m && !(m[1].startsWith('_') && m[2].startsWith('_')) && !m[1].startsWith('.') ? { pasta: m[1], arquivo: m[2] } : undefined
}
const ehRegistro = (a: Arquivo): a is Texto => a.texto !== null && !!lugarDe(a.caminho)
const pastaDe = (caminho: string) => caminho.split('/')[1]
const em = (pasta: string, ...resto: string[]) => path.join(PASTA, pasta, ...resto)

export async function listar(armazem: Armazem): Promise<TextoSalvo[]> {
  const { arquivos } = await armazem.listar(PASTA)
  return arquivos.filter(ehRegistro).map(({ caminho, versao, texto }) => ({ caminho, versao, texto }))
}

const topoDe = (texto: string) => texto.match(TOPO)?.[1] ?? ''
const bannerDe = (texto: string) => topoDe(texto).match(/^banner:[ \t]*(["']?)(.+?)\1[ \t]*(?:#.*)?$/m)?.[2]

/* as fotos do texto e o banner, como caminhos completos */
function fotosDe(texto: string, pasta: string) {
  const banner = bannerDe(texto)
  return [...citadas(texto, em(pasta)), ...(banner && !/^(https?:|\/)/i.test(banner) ? [{ src: banner, caminhos: [em(pasta, banner)] }] : [])]
}

/* fotos que os textos que saem usavam e nenhum dos que ficam na pasta usa, com as versões que o build gera no computador */
function semUso(naPasta: Arquivo[], saem: string[], entra: string | undefined, pasta: string): string[] {
  const fotos = (textos: string[]) => new Set(textos.flatMap((t) => fotosDe(t, pasta)).flatMap((f) => f.caminhos))
  const textos = naPasta.filter((a): a is Texto => a.texto !== null)
  const velhas = fotos(textos.filter((a) => saem.includes(a.caminho)).map((a) => a.texto))
  const usadas = fotos([...textos.filter((a) => !saem.includes(a.caminho)).map((a) => a.texto), ...(entra === undefined ? [] : [entra])])
  const sobras = [...velhas].filter((c) => !usadas.has(c) && c.startsWith(`${em(pasta)}/`))
  const geradas = sobras.flatMap((c) => ['.dither.png', '.previa.webp'].map((fim) => c.replace(/\.[^.]+$/, fim)))
  return naPasta.filter((a) => a.texto === null && (sobras.includes(a.caminho) || geradas.includes(a.caminho))).map((a) => a.caminho)
}

/* `linha` entra depois do início, se houver, ou do título */
function comLinha(texto: string, linha: string): string {
  const topo = topoDe(texto)
  const depois = /^inicio:.*\n/m.test(topo) ? /^inicio:.*\n/m : /^titulo:.*\n/m
  return `---\n${topo.replace(depois, (l) => `${l}${linha}\n`)}---\n${texto.replace(TOPO, '')}`
}

/* a data da primeira publicação, a não ser que já haja uma escrita */
function comData(texto: string, hoje: string): string {
  const topo = topoDe(texto)
  const data = topo.match(/^data:[ \t]*(["']?)(.*?)\1[ \t]*(?:#.*)?$/m)?.[2]
  if (data) {
    if (!dataValida(data)) throw new Falha(422, `A data "${data}" não existe. Use o formato 2026-12-31.`)
    return texto
  }
  return comLinha(`---\n${topo.replace(/^data:.*\n/m, '')}---\n${texto.replace(TOPO, '')}`, `data: ${hoje}`)
}

function destinoDe(arquivos: Arquivo[], pedido: Pedido, atual: string | undefined): string {
  const outras = [...new Set(arquivos.map((a) => pastaDe(a.caminho)))].filter((p) => p !== atual)
  const numeroDe = (p: string) => p.match(/^_?(\d{3})-/)?.[1]
  if (atual && (!atual.startsWith('_') || JA_FOI.test(atual))) {
    const nome = atual.replace(/^_/, '')
    if (pedido.acao === 'tirar') return `_${nome}`
    if (pedido.acao === 'rascunho') return atual
    if (atual.startsWith('_') && outras.some((p) => numeroDe(p) === numeroDe(nome))) throw new Falha(409, `O número ${numeroDe(nome)} já é de outro registro.`)
    return nome
  }
  const { endereco } = pedido
  if (!endereco || !enderecoValido(endereco)) throw new Falha(400, 'O endereço só pode ter letras sem acento, números e hífens, e não pode começar com três números e um hífen.')
  if (pedido.acao === 'publicar') {
    const maior = Math.max(0, ...outras.map((p) => Number(numeroDe(p) ?? 0)))
    return `${String(maior + 1).padStart(3, '0')}-${endereco}`
  }
  for (let i = 1; ; i++) {
    const nome = `_${endereco}${i > 1 ? `-${i}` : ''}`
    if (!outras.includes(nome)) return nome
  }
}

function montar(arquivos: Arquivo[], pedido: Pedido): { mudanca?: Mudanca; resposta: Resposta } {
  const { acao, original } = pedido
  const registros = arquivos.filter(ehRegistro)
  const aberto = original && achar(registros, original, 'registro')
  const atual = aberto && pastaDe(aberto.caminho)
  const noSite = !!atual && !atual.startsWith('_')

  const publicado = noSite ? registros.find((a) => a.caminho === em(atual, 'index.md')) : undefined
  if (noSite && aberto !== publicado) {
    if (publicado?.versao !== pedido.noAr) throw new Falha(409, 'A versão que está no site mudou em outro lugar depois que você abriu. Copie o texto e recarregue a página.')
  } else if (noSite && registros.some((a) => a.caminho === em(atual, '_index.md'))) {
    throw new Falha(409, 'Este registro já tem uma alteração em rascunho, feita em outro lugar. Copie o texto e recarregue a página.')
  }
  if (acao === 'tirar' && !publicado) throw new Falha(409, 'Este registro não está no site.')

  const destino = destinoDe(arquivos, pedido, atual)
  const caminho = em(destino, acao === 'rascunho' && noSite ? '_index.md' : 'index.md')
  const inicio = inicioDe(pedido.texto)
  if (acao === 'publicar' && inicio && !dataValida(inicio.replace(/^(["'])(.*)\1$/, '$2').replace(/\s+#.*$/, ''))) throw new Falha(422, `O início "${inicio}" não existe. Use o formato 2026-12-31.`)
  const comInicio = aberto || inicio ? pedido.texto : comLinha(pedido.texto, `inicio: ${(pedido.desde ?? pedido.agora).data}`)
  const texto = acao === 'publicar' ? comData(comInicio, pedido.agora.data) : comInicio

  /* as fotos são conferidas na pasta de agora, que muda de nome só no fim */
  const pasta = atual ?? destino
  const existentes = new Set(arquivos.map((a) => a.caminho))
  const novas = pedido.fotos.map((f) => ({ ...f, dentro: `${f.pasta}/${f.nome}` }))
  for (const f of novas) existentes.add(em(pasta, f.dentro))
  /* imagem dentro de código é exemplo */
  const semCodigo = texto.replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '')
  for (const { src, caminhos } of fotosDe(semCodigo, pasta)) {
    if (!caminhos.some((c) => existentes.has(c))) throw new Falha(422, `A foto "${src}" não está mais aqui. Tire do texto ou adicione de novo.`)
  }

  const conteudo = Buffer.from(texto, 'utf8')
  const salvo = { caminho, versao: versaoDe(conteudo), texto }

  const naPasta = atual ? arquivos.filter((a) => a.caminho.startsWith(`${em(atual)}/`)) : []
  /* o publicado só sai do lugar quando se pede: salvar rascunho não mexe nele */
  const trocados = [aberto, acao === 'rascunho' ? undefined : publicado].flatMap((a) => (a && !(acao === 'rascunho' && a === publicado) ? [a.caminho] : []))
  const sairam = [...new Set(trocados)].filter((c) => c !== caminho)
  const sobras = semUso(naPasta, trocados, texto, pasta)
  const mover =
    atual && atual !== destino
      ? naPasta.filter((a) => !trocados.includes(a.caminho) && !sobras.includes(a.caminho)).map((a) => ({ de: a.caminho, para: a.caminho.replace(em(atual), em(destino)) }))
      : []
  const resposta = { salvo, sairam }
  if (aberto?.caminho === caminho && aberto.versao === salvo.versao && !novas.length && !sairam.length) return { resposta }

  const feito = { rascunho: 'rascunho', tirar: 'tira do site', publicar: publicado ? 'edita' : 'publica' }[acao]
  return {
    resposta,
    mudanca: {
      mensagem: `registro: ${feito} ${destino.replace(/^_/, '')}`,
      gravar: [{ caminho, base64: conteudo.toString('base64') }, ...novas.map((f) => ({ caminho: em(destino, f.dentro), base64: f.base64 }))],
      mover,
      apagar: [...sairam, ...sobras]
    }
  }
}

export async function salvar(armazem: Armazem, corpo: unknown): Promise<Resposta> {
  const pedido = lerPedido(corpo, 'registro', MAX_TEXTO)
  if (!/^titulo:[ \t]*\S/m.test(topoDe(pedido.texto))) throw new Falha(400, 'Falta o título.')
  if (pedido.acao === 'publicar' && !corpoDe(pedido.texto)) throw new Falha(400, 'O registro está vazio.')
  return tentar(armazem, PASTA, (arquivos) => montar(arquivos, pedido))
}

/* descartar uma alteração deixa o publicado como está; apagar o registro leva a pasta inteira */
export async function apagar(armazem: Armazem, original: Original): Promise<{ sairam: string[] }> {
  return tentar(armazem, PASTA, (arquivos) => {
    const aberto = achar(arquivos.filter(ehRegistro), original, 'registro')
    const pasta = pastaDe(aberto.caminho)
    const naPasta = arquivos.filter((a) => a.caminho.startsWith(`${em(pasta)}/`))
    const soAlteracao = path.basename(aberto.caminho) === '_index.md'
    const apagar = soAlteracao ? [aberto.caminho, ...semUso(naPasta, [aberto.caminho], undefined, pasta)] : naPasta.map((a) => a.caminho)
    const mensagem = `registro: ${soAlteracao ? 'descarta o rascunho de' : 'apaga'} ${pasta}`
    return { mudanca: { mensagem, gravar: [], apagar }, resposta: { sairam: naPasta.filter(ehRegistro).map((a) => a.caminho).filter((c) => apagar.includes(c)) } }
  })
}
