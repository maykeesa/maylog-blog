/* o sumário do post aparece a partir desta quantidade de subtítulos ## */
export const MIN_SECOES = 3

/* o mesmo que o PostToc.vue conta na página, mas a partir do Markdown: sem os ## de blocos de código e de caixas ::: */
export function temSumario(md: string): boolean {
  const texto = md.replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, '').replace(/^:{3,}\s*\w[\s\S]*?^:{3,}\s*$/gm, '')
  return (texto.match(/^ {0,3}##\s+\S/gm) ?? []).length >= MIN_SECOES
}
