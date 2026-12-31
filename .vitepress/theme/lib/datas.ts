/* Datas em texto, como 2026-12-31. */

export const comPontos = (iso: string) => iso.replace(/-/g, '.')

/* texto feito em um dia só mostra uma data */
export const comecouAntes = (inicio: string | undefined, data: string): inicio is string => !!inicio && /^\d{4}-\d{2}-\d{2}$/.test(inicio) && inicio < data

/* "hoje", "ontem", "há 5 dias" */
export function haQuanto(iso: string, hoje: string): string {
  const dias = Math.round((Date.parse(hoje) - Date.parse(iso)) / 86_400_000)
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`
}
