import MarkdownIt from 'markdown-it'
import footnote from 'markdown-it-footnote'
import type { MarkdownRenderer } from 'vitepress'
import { codeTitle } from '../../markdown/codeTitle'
import { figures } from '../../markdown/figures'
import { plain } from '../data/plainText'
import { comecouAntes, comPontos } from '../lib/datas'
import { emOutraAba } from './emOutraAba'
import { mostrarFoto } from './mostrarFoto'
import { listaDeTags, type RegistroForm } from './registro'

/*
  O registro como vai aparecer no site, montado no navegador. As regras de texto são as do build, com duas
  diferenças: o código sai sem cores, e o banner aparece como foto, porque o pontilhado só é feito na publicação.
*/

const TITULOS: Record<string, string> = { tip: 'dica', info: 'info', warning: 'atenção', danger: 'perigo', details: 'detalhes' }
const ABRE = /^(:{3,})\s*(tip|info|warning|danger|details)\b\s*(.*)$/

/* ::: tip título … ::: */
function caixas(md: MarkdownIt) {
  md.block.ruler.before(
    'fence',
    'caixa',
    (state, inicio, fim, soConferir) => {
      const linha = (n: number) => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]).trim()
      const m = linha(inicio).match(ABRE)
      if (!m || state.sCount[inicio] - state.blkIndent >= 4) return false
      if (soConferir) return true
      const [, marca, tipo, titulo] = m
      let n = inicio + 1
      for (let abertas = 1; n < fim; n++) {
        if (ABRE.test(linha(n)) && linha(n).startsWith(marca)) abertas++
        else if (/^:{3,}$/.test(linha(n)) && linha(n).length >= marca.length && --abertas === 0) break
      }
      const nome = md.renderInline(titulo.trim() || TITULOS[tipo])
      const html = (conteudo: string) => {
        state.push('html_block', '', 0).content = conteudo
      }
      html(tipo === 'details' ? `<details class="details custom-block"><summary>${nome}</summary>\n` : `<div class="${tipo} custom-block"><p class="custom-block-title">${nome}</p>\n`)
      const ultima = state.lineMax
      state.lineMax = n
      state.md.block.tokenize(state, inicio + 1, n)
      state.lineMax = ultima
      html(tipo === 'details' ? '</details>\n' : '</div>\n')
      state.line = Math.min(n + 1, fim)
      return true
    },
    { alt: ['paragraph', 'blockquote', 'list'] }
  )
}

const md = new MarkdownIt({ html: true, linkify: true })
md.use(footnote as unknown as (m: MarkdownIt) => void)
caixas(md)
md.renderer.rules.fence = (tokens, i) => {
  const { info, content } = tokens[i]
  const lang = info.trim().split(/[\s{:]/)[0]
  const numeros = content.trimEnd().split('\n').map((_, n) => `<span class="line-number">${n + 1}</span><br>`).join('')
  return `<div class="language-${md.utils.escapeHtml(lang)} line-numbers-mode"><span class="lang">${md.utils.escapeHtml(lang)}</span><pre><code>${md.utils.escapeHtml(content)}</code></pre><div class="line-numbers-wrapper" aria-hidden="true">${numeros}</div></div>\n`
}
codeTitle(md as unknown as MarkdownRenderer)
figures(md as unknown as MarkdownRenderer)
const imagemPadrao = md.renderer.rules.image!
md.renderer.rules.image = (tokens, i, opcoes, env: { pasta?: string }, self) => {
  const src = tokens[i].attrGet('src') ?? ''
  if (!/^([a-z]+:|\/)/i.test(src)) tokens[i].attrSet('src', mostrarFoto(env.pasta ?? '', src))
  return imagemPadrao(tokens, i, opcoes, env, self)
}

export interface PreviaRegistro {
  numero: string
  data: string
  inicio?: string // só quando foi antes do dia da publicação
  tema: string
  minutos: number
  titulo: string
  subtitulo: string
  tags: string[]
  serie: string
  banner?: { url: string; posicao: string }
  html: string
}

const FOCO: Record<string, string> = { topo: '0%', esquerda: '0%', centro: '50%', base: '100%', direita: '100%' }
const posicaoDe = (foco: string) => {
  const p = FOCO[foco.toLowerCase()] ?? (/^\d+(\.\d+)?%?$/.test(foco) ? `${parseFloat(foco)}%` : '50%')
  return `${p} ${p}`
}

/* `caminho` é o do arquivo salvo, para achar as fotos da pasta dele */
export function montarPreviaRegistro(form: RegistroForm, caminho: string | undefined, hoje: string): PreviaRegistro {
  const data = form.data || hoje
  const pasta = caminho?.split('/').slice(0, -1).join('/') ?? ''
  return {
    numero: caminho?.match(/\/_?(\d{3})-/)?.[1] ?? '···',
    data: comPontos(data),
    inicio: comecouAntes(form.inicio, data) ? comPontos(form.inicio) : undefined,
    tema: form.tema || 'notas',
    minutos: Math.max(1, Math.round(plain(form.corpo).split(' ').length / 200)),
    titulo: form.titulo || 'sem título',
    subtitulo: form.subtitulo,
    tags: listaDeTags(form.tags),
    serie: form.serie,
    banner: form.banner ? { url: mostrarFoto(pasta, form.banner), posicao: posicaoDe(form.foco) } : undefined,
    html: emOutraAba(md.render(form.corpo, { pasta }))
  }
}
