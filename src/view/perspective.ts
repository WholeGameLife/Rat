import { rules, type Point, type Vec } from '../core/config'
import { levelOf } from '../core/level'
import type { Run } from '../core/model'

export const worldScale = 1.2
export const tile = (960 / rules.viewSteps[0]) * worldScale
export const rowStep = 35
// Keep the camera close to the mouse so nearby furniture and walls establish
// the player's scale instead of presenting the room like a tabletop map.
export const perspectiveK = 0.06
export const defaultPitch = 0.54
export const minPitch = 0.4
export const maxPitch = 0.78
// A mouse-height camera should fill the screen with nearby geometry. This is
// a projection zoom, so map coordinates and collision dimensions stay intact.
export const cameraZoom = 1.42
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export function normalizeYaw(angle: number) {
  let a = (angle + Math.PI) % (Math.PI * 2)
  if (a <= 0) a += Math.PI * 2
  return a - Math.PI
}

export type Box3D = {
  x: number
  y: number
  w: number
  h: number
  cols: number
  rows: number
  sBack: number
  sFront: number
  view: RoomView
  rise: number
  ellipseRatio: number
  elevBack: number
  elevFront: number
  bl: Vec
  br: Vec
  fl: Vec
  fr: Vec
  tbl: Vec
  tbr: Vec
  tfl: Vec
  tfr: Vec
  cheek: -1 | 0 | 1
  visSouth: boolean
  visNorth: boolean
  visEast: boolean
  visWest: boolean
  bounds: [number, number, number, number]
}

export const lerpPt = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]

export function depthAtUV(model: Box3D, across: number, along: number) {
  const [west, north, east, south] = model.bounds
  return model.view.cameraDepth(west + across * (east - west), north + along * (south - north))
}

export function scaleAtUV(model: Box3D, across: number, along: number, elevation = 0) {
  return model.view.scaleAtCy(depthAtUV(model, across, along), elevation * model.rise)
}

export function scaleAtV(box: Box3D, vertical: number) {
  return scaleAtUV(box, 0.5, vertical)
}

export function pt3(box: Box3D, horizontal: number, vertical: number, elevation: number): Vec {
  const [left, top, right, bottom] = box.bounds
  const point = box.view.project3D(left + horizontal * (right - left), top + vertical * (bottom - top), elevation * box.rise)
  return [point[0] - box.x, point[1] - box.y]
}

export function roundSection(model: Box3D, across: number, along: number) {
  const [west, north, east, south] = model.bounds
  const col = west + across * (east - west)
  const row = north + along * (south - north)
  const offsetX = (model.view.camX - col) * tile
  const offsetY = (model.view.camY - row) * tile
  const bearing = Math.atan2(offsetY, offsetX)
  const distance = Math.hypot(offsetX, offsetY)
  const at = (radius: number, angle: number, elevation: number): Vec => {
    const projected = model.view.project3D(col + radius * Math.cos(angle) / tile, row + radius * Math.sin(angle) / tile, elevation * model.rise)
    return [projected[0] - model.x, projected[1] - model.y]
  }
  const visible = (angle: number, radius: number) => Math.cos(angle - bearing) * distance > radius
  const arc = (radius: number, elevation: number, full = false) => {
    const halfAngle = full ? Math.PI : Math.acos(clamp(radius / distance, 0, 1))
    const segments = full ? 48 : 24
    return Array.from({ length: segments + 1 }, (_, index) => at(radius, bearing + halfAngle * (1 - 2 * index / segments), elevation))
  }
  return { at, visible, arc }
}

export function frontQuad(box: Box3D, u0: number, u1: number, z0: number, z1: number, v = 1): Vec[] {
  return [
    pt3(box, u0, v, z1),
    pt3(box, u1, v, z1),
    pt3(box, u1, v, z0),
    pt3(box, u0, v, z0),
  ]
}

export function backQuad(box: Box3D, u0: number, u1: number, z0: number, z1: number, v = 0): Vec[] {
  return [
    pt3(box, u1, v, z1),
    pt3(box, u0, v, z1),
    pt3(box, u0, v, z0),
    pt3(box, u1, v, z0),
  ]
}

