/* Arena · ASCII: font bitmap 5×7 per le scritte fatte di glifi (danni, +1/+1, vita, KO). A bassa risoluzione un font
   vero diventa una macchia; un font a pixel resta leggibile e ha l'aspetto giusto da terminale. */
import type { Mask } from './atlas'

const F: Record<string, string> = {
  '0': '.###.#...##..###.#.###..##...#.###.', '1': '..#...##....#....#....#....#...###.', '2': '.###.#...#....#...#...#...#...#####',
  '3': '####.....#....#.###.....#....#####.', '4': '...#...##..#.#.#..#.#####...#....#.', '5': '######....####.....#....##...#.###.',
  '6': '..##..#...#....####.#...##...#.###.', '7': '#####....#...#...#...#....#....#...', '8': '.###.#...##...#.###.#...##...#.###.',
  '9': '.###.#...##...#.####....#...#..##..',
  A: '.###.#...##...#######...##...##...#', B: '####.#...##...#####.#...##...#####.', C: '.###.#...##....#....#....#...#.###.',
  D: '####.#...##...##...##...##...#####.', E: '######....#....####.#....#....#####', F: '######....#....####.#....#....#....',
  G: '.###.#...##....#.####...##...#.####', H: '#...##...##...#######...##...##...#', I: '.###...#....#....#....#....#...###.',
  J: '..###...#....#....#....#.#..#..##..', K: '#...##..#.#.#..##...#.#..#..#.#...#', L: '#....#....#....#....#....#....#####',
  M: '#...###.###.#.##.#.##...##...##...#', N: '#...##...###..##.#.##..###...##...#', O: '.###.#...##...##...##...##...#.###.',
  P: '####.#...##...#####.#....#....#....', Q: '.###.#...##...##...##.#.##..#..##.#', R: '####.#...##...#####.#.#..#..#.#...#',
  S: '.#####....#.....###.....#....#####.', T: '#####..#....#....#....#....#....#..', U: '#...##...##...##...##...##...#.###.',
  V: '#...##...##...##...##...#.#.#...#..', W: '#...##...##...##.#.##.#.##.#.#.#.#.', X: '#...##...#.#.#...#...#.#.#...##...#',
  Y: '#...##...#.#.#...#....#....#....#..', Z: '#####....#...#...#...#...#....#####',
  '+': '.......#....#..#####..#....#.......', '-': '...............#####...............', '/': '....#....#...#...#...#...#....#....',
  '.': '..............................##...', '×': '.....#...#.#.#...#...#.#.#...#.....', '%': '##...##..#...#...#...#...#..##...##',
  '!': '..#....#....#....#....#.........#..', '?': '.###.#...#....#...#...#.........#..',
}
const W = 5, H = 7
/** testo -> maschera a pixel; scale = pixel del font per cella (1 = una cella per pixel) */
const CACHE = new Map<string, Mask>()
export function pixelMask(text: string, scale = 1): Mask {
  const key = text + '|' + scale
  let m = CACHE.get(key)
  if (m) return m
  const chars = [...text.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/−/g, '-')]
  const widths = chars.map(c => (c === ' ' ? 3 : F[c] ? W : 0))
  const cols0 = widths.reduce((s: number, w) => s + (w ? w + 1 : 0), 0) - 1
  const cols = Math.max(1, cols0) * scale, rows = H * scale
  const v = new Float32Array(cols * rows)
  let ox = 0
  chars.forEach((c, k) => {
    const g = F[c]
    if (g) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y * W + x] === '#')
      for (let j = 0; j < scale; j++) for (let i = 0; i < scale; i++) v[(y * scale + j) * cols + (ox + x) * scale + i] = 1
    if (widths[k]) ox += widths[k] + 1
  })
  const list: number[] = []
  for (let i = 0; i < v.length; i++) if (v[i]) list.push(i)
  const edge = new Uint8Array(cols * rows)
  for (const i of list) {
    const x = i % cols, y = (i - x) / cols
    const on = (a: number, b: number) => a >= 0 && b >= 0 && a < cols && b < rows && v[b * cols + a] > 0
    edge[i] = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1) ? 1 : 0
  }
  m = { cols, rows, cells: Int32Array.from(list), v, edge }
  if (CACHE.size > 120) CACHE.clear()
  CACHE.set(key, m)
  return m
}
