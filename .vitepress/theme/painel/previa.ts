import MarkdownIt from 'markdown-it'
import type { MarkdownRenderer } from 'vitepress'
import { IMAGEM } from '../../../api/_painel/regras'
import { figures } from '../../markdown/figures'
import type { Bilhete } from '../data/bilhetes.data'
import { plain } from '../data/plainText'
import { galerias, semImagens, separarAutor, withBreaks } from '../lib/bilheteTexto'
import { safeDecode } from '../lib/safeDecode'
import { enderecoDaFoto } from './api'
import { conferir } from './formulario'
import { fotosNovas } from './fotos'

/* O bilhete como vai aparecer no site, montado no navegador com as mesmas regras de texto do build. */

const md = new MarkdownIt({ linkify: true })
figures(md as unknown as MarkdownRenderer)

/* imagens/praia.jpg, a partir da pasta do bilhete → bilhetes/2026/imagens/praia.jpg */
function caminhoDaFoto(pasta: string, src: string): string {
  const partes = pasta.split('/')
  for (const p of safeDecode(src).split('/')) {
    if (p === '..') partes.pop()
    else if (p !== '.') partes.push(p)
  }
  return partes.join('/')
}

function comFotos(corpo: string, pasta: string): string {
  return corpo
    .replace(IMAGEM, (tudo: string, alt: string, src: string) => {
      if (/^https?:/i.test(src)) return `\n\n${tudo}\n\n`
      const nova = fotosNovas.get(src.replace(/^(\.\/)?imagens\//, ''))
      return `\n\n![${alt}](${nova?.url ?? enderecoDaFoto(caminhoDaFoto(pasta, src))})\n\n`
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function montarPrevia(arquivo: string, caminho: string | undefined, quando: { id: string; data: string; hora: string }): { bilhete: Bilhete; avisos: string[] } {
  const { corpo, midias, avisos } = conferir(arquivo)
  const pasta = caminho ? caminho.split('/').slice(0, -1).join('/') : `bilhetes/${quando.data.slice(0, 4)}`
  const texto = semImagens(corpo)
  const { corpo: semAutor, autor } = separarAutor(texto)
  return {
    avisos,
    bilhete: {
      ...quando,
      html: galerias(md.render(withBreaks(comFotos(corpo, pasta)))),
      texto: plain(semAutor),
      letras: [...plain(texto)].length,
      autor: autor && plain(autor),
      midias,
      fotos: [...corpo.matchAll(IMAGEM)].length,
      resumo: '',
      citacao: false
    }
  }
}
