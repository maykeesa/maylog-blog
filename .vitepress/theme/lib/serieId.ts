/* "Caderno da Solidão" e "caderno da solidao" são a mesma série */
export const serieId = (nome: string) =>
  nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
