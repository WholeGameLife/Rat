import { levelOf, type Level } from '../core/level'
import type { Run } from '../core/model'
import { offscreenCanvas } from '../platform/host'
import { fogColor, fogMask } from './fog'
import type { Ctx } from './paint'
import { type RoomView, tile } from './perspective'
import { drawDistricts } from './wayfinding'

// Cache the illustrated floor at uniform 1:1 world scale so rotating 360°
// preserves equal sharpness along every direction and avoids cache thrashing.
const cellPx = 44
let floor:
  | { map: Level; left: number; top: number; cols: number; rows: number; canvas: HTMLCanvasElement }
  | undefined

function floorPrint(run: Run, view: RoomView) {
  const map = levelOf(run)
  const [west, north, east, south] = map.bounds
  const needLeft = Math.max(west - 1, Math.floor(view.left) - 2)
  const needTop = Math.max(north - 1, Math.floor(view.top) - 2)
  const needRight = Math.min(east + 2, Math.ceil(view.right) + 2)
  const needBottom = Math.min(south + 2, Math.ceil(view.near) + 2)
  if (
    floor &&
    floor.map === map &&
    needLeft >= floor.left &&
    needTop >= floor.top &&
    needRight <= floor.left + floor.cols &&
    needBottom <= floor.top + floor.rows
  ) {
    return floor
  }
  const pad = 6
  const left = Math.max(west - 1, Math.floor(view.left) - pad)
  const top = Math.max(north - 1, Math.floor(view.top) - pad)
  const right = Math.min(east + 2, Math.ceil(view.right) + pad)
  const bottom = Math.min(south + 2, Math.ceil(view.near) + pad)
  const cols = Math.max(4, right - left)
  const rows = Math.max(4, bottom - top)
  const w = Math.ceil(cols * cellPx)
  const h = Math.ceil(rows * cellPx)
  const canvas = floor?.canvas ?? offscreenCanvas(w, h)
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const layer = canvas.getContext('2d')!
  layer.lineJoin = layer.lineCap = 'round'
  layer.save()
  layer.translate(-left * cellPx, -top * cellPx)
  drawDistricts(layer, run, cellPx, [left * cellPx, top * cellPx, (left + cols) * cellPx, (top + rows) * cellPx])
  layer.restore()
  floor = { map, left, top, cols, rows, canvas }
  return floor
}

export function drawFloor(c: Ctx, run: Run, view: RoomView) {
  const { width, height, floorTop } = view
  const { canvas, left, top, cols, rows } = floorPrint(run, view)
  const fog = fogMask(run)
  const [west, north, east, south] = levelOf(run).bounds
  c.save()
  c.fillStyle = fogColor
  c.fillRect(0, 0, width, height)
  if (floorTop >= height) {
    c.restore()
    return
  }
  c.imageSmoothingEnabled = true
  const ratio = c.getTransform?.().a || 1
  const bottomPixel = Math.ceil(height * ratio)
  let pixel = Math.floor(floorTop * ratio)
  while (pixel < bottomPixel) {
    const y = pixel / ratio
    const step = y < view.originY - 120 ? 2 : y < view.originY ? 3 : 4
    const next = Math.min(bottomPixel, pixel + Math.max(1, Math.round(step * ratio)))
    const drawH = (next - pixel) / ratio
    const cy0 = view.groundCy(y)
    const cy1 = view.groundCy(y + drawH)
    if (cy1 > cy0 + 1e-6) {
      const sMid = view.scaleAtCy((cy0 + cy1) * 0.5)
      c.save()
      c.beginPath()
      c.rect(0, y, width, drawH)
      c.clip()
      c.translate(width / 2, y)
      c.scale(tile * sMid, drawH / (cy1 - cy0))
      c.translate(0, -cy0)
      c.rotate(-view.yaw)
      c.translate(-view.focusX, -view.focusY)
      c.beginPath()
      c.rect(west + 0.5, north + 0.5, east - west - 1, south - north - 1)
      c.clip()
      c.drawImage(canvas, left, top, cols, rows)
      c.drawImage(fog, -0.5, -0.5, fog.width, fog.height)
      c.restore()
    }
    pixel = next
  }
  c.restore()
}
