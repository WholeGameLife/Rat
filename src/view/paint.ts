import type { ItemId } from '../core/config'
import type { MapId } from '../core/level'
import { offscreenCanvas } from '../platform/host'

export type Ctx = CanvasRenderingContext2D
type Fill = string | CanvasGradient
export const ink = '#1f1715'
export const paper = '#f5ebd8'
export const dark = '#241816'
export const gold = '#e5b54b'
export const tau = Math.PI * 2

export const palette = {
  ink: '#1f1715',
  inkSoft: '#46322b',
  blush: '#f0c5bd',
  blushLight: '#f8dad3',
  blushDeep: '#dfa49a',
  cream: '#f5ebd8',
  creamWarm: '#eadac0',
  creamEdge: '#bfa484',
  terracotta: '#c35443',
  terracottaLight: '#d6705d',
  terracottaDark: '#96372b',
  teal: '#7ec0c6',
  tealLight: '#a3d8dc',
  tealDark: '#4f8c93',
  burgundy: '#862e2d',
  burgundyDeep: '#561d1e',
  walnut: '#7d4d31',
  walnutLight: '#a76e47',
  walnutDark: '#4c2c1c',
  sage: '#4e7c64',
  sageLight: '#6e9f83',
  sageDark: '#2e5140',
  gold: '#e5b54b',
  goldDeep: '#b5822a',
  fur: '#9f9890',
  furLight: '#d2cbc0',
  furDark: '#6c655f',
  furBelly: '#eee4d5',
  scarf: '#c73e30',
  cheek: '#dd887a',
} as const

// Outer cloth, trim and lining for the shop and the equipped pocket.
export const fabrics = {
  cloth: ['#5c8c85', '#8ec2ba', '#efe6d4'],
  patch: ['#b7503f', '#df8c6f', '#f4e4c7'],
  saddle: ['#4b667d', '#86afc2', '#e4eff0'],
  travel: ['#85383e', '#c97b74', '#f3e2c8'],
} as const

const PAPER_SIZE = 256
const GRAIN_SIZE = 256
const paperCache = new Map<string, HTMLCanvasElement>()
const paperPatterns = new WeakMap<Ctx, Map<string, CanvasPattern | null>>()
let grainTile: HTMLCanvasElement | null | undefined
const grainPatterns = new WeakMap<Ctx, CanvasPattern | null>()

function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makePeriodicGrid(size: number, rand: () => number) {
  const grid = new Float32Array(size * size)
  for (let i = 0; i < grid.length; i++) grid[i] = rand() * 2 - 1
  return grid
}

function samplePeriodicRow(
  grid: Float32Array,
  gridSize: number,
  row0: number,
  row1: number,
  sy: number,
  x: number,
  scale: number
) {
  const fx = x * scale
  const x0 = fx | 0
  const x1 = (x0 + 1) & (gridSize - 1)
  const tx = fx - x0
  const sx = tx * tx * (3 - 2 * tx)
  const a = grid[row0 + x0] + (grid[row0 + x1] - grid[row0 + x0]) * sx
  const b = grid[row1 + x0] + (grid[row1 + x1] - grid[row1 + x0]) * sx
  return a + (b - a) * sy
}

function makeCanvas(size: number) {
  try {
    return offscreenCanvas(size, size)
  } catch {
    return undefined
  }
}

function drawWrappedFiber(
  tc: Ctx,
  x: number,
  y: number,
  len: number,
  angle: number,
  bend: number,
  tileSize: number
) {
  const dx = Math.cos(angle) * len
  const dy = Math.sin(angle) * len
  const mx = x + dx * 0.5 - Math.sin(angle) * bend
  const my = y + dy * 0.5 + Math.cos(angle) * bend
  const ex = x + dx
  const ey = y + dy
  const pad = Math.abs(len) + Math.abs(bend) + 4
  for (const ox of [-tileSize, 0, tileSize]) {
    if (ox < 0 && x < tileSize - pad && ex < tileSize - pad) continue
    if (ox > 0 && x > pad && ex > pad) continue
    for (const oy of [-tileSize, 0, tileSize]) {
      if (oy < 0 && y < tileSize - pad && ey < tileSize - pad) continue
      if (oy > 0 && y > pad && ey > pad) continue
      tc.beginPath()
      tc.moveTo(x + ox, y + oy)
      tc.quadraticCurveTo(mx + ox, my + oy, ex + ox, ey + oy)
      tc.stroke()
    }
  }
}

