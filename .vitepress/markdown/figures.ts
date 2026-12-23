import type { MarkdownRenderer } from 'vitepress'

/*
  Transforma a imagem sozinha num parágrafo em <figure>, e a linha em itálico logo
  embaixo (a legenda) em <figcaption>:

    ![descrição](./imagens/quadro.jpg)

    *“Título da obra” de Autor (ano)*

  vira <figure><img …><figcaption><em>…</em></figcaption></figure>. Sem a linha em
  itálico, a figura sai só com a imagem.
*/
type Token = ReturnType<MarkdownRenderer['parse']>[number]

function soImagem(inline: Token | undefined) {
  const filhos = (inline?.children ?? []).filter((t) => !(t.type === 'text' && !t.content.trim()))
  return inline?.type === 'inline' && filhos.length === 1 && filhos[0].type === 'image'
}

function soItalico(inline: Token | undefined) {
  const filhos = inline?.children ?? []
  return (
    inline?.type === 'inline' &&
    filhos.length >= 3 &&
    filhos[0].type === 'em_open' &&
    filhos[filhos.length - 1].type === 'em_close' &&
    /* um único itálico do começo ao fim, não dois trechos separados */
    filhos.filter((t) => t.type === 'em_open').length === 1
  )
}

export function figures(md: MarkdownRenderer) {
  md.core.ruler.push('maylog_figures', (state) => {
    const tokens = state.tokens
    for (let i = 0; i < tokens.length - 2; i++) {
      const abre = tokens[i]
      if (abre.type !== 'paragraph_open' || !soImagem(tokens[i + 1]) || tokens[i + 2].type !== 'paragraph_close') continue

      abre.tag = 'figure'
      tokens[i + 2].tag = 'figure'

      const legenda = tokens[i + 3]
      if (legenda?.type === 'paragraph_open' && soItalico(tokens[i + 4]) && tokens[i + 5]?.type === 'paragraph_close') {
        legenda.tag = 'figcaption'
        tokens[i + 5].tag = 'figcaption'
        /* a legenda entra na figura: o fechamento da figura vai para depois dela */
        const fecha = tokens.splice(i + 2, 1)[0]
        tokens.splice(i + 5, 0, fecha)
        i += 5
      } else {
        i += 2
      }
    }
  })
}
