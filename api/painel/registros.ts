import { registros, responder } from '../_painel/rotas.js'
import { armazemDaSessao } from '../_painel/sessao.js'

/* Registros do painel (a pasta posts/): GET lista, POST salva e DELETE apaga. Só para quem entrou. */
const tratar = (request: Request) => responder(async () => registros(request, armazemDaSessao(request)))

export function GET(request: Request) {
  return tratar(request)
}
export function POST(request: Request) {
  return tratar(request)
}
export function DELETE(request: Request) {
  return tratar(request)
}
