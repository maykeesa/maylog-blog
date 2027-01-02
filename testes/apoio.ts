import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { TestContext } from 'node:test'
import { type Armazem, BaseAntiga, Falha } from '../api/_painel/armazem'
import type { Acao, FotoEnviada, TextoSalvo } from '../api/_painel/comum'
import { armazemDisco } from '../api/_painel/disco'

/* Uma pasta conteudo/ de mentira para cada teste, apagada no fim. */
export function pastaNova(t: TestContext) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'maylog-conteudo-'))
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }))
  return {
    armazem: armazemDisco(raiz),
    arquivos: () =>
      fs
        .readdirSync(raiz, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => path.relative(raiz, path.join(d.parentPath, d.name)).split(path.sep).join('/'))
        .sort(),
    ler: (caminho: string) => fs.readFileSync(path.join(raiz, caminho), 'utf8'),
    escrever(caminho: string, texto: string) {
      fs.mkdirSync(path.dirname(path.join(raiz, caminho)), { recursive: true })
      fs.writeFileSync(path.join(raiz, caminho), texto)
    }
  }
}

export const DIA_1 = { data: '2026-12-31', hora: '23:50' }
export const DIA_2 = { data: '2027-01-02', hora: '10:00' }

interface Extra {
  agora?: { data: string; hora: string }
  noAr?: string
  fotos?: FotoEnviada[]
  endereco?: string
}
/* o pedido como a tela manda */
export const pedido = (acao: Acao, texto: string, original?: TextoSalvo, extra: Extra = {}) => ({
  acao,
  texto,
  original: original && { caminho: original.caminho, versao: original.versao },
  agora: DIA_1,
  fotos: [],
  ...extra
})

/* o começo de um jpg de verdade, que é o que o painel confere */
export const foto = (nome: string, pasta: FotoEnviada['pasta'] = 'imagens'): FotoEnviada => ({
  nome,
  pasta,
  base64: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0]).toString('base64')
})

export const falha = (status: number, mensagem?: RegExp) => (e: unknown) =>
  e instanceof Falha && e.status === status && (!mensagem || mensagem.test(e.message))

/* outra gravação entra no meio nas primeiras `vezes` */
export function comDisputa(armazem: Armazem, vezes: number) {
  const tentativas = { total: 0 }
  const disputado: Armazem = {
    ...armazem,
    async gravar(mudanca, base) {
      if (++tentativas.total <= vezes) throw new BaseAntiga()
      return armazem.gravar(mudanca, base)
    }
  }
  return { armazem: disputado, tentativas }
}