export function topQuad(box: Box3D, u0: number, u1: number, v0: number, v1: number, z = 1): Vec[] {
  return [
    pt3(box, u0, v0, z),
    pt3(box, u1, v0, z),
    pt3(box, u1, v1, z),
    pt3(box, u0, v1, z),
  ]
}

export function sideQuad(box: Box3D, side: -1 | 1, v0: number, v1: number, z0: number, z1: number, u = side > 0 ? 1 : 0): Vec[] {
  return side > 0
    ? [
        pt3(box, u, v1, z1),
        pt3(box, u, v0, z1),
        pt3(box, u, v0, z0),
        pt3(box, u, v1, z0),
      ]
    : [
        pt3(box, u, v0, z1),
        pt3(box, u, v1, z1),
        pt3(box, u, v1, z0),
        pt3(box, u, v0, z0),
      ]
}

export function projectBox(view: RoomView, rect: Point, rise: number, headroom = 0, inset = 0.18): Box3D {
  const [west, north, east, south] = rect
  const left = west - 0.5
  const right = east + 0.5
  const back = north - 0.5
  const front = south + 0.5 - inset
  const mid = (left + right) / 2
  const bottom = [view.project(left, back), view.project(right, back), view.project(left, front), view.project(right, front)]
  const top = [view.project3D(left, back, rise), view.project3D(right, back, rise),
    view.project3D(left, front, rise), view.project3D(right, front, rise)]
  const corners = [...bottom, ...top]
  if (headroom) {
    for (const col of [left, right]) {
      for (const row of [back, front]) corners.push(view.project3D(col, row, rise + headroom))
    }
  }
  const screenX = corners.map(point => point[0])
  const screenY = corners.map(point => point[1])
  const originX = Math.min(...screenX) - 12
  const originY = Math.min(...screenY) - 12
  const shift = (point: Vec): Vec => [point[0] - originX, point[1] - originY]
  const visEast = view.camX > right
  const visWest = view.camX < left
  return {
    view,
    x: originX,
    y: originY,
    w: Math.max(...screenX) - originX + 12,
    h: Math.max(...screenY) - originY + 16,
    cols: east - west + 1,
    rows: south - north + 1,
    sBack: view.scaleAtPoint(mid, back),
    sFront: view.scaleAtPoint(mid, front),
    rise,
    ellipseRatio: view.ellipseRatio,
    elevBack: view.project(mid, back)[1] - view.project3D(mid, back, rise)[1],
    elevFront: view.project(mid, front)[1] - view.project3D(mid, front, rise)[1],
    bl: shift(bottom[0]), br: shift(bottom[1]), fl: shift(bottom[2]), fr: shift(bottom[3]),
    tbl: shift(top[0]), tbr: shift(top[1]), tfl: shift(top[2]), tfr: shift(top[3]),
    cheek: visEast ? 1 : visWest ? -1 : 0,
    visEast,
    visWest,
    visNorth: view.camY < back,
    visSouth: view.camY > front,
    bounds: [left, back, right, front],
  }
}

const originRatio = 0.62
const followRate = 7.5
const minDepthDenom = 0.25

function clampFocus(run: Run, width: number, height: number): Vec {
  const [west, north, east, south] = levelOf(run).bounds
  const insetX = Math.min(6, width / (2 * tile * cameraZoom) - 1, (east - west) / 2)
  const insetY = Math.min(6.4, (south - north) / 2, height * 0.012)
  return [clamp(run.pos[0], west + insetX, east - insetX), clamp(run.pos[1], north + insetY, south - insetY)]
}

function framePlayer(run: Run, width: number, height: number, edge: number, focus: Vec, yaw: number, pitch: number): Vec {
  const cosine = Math.cos(yaw)
  const sine = Math.sin(yaw)
  const deltaX = run.pos[0] - focus[0]
  const deltaY = run.pos[1] - focus[1]
  const across = deltaX * cosine + deltaY * sine
  const along = -deltaX * sine + deltaY * cosine
  const step = tile * Math.sin(pitch) * cameraZoom
  const factor = perspectiveK * Math.cos(pitch) / Math.cos(defaultPitch)
  const limit = (offset: number) => offset / (step + factor * offset)
  const depth = clamp(along, limit(height * (0.28 - originRatio)), limit(height * (0.79 - originRatio)))
  const span = (width * 0.32 - edge) * (1 - factor * depth) / (tile * cameraZoom)
  const lateral = clamp(across, -span, span)
  if (depth === along && lateral === across) return focus
  return [run.pos[0] - lateral * cosine + depth * sine, run.pos[1] - lateral * sine - depth * cosine]
}

