import { mouse, type Point } from '../core/config'
import { exploredCell, mouseTerrain, same, type Terrain } from '../core/grid'
import type { Run } from '../core/model'
import { terrainLight } from '../core/perception'
import { offscreenCanvas } from '../platform/host'
import type { Ctx } from './paint'

export const fogColor = '#1e1615'
const night = fogColor
const { range } = mouse.vision
const rememberedOpacity = 0.78

// One texel per cell. Canvas interpolation feathers both the shadow edges and the remembered trail.
class Fog {
  constructor(readonly width: number, readonly height: number) {}
  private mask = offscreenCanvas(this.width, this.height)
  private layer = this.mask.getContext('2d')!
  readonly alpha = new Uint8Array(this.width * this.height)
  private lastRun?: Run
  private lastPos: Point = []
  private lastTerrain?: Terrain

  private update(run: Run, terrain: Terrain) {
    const c = this.layer
    const [x, y] = run.pos
    const { width, height } = this
    const first = this.lastRun !== run
    if (first) {
      c.globalAlpha = 1
      c.fillStyle = night
      c.fillRect(0, 0, width, height)
      this.alpha.fill(255)
    }
    // Restore the whole explored trail once. Subsequent steps only affect the old and new sight windows.
    const [px, py] = this.lastPos
    const left = first ? 0 : Math.max(0, Math.floor(Math.min(x, px) - range))
    const right = first ? width - 1 : Math.min(width - 1, Math.ceil(Math.max(x, px) + range))
    const top = first ? 0 : Math.max(0, Math.floor(Math.min(y, py) - range))
    const bottom = first ? height - 1 : Math.min(height - 1, Math.ceil(Math.max(y, py) + range))
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        const i = row * width + col
        if (!exploredCell(run.explored, i)) continue
        const near = Math.abs(x - col) <= range && Math.abs(y - row) <= range
        const light = near ? terrainLight(run.pos, col, row, terrain) : 0
        const opacity = Math.round(255 * rememberedOpacity * (1 - light))
        if (opacity === this.alpha[i]) continue
        this.alpha[i] = opacity
        c.clearRect(col, row, 1, 1)
        if (opacity) {
          c.globalAlpha = opacity / 255
          c.fillRect(col, row, 1, 1)
        }
      }
    }
    this.lastRun = run
    this.lastTerrain = terrain
    this.lastPos = [x, y]
  }

  texture(run: Run, terrain: Terrain) {
    // Mouse terrain is replaced on a breach or card swipe, including while standing still.
    if (this.lastRun !== run || !same(this.lastPos, run.pos) || this.lastTerrain !== terrain) this.update(run, terrain)
    return this.mask
  }
}

export interface FogState {
  mask: HTMLCanvasElement
  alpha: Uint8Array
  width: number
  height: number
}

// Lazily allocate the mask after WeChat has created its screen canvas.
let fog: Fog | undefined
export function fogState(run: Run): FogState {
  const terrain = mouseTerrain(run)
  const { width, height } = terrain
  if (!fog || fog.width !== width || fog.height !== height) fog = new Fog(width, height)
  return { mask: fog.texture(run, terrain), alpha: fog.alpha, width, height }
}

export function fogMask(run: Run) {
  return fogState(run).mask
}

export function drawFog(c: Ctx, run: Run) {
  const mask = fogMask(run)
  c.imageSmoothingEnabled = true
  c.drawImage(mask, -0.5, -0.5, mask.width, mask.height)
}

export function drawClampedFogStrip(
  c: Ctx,
  mask: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return
  const x0 = Math.max(0, sx)
  const x1 = Math.min(mask.width, sx + sw)
  const y0 = Math.max(0, sy)
  const y1 = Math.min(mask.height, sy + sh)
  if (x1 <= x0 || y1 <= y0) {
    c.fillStyle = night
    c.fillRect(dx, dy, dw, dh)
    return
  }
  const rx = dw / sw
  const ry = dh / sh
  const innerX = dx + (x0 - sx) * rx
  const innerY = dy + (y0 - sy) * ry
  const innerW = (x1 - x0) * rx
  const innerH = (y1 - y0) * ry
  if (x0 > sx || x1 < sx + sw || y0 > sy || y1 < sy + sh) {
    c.fillStyle = night
    if (innerX > dx) c.fillRect(dx, dy, innerX - dx + 0.5, dh)
    if (innerX + innerW < dx + dw) c.fillRect(innerX + innerW - 0.5, dy, dx + dw - (innerX + innerW) + 0.5, dh)
    if (innerY > dy) c.fillRect(dx, dy, dw, innerY - dy + 0.5)
    if (innerY + innerH < dy + dh) c.fillRect(dx, innerY + innerH - 0.5, dw, dy + dh - (innerY + innerH) + 0.5)
  }
  c.drawImage(mask, x0, y0, x1 - x0, y1 - y0, innerX, innerY, innerW, innerH)
}

