import { build, context } from 'esbuild'
import { copyFile, mkdir, readFile } from 'node:fs/promises'

const web = process.argv.includes('--serve')
const debug = web || process.argv.includes('--debug')
const outdir = web ? '.preview' : 'dist'
const options = {
  entryPoints: ['src/game.ts'],
  outdir,
  bundle: true,
  format: 'iife',
  target: 'es2018',
  minify: !debug,
  charset: 'utf8',
  logLevel: 'info',
  define: { __WEB__: String(web), __DEBUG__: String(debug) },
  plugins: [
    {
      name: 'balance',
      setup(builder) {
        builder.onLoad({ filter: /rat-balance-.*\.json$/ }, async ({ path }) => {
          const data = JSON.parse(await readFile(path, 'utf8'))
          delete data.referenceCases
          if (!debug) delete data.slice
          return { contents: JSON.stringify(data), loader: 'json' }
        })
      },
    },
  ],
}

await mkdir(outdir, { recursive: true })
if (web) {
  await copyFile('scripts/index.html', `${outdir}/index.html`)
  const server = await context(options)
  await server.watch()
  const { port } = await server.serve({ servedir: outdir, host: '127.0.0.1', port: 5173 })
  console.log(`鼠鼠满兜  http://127.0.0.1:${port}/`)
} else {
  await build(options)
  await copyFile('game.json', `${outdir}/game.json`)
}
