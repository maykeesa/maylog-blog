/* sim/não digitado à mão no YAML (também true/false e yes/no); undefined quando não é nenhum deles */
export function yesNo(v: unknown): boolean | undefined {
  const s = String(v ?? '').trim().toLowerCase()
  if (['sim', 'yes', 'true'].includes(s)) return true
  if (['não', 'nao', 'no', 'false'].includes(s)) return false
  return undefined
}