function makePaperTile(tone: 'blush' | 'cream' | 'terracotta') {
  const cached = paperCache.get(tone)
  if (cached) return cached
  const bases = {
    blush: ['#f0c6be', '#f7dcd5', '#dfa59b', '#c9887e'],
    cream: ['#f4ead7', '#fbf4e6', '#e4d3b8', '#cbb492'],
    terracotta: ['#c35443', '#d56c59', '#a83e30', '#8d2f24'],
  }[tone]
  const tile = makeCanvas(PAPER_SIZE)
  if (!tile) return undefined
  const tc = tile.getContext('2d')
  if (!tc) return undefined
  const rand = seededRandom(tone === 'blush' ? 0x1a7c4e : tone === 'cream' ? 0x3b91d2 : 0x6e2d53)
  tc.fillStyle = bases[0]
  tc.fillRect(0, 0, PAPER_SIZE, PAPER_SIZE)
  for (let i = 0; i < 28; i++) {
    const cx = rand() * PAPER_SIZE
    const cy = rand() * PAPER_SIZE
    const r = 38 + rand() * 76
    const col = i % 2 === 0 ? bases[1] : bases[2]
    const g = tc.createRadialGradient(cx, cy, 4, cx, cy, r)
    g.addColorStop(0, col + '4a')
    g.addColorStop(1, col + '00')
    tc.fillStyle = g
    for (const ox of [-PAPER_SIZE, 0, PAPER_SIZE]) {
      for (const oy of [-PAPER_SIZE, 0, PAPER_SIZE]) {
        tc.beginPath()
        tc.arc(cx + ox, cy + oy, r, 0, tau)
        tc.fill()
      }
    }
  }
  for (let i = 0; i < 280; i++) {
    const px = Math.floor(rand() * PAPER_SIZE)
    const py = Math.floor(rand() * PAPER_SIZE)
    const sz = rand() < 0.16 ? 2 : 1
    tc.fillStyle = i % 3 === 0 ? bases[3] + '24' : bases[1] + '2c'
    tc.fillRect(px, py, sz, sz)
  }
  tc.lineWidth = 0.85
  tc.lineCap = 'round'
  for (let i = 0; i < 32; i++) {
    tc.strokeStyle = i % 2 === 0 ? bases[3] + '1f' : bases[1] + '28'
    drawWrappedFiber(tc, rand() * PAPER_SIZE, rand() * PAPER_SIZE, 6 + rand() * 12, rand() * tau, (rand() - 0.5) * 4, PAPER_SIZE)
  }
  paperCache.set(tone, tile)
  return tile
}

function makePrintGrainTile() {
  if (grainTile !== undefined) return grainTile
  const tile = makeCanvas(GRAIN_SIZE)
  if (!tile) {
    grainTile = null
    return null
  }
  const tc = tile.getContext('2d')
  if (!tc) {
    grainTile = null
    return null
  }
  const rand = seededRandom(0x52415437)
  if (typeof tc.createImageData === 'function' && typeof tc.putImageData === 'function') {
    const coarse = makePeriodicGrid(16, rand)
    const mid = makePeriodicGrid(64, rand)
    const image = tc.createImageData(GRAIN_SIZE, GRAIN_SIZE)
    const data = image.data
    const coarseScale = 16 / GRAIN_SIZE
    const midScale = 64 / GRAIN_SIZE
    for (let y = 0; y < GRAIN_SIZE; y++) {
      const fyC = y * coarseScale
      const y0C = fyC | 0
      const tyC = fyC - y0C
      const syC = tyC * tyC * (3 - 2 * tyC)
      const row0C = y0C * 16
      const row1C = ((y0C + 1) & 15) * 16

      const fyM = y * midScale
      const y0M = fyM | 0
      const tyM = fyM - y0M
      const syM = tyM * tyM * (3 - 2 * tyM)
      const row0M = y0M * 64
      const row1M = ((y0M + 1) & 63) * 64

      for (let x = 0; x < GRAIN_SIZE; x++) {
        const micro = rand() + rand() - 1
        const v =
          micro * 0.44 +
          samplePeriodicRow(mid, 64, row0M, row1M, syM, x, midScale) * 0.36 +
          samplePeriodicRow(coarse, 16, row0C, row1C, syC, x, coarseScale) * 0.2
        const mag = Math.abs(v) - 0.06
        if (mag <= 0) continue
        const idx = (y * GRAIN_SIZE + x) * 4
        if (v < 0) {
          data[idx] = 58
          data[idx + 1] = 38
          data[idx + 2] = 26
          data[idx + 3] = Math.min(20, Math.round(mag * 42))
        } else {
          data[idx] = 255
          data[idx + 1] = 247
          data[idx + 2] = 230
          data[idx + 3] = Math.min(22, Math.round(mag * 46))
        }
      }
    }
    tc.putImageData(image, 0, 0)
  } else {
    for (let i = 0; i < 900; i++) {
      const px = Math.floor(rand() * GRAIN_SIZE)
      const py = Math.floor(rand() * GRAIN_SIZE)
      tc.fillStyle = i % 2 === 0 ? 'rgba(58,38,26,0.045)' : 'rgba(255,247,230,0.055)'
      tc.fillRect(px, py, 1, 1)
    }
  }
  tc.lineWidth = 0.8
  tc.lineCap = 'round'
  for (let i = 0; i < 40; i++) {
    tc.strokeStyle = i % 2 === 0 ? 'rgba(68,44,30,0.048)' : 'rgba(255,248,234,0.058)'
    drawWrappedFiber(tc, rand() * GRAIN_SIZE, rand() * GRAIN_SIZE, 6 + rand() * 10, rand() * tau, (rand() - 0.5) * 3.6, GRAIN_SIZE)
  }
  grainTile = tile
  return tile
}