export function cellFogAlpha(state: FogState, x: number, y: number) {
  const col = Math.max(0, Math.min(state.width - 1, Math.round(x)))
  const row = Math.max(0, Math.min(state.height - 1, Math.round(y)))
  return state.alpha[row * state.width + col]
}

export interface RectFog {
  explored: boolean
  fullyLit: boolean
  minAlpha: number
  maxAlpha: number
}

export function rectFog(state: FogState, rect: Point, extra?: Point): RectFog {
  const [l, t, r = l, b = t] = rect
  const left = Math.max(0, Math.floor(l))
  const right = Math.min(state.width - 1, Math.ceil(r))
  const top = Math.max(0, Math.floor(t))
  const bottom = Math.min(state.height - 1, Math.ceil(b))
  let minAlpha = 255
  let maxAlpha = 0
  for (let row = top; row <= bottom; row++) {
    const offset = row * state.width
    for (let col = left; col <= right; col++) {
      const value = state.alpha[offset + col]
      if (value < minAlpha) minAlpha = value
      if (value > maxAlpha) maxAlpha = value
    }
  }
  if (extra) {
    const value = cellFogAlpha(state, extra[0], extra[1])
    if (value < minAlpha) minAlpha = value
  }
  return {
    explored: minAlpha < 255,
    fullyLit: maxAlpha === 0,
    minAlpha,
    maxAlpha,
  }
}

// Slice a long wall into explored runs so unexplored rooms never reveal partitions.
export function exploredWallRuns(
  state: FogState,
  rect: Point,
  minCol: number,
  maxCol: number,
  minRow: number,
  maxRow: number,
): [number, number, number, number][] {
  const [l, t, r, b] = rect
  const runs: [number, number, number, number][] = []
  if (t === b) {
    const row = Math.max(0, Math.min(state.height - 1, t))
    const start = Math.max(l, Math.floor(minCol))
    const end = Math.min(r, Math.ceil(maxCol))
    const offset = row * state.width
    let runStart = -1
    for (let col = start; col <= end; col++) {
      const known = col >= 0 && col < state.width && state.alpha[offset + col] < 255
      if (known) {
        if (runStart < 0) runStart = col
      } else if (runStart >= 0) {
        runs.push([runStart, t, col - 1, b])
        runStart = -1
      }
    }
    if (runStart >= 0) runs.push([runStart, t, end, b])
    return runs
  }
  const col = Math.max(0, Math.min(state.width - 1, l))
  const start = Math.max(t, Math.floor(minRow))
  const end = Math.min(b, Math.ceil(maxRow))
  let runStart = -1
  for (let row = start; row <= end; row++) {
    const known = row >= 0 && row < state.height && state.alpha[row * state.width + col] < 255
    if (known) {
      if (runStart < 0) runStart = row
    } else if (runStart >= 0) {
      runs.push([l, runStart, r, row - 1])
      runStart = -1
    }
  }
  if (runStart >= 0) runs.push([l, runStart, r, end])
  return runs
}

let scratch: HTMLCanvasElement | undefined
let scratchCtx: CanvasRenderingContext2D | undefined
let strip: HTMLCanvasElement | undefined
let stripCtx: CanvasRenderingContext2D | undefined

function ensureScratch(w: number, h: number) {
  const width = Math.max(1, Math.ceil(w))
  const height = Math.max(1, Math.ceil(h))
  if (!scratch) {
    scratch = offscreenCanvas(width, height)
    scratchCtx = scratch.getContext('2d')!
  } else {
    if (scratch.width < width) scratch.width = Math.max(width, scratch.width * 2)
    if (scratch.height < height) scratch.height = Math.max(height, scratch.height * 2)
  }
  return { canvas: scratch, ctx: scratchCtx! }
}

function ensureStrip(w: number, h: number) {
  if (!strip) {
    strip = offscreenCanvas(w, h)
    stripCtx = strip.getContext('2d')!
  } else {
    if (strip.width !== w) strip.width = w
    if (strip.height !== h) strip.height = h
  }
  return { canvas: strip, ctx: stripCtx! }
}

