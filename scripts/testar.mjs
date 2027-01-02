/*
  Roda os testes de testes/*.test.ts:  npm test
  O esbuild, que vem com o VitePress, converte o TypeScript numa pasta temporária, e o Node executa.
*/
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildSync } from 'esbuild'

const testes = fs.readdirSync('testes').filter((f) => f.endsWith('.test.ts'))
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'maylog-testes-'))
try {
  buildSync({
    entryPoints: testes.map((f) => path.join('testes', f)),
    outdir: pasta,
    outExtension: { '.js': '.mjs' },
    bundle: true,
    platform: 'node',
    format: 'esm',
    sourcemap: 'inline',
    logLevel: 'warning'
  })
  const { status } = spawnSync(process.execPath, ['--enable-source-maps', '--test', ...testes.map((f) => path.join(pasta, f.replace(/\.ts$/, '.mjs')))], { stdio: 'inherit' })
  process.exitCode = status ?? 1
} finally {
  fs.rmSync(pasta, { recursive: true, force: true })
}
