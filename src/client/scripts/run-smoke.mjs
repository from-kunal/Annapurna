// Runs the mock contract test with Vite-style extensionless imports.
// esbuild bundles scripts/smoke.mjs (inlining the mock modules), then we
// import the bundle. The output lives inside node_modules so `msw` resolves.

import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const outDir = join(process.cwd(), 'node_modules', '.cache')
await mkdir(outDir, { recursive: true })
const outfile = join(outDir, 'annapurna-smoke.mjs')

await build({
  entryPoints: ['scripts/smoke.mjs'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile,
  external: ['msw', 'msw/node'],
  logLevel: 'warning',
})

await import(pathToFileURL(outfile).href)
