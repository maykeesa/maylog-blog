import { onBeforeUnmount, onMounted } from 'vue'

/*
  Prepara o texto de um post ou bilhete para o papel. O que some e o que muda de aparência está em styles/print.css;
  aqui fica o que o CSS não resolve: fotos que ainda não carregaram e blocos "detalhes" fechados.
*/
const ESPERA = 5000

export function useImpressao(texto: () => Element | null) {
  const noTexto = <T extends Element>(seletor: string) => [...(texto()?.querySelectorAll<T>(seletor) ?? [])]

  /* as fotos só carregam perto de aparecer na tela; para imprimir, precisam vir todas */
  const pedirFotos = () =>
    noTexto<HTMLImageElement>('img').map((img) => {
      img.loading = 'eager'
      return img.decode().catch(() => {})
    })

  let abertos: HTMLDetailsElement[] = []

  /* vale também para o Ctrl+P e para o "imprimir" do navegador */
  function antes() {
    pedirFotos()
    const fechados = noTexto<HTMLDetailsElement>('details:not([open])')
    fechados.forEach((d) => (d.open = true))
    abertos.push(...fechados)
  }
  function depois() {
    abertos.forEach((d) => (d.open = false))
    abertos = []
  }
  onMounted(() => {
    window.addEventListener('beforeprint', antes)
    window.addEventListener('afterprint', depois)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('beforeprint', antes)
    window.removeEventListener('afterprint', depois)
  })

  /* com a internet ruim, imprime com as fotos que chegaram */
  async function imprimir() {
    await Promise.race([Promise.all(pedirFotos()), new Promise((r) => setTimeout(r, ESPERA))])
    window.print()
  }
  return { imprimir }
}