export function printGrain(c: Ctx, width: number, height: number) {
  if (width <= 0 || height <= 0) return
  const tile = makePrintGrainTile()
  if (!tile) return
  c.save()
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
  let pattern = grainPatterns.get(c)
  if (pattern === undefined) {
    pattern = typeof c.createPattern === 'function' ? c.createPattern(tile, 'repeat') : null
    grainPatterns.set(c, pattern)
  }
  if (pattern) {
    c.fillStyle = pattern
    c.fillRect(0, 0, width, height)
  } else {
    for (let y = 0; y < height; y += GRAIN_SIZE) {
      for (let x = 0; x < width; x += GRAIN_SIZE) c.drawImage(tile, x, y)
    }
  }
  c.restore()
}

export function paperBackdrop(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  tone: 'blush' | 'cream' | 'terracotta' = 'blush'
) {
  const falls = {
    blush: [palette.blushLight, palette.blush, palette.blushDeep],
    cream: ['#faf2e3', palette.cream, palette.creamWarm],
    terracotta: [palette.terracottaLight, palette.terracotta, palette.terracottaDark],
  }[tone]
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  const tile = makePaperTile(tone)
  if (tile) {
    let cache = paperPatterns.get(c)
    if (!cache) {
      cache = new Map()
      paperPatterns.set(c, cache)
    }
    let pattern = cache.get(tone)
    if (pattern === undefined) {
      pattern = typeof c.createPattern === 'function' ? c.createPattern(tile, 'repeat') : null
      cache.set(tone, pattern)
    }
    if (pattern) {
      c.fillStyle = pattern
      c.fillRect(x, y, w, h)
    } else {
      const startX = Math.floor(x / PAPER_SIZE) * PAPER_SIZE
      const startY = Math.floor(y / PAPER_SIZE) * PAPER_SIZE
      for (let py = startY; py < y + h; py += PAPER_SIZE) {
        for (let px = startX; px < x + w; px += PAPER_SIZE) c.drawImage(tile, px, py)
      }
    }
  } else {
    c.fillStyle = gradient(c, y, y + h, ...falls)
    c.fillRect(x, y, w, h)
  }
  const vig = c.createRadialGradient(
    x + w * 0.5,
    y + h * 0.45,
    Math.min(w, h) * 0.25,
    x + w * 0.5,
    y + h * 0.5,
    Math.max(w, h) * 0.72
  )
  vig.addColorStop(0, 'rgba(255,248,236,0.14)')
  vig.addColorStop(1, tone === 'terracotta' ? 'rgba(60,18,14,0.22)' : 'rgba(130,68,58,0.18)')
  c.fillStyle = vig
  c.fillRect(x, y, w, h)
  c.restore()
}

function jitter(seed: number) {
  const s = Math.sin(seed * 12.9898) * 43758.5453
  return (s - Math.floor(s) - 0.5) * 2
}

