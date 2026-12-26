import { lerNome } from '../../../api/_painel/regras'
import type { TextoSalvo } from './api'

/* Os textos como a tela os vê: a versão do site e a alteração em rascunho são o mesmo bilhete ou registro. */

export interface Item {
  chave: string // o caminho sem o _ de rascunho; nos registros, a pasta
  publicado?: TextoSalvo
  rascunho?: TextoSalvo
}

export const ehDePosts = (caminho: string) => caminho.startsWith('posts/')

function lugar(caminho: string): { chave: string; lado: 'publicado' | 'rascunho' } {
  const partes = caminho.split('/')
  const lado = (sim: boolean) => (sim ? 'rascunho' : 'publicado')
  if (ehDePosts(caminho)) {
    const [, pasta, arquivo = ''] = partes
    return { chave: `posts/${pasta.replace(/^_/, '')}`, lado: lado(pasta.startsWith('_') || arquivo.startsWith('_')) }
  }
  const nome = partes.pop() ?? ''
  return { chave: [...partes, nome.replace(/^_/, '')].join('/'), lado: lado(nome.startsWith('_')) }
}

export const chaveDe = (caminho: string) => lugar(caminho).chave

export function juntar(arquivos: TextoSalvo[]): Item[] {
  const pares = new Map<string, Item>()
  for (const a of arquivos) {
    const { chave, lado } = lugar(a.caminho)
    pares.set(chave, { ...pares.get(chave), chave, [lado]: a })
  }
  return [...pares.values()]
}

/* data e hora no nome de um bilhete */
export const nomeDe = (caminho: string) => lerNome(caminho.split('/').pop() ?? '')

export function agora(): { data: string; hora: string } {
  const d = new Date()
  const n = (v: number) => String(v).padStart(2, '0')
  return { data: `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`, hora: `${n(d.getHours())}:${n(d.getMinutes())}` }
}
