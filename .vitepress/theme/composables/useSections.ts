import { readonly, shallowRef } from 'vue'

/*
  Quais seções o leitor abriu ou fechou, por id; as que ele não tocou ficam no estado inicial de cada uma. O estado é salvo no navegador e compartilhado:
  a própria seção abre e fecha, e outra parte do site pode abrir uma (openSection).
*/
const STORAGE = 'maylog-closed'

/* id da seção "me encontre por aí", no rodapé: a página sobre leva até ela */
export const REDES = 'redes'

const closed = shallowRef<Record<string, boolean>>({})
let synced = false

/* lê o navegador uma vez só; chamar depois de montar, para o HTML do build bater com o da página */
function sync() {
  if (synced) return
  synced = true
  try {
    closed.value = JSON.parse(localStorage.getItem(STORAGE) || '{}') || {}
  } catch {
    /* sem armazenamento: todas ficam no estado inicial */
  }
}

function setClosed(id: string, value: boolean) {
  closed.value = { ...closed.value, [id]: value }
  try {
    localStorage.setItem(STORAGE, JSON.stringify(closed.value))
  } catch {
    /* sem armazenamento: o estado vale só nesta visita */
  }
}

function openSection(id: string) {
  if (closed.value[id]) setClosed(id, false)
}

export function useSections() {
  return { closed: readonly(closed), sync, setClosed, openSection }
}