export function inkBox(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Fill,
  line = ink,
  weight = 2.6
) {
  box(c, x, y, w, h, r, fill, '', 0)
  if (!line) return
  const wobble = Math.min(1.6, Math.max(0.55, Math.min(w, h) * 0.015))
  const seed = x * 0.17 + y * 0.31 + w * 0.07 + h * 0.11
  const cr = Math.max(0, Math.min(w * 0.5, h * 0.5, r))
  const mx = x + w * 0.5
  const my = y + h * 0.5
  c.save()
  c.beginPath()
  c.moveTo(x + cr, y + jitter(seed + 1) * wobble)
  c.quadraticCurveTo(mx, y + jitter(seed + 2) * wobble, x + w - cr, y + jitter(seed + 3) * wobble)
  if (cr > 0) c.quadraticCurveTo(x + w, y, x + w + jitter(seed + 4) * wobble, y + cr)
  c.quadraticCurveTo(x + w + jitter(seed + 5) * wobble, my, x + w + jitter(seed + 6) * wobble, y + h - cr)
  if (cr > 0) c.quadraticCurveTo(x + w, y + h, x + w - cr, y + h + jitter(seed + 7) * wobble)
  c.quadraticCurveTo(mx, y + h + jitter(seed + 8) * wobble, x + cr, y + h + jitter(seed + 9) * wobble)
  if (cr > 0) c.quadraticCurveTo(x, y + h, x + jitter(seed + 10) * wobble, y + h - cr)
  c.quadraticCurveTo(x + jitter(seed + 11) * wobble, my, x + jitter(seed + 12) * wobble, y + cr)
  if (cr > 0) c.quadraticCurveTo(x, y, x + cr, y + jitter(seed + 1) * wobble)
  c.closePath()
  c.lineWidth = weight
  c.strokeStyle = line
  c.stroke()
  c.restore()
}

export function hatch(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  spacing = 7,
  color = 'rgba(31,23,21,0.16)',
  angle = -0.68
) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  const diag = Math.hypot(w, h)
  c.translate(x + w / 2, y + h / 2)
  c.rotate(angle)
  c.beginPath()
  for (let d = -diag; d <= diag; d += spacing) {
    c.moveTo(d, -diag)
    c.lineTo(d, diag)
  }
  c.lineWidth = 1.15
  c.strokeStyle = color
  c.stroke()
  c.restore()
}

export function flourish(c: Ctx, x: number, y: number, scale = 1, flipX = false, flipY = false) {
  c.save()
  c.translate(x, y)
  c.scale(flipX ? -scale : scale, flipY ? -scale : scale)
  shape(
    c,
    [
      [-36, 4],
      [-18, 8, -2, 6, 12, -2],
      [22, -8, 28, -22, 18, -26],
      [10, -29, 4, -18, 10, -13],
      [15, -9, 20, -13, 18, -17],
    ],
    '',
    ink,
    3.4
  )
  oval(c, 14, -15, 7, 10, ink, '', 0, 0.45)
  oval(c, -2, 4, 8, 5.5, ink, '', 0, -0.2)
  stroke(c, ink, 2.4, [-22, 5], [-30, 14, -18, 19, -11, 12], [-8, 9, -12, 6, -15, 9])
  stroke(c, ink, 2.2, [-4, 6], [6, 16, -2, 22, -9, 15])
  c.restore()
}

export function ornamentDivider(c: Ctx, cx: number, y: number, scale = 1) {
  local(c, cx, y, scale)
  oval(c, 0, 0, 2.3, 2.3, ink)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    stroke(c, ink, 2.2, [8, 2], [16, 4, 24, -4, 19, -9], [14, -13, 9, -6, 14, -3])
    stroke(c, ink, 1.8, [22, -3], [29, -1, 32, 4, 26, 6])
    c.restore()
  }
  c.restore()
}

export function ribbon(c: Ctx, cx: number, y: number, w: number, h: number, label: string, fill = palette.terracotta) {
  const half = w / 2
  const tail = 34
  const drop = 9
  for (const side of [-1, 1]) {
    shape(
      c,
      [
        [cx + side * (half - 10), y + drop],
        [cx + side * (half + tail), y + drop + 4],
        [cx + side * (half + tail - 13), y + drop + h * 0.52],
        [cx + side * (half + tail + 2), y + drop + h],
        [cx + side * (half - 12), y + drop + h - 4],
      ],
      palette.terracottaDark,
      ink,
      2.6
    )
    shape(
      c,
      [
        [cx + side * (half - 14), y + h - 2],
        [cx + side * (half - 2), y + h - 1],
        [cx + side * (half - 10), y + h + drop - 2],
      ],
      '#652019',
      ink,
      2
    )
  }
  shape(
    c,
    [
      [cx - half, y + 3],
      [cx, y - 3, cx + half, y + 3],
      [cx + half - 2, y + h - 2],
      [cx, y + h - 7, cx - half + 2, y + h - 2],
    ],
    fill,
    ink,
    2.8
  )
  hatch(c, cx - half + 4, y + h - 12, w - 8, 8, 6, 'rgba(31,23,21,0.14)', -0.5)
  stroke(c, 'rgba(255,235,214,0.45)', 1.5, [cx - half + 10, y + 6], [cx, y + 3, cx + half - 10, y + 6])
  text(c, label, cx, y + h / 2, Math.min(25, Math.round(h * 0.56)), ink)
}

