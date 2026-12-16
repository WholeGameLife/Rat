import { mouse, type Point } from '../core/config'
import { exploredCell, mouseTerrain, same, type Terrain } from '../core/grid'
import type { Run } from '../core/model'
import { terrainLight } from '../core/perception'
import { offscreenCanvas } from '../platform/host'
import type { Ctx } from './paint'

const night = '#19192e'
const { range } = mouse.vision

// One texel per cell. Canvas interpolation feathers both the shadow edges and the remembered trail.
class Fog {
  constructor(readonly width: number, readonly height: number) {}
  private mask = offscreenCanvas(this.width, this.height)
  private layer = this.mask.getContext('2d')!
  private alpha = new Uint8Array(this.width * this.height)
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
        const opacity = Math.round(255 * 0.76 * (1 - light))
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

  draw(c: Ctx, run: Run, tile: number, terrain: Terrain) {
    // Mouse terrain is replaced on a breach or card swipe, including while standing still.
    if (this.lastRun !== run || !same(this.lastPos, run.pos) || this.lastTerrain !== terrain) this.update(run, terrain)
    c.imageSmoothingEnabled = true
    c.drawImage(this.mask, -tile / 2, -tile / 2, this.width * tile, this.height * tile)
  }
}

// Lazily allocate the mask after WeChat has created its screen canvas.
let fog: Fog | undefined
export function drawFog(c: Ctx, run: Run, tile: number) {
  const terrain = mouseTerrain(run)
  const { width, height } = terrain
  if (!fog || fog.width !== width || fog.height !== height) fog = new Fog(width, height)
  fog.draw(c, run, tile, terrain)
}
