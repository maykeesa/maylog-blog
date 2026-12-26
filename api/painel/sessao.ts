import { conferirOrigem, json, responder } from '../_painel/rotas.js'
import { conferirSessao, esquecer } from '../_painel/sessao.js'

/*
  Sessão do painel.
    GET    → {"dentro": true} para quem entrou (e renova o acesso, se estiver perto de vencer)
    DELETE → sai
*/
export function GET(request: Request) {
  return responder(async () => {
    const { ok, cookie } = await conferirSessao(request)
    return json({ dentro: ok }, 200, cookie ? { 'Set-Cookie': cookie } : {})
  })
}

export function DELETE(request: Request) {
  return responder(async () => {
    conferirOrigem(request)
    return json({ dentro: false }, 200, { 'Set-Cookie': esquecer() })
  })
}