export function mapIcon(c: Ctx, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  shape(
    c,
    [
      [-13, -9], [-4, -12], [4, -8], [13, -11],
      [13, 9], [4, 12], [-4, 8], [-13, 11],
    ],
    palette.cream,
    ink,
    2
  )
  shape(c, [[-4, -12], [4, -8], [4, 12], [-4, 8]], palette.creamWarm, ink, 1.5)
  stroke(c, palette.terracotta, 1.8, [-9, 4], [-2, -2, 3, 2], [9, -3])
  stroke(c, ink, 1.6, [6, -5], [10, -1])
  stroke(c, ink, 1.6, [10, -5], [6, -1])
  c.restore()
}

export function magnifierIcon(c: Ctx, x: number, y: number, scale = 1, color = ink) {
  local(c, x, y, scale)
  stroke(c, color, 4.4, [4, 4], [12, 12])
  oval(c, -3, -3, 8.5, 8.5, 'rgba(245,235,216,0.35)', color, 2.8)
  stroke(c, 'rgba(255,255,255,0.65)', 1.5, [-7, -5], [-5, -8, -1, -8])
  c.restore()
}

export function landmarkArt(c: Ctx, id: MapId, x: number, y: number, w: number, h: number) {
  inkBox(c, x, y, w, h, 4, palette.cream, ink, 2.5)
  c.save()
  c.beginPath()
  c.rect(x + 2, y + 2, w - 4, h - 4)
  c.clip()
  paperBackdrop(c, x + 2, y + 2, w - 4, h - 4, 'cream')
  const cx = x + w / 2
  const cy = y + h * 0.56
  const s = Math.min(w / 172, h / 112)
  local(c, cx, cy, s)
  stroke(c, ink, 2, [-68, 30], [68, 30])
  hatch(c, -66, 31, 132, 11, 6, 'rgba(31,23,21,0.16)', -0.45)
  if (id === 'home01') {
    oval(c, -42, 22, 16, 12, palette.sage, ink, 2)
    oval(c, 43, 18, 15, 15, palette.sage, ink, 2)
    oval(c, 50, 24, 11, 9, palette.sageLight, ink, 1.8)
    box(c, 22, -38, 11, 24, 1, '#c89b79', ink, 2)
    stroke(c, 'rgba(90,82,78,0.65)', 2, [28, -42], [35, -49, 44, -46, 52, -52])
    shape(c, [[-34, 28], [-34, -8], [0, -34], [36, -8], [36, 28]], '#ece2ce', ink, 2.4)
    shape(c, [[-44, -4], [0, -40], [44, -4], [38, 1], [0, -30], [-38, 1]], palette.terracotta, ink, 2.4)
    shape(c, [[0, -36], [42, -4], [36, 0], [0, -29]], palette.terracottaDark, ink, 1.8)
    box(c, -22, 4, 14, 24, 7, palette.sageDark, ink, 2)
    oval(c, -12, 17, 1.6, 1.6, palette.gold)
    oval(c, -15, -14, 6, 6, '#f6d57a', ink, 1.8)
    for (const wx of [4, 20]) {
      box(c, wx, 4, 11, 13, 1.5, '#f6d57a', ink, 1.8)
      stroke(c, ink, 1.3, [wx + 5.5, 4], [wx + 5.5, 17])
      stroke(c, ink, 1.3, [wx, 10.5], [wx + 11, 10.5])
    }
    oval(c, -30, 26, 11, 7, palette.sageLight, ink, 1.8)
  } else if (id === 'hotel') {
    for (const sx of [-58, 58]) {
      oval(c, sx, 24, 11, 8, palette.sage, ink, 1.8)
      stroke(c, ink, 2.2, [sx, 26], [sx, -2])
      oval(c, sx, -5, 4.5, 6, '#f7d87c', ink, 1.6)
    }
    box(c, -48, -16, 96, 46, 2, '#e6d7bc', ink, 2.2)
    shape(c, [[-52, -16], [-44, -30], [44, -30], [52, -16]], palette.terracotta, ink, 2.2)
    oval(c, 0, -30, 18, 16, palette.tealDark, ink, 2.2)
    stroke(c, ink, 2, [0, -46], [0, -52])
    box(c, -18, -26, 36, 56, 2, '#efe3cc', ink, 2.2)
    oval(c, 0, -17, 7.5, 7.5, '#f8e6b4', ink, 1.8)
    stroke(c, ink, 1.4, [0, -21], [0, -17], [3.5, -17])
    for (const wx of [-40, -29, 29, 40]) {
      box(c, wx - 3.5, -26, 7, 9, 3, '#f7d57b', ink, 1.5)
      box(c, wx - 3.5, -10, 7, 11, 2, '#f7d57b', ink, 1.5)
      box(c, wx - 3.5, 7, 7, 12, 2, '#f7d57b', ink, 1.5)
    }
    for (const wx of [-10, 10]) box(c, wx - 3.5, -6, 7, 10, 2, '#f7d57b', ink, 1.5)
    shape(c, [[-17, 12], [17, 12], [22, 18], [-22, 18]], palette.cream, ink, 1.8)
    for (let i = -15; i <= 15; i += 8) box(c, i - 2, 12, 4, 6, 0, palette.terracotta)
    box(c, -12, 18, 24, 12, 1, palette.walnutDark, ink, 1.8)
    box(c, -5, 20, 10, 10, 1, '#f7d57b', ink, 1.5)
  } else {
    shape(
      c,
      [
        [-54, 30], [-54, 0],
        [-54, -44, 54, -44, 54, 0],
        [54, 30], [40, 30], [40, 0],
        [40, -28, -40, -28, -40, 0],
        [-40, 30],
      ],
      '#bdb2a0',
      ink,
      2.4
    )
    for (let a = -2.85; a <= -0.25; a += 0.38) {
      stroke(c, ink, 1.4, [Math.cos(a) * 40, Math.sin(a) * 32], [Math.cos(a) * 53, Math.sin(a) * 42])
    }
    shape(c, [[-40, 30], [-40, 0], [-40, -28, 40, -28, 40, 0], [40, 30]], '#3c3634', ink, 2)
    stroke(c, ink, 2.2, [-24, 30], [-14, 16])
    stroke(c, ink, 2.2, [24, 30], [14, 16])
    for (const ty of [22, 26]) stroke(c, ink, 1.8, [-28, ty], [28, ty])
    box(c, -22, -20, 44, 38, 10, palette.tealDark, ink, 2.4)
    box(c, -18, -15, 36, 17, 5, '#c6d8d4', ink, 1.8)
    stroke(c, ink, 1.8, [0, -15], [0, 2])
    box(c, -14, -19, 28, 5, 2, palette.cream, ink, 1.4)
    for (const side of [-1, 1]) {
      oval(c, side * 12, 8, 4.2, 4.2, '#f8de84', ink, 1.6)
      box(c, side * 22 - (side > 0 ? 0 : 4), -4, 4, 10, 1, palette.terracotta, ink, 1.4)
    }
    box(c, -6, 6, 12, 8, 2, palette.creamWarm, ink, 1.5)
  }
  c.restore()
  c.restore()
}

