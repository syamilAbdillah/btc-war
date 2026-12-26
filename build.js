// Builds dist/index.html: one file holding the Blood battle (wasm) and the page.
// Usage: bun build.js
import { $ } from 'bun'
import { mkdir, unlink } from 'node:fs/promises'

process.chdir(import.meta.dir)
await mkdir('dist', { recursive: true })
await $`blood build btc_war --target wasm32-unknown-unknown --emit cdylib --opt 3 -o dist/battle.wasm`
const wasm = Buffer.from(await Bun.file('dist/battle.wasm').arrayBuffer()).toString('base64')
const built = await Bun.build({ entrypoints: ['web/main.js'], minify: true, format: 'esm' })
if (!built.success) throw new AggregateError(built.logs)
const js = (await built.outputs[0].text()).replaceAll('</script', '<\\/script')
const page = (await Bun.file('web/index.html').text()).replace('/*WASM*/', () => wasm).replace('/*JS*/', () => js)
await Bun.write('dist/index.html', page)
await unlink('dist/battle.wasm')
console.log(`dist/index.html: ${(page.length / 1024).toFixed(1)} KB, ${(Bun.gzipSync(page).length / 1024).toFixed(1)} KB gzip`)
