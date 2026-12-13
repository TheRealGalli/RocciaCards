/* Collaudo da terminale: node src/arena/tools/run-smoke.mjs . [partite per coppia] [seme] */
import { createServer } from 'vite'
const root = process.argv[2]
const server = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
try {
  const m = await server.ssrLoadModule('/src/arena/tools/smoke.ts')
  const r = m.smoke(+(process.argv[3] ?? 1), +(process.argv[4] ?? 1))
  console.log(JSON.stringify({ n: r.n, errors: r.errors, avgTurns: r.avgTurns }))
  const uniq = new Map()
  for (const l of r.res) { const k = l.split(': ').slice(1).join(': ').slice(0, 160); if (!uniq.has(k)) uniq.set(k, l) }
  for (const l of [...uniq.values()].slice(0, 15)) console.log(l.slice(0, 600))
} finally { await server.close() }