export function local(c: Ctx, x: number, y: number, scale = 1, rotation = 0) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  if (rotation) c.rotate(rotation)
}

export function gradient(c: Ctx, y1: number, y2: number, ...colors: string[]) {
  const fill = c.createLinearGradient(0, y1, 0, y2)
  colors.forEach((v, i) => fill.addColorStop(i / (colors.length - 1), v))
  return fill
}

export function finish(c: Ctx, fill: Fill, line = '', weight = 2) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (line) {
    c.lineWidth = weight
    c.strokeStyle = line
    c.stroke()
  }
}

export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: Fill, line = '', weight = 2) {
  r = Math.max(0, Math.min(w * 0.5, h * 0.5, r))
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
  finish(c, fill, line, weight)
}

export function oval(
  c: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: Fill,
  line = '',
  weight = 2,
  angle = 0
) {
  c.beginPath()
  if (c.ellipse) c.ellipse(x, y, rx, ry, angle, 0, tau)
  else {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(rx, ry)
    c.arc(0, 0, 1, 0, tau)
    c.restore()
  }
  finish(c, fill, line, weight)
}

export function glow(c: Ctx, x: number, y: number, radius: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(255,155,57,0)')
  oval(c, x, y, radius, radius, g)
}

// Each segment is an endpoint, or one/two control points followed by the endpoint.
export function shape(c: Ctx, segments: number[][], fill: Fill, line = '', weight = 2) {
  c.beginPath()
  c.moveTo(segments[0][0], segments[0][1])
  for (let i = 1; i < segments.length; i++) {
    const [x, y, a, b, d, e] = segments[i]
    if (a === undefined) c.lineTo(x, y)
    else if (d === undefined) c.quadraticCurveTo(x, y, a, b)
    else c.bezierCurveTo(x, y, a, b, d, e)
  }
  if (fill) c.closePath()
  finish(c, fill, line, weight)
}

