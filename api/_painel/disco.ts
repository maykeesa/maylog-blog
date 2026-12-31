import fs from 'node:fs'
import path from 'node:path'
import type { Armazem, Arquivo } from './armazem.js'
import { versaoDe } from './comum.js'

/* Armazém na pasta conteudo/ do computador, só para o npm run dev: salva o arquivo, sem commit. */
export function armazemDisco(raiz: string): Armazem {
  const abs = (caminho: string) => path.join(raiz, caminho)
  return {
    async listar(pasta) {
      if (!fs.existsSync(abs(pasta))) return { base: '', arquivos: [] }
      const arquivos = fs
        .readdirSync(abs(pasta), { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d): Arquivo => {
          const file = path.join(d.parentPath, d.name)
          const bytes = fs.readFileSync(file)
          return {
            caminho: path.relative(raiz, file).split(path.sep).join('/'),
            versao: versaoDe(bytes),
            texto: file.endsWith('.md') ? bytes.toString('utf8') : null
          }
        })
      return { base: '', arquivos }
    },
    async texto(caminho) {
      if (!fs.existsSync(abs(caminho))) return undefined
      const bytes = fs.readFileSync(abs(caminho))
      return { base: '', versao: versaoDe(bytes), texto: bytes.toString('utf8') }
    },
    async imagem(caminho) {
      return fs.existsSync(abs(caminho)) ? new Uint8Array(fs.readFileSync(abs(caminho))) : undefined
    },
    async gravar({ gravar, mover = [], apagar }) {
      for (const { caminho, base64 } of gravar) {
        fs.mkdirSync(path.dirname(abs(caminho)), { recursive: true })
        fs.writeFileSync(abs(caminho), Buffer.from(base64, 'base64'))
      }
      for (const { de, para } of mover) {
        fs.mkdirSync(path.dirname(abs(para)), { recursive: true })
        fs.renameSync(abs(de), abs(para))
      }
      for (const caminho of apagar) fs.rmSync(abs(caminho), { force: true })
      /* o git não guarda pasta vazia; aqui também não fica */
      for (const caminho of [...apagar, ...mover.map((m) => m.de)]) {
        for (let pasta = path.dirname(caminho); pasta.includes('/'); pasta = path.dirname(pasta)) {
          if (!fs.existsSync(abs(pasta))) continue
          if (fs.readdirSync(abs(pasta)).length) break
          fs.rmdirSync(abs(pasta))
        }
      }
    }
  }
}
