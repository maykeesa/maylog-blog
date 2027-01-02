import { bilheteFiles, readBilhetes } from '../.vitepress/leitura/readBilhetes'

/* uma página para cada bilhete: /bilhetes/2026-12-23-2215 */
export default {
  paths: () => readBilhetes(bilheteFiles(process.cwd())).map(({ id }) => ({ params: { id } }))
}
