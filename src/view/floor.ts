import { levelOf, type Level } from '../core/level'
import type { Run } from '../core/model'
import { offscreenCanvas } from '../platform/host'
import { drawClampedFogStrip, fogColor, fogMask } from './fog'
import type { Ctx } from './paint'
import { type RoomView, tile } from './perspective'
import { drawDistricts } from './wayfinding'

// The illustrated weave and floorboards are static. Cache a few steps beyond
// the viewport, so walking only changes which part of the print is sampled.
const rowHeight = 42
let floor: { map: Level; left: number; top: number; canvas: HTMLCanvasElement } | undefined

function floorPrint(run: Run, view: RoomView) {
  const map = levelOf(run)
  if (floor && floor.map === map && view.left >= floor.left && view.top >= floor.top &&
      view.right <= floor.left + floor.canvas.width / tile && view.near <= floor.top + floor.canvas.height / rowHeight) {
    return floor
  }
  const left = Math.floor(view.left) - 3
  const top = Math.floor(view.top) - 3
  const w = Math.ceil(view.right - view.left + 7) * tile
  const h = Math.ceil(view.near - view.top + 7) * rowHeight
  const canvas = floor?.canvas ?? offscreenCanvas(w, h)
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const layer = canvas.getContext('2d')!
  layer.lineJoin = layer.lineCap = 'round'
  layer.save()
  layer.scale(1, rowHeight / tile)
  layer.translate(-left * tile, -top * tile)
  drawDistricts(layer, run, tile, [left * tile, top * tile, left * tile + w, (top + h / rowHeight) * tile])
  layer.restore()
  floor = { map, left, top, canvas }
  return floor
}

export function drawFloor(c: Ctx, run: Run, view: RoomView) {
  const { width, height, horizon } = view
  const { canvas, left, top } = floorPrint(run, view)
  const fog = fogMask(run)
  const [, , east, south] = levelOf(run).bounds
  const floorTop = Math.max(0, Math.floor(horizon))
  const floorHeight = height - floorTop
  if (floorHeight <= 0) return
  c.save()
  c.imageSmoothingEnabled = true
  // Sample the flat ground plane in crisp horizontal strips using the exact
  // pinhole inverse so floor lines stay straight and match every upright sprite.
  for (let y = floorTop; y < height; y += 2) {
    const row = view.groundY(y)
    const end = view.groundY(y + 2.6)
    const middle = (row + end) / 2
    const x = view.groundX(0, middle)
    const span = view.groundX(width, middle) - x
    c.drawImage(canvas, (x - left) * tile, (row - top) * rowHeight, span * tile, (end - row) * rowHeight, 0, y, width, 2.6)
    drawClampedFogStrip(c, fog, x + 0.5, row + 0.5, span, end - row, 0, y, width, 2.6)
  }
  // Seal the exterior beyond the outer walls with the same deep fog tone.
  c.fillStyle = fogColor
  const topRow = view.groundY(floorTop)
  const botRow = view.groundY(height)
  for (const side of [0, east]) {
    const edge = side ? width : 0
    c.beginPath()
    c.moveTo(edge, floorTop)
    c.lineTo(...view.project(side, topRow))
    c.lineTo(...view.project(side, botRow))
    c.lineTo(edge, height)
    c.fill()
  }
  const bottom = view.screenY(south + 0.5)
  if (bottom < height) c.fillRect(0, bottom, width, height - bottom)
  c.restore()
}