type OrbitDrag = { id: number; x: number; y: number; moved: boolean; site?: string }

export class RoomCamera {
  private run?: Run
  private x = 0
  private y = 0
  private lastTime = 0
  private drag?: OrbitDrag
  yaw = 0
  pitch = defaultPitch

  orbit(horizontal: number, vertical: number) {
    this.yaw = normalizeYaw(this.yaw + horizontal)
    this.pitch = clamp(this.pitch + vertical, minPitch, maxPitch)
  }

  reset() {
    this.cancelDrag()
    this.yaw = 0
    this.pitch = defaultPitch
  }

  beginDrag(id: number, x: number, y: number, site?: string) {
    this.drag ??= { id, x, y, site, moved: false }
  }

  dragTo(id: number, x: number, y: number) {
    const drag = this.drag
    if (drag?.id !== id) return
    const dx = x - drag.x
    const dy = y - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 7) return
    drag.moved = true
    this.orbit(dx * Math.PI / 400, dy * 0.0028)
    drag.x = x
    drag.y = y
  }

  endDrag(id: number, x: number, y: number, cancel: boolean) {
    const drag = this.drag
    if (drag?.id !== id) return
    if (!cancel) this.dragTo(id, x, y)
    this.cancelDrag()
    return cancel || drag.moved ? undefined : drag.site
  }

  cancelDrag() {
    this.drag = undefined
  }

  worldDirection(horizontal: number, vertical: number): Vec {
    const cosine = Math.cos(this.yaw)
    const sine = Math.sin(this.yaw)
    return [horizontal * cosine - vertical * sine, horizontal * sine + vertical * cosine]
  }

  focus(run: Run, width: number, height: number, edge: number, time: number): Vec {
    const [targetX, targetY] = clampFocus(run, width, height)
    const elapsed = clamp(time - this.lastTime, 0, 0.1)
    this.lastTime = time
    if (this.run !== run || Math.hypot(targetX - this.x, targetY - this.y) > 12) {
      this.run = run
      this.x = targetX
      this.y = targetY
    } else {
      const alpha = 1 - Math.exp(-followRate * elapsed)
      this.x += (targetX - this.x) * alpha
      this.y += (targetY - this.y) * alpha
    }
    return framePlayer(run, width, height, edge, [this.x, this.y], this.yaw, this.pitch)
  }
}

export class RoomView {
  readonly footX: number
  readonly footY: number
  readonly originY: number
  readonly focusX: number
  readonly focusY: number
  readonly yaw: number
  readonly pitch: number
  readonly cos: number
  readonly sin: number
  readonly stepY: number
  readonly k: number
  readonly verticalScale: number
  readonly ellipseRatio: number
  readonly camX: number
  readonly camY: number
  readonly left: number
  readonly right: number
  readonly top: number
  private readonly heightFactor: number
  readonly near: number
  readonly far: number
  readonly horizon: number
  readonly floorTop: number