// Paint an upright 2.5D object into an offscreen buffer and tint its own pixels
// with the exact fog gradient along its footprint so it stays opaque while fading
// seamlessly into darkness (and never gets darkened by fog behind it).
export function paintWithFog(
  c: Ctx,
  bounds: { x: number; y: number; w: number; h: number },
  state: FogState,
  rect: Point,
  axis: 'horizontal' | 'vertical',
  alphaScale: number,
  paint: (target: Ctx) => void,
) {
  const pad = 16
  const bx = Math.floor(bounds.x - pad)
  const by = Math.floor(bounds.y - pad)
  const bw = Math.ceil(bounds.w + pad * 2)
  const bh = Math.ceil(bounds.h + pad * 2)
  if (bw <= 0 || bh <= 0) return
  const matrix = typeof c.getTransform === 'function' ? c.getTransform() : undefined
  const dpr = matrix ? Math.max(1, Math.min(2, Math.hypot(matrix.a, matrix.b))) : 1
  const pw = Math.ceil(bw * dpr)
  const ph = Math.ceil(bh * dpr)
  const { canvas, ctx } = ensureScratch(pw, ph)
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, pw, ph)
  ctx.setTransform(dpr, 0, 0, dpr, -bx * dpr, -by * dpr)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  paint(ctx)
  ctx.restore()

  const [l, t, r = l, b = t] = rect
  const left = Math.max(0, Math.floor(l))
  const right = Math.min(state.width - 1, Math.ceil(r))
  const top = Math.max(0, Math.floor(t))
  const bottom = Math.min(state.height - 1, Math.ceil(b))

  if (axis === 'horizontal') {
    const cols = Math.max(1, right - left + 1)
    const { canvas: fogBar, ctx: barCtx } = ensureStrip(cols, 1)
    barCtx.clearRect(0, 0, cols, 1)
    barCtx.fillStyle = night
    let firstAlpha = 0
    let lastAlpha = 0
    for (let col = left; col <= right; col++) {
      let minAlpha = 255
      for (let row = top; row <= bottom; row++) {
        const value = state.alpha[row * state.width + col]
        if (value < minAlpha) minAlpha = value
      }
      if (col === left) firstAlpha = minAlpha
      if (col === right) lastAlpha = minAlpha
      if (minAlpha > 0) {
        barCtx.globalAlpha = minAlpha / 255
        barCtx.fillRect(col - left, 0, 1, 1)
      }
    }
    barCtx.globalAlpha = 1
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.imageSmoothingEnabled = true
    const innerX = (bounds.x - bx) * dpr
    const innerW = Math.max(1, bounds.w * dpr)
    ctx.fillStyle = night
    if (firstAlpha > 0 && innerX > 0) {
      ctx.globalAlpha = firstAlpha / 255
      ctx.fillRect(0, 0, innerX, ph)
    }
    if (lastAlpha > 0 && innerX + innerW < pw) {
      ctx.globalAlpha = lastAlpha / 255
      ctx.fillRect(innerX + innerW, 0, pw - (innerX + innerW), ph)
    }
    ctx.globalAlpha = 1
    ctx.drawImage(fogBar, 0, 0, cols, 1, innerX, 0, innerW, ph)
    ctx.restore()
  } else {
    const rows = Math.max(1, bottom - top + 1)
    const { canvas: fogBar, ctx: barCtx } = ensureStrip(1, rows)
    barCtx.clearRect(0, 0, 1, rows)
    barCtx.fillStyle = night
    let firstAlpha = 0
    let lastAlpha = 0
    for (let row = top; row <= bottom; row++) {
      let minAlpha = 255
      for (let col = left; col <= right; col++) {
        const value = state.alpha[row * state.width + col]
        if (value < minAlpha) minAlpha = value
      }
      if (row === top) firstAlpha = minAlpha
      if (row === bottom) lastAlpha = minAlpha
      if (minAlpha > 0) {
        barCtx.globalAlpha = minAlpha / 255
        barCtx.fillRect(0, row - top, 1, 1)
      }
    }
    barCtx.globalAlpha = 1
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.imageSmoothingEnabled = true
    const innerY = (bounds.y - by) * dpr
    const innerH = Math.max(1, bounds.h * dpr)
    ctx.fillStyle = night
    if (firstAlpha > 0 && innerY > 0) {
      ctx.globalAlpha = firstAlpha / 255
      ctx.fillRect(0, 0, pw, innerY)
    }
    if (lastAlpha > 0 && innerY + innerH < ph) {
      ctx.globalAlpha = lastAlpha / 255
      ctx.fillRect(0, innerY + innerH, pw, ph - (innerY + innerH))
    }
    ctx.globalAlpha = 1
    ctx.drawImage(fogBar, 0, 0, 1, rows, 0, innerY, pw, innerH)
    ctx.restore()
  }

  c.save()
  c.globalAlpha *= alphaScale
  c.drawImage(canvas, 0, 0, pw, ph, bx, by, bw, bh)
  c.restore()
}
