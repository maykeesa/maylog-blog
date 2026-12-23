import { createMarkdownRenderer, type SiteConfig } from 'vitepress'
import { readBilhetes } from '../../leitura/readBilhetes'
import { semImagens } from '../../leitura/readImagens'
import { renderBilhete } from '../../saida/bilhetes'
import { plain } from './plainText'
import type { Midia } from '../lib/midias'

export interface Bilhete {
  id: string // 2026-12-23-2215, também a âncora na página
  data: string
  hora: string
  html: string
  texto: string // texto puro, para a imagem dos stories
  letras: number // tamanho do texto, sem contar imagens e legendas
  autor?: string // de uma citação que termina com "— autor"
  midias: Midia[]
  foto?: string // a primeira imagem, para os stories e a miniatura da home
  fotos: number
  resumo: string // o começo do texto, para a home
  citacao: boolean // o resumo é uma citação
}

/* num bilhete que abre com uma citação, o resumo é só dela; a home corta o que passar de três linhas */
function resumir(texto: string): { resumo: string; citacao: boolean } {
  const blocos = texto.split(/\n\s*\n/)
  const citacao = /^\s*>/.test(texto)
  const fim = blocos.findIndex((b) => !/^\s*>/.test(b))
  const linhas = (citacao && fim > 0 ? blocos.slice(0, fim) : blocos).join('\n').split('\n')
  const resumo = linhas.map(plain).filter(Boolean).join('\n')
  return { resumo: resumo.length > 400 ? resumo.slice(0, 400).replace(/\s+\S*$/, '') + '…' : resumo, citacao }
}

declare const data: Bilhete[]
export { data }

export default {
  watch: ['../../../conteudo/bilhetes/**/*.md', '../../../conteudo/bilhetes/**/*.{jpg,jpeg,png,webp,gif}'],
  async load(files: string[]): Promise<Bilhete[]> {
    const config = (globalThis as unknown as { VITEPRESS_CONFIG: SiteConfig }).VITEPRESS_CONFIG
    const md = await createMarkdownRenderer(config.srcDir, config.markdown, config.site.base, config.logger)
    const bilhetes = readBilhetes(files.filter((f) => f.endsWith('.md')))
    return Promise.all(
      bilhetes.map(async (b) => {
        const texto = semImagens(b.texto)
        const assinatura = texto.match(/(?:^|\n)[>\s]*—\s*([^\n]+)$/)
        return {
          id: b.id,
          data: b.data,
          hora: b.hora,
          html: await renderBilhete(md, b),
          texto: plain(assinatura ? texto.slice(0, assinatura.index) : texto),
          letras: [...plain(texto)].length,
          autor: assinatura ? plain(assinatura[1]) : undefined,
          midias: b.midias,
          foto: b.imagens[0]?.url,
          fotos: b.imagens.length,
          ...resumir(assinatura ? texto.slice(0, assinatura.index) : texto)
        }
      })
    )
  }
}
