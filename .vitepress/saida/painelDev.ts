import type { IncomingMessage } from 'node:http'
import path from 'node:path'
import type { Plugin } from 'vite'
import { armazemDisco } from '../../api/_painel/disco'
import { bilhetes, imagem, json, registros, responder, site } from '../../api/_painel/rotas'

/*
  Painel (/admin) no npm run dev: sem entrada pelo GitHub, e salvando direto na pasta conteudo/ do computador.
  O commit e o push continuam por sua conta. No site publicado, quem atende são as funções de api/painel/.
*/

async function toRequest(req: IncomingMessage): Promise<Request> {
  const partes: Buffer[] = []
  for await (const parte of req) partes.push(parte as Buffer)
  const headers = new Headers()
  for (const [nome, valor] of Object.entries(req.headers)) if (valor) headers.set(nome, String(valor))
  const comCorpo = req.method !== 'GET' && req.method !== 'HEAD' && partes.length > 0
  return new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body: comCorpo ? Buffer.concat(partes) : undefined })
}

export function painelDev(): Plugin {
  return {
    name: 'maylog-painel-dev',
    apply: 'serve',
    configureServer(server) {
      const armazem = armazemDisco(path.join(server.config.root, 'conteudo'))
      const rotas: Record<string, (r: Request) => Promise<Response>> = {
        '/api/painel/sessao': async () => json({ dentro: true, local: true }),
        '/api/painel/bilhetes': (r) => bilhetes(r, armazem),
        '/api/painel/registros': (r) => registros(r, armazem),
        '/api/painel/site': (r) => site(r, armazem),
        '/api/painel/imagem': (r) => imagem(r, armazem)
      }
      server.middlewares.use(async (req, res, next) => {
        const rota = rotas[(req.url ?? '').split('?')[0]]
        if (!rota) return next()
        try {
          const pedido = await toRequest(req)
          const r = await responder(() => rota(pedido))
          res.statusCode = r.status
          r.headers.forEach((valor, nome) => res.setHeader(nome, valor))
          res.end(Buffer.from(await r.arrayBuffer()))
        } catch (e) {
          next(e)
        }
      })
    }
  }
}
