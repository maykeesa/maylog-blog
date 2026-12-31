import { posix as path } from 'node:path'
import { type Armazem, type Arquivo, Falha, type Mudanca } from './armazem.js'
import { achar, citadas, corpoDe, lerPedido, type Momento, type Original, type Pedido, type Resposta, tentar, type Texto, type TextoSalvo, versaoDe } from './comum.js'
import { IMAGEM, inicioDe, jaPublicado, lerNome, marcarDatas } from './regras.js'

/*
  O que o painel faz com os bilhetes. O texto chega pronto, com o topo das mídias; aqui se decide o nome
  do arquivo, a pasta do ano e o que fazer com as fotos.
    - Rascunho tem _ no começo do nome e fica fora do site.
    - Salvar rascunho de um publicado não mexe no site: a alteração fica em um segundo arquivo, com o mesmo nome e
      o _ na frente, até ser publicada (entra no lugar do outro) ou descartada.
    - Ao publicar pela primeira vez, o bilhete recebe a data e a hora de agora. Depois disso o nome, que é o link dele,
      não muda mais: nem ao editar, nem ao sair do site e voltar.
    - O topo guarda quando o texto começou e quando foi ao site pela primeira vez. Nenhum dos dois aparece no site.
    - Foto que nenhum bilhete usa mais é apagada junto.
*/

const PASTA = 'bilhetes'
const MAX_TEXTO = 60_000

const ehBilhete = (a: Arquivo): a is Texto => a.texto !== null && !path.basename(a.caminho).startsWith('.')
const ehRascunho = (caminho: string) => path.basename(caminho).startsWith('_')

export async function listar(armazem: Armazem): Promise<TextoSalvo[]> {
  const { arquivos } = await armazem.listar(PASTA)
  return arquivos.filter(ehBilhete).map(({ caminho, versao, texto }) => ({ caminho, versao, texto }))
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

const escrito = (m?: Momento) => m && `${m.data} ${m.hora}`

/* o rascunho leva no nome a hora em que foi criado; de um publicado sem essa anotação, não dá mais para saber */
function comecoDe(texto: string, aberto: Texto | undefined, jaFoi: boolean, { desde, agora }: Pedido): string | undefined {
  const anotado = inicioDe(texto)
  if (anotado || jaFoi) return anotado
  return escrito(aberto ? lerNome(path.basename(aberto.caminho)) : (desde ?? agora))
}

/* o que está no site e o que está em rascunho, conferindo se é o mesmo que a tela mostrava */
function lerPar(arquivos: Arquivo[], { original, noAr }: Pedido) {
  if (!original) return {}
  const aberto = achar(arquivos.filter(ehBilhete), original, 'bilhete')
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
  let texto = marcarDatas(pedido.texto, {
    inicio: comecoDe(pedido.texto, aberto, jaFoi, pedido),
    publicado: jaFoi || acao === 'publicar' ? escrito(lerNome(path.basename(nome))) : undefined
  })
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

export async function salvar(armazem: Armazem, corpo: unknown): Promise<Resposta> {
  const pedido = lerPedido(corpo, 'bilhete', MAX_TEXTO)
  if (!corpoDe(pedido.texto)) throw new Falha(400, 'O bilhete está vazio.')
  return tentar(armazem, PASTA, (arquivos) => montar(arquivos, pedido))
}

/* apagar o publicado leva junto o rascunho da alteração; apagar o rascunho deixa o publicado como está */
export async function apagar(armazem: Armazem, original: Original): Promise<{ sairam: string[] }> {
  return tentar(armazem, PASTA, (arquivos) => {
    const antes = achar(arquivos.filter(ehBilhete), original, 'bilhete')
    const par = [antes.caminho, comMarca(antes.caminho)]
    const sairam = arquivos.map((a) => a.caminho).filter((c) => par.includes(c))
    const mensagem = `bilhete: apaga ${path.basename(antes.caminho, '.md')}`
    return { mudanca: { mensagem, gravar: [], apagar: [...sairam, ...semUso(arquivos, new Set(sairam))] }, resposta: { sairam } }
  })
}
