/*
  Onde os textos ficam guardados. O painel só conhece este contrato: hoje quem o cumpre é o GitHub
  (github.ts) e, no npm run dev, a pasta conteudo/ do computador (disco.ts). Para trocar por um banco
  no futuro, basta escrever outro armazém com estas funções.
  Os caminhos são a partir da raiz dos textos: bilhetes/2026/2026-12-23-1020.md
*/

export interface Arquivo {
  caminho: string
  versao: string // muda quando o conteúdo muda
  texto: string | null // null nas imagens
}

export interface Mudanca {
  mensagem: string
  gravar: { caminho: string; base64: string }[]
  mover?: { de: string; para: string }[] // fotos de um registro que muda de pasta
  apagar: string[]
}

export interface Armazem {
  /* tudo que há na pasta, e o ponto do histórico em que isso foi lido */
  listar(pasta: string): Promise<{ base: string; arquivos: Arquivo[] }>
  /* um arquivo de texto só, com o ponto do histórico em que foi lido */
  texto(caminho: string): Promise<{ base: string; versao: string; texto: string } | undefined>
  imagem(caminho: string): Promise<Uint8Array | undefined>
  /* tudo ou nada; se algo foi salvo depois da `base`, lança BaseAntiga e não grava */
  gravar(mudanca: Mudanca, base: string): Promise<void>
}

export class BaseAntiga extends Error {}

/* erro com uma mensagem que pode aparecer na tela */
export class Falha extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}
