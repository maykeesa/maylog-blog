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
  autor?: string // de uma citação que termina com "— autor"
  midias: Midia[]
  foto?: string // a primeira imagem, também para os stories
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
          autor: assinatura ? plain(assinatura[1]) : undefined,
          midias: b.midias,
          foto: b.imagens[0]?.url
        }
      })
    )
  }
}
