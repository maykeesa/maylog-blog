import { IMAGEM } from '../../../api/_painel/regras'

/*
  Fotos escolhidas no painel, antes de subir. Cada uma é redesenhada no próprio aparelho com até 2000 px:
  fica leve e perde os dados escondidos do original, como o lugar onde foi tirada.
*/

const LADO = 2000
const MAX_GIF = 2_500_000
/* a Vercel aceita 4,5 MB por envio, e a foto cresce um terço ao virar texto */
const MAX_ENVIO = 4_000_000

export interface FotoNova {
  url: string
  base64: string
}

/* ficam na memória enquanto a página está aberta, mesmo saindo e voltando do bilhete */
export const fotosNovas = new Map<string, FotoNova>()

function paraBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result).split(',')[1])
    leitor.onerror = () => reject(leitor.error)
    leitor.readAsDataURL(blob)
  })
}

async function reduzir(arquivo: File): Promise<Blob> {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight))
    const tela = document.createElement('canvas')
    tela.width = Math.round(img.naturalWidth * k)
    tela.height = Math.round(img.naturalHeight * k)
    const ctx = tela.getContext('2d')!
    /* jpg não tem transparência: sem isto, o fundo sairia preto */
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, tela.width, tela.height)
    ctx.drawImage(img, 0, 0, tela.width, tela.height)
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.85))
    if (!blob) throw new Error('sem imagem')
    return blob
  } catch {
    throw new Error(`Este navegador não conseguiu abrir "${arquivo.name}". Use uma foto em jpg ou png.`)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/* prepara a foto e devolve o nome com que ela vai ficar */
export async function prepararFoto(arquivo: File): Promise<string> {
  const gif = arquivo.type === 'image/gif'
  if (gif && arquivo.size > MAX_GIF) throw new Error(`O gif "${arquivo.name}" passa de 2,5 MB. Use um menor.`)
  const blob = gif ? arquivo : await reduzir(arquivo)
  const base = arquivo.name.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
  const nome = `${base || 'foto'}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}.${gif ? 'gif' : 'jpg'}`
  fotosNovas.set(nome, { url: URL.createObjectURL(blob), base64: await paraBase64(blob) })
  return nome
}

export interface FotoParaEnviar {
  nome: string
  base64: string
  pasta: 'imagens' | 'banner'
}

/* só as novas que o texto ainda usa, e o banner, se for novo */
export function fotosUsadas(corpo: string, banner = ''): FotoParaEnviar[] {
  const nomes = [...new Set([...corpo.matchAll(IMAGEM)].map((m) => m[2].replace(/^(\.\/)?imagens\//, '')))]
  const novas = (lista: string[], pasta: FotoParaEnviar['pasta']) =>
    lista.flatMap((nome) => {
      const foto = fotosNovas.get(nome)
      return foto ? [{ nome, base64: foto.base64, pasta }] : []
    })
  const fotos = [...novas(nomes, 'imagens'), ...novas([banner.replace(/^banner\//, '')], 'banner')]
  if (fotos.reduce((soma, f) => soma + f.base64.length, 0) > MAX_ENVIO) {
    throw new Error('As fotos novas passam do limite de um envio. Tire algumas, salve e adicione as outras depois.')
  }
  return fotos
}

/* depois de salvas, as fotos vêm do servidor */
export function esquecerFotos(fotos: FotoParaEnviar[]) {
  for (const { nome } of fotos) {
    const foto = fotosNovas.get(nome)
    if (foto) URL.revokeObjectURL(foto.url)
    fotosNovas.delete(nome)
  }
}
