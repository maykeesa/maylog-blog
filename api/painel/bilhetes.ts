import { bilhetes, responder } from '../_painel/rotas.js'
import { armazemDaSessao } from '../_painel/sessao.js'

/* Bilhetes do painel: GET lista, POST salva e DELETE apaga. Só para quem entrou. */
const tratar = (request: Request) => responder(async () => bilhetes(request, armazemDaSessao(request)))

export function GET(request: Request) {
  return tratar(request)
}
export function POST(request: Request) {
  return tratar(request)
}
export function DELETE(request: Request) {
  return tratar(request)
}