export function stroke(c: Ctx, line: string, weight: number, ...segments: number[][]) {
  shape(c, segments, '', line, weight)
}

export function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  color: Fill = paper,
  align: CanvasTextAlign = 'center',
  outline = '',
  weight = 3,
  maxWidth = 1300
) {
  c.font = `bold ${size}px "STKaiti", "Kaiti SC", "KaiTi", "Songti SC", "PingFang SC", "Microsoft YaHei", serif`
  c.textAlign = align
  c.textBaseline = 'middle'
  if (outline) {
    c.lineWidth = weight
    c.strokeStyle = outline
    c.strokeText(s, x, y, maxWidth)
  }
  c.fillStyle = color
  c.fillText(s, x, y, maxWidth)
}

export function spark(c: Ctx, x: number, y: number, r: number, color = '#fff4ab') {
  local(c, x, y, r)
  shape(
    c,
    [
      [0, -1.3],
      [0.1, -0.15, 1, 0],
      [0.1, 0.15, 0, 1.3],
      [-0.1, 0.15, -1, 0],
      [-0.1, -0.15, 0, -1.3],
    ],
    color
  )
  c.restore()
}

export function paw(c: Ctx, x: number, y: number, scale: number, color: string) {
  local(c, x, y, scale, -0.24)
  oval(c, -9, -3, 3.5, 4.7, color, '', 0, -0.5)
  oval(c, 0, -8, 3.7, 5, color)
  oval(c, 9, -3, 3.5, 4.7, color, '', 0, 0.5)
  shape(
    c,
    [
      [-9, 8],
      [-9, 4, -4, -1, 0, -1],
      [4, -1, 9, 4, 9, 8],
      [9, 15, 2, 10, 0, 11],
      [-3, 10, -9, 15, -9, 8],
    ],
    color
  )
  c.restore()
}

export function coin(c: Ctx, x: number, y: number, r: number) {
  local(c, x, y, r / 16)
  oval(c, 0, 1, 15.5, 15.5, '#b67d26', ink, 2.6)
  oval(c, 0, -0.5, 14.5, 14.5, '#e8be59', ink, 2.4)
  oval(c, 0, -0.5, 10.6, 10.6, '#d89f38', '#8d5b18', 1.6)
  shape(c, [[0, -6.5], [5.5, -0.5], [0, 5.5], [-5.5, -0.5]], '#f7df8d', ink, 1.5)
  stroke(c, '#fff3c4', 2, [-10, -6], [-8, -10, -3, -11])
  c.restore()
}

export function pack(c: Ctx, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  box(c, -6, -21, 12, 10, 5, '#9d6a42', ink, 2.4)
  box(c, -16, -14, 32, 32, 7, '#c7a474', ink, 2.5)
  box(c, -16, -15, 32, 16, 6, '#dec194', ink, 2.4)
  stroke(c, '#f6ebd2', 1.8, [-12, -9], [-12, -12, -6, -12])
  box(c, -11, 5, 22, 10, 3, '#b58d5d', ink, 1.8)
  box(c, -4, -4, 8, 10, 2, gold, ink, 2)
  c.restore()
}

export function cheese(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  shape(
    c,
    [
      [-19, -4],
      [7, -16],
      [18, -13, 19, -5],
      [19, 12],
      [-19, 15],
    ],
    '#dfa63c',
    ink,
    2.4
  )
  shape(
    c,
    [
      [-19, -4],
      [7, -16],
      [17, -13, 19, -5],
      [-19, -3],
    ],
    '#f5d97c',
    ink,
    1.5
  )
  for (const [a, b, r] of [
    [-10, 4, 3.4],
    [1, 9, 2.5],
    [11, 3, 4.4],
    [6, -10, 2.4],
  ]) {
    oval(c, a, b, r, r * 0.88, '#b97b22', ink, 1.1)
  }
  c.restore()
}

