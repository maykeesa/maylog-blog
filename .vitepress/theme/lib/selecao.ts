import { arrumarQuebras } from '../data/plainText'

const MINIMO = 15
const MAXIMO = 280

/* o trecho que o leitor selecionou, se a seleção começou dentro de `area`; vira a citação da imagem para stories */
export function trechoSelecionado(area: Element | null): string | undefined {
  const sel = window.getSelection()
  const texto = arrumarQuebras(sel?.toString() ?? '')
  if (texto.length < MINIMO || !area?.contains(sel?.anchorNode ?? null)) return undefined
  return texto.length > MAXIMO ? texto.slice(0, MAXIMO - 3) + '…' : texto
}
