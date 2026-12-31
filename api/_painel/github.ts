import { type Armazem, type Arquivo, BaseAntiga, Falha } from './armazem.js'
import { DONO, RAMO, REPO } from './config.js'

/* Armazém no GitHub: cada gravação é um commit no maylog-content, feito em nome de quem entrou no painel. */

interface Entrada {
  path: string
  type: string
  oid: string
  object?: { text?: string | null; isTruncated?: boolean; entries?: Entrada[] } | null
}

/* a pasta dos textos, a dos anos e a das imagens */
const entradas = (dentro = '') => `entries { path type oid object { ... on Blob { text isTruncated } ${dentro} } }`
const LISTAR = `query ($dono: String!, $repo: String!, $ramo: String!, $pasta: String!) {
  repository(owner: $dono, name: $repo) {
    ref(qualifiedName: $ramo) { target { oid } }
    object(expression: $pasta) { ... on Tree { ${entradas(`... on Tree { ${entradas(`... on Tree { ${entradas()} }`)} }`)} } }
  }
}`

const LER = `query ($dono: String!, $repo: String!, $ramo: String!, $arquivo: String!) {
  repository(owner: $dono, name: $repo) {
    ref(qualifiedName: $ramo) { target { oid } }
    object(expression: $arquivo) { ... on Blob { oid text isTruncated } }
  }
}`

const GRAVAR = `mutation ($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }`

export function armazemGithub(token: string): Armazem {
  const cabecalhos = { Authorization: `Bearer ${token}`, 'User-Agent': 'painel-blog', 'X-GitHub-Api-Version': '2022-11-28' }

  async function graphql<T>(query: string, variables: object): Promise<T> {
    const r = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { ...cabecalhos, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(20000)
    })
    if (r.status === 401) throw new Falha(401, 'Sua entrada venceu. Entre de novo.')
    if (!r.ok) throw new Falha(502, `O GitHub respondeu com erro ${r.status}. Tente de novo em instantes.`)
    const { data, errors } = (await r.json()) as { data?: T; errors?: { type?: string; message: string }[] }
    if (errors?.length) {
      const [erro] = errors
      if (erro.type === 'STALE_DATA' || /expected branch to point to/i.test(erro.message)) throw new BaseAntiga(erro.message)
      if (erro.type === 'FORBIDDEN' || erro.type === 'NOT_FOUND') {
        throw new Falha(403, `O painel não tem acesso ao ${REPO}. Confira a instalação e as permissões do aplicativo no GitHub.`)
      }
      throw new Falha(502, `O GitHub recusou: ${erro.message}`)
    }
    if (!data) throw new Falha(502, 'O GitHub não devolveu nada. Tente de novo.')
    return data
  }

  async function imagem(caminho: string): Promise<Uint8Array | undefined> {
    const url = `https://api.github.com/repos/${DONO}/${REPO}/contents/${caminho.split('/').map(encodeURIComponent).join('/')}?ref=${RAMO}`
    const r = await fetch(url, { headers: { ...cabecalhos, Accept: 'application/vnd.github.raw+json' }, signal: AbortSignal.timeout(20000) })
    if (r.status === 404) return undefined
    if (!r.ok) throw new Falha(r.status === 401 ? 401 : 502, `O GitHub respondeu com erro ${r.status}.`)
    return new Uint8Array(await r.arrayBuffer())
  }

  return {
    async listar(pasta) {
      const { repository } = await graphql<{
        repository: { ref: { target: { oid: string } } | null; object: { entries?: Entrada[] } | null } | null
      }>(LISTAR, { dono: DONO, repo: REPO, ramo: `refs/heads/${RAMO}`, pasta: `${RAMO}:${pasta}` })
      const base = repository?.ref?.target.oid
      if (!base) throw new Falha(403, `O painel não achou o ${REPO}. Confira a instalação do aplicativo no GitHub.`)
      const abrir = (entradas: Entrada[] = []): Arquivo[] =>
        entradas.flatMap((e) => {
          if (e.type === 'tree') return abrir(e.object?.entries)
          const texto = e.path.endsWith('.md') ? e.object?.text : null
          if (e.path.endsWith('.md') && (texto == null || e.object?.isTruncated)) return []
          return [{ caminho: e.path, versao: e.oid, texto: texto ?? null }]
        })
      return { base, arquivos: abrir(repository.object?.entries) }
    },

    async texto(caminho) {
      const { repository } = await graphql<{
        repository: { ref: { target: { oid: string } } | null; object: { oid?: string; text?: string | null; isTruncated?: boolean } | null } | null
      }>(LER, { dono: DONO, repo: REPO, ramo: `refs/heads/${RAMO}`, arquivo: `${RAMO}:${caminho}` })
      const base = repository?.ref?.target.oid
      if (!base) throw new Falha(403, `O painel não achou o ${REPO}. Confira a instalação do aplicativo no GitHub.`)
      const { oid, text, isTruncated } = repository.object ?? {}
      return oid && text != null && !isTruncated ? { base, versao: oid, texto: text } : undefined
    },

    imagem,

    async gravar({ mensagem, gravar, mover = [], apagar }, base) {
      /* o GitHub não move arquivos em um commit: grava no lugar novo e apaga do antigo */
      const movidos = await Promise.all(
        mover.map(async ({ de, para }) => {
          const bytes = await imagem(de)
          if (!bytes) throw new BaseAntiga(`${de} não está mais lá`)
          return { path: para, contents: Buffer.from(bytes).toString('base64') }
        })
      )
      await graphql(GRAVAR, {
        input: {
          branch: { repositoryNameWithOwner: `${DONO}/${REPO}`, branchName: RAMO },
          message: { headline: mensagem },
          expectedHeadOid: base,
          fileChanges: {
            additions: [...gravar.map((g) => ({ path: g.caminho, contents: g.base64 })), ...movidos],
            deletions: [...apagar, ...mover.map((m) => m.de)].map((path) => ({ path }))
          }
        }
      })
    }
  }
}
