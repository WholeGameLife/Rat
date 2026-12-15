import { map, mouse, type Point } from '../core/config'
import { exploredCell, mouseTerrain, same } from '../core/grid'
import type { Run } from '../core/model'
import { terrainLight } from '../core/perception'
import { offscreenCanvas } from '../platform/host'
import type { Ctx } from './paint'

const width = map.bounds[2] + 1
const height = map.bounds[3] + 1
const night = '#19192e'

// One texel per cell. Canvas interpolation feathers both the shadow edges and the remembered trail.
class Fog {
  private mask = offscreenCanvas(width, height)
  private layer = this.mask.getContext('2d')!
  private lastRun?: Run
  private lastPos: Point = []
  private openings = 0

  private update(run: Run) {
    const c = this.layer
    const [x, y] = run.pos
    const { range } = mouse.vision
    const terrain = mouseTerrain(run)
    c.globalAlpha = 1
    c.fillStyle = night
    c.fillRect(0, 0, width, height)
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        if (!exploredCell(run.explored, row * width + col)) continue
        const near = Math.abs(x - col) <= range && Math.abs(y - row) <= range
        const light = near ? terrainLight(run.pos, col, row, terrain) : 0
        c.clearRect(col, row, 1, 1)
        c.globalAlpha = 0.76 * (1 - light)
        c.fillRect(col, row, 1, 1)
      }
    }
    this.lastRun = run
    this.openings = run.breaches.length
    this.lastPos = [x, y]
  }

  draw(c: Ctx, run: Run, tile: number) {
    if (this.lastRun !== run || !same(this.lastPos, run.pos) || this.openings !== run.breaches.length) this.update(run)
    c.imageSmoothingEnabled = true
    c.drawImage(this.mask, -tile / 2, -tile / 2, width * tile, height * tile)
  }
}

// Lazily allocate the mask after WeChat has created its screen canvas.
let fog: Fog | undefined
export function drawFog(c: Ctx, run: Run, tile: number) {
  fog ??= new Fog()
  fog.draw(c, run, tile)
}
