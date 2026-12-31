import { responder, site } from '../_painel/rotas.js'
import { armazemDaSessao } from '../_painel/sessao.js'

/* Os textos do site.yml: GET abre e POST salva. Só para quem entrou. */
const tratar = (request: Request) => responder(async () => site(request, armazemDaSessao(request)))

export function GET(request: Request) {
  return tratar(request)
}
export function POST(request: Request) {
  return tratar(request)
}
