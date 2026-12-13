/* Esegue una funzione esportata da un file .ts del progetto (con gli import di Vite):
   node src/arena/tools/run.mjs src/arena/tools/tests/chunk1.test.ts [nomeFunzione=default] [argomenti JSON...] */
import { createServer } from 'vite'
import path from 'node:path'
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..')
const [file, fn = 'default', ...args] = process.argv.slice(2)
const server = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
let code = 0
try {
  const m = await server.ssrLoadModule('/' + path.relative(root, path.resolve(file)))
  const r = await m[fn](...args.map(a => { try { return JSON.parse(a) } catch { return a } }))
  if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1))
} catch (e) { console.error(e?.stack ?? e); code = 1 } finally { await server.close() }
process.exit(code)