export function itemIcon(c: Ctx, kind: ItemId, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  const brown = ink
  switch (kind) {
    case 'cheese':
      cheese(c, 0, 0, 1)
      break
    case 'lint': {
      const clouds = [
        [-10, 2, 8],
        [6, 2, 11],
        [-3, -6, 10],
        [-4, 6, 10],
        [12, 5, 6],
      ]
      for (const [a, b, r] of clouds) oval(c, a, b, r, r, '#d7c5bc', '#795349', 2.5)
      for (const [a, b, r] of clouds) oval(c, a, b - 0.4, r, r - 0.6, '#fffcef')
      stroke(c, '#e0cfc1', 2, [-9, 4], [-4, 9, 1, 3], [7, 7, 9, 1])
      break
    }
    case 'crumb':
      shape(
        c,
        [
          [-14, -10],
          [-2, -16],
          [8, -12],
          [6, -6, 14, -4],
          [12, 3, 17, 4],
          [11, 13],
          [0, 16],
          [-12, 12],
          [-17, 0],
        ],
        '#f3a344',
        brown,
        2.5
      )
      for (const [a, b] of [
        [-10, -4],
        [-3, 8],
        [6, 2],
        [-1, -9],
        [14, -11],
        [19, -7],
      ])
        oval(c, a, b, 2.4, 2.4, '#8e4927')
      break
    case 'marble':
    case 'wheel':
    case 'cap':
      oval(c, 0, 0, 16, 16, kind === 'wheel' ? '#456169' : kind === 'cap' ? '#e55b47' : '#44b2d6', ink, 2.5)
      oval(c, -1, -1, 10, 10, kind === 'wheel' ? '#f7c258' : '#ffffff44', '#ffedc6', 2)
      oval(c, -6, -7, 4, 2.5, '#fffce8', '', 0, -0.6)
      break
    case 'thread':
    case 'ribbon':
      c.rotate(0.43)
      box(c, -10, -13, 20, 26, 2, kind === 'thread' ? '#cd8550' : '#e77977', brown)
      for (let i = -8; i < 10; i += 5) stroke(c, '#ffce98', 1.5, [-9, i], [9, i + 2])
      for (const i of [-15, 10]) box(c, -14, i, 28, 6, 2, '#efb364', brown)
      break
    case 'oat':
    case 'peanut':
    case 'berry':
      for (const [a, b, angle] of [
        [-8, 0, -0.6],
        [7, -5, 0.6],
        [3, 9, 1.4],
      ]) {
        oval(
          c,
          a,
          b,
          6,
          10,
          kind === 'berry' ? '#c55668' : kind === 'peanut' ? '#ca8442' : '#ffd270',
          brown,
          1.8,
          angle
        )
        oval(c, a - 1, b - 2, 1, 5, '#fff1bd', '', 1, angle)
      }
      break
    case 'train':
      box(c, -17, -4, 34, 14, 3, '#d96148', ink)
      box(c, 1, -16, 15, 17, 3, '#4eb9ac', ink)
      box(c, -15, -12, 8, 9, 1, '#f4ac39', ink)
      for (const i of [-10, 9]) oval(c, i, 11, 6, 6, gold, ink, 2.5)
      break
    case 'stamp':
    case 'block':
    case 'toast':
      c.rotate(-0.12)
      box(c, -15, -15, 30, 30, kind === 'toast' ? 9 : 2, kind === 'block' ? '#5dbda0' : '#ffdd89', brown, 3)
      if (kind === 'toast') box(c, -10, -10, 20, 20, 6, '#fff4cc')
      else if (kind === 'block') text(c, 'A', 0, 0, 21, paper)
      else spark(c, 0, 0, 11, '#eb6d3e')
      break
    case 'duck':
      oval(c, 0, 5, 17, 10, '#ffda47', brown)
      oval(c, -6, -6, 10, 10, '#ffda47', brown)
      oval(c, -16, -4, 5, 3, '#fb7f36', brown, 1.5)
      oval(c, -8, -8, 2, 2, ink)
      break
    case 'bell':
    case 'top':
      c.rotate(kind === 'top' ? 3.4 : -0.25)
      oval(c, 0, -10, 5, 7, gold, brown)
      shape(
        c,
        [
          [-17, 9],
          [-12, 3],
          [-11, -16, 11, -16, 12, 3],
          [17, 9],
        ],
        kind === 'top' ? '#db5b45' : gold,
        brown
      )
      oval(c, 0, 10, 17, 4, brown, ink)
      oval(c, 0, 12, 5, 5, gold, brown)
      break
  }
  c.restore()
}
