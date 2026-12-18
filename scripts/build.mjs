import { build, context } from 'esbuild'
import { copyFile, mkdir, readFile } from 'node:fs/promises'

const web = process.argv.includes('--serve')
const watch = process.argv.includes('--watch')
const debug = web || watch || process.argv.includes('--debug')
const outdir = web ? '.preview' : 'dist'
const options = {
  entryPoints: ['src/game.ts'],
  outdir,
  bundle: true,
  format: 'iife',
  target: 'es2018',
  minify: !debug,
  // Strip browser-only branches from WeChat builds, including readable debug builds.
  minifySyntax: !web,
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
await mkdir(`${outdir}/assets`, { recursive: true })
await copyFile('assets/landmarks.png', `${outdir}/assets/landmarks.png`)
if (web) {
  await copyFile('scripts/index.html', `${outdir}/index.html`)
  const server = await context(options)
  await server.watch()
  const { port } = await server.serve({ servedir: outdir, host: '127.0.0.1', port: 5173 })
  console.log(`鼠鼠满兜  http://127.0.0.1:${port}/`)
} else {
  await copyFile('game.json', `${outdir}/game.json`)
  if (watch) {
    const game = await context(options)
    await game.watch()
    console.log(`微信小游戏持续编译中，请在微信开发者工具导入 ${process.cwd()}`)
  } else {
    await build(options)
    console.log(`微信小游戏已构建，请在微信开发者工具导入 ${process.cwd()}`)
  }
}
