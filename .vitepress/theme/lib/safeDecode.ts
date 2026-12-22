/* decodifica um endereço (%20 vira espaço); se ele estiver malformado, como "100%.png", devolve como veio */
export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
