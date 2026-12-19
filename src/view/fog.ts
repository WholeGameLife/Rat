import { mouse, type Point } from '../core/config'
import { exploredCell, mouseTerrain, same, type Terrain } from '../core/grid'
import type { Run } from '../core/model'
import { terrainLight } from '../core/perception'
import { offscreenCanvas } from '../platform/host'
import type { Ctx } from './paint'
import type { RoomView } from './perspective'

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

export function paintWithFog(
  context: Ctx,
  view: RoomView,
  bounds: { x: number; y: number; w: number; h: number },
  state: FogState,
  rect: Point,
  opacity: number,
  paint: (target: Ctx) => void,
) {
  const originX = Math.max(0, Math.floor(bounds.x - 16))
  const originY = Math.max(0, Math.floor(bounds.y - 16))
  const width = Math.min(view.width, Math.ceil(bounds.x + bounds.w + 16)) - originX
  const height = Math.min(view.height, Math.ceil(bounds.y + bounds.h + 16)) - originY
  if (width <= 0 || height <= 0) return
  const matrix = context.getTransform?.()
  const ratio = matrix ? Math.max(1, Math.min(2, matrix.a)) : 1
  const pixelsWide = Math.ceil(width * ratio)
  const pixelsHigh = Math.ceil(height * ratio)
  scratch ??= offscreenCanvas(pixelsWide, pixelsHigh)
  if (scratch.width < pixelsWide) scratch.width = Math.ceil(pixelsWide / 128) * 128
  if (scratch.height < pixelsHigh) scratch.height = Math.ceil(pixelsHigh / 128) * 128
  const target = scratch.getContext('2d')!
  target.save()
  target.setTransform(1, 0, 0, 1, 0, 0)
  target.clearRect(0, 0, pixelsWide, pixelsHigh)
  target.setTransform(ratio, 0, 0, ratio, -originX * ratio, -originY * ratio)
  target.lineCap = target.lineJoin = 'round'
  paint(target)

  const [left, top, right = left, bottom = top] = rect
  const vertical = bottom - top > right - left
  const length = vertical ? bottom - top + 1 : right - left + 1
  const middleX = (left + right) / 2
  const middleY = (top + bottom) / 2
  const start = vertical ? view.project(middleX, top - 0.5) : view.project(left - 0.5, middleY)
  const end = vertical ? view.project(middleX, bottom + 0.5) : view.project(right + 0.5, middleY)
  const tint = target.createLinearGradient(...start, ...end)
  for (let index = 0; index < length; index++) {
    let alpha = 255
    const crossStart = vertical ? left : top
    const crossEnd = vertical ? right : bottom
    for (let cross = crossStart; cross <= crossEnd; cross++) {
      const value = vertical ? cellFogAlpha(state, cross, top + index) : cellFogAlpha(state, left + index, cross)
      alpha = Math.min(alpha, value)
    }
    tint.addColorStop((index + 0.5) / length, 'rgba(30,22,21,' + alpha / 255 + ')')
  }
  target.globalCompositeOperation = 'source-atop'
  target.fillStyle = tint
  target.fillRect(originX, originY, width, height)
  target.restore()
  context.save()
  context.globalAlpha *= opacity
  context.drawImage(scratch, 0, 0, pixelsWide, pixelsHigh, originX, originY, width, height)
  context.restore()
}
