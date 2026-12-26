import { safeDecode } from '../lib/safeDecode'
import { enderecoDaFoto } from './api'
import { fotosNovas } from './fotos'

/* onde buscar uma foto citada no texto: na memória, se ainda não foi salva, ou no servidor do painel */
export function mostrarFoto(pasta: string, src: string): string {
  const nova = fotosNovas.get(src.replace(/^(\.\/)?(imagens|banner)\//, ''))
  if (nova) return nova.url
  /* imagens/praia.jpg, a partir da pasta do texto → bilhetes/2026/imagens/praia.jpg */
  const partes = pasta.split('/')
  for (const p of safeDecode(src).split('/')) {
    if (p === '..') partes.pop()
    else if (p !== '.') partes.push(p)
  }
  return enderecoDaFoto(partes.join('/'))
}
