import yaml from 'js-yaml'
import { isRaw, text } from '../../leitura/readMidias'

/*
  Vai e volta entre o site.yml e os campos da tela. Só é reescrito o bloco que mudou: os outros, os comentários
  em volta deles e a parte técnica ficam como estão.
*/

export type ItemSite = { chave: number } & Record<string, string | number>
const LISTAS = ['agora', 'acompanhando', 'redes', 'ficha', 'colofao'] as const
export type Lista = (typeof LISTAS)[number]
export type SiteForm = Record<Lista, ItemSite[]> & { frase: string; email: string; imagem: string }

export const PERIODOS = ['7 dias', '4 semanas', '6 meses', 'sempre']

let ultima = 0
export const itemNovo = (campos: Record<string, string>): ItemSite => ({ ...campos, chave: ++ultima })

const abrir = (texto: string) => {
  const dados: unknown = yaml.load(texto, { schema: yaml.CORE_SCHEMA })
  if (!isRaw(dados)) throw new Error('o arquivo está vazio')
  return dados
}
const bloco = (v: unknown) => (isRaw(v) ? v : {})

/* lança erro se o arquivo estiver ilegível */
export function lerSite(texto: string): SiteForm {
  const dados = abrir(texto)
  const lista = (v: unknown) =>
    (Array.isArray(v) ? v : []).filter(isRaw).map((i) => itemNovo(Object.fromEntries(Object.entries(i).map(([k, valor]) => [k, text(valor)]))))
  return {
    agora: lista(bloco(dados.agora).itens),
    acompanhando: lista(dados.acompanhando),
    redes: lista(dados.redes),
    ficha: lista(dados.ficha),
    colofao: lista(dados.colofao),
    frase: text(bloco(dados.site).frase),
    email: text(bloco(dados.contato).email),
    imagem: text(bloco(dados.previa).imagem)
  }
}

const escrito = (valor: string) => yaml.dump(valor.trim().replace(/\s+/g, ' '), { lineWidth: -1, quotingType: '"' }).trim()

/* sem o https://, o link levaria para dentro do próprio site */
const comHttps = (url: string) => (!url.trim() || /^[a-z][a-z0-9+.-]*:/i.test(url.trim()) ? url : `https://${url.trim()}`)

const camposDe = (item: ItemSite) =>
  Object.entries(item).flatMap(([campo, valor]) => {
    if (campo === 'chave' || !String(valor).trim() || (campo === 'periodo' && !String(item.statsfm ?? '').trim())) return []
    return [[campo, campo === 'url' ? comHttps(String(valor)) : String(valor)] as const]
  })
/* um item em branco não vai para o arquivo */
const preenchidos = (itens: ItemSite[]) => itens.filter((i) => camposDe(i).some(([campo]) => campo !== 'periodo'))

const NOTAS: Record<string, string> = {
  valor: ' # aparece se o stats.fm não responder',
  statsfm: ' # mostra o artista mais ouvido; apague esta linha para voltar ao texto escrito à mão',
  periodo: ` # ${PERIODOS.join(' | ')}`
}

function linhas(itens: ItemSite[], recuo: string): string {
  return preenchidos(itens)
    .map((item) =>
      camposDe(item)
        .map(([campo, valor], i) => `${recuo}${i ? '  ' : '- '}${campo}: ${escrito(valor)}${item.statsfm ? (NOTAS[campo] ?? '') : ''}\n`)
        .join('')
    )
    .join('\n')
}

/* troca o bloco inteiro, do nome dele até a última linha recuada; o que vem depois, com os comentários, não muda */
function trocarBloco(texto: string, nome: string, novo: string): string {
  const todas = texto.split('\n')
  const inicio = todas.findIndex((l) => l.startsWith(`${nome}:`))
  if (inicio < 0) return `${texto.trimEnd()}\n\n\n${novo}`
  let fim = inicio + 1
  while (fim < todas.length && /^(\s|-|$)/.test(todas[fim])) fim++
  while (!todas[fim - 1].trim()) fim--
  return [...todas.slice(0, inicio), ...novo.trimEnd().split('\n'), ...todas.slice(fim)].join('\n')
}

