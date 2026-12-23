import { createMarkdownRenderer, type SiteConfig } from 'vitepress'
import { readBilhetes, withBreaks } from '../../leitura/readBilhetes'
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
}

declare const data: Bilhete[]
export { data }

export default {
  watch: ['../../../conteudo/bilhetes/**/*.md'],
  async load(files: string[]): Promise<Bilhete[]> {
    const config = (globalThis as unknown as { VITEPRESS_CONFIG: SiteConfig }).VITEPRESS_CONFIG
    const md = await createMarkdownRenderer(config.srcDir, config.markdown, config.site.base, config.logger)
    return readBilhetes(files).map(({ id, data, hora, texto, midias }) => {
      const assinatura = texto.match(/\n[>\s]*—\s*([^\n]+)$/)
      return {
        id,
        data,
        hora,
        html: md.render(withBreaks(texto), { relativePath: 'bilhetes.md' }),
        texto: plain(assinatura ? texto.slice(0, assinatura.index) : texto),
        autor: assinatura ? plain(assinatura[1]) : undefined,
        midias
      }
    })
  }
}
