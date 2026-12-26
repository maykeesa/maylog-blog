import { imagem, responder } from '../_painel/rotas.js'
import { armazemDaSessao } from '../_painel/sessao.js'

/* Foto de um bilhete ou registro, para a prévia do painel: GET ?caminho=bilhetes/2026/imagens/praia.jpg */
export function GET(request: Request) {
  return responder(async () => imagem(request, armazemDaSessao(request)))
}