/* troca um valor dentro de um bloco e mantém o comentário da linha */
function trocarValor(texto: string, nome: string, campo: string, valor: string): string {
  const linha = new RegExp(`^(${nome}:[^\\n]*\\n(?:[ \\t]+[^\\n]*\\n|\\n)*?[ \\t]+${campo}:)[ \\t]*(?:"(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\n]|'')*'|[^\\n]*?)([ \\t]+#[^\\n]*)?$`, 'm')
  if (linha.test(texto)) return texto.replace(linha, (_, antes: string, nota = '') => `${antes} ${escrito(valor)}${nota}`)
  const cabeca = new RegExp(`^${nome}:[^\\n]*$`, 'm')
  const nova = `  ${campo}: ${escrito(valor)}`
  return cabeca.test(texto) ? texto.replace(cabeca, () => `${nome}:\n${nova}`) : `${texto.trimEnd()}\n\n\n${nome}:\n${nova}\n`
}

export function escreverSite(form: SiteForm, original: string, hoje: string): string {
  const antes = lerSite(original)
  let texto = original
  for (const nome of LISTAS) {
    const recuo = nome === 'agora' ? '    ' : '  '
    const itens = linhas(form[nome], recuo)
    if (itens === linhas(antes[nome], recuo)) continue
    if (nome === 'agora') {
      const cabeca = `agora:\n  atualizado: "${hoje}" # aparece no canto da barra (dia.mês)\n`
      texto = trocarBloco(texto, nome, itens ? `${cabeca}  itens:\n${itens}` : `${cabeca}  itens: []\n`)
    } else texto = trocarBloco(texto, nome, itens ? `${nome}:\n${itens}` : `${nome}: []\n`)
  }
  if (form.frase.trim() !== antes.frase) texto = trocarValor(texto, 'site', 'frase', form.frase)
  if (form.email.trim() !== antes.email) texto = trocarValor(texto, 'contato', 'email', form.email)
  if (form.imagem !== antes.imagem) texto = trocarValor(texto, 'previa', 'imagem', form.imagem)
  return texto
}

/* o que ainda impede de publicar; vazio quando está tudo certo */
export function faltaNoSite(form: SiteForm): string {
  const vazio = (item: ItemSite, campo: string) => !String(item[campo] ?? '').trim()
  const NOMES: Record<Lista, string> = { agora: 'agora', acompanhando: 'acompanhando', redes: 'redes', ficha: 'ficha', colofao: 'como o site é feito' }
  for (const nome of LISTAS) {
    const links = nome === 'acompanhando' || nome === 'redes'
    for (const item of preenchidos(form[nome])) {
      const quem = String(item.rotulo || item.nome || item.valor || item.url || '')
      if (links) {
        if (vazio(item, 'nome')) return `Em ${nome}, falta o nome de “${quem}”.`
        if (vazio(item, 'url')) return `Em ${nome}, falta o link de “${quem}”.`
        const url = comHttps(String(item.url)).trim()
        if (!/^https?:\/\/[^\s/]+\.\S+$/i.test(url)) return `Em ${nome}, o link de “${quem}” não parece um endereço.`
      } else {
        if (vazio(item, 'rotulo')) return `Em ${NOMES[nome]}, falta o nome do item “${quem}”.`
        if ('statsfm' in item && vazio(item, 'statsfm')) return `Em ${NOMES[nome]}, falta o usuário do stats.fm em “${quem}”.`
        if (vazio(item, 'valor')) return `Em ${NOMES[nome]}, falta o texto de “${quem}”.`
      }
    }
  }
  return form.frase.trim() ? '' : 'Falta a frase do site.'
}