  constructor(
    run: Run,
    readonly width: number,
    readonly height: number,
    edge: number,
    focus?: Vec,
    yaw = 0,
    pitch = defaultPitch,
  ) {
    this.originY = height * originRatio
    this.yaw = yaw
    this.pitch = clamp(pitch, minPitch, maxPitch)
    this.cos = Math.cos(this.yaw)
    this.sin = Math.sin(this.yaw)
    this.ellipseRatio = Math.sin(this.pitch)
    this.stepY = tile * this.ellipseRatio
    this.verticalScale = Math.cos(this.pitch) / Math.cos(defaultPitch)
    this.k = perspectiveK * this.verticalScale
    const target = focus ?? framePlayer(run, width, height, edge, clampFocus(run, width, height), yaw, this.pitch)
    this.focusX = target[0]
    this.focusY = target[1]
    const distance = Math.cos(defaultPitch) / perspectiveK
    const horizontalDistance = distance * Math.cos(this.pitch)
    this.heightFactor = Math.sin(this.pitch) / (distance * tile * Math.cos(defaultPitch))
    this.camX = this.focusX - horizontalDistance * this.sin
    this.camY = this.focusY + horizontalDistance * this.cos
    const [west, north, east, south] = levelOf(run).bounds
    const farX = this.sin > 0 ? east - 0.5 : west + 0.5
    const farY = this.cos > 0 ? north + 0.5 : south - 0.5
    this.far = this.focusY + this.cameraDepth(farX, farY)
    this.horizon = this.screenY(this.far)
    this.floorTop = Math.max(0, Math.floor(this.horizon) - 1)
    const corners = [
      this.screenToGround(0, this.floorTop),
      this.screenToGround(width, this.floorTop),
      this.screenToGround(0, height),
      this.screenToGround(width, height),
    ]
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const [cx, cy] of corners) {
      if (cx < minX) minX = cx
      if (cx > maxX) maxX = cx
      if (cy < minY) minY = cy
      if (cy > maxY) maxY = cy
    }
    this.left = minX - 2.5
    this.right = maxX + 2.5
    this.top = minY - 2.5
    this.near = maxY + 2.5
    const [footX, footY] = this.project(run.pos[0], run.pos[1])
    this.footX = footX
    this.footY = footY
  }

  toCamera(x: number, y: number): Vec {
    return this.rotateVector(x - this.focusX, y - this.focusY)
  }

  rotateVector(dx: number, dy: number): Vec {
    return [dx * this.cos + dy * this.sin, -dx * this.sin + dy * this.cos]
  }


  scaleAtCy(cy: number, elevation = 0) {
    return cameraZoom / Math.max(minDepthDenom, 1 - this.k * cy - elevation * this.heightFactor)
  }

  scaleAtPoint(x: number, y: number) {
    const [, cy] = this.toCamera(x, y)
    return this.scaleAtCy(cy)
  }

  cameraDepth(x: number, y: number) {
    return this.toCamera(x, y)[1]
  }

  groundCy(screenY: number) {
    const py = screenY - this.originY
    return py / Math.max(1e-6, cameraZoom * this.stepY + this.k * py)
  }

  scaleAt(row: number) {
    return this.scaleAtCy(row - this.focusY)
  }

  screenY(row: number) {
    return this.originY + (row - this.focusY) * this.stepY * this.scaleAt(row)
  }

  groundY(screenY: number) {
    return this.focusY + this.groundCy(screenY)
  }

  groundX(screenX: number, row: number) {
    return this.focusX + (screenX - this.width / 2) / (tile * this.scaleAt(row))
  }

  screenToGround(screenX: number, screenY: number): Vec {
    const cy = this.groundCy(screenY)
    const s = this.scaleAtCy(cy)
    const cx = (screenX - this.width / 2) / (tile * s)
    return [
      this.focusX + cx * this.cos - cy * this.sin,
      this.focusY + cx * this.sin + cy * this.cos,
    ]
  }


  project3D(x: number, y: number, z = 0): Vec {
    const [cx, cy] = this.toCamera(x, y)
    const scale = this.scaleAtCy(cy, z)
    return [
      this.width / 2 + cx * tile * scale,
      this.originY + (cy * this.stepY - z * this.verticalScale) * scale,
    ]
  }

  project(x: number, y: number): Vec {
    return this.project3D(x, y, 0)
  }

  ring([x, y]: Point, radius: number, fraction = 1) {
    const steps = Math.ceil(fraction * 64)
    const arc: Vec[] = []
    for (let i = 0; i <= steps; i++) {
      const angle = (i / Math.max(steps, 1) * fraction - 0.25) * 2 * Math.PI
      arc.push(this.project(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius))
    }
    return arc
  }

  contains([left, top, right = left, bottom = top]: Point) {
    return right >= this.left - 1 && left <= this.right + 1 && bottom >= this.top - 1 && top <= this.near + 1
  }
}
