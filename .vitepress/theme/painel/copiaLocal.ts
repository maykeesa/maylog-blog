/*
  Cópia do que está sendo escrito, guardada neste aparelho a cada pausa: se a aba fechar ou a internet
  cair, o texto volta. É só uma segurança; o rascunho de verdade é o que se salva no GitHub.
*/

import type { Momento } from '../../../api/_painel/comum'

export interface Copia {
  arquivo: string // o texto como seria salvo
  versao?: string // a versão do bilhete que estava sendo editada
  desde?: Momento // quando a escrita começou
}

const PREFIXO = 'maylog-painel:'
export const NOVO = { bilhetes: 'novo', arquivos: 'novo-registro' }

export function lerCopia(id: string): Copia | undefined {
  try {
    const c = JSON.parse(localStorage.getItem(PREFIXO + id) ?? 'null') as Copia | null
    return typeof c?.arquivo === 'string' ? c : undefined
  } catch {
    return undefined
  }
}

export function guardarCopia(id: string, copia: Copia) {
  try {
    localStorage.setItem(PREFIXO + id, JSON.stringify(copia))
  } catch {
    /* sem espaço ou sem permissão: segue sem a cópia */
  }
}

export function apagarCopia(id: string) {
  try {
    localStorage.removeItem(PREFIXO + id)
  } catch {}
}
