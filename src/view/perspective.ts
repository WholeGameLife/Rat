import { rules, type Point, type Vec } from '../core/config'
import { levelOf } from '../core/level'
import type { Run } from '../core/model'

export const worldScale = 1.2
export const tile = (960 / rules.viewSteps[0]) * worldScale
export const rowStep = 35
// True planar pinhole perspective factor (cos(pitch) / cameraDistance):
// keeps ground lines straight while giving Don't Starve-style 2.5D depth.
export const perspectiveK = 0.024
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export type Box3D = {
  x: number
  y: number
  w: number
  h: number
  cols: number
  rows: number
  sBack: number
  sFront: number
  rise: number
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
}

export const lerpPt = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]

export function bilerp(bl: Vec, br: Vec, fl: Vec, fr: Vec, u: number, v: number): Vec {
  return lerpPt(lerpPt(bl, br, u), lerpPt(fl, fr, u), v)
}

export function scaleAtV(box: Box3D, v: number) {
  return box.sBack + (box.sFront - box.sBack) * v
}

export function pt3(box: Box3D, u: number, v: number, z: number): Vec {
  const base = bilerp(box.bl, box.br, box.fl, box.fr, u, v)
  if (z === 0) return base
  const top = bilerp(box.tbl, box.tbr, box.tfl, box.tfr, u, v)
  return lerpPt(base, top, z)
}

export function frontQuad(box: Box3D, u0: number, u1: number, z0: number, z1: number, v = 1): Vec[] {
  return [
    pt3(box, u0, v, z1),
    pt3(box, u1, v, z1),
    pt3(box, u1, v, z0),
    pt3(box, u0, v, z0),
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

export function sideQuad(box: Box3D, side: -1 | 1, v0: number, v1: number, z0: number, z1: number): Vec[] {
  const u = side > 0 ? 1 : 0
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

export function projectBox(view: RoomView, rect: Point, rise: number, headroom = 0): Box3D {
  const [l, t, r, b] = rect
  const cols = r - l + 1
  const rows = b - t + 1
  const back = t - 0.5
  const front = b + 0.32
  const sBack = view.scaleAt(back)
  const sFront = view.scaleAt(front)
  const BL = view.project(l - 0.5, back)
  const BR = view.project(r + 0.5, back)
  const FL = view.project(l - 0.5, front)
  const FR = view.project(r + 0.5, front)
  const elevBack = rise * sBack
  const elevFront = rise * sFront
  const TBL: Vec = [BL[0], BL[1] - elevBack]
  const TBR: Vec = [BR[0], BR[1] - elevBack]
  const TFL: Vec = [FL[0], FL[1] - elevFront]
  const TFR: Vec = [FR[0], FR[1] - elevFront]
  const pad = Math.max(8 * sFront, 6)
  const x = Math.min(BL[0], FL[0]) - pad
  const maxX = Math.max(BR[0], FR[0]) + pad
  const y = Math.min(TBL[1], TFL[1]) - headroom * Math.max(sBack, sFront) - pad
  const maxY = Math.max(FL[1], FR[1]) + Math.max(12 * sFront, pad)
  const shift = (p: Vec): Vec => [p[0] - x, p[1] - y]
  const midX = view.width / 2
  const cheek: -1 | 0 | 1 = BR[0] < midX - 4 ? 1 : BL[0] > midX + 4 ? -1 : 0
  return {
    x,
    y,
    w: Math.max(1, maxX - x),
    h: Math.max(1, maxY - y),
    cols,
    rows,
    sBack,
    sFront,
    rise,
    elevBack,
    elevFront,
    bl: shift(BL),
    br: shift(BR),
    fl: shift(FL),
    fr: shift(FR),
    tbl: shift(TBL),
    tbr: shift(TBR),
    tfl: shift(TFL),
    tfr: shift(TFR),
    cheek,
  }
}

const originRatio = 0.65
const northWallMargin = 155
const followRate = 7.5
const minDepthDenom = 0.25

function dyFromScreenOffset(py: number) {
  return py / (rowStep + perspectiveK * py)
}

function cameraBounds(run: Run, width: number, height: number) {
  const [west, north, east, south] = levelOf(run).bounds
  const originY = height * originRatio
  const insetX = Math.max(1, width / (2 * tile) - 0.8)
  const minX = west + insetX
  const maxX = east - insetX
  const minY = north + 0.5 - dyFromScreenOffset(northWallMargin - originY)
  const maxY = south + 0.5 - dyFromScreenOffset(height - originY)
  return {
    minX: minX <= maxX ? minX : (west + east) / 2,
    maxX: minX <= maxX ? maxX : (west + east) / 2,
    minY: minY <= maxY ? minY : (north + south) / 2,
    maxY: minY <= maxY ? maxY : (north + south) / 2,
  }
}

export function clampFocus(run: Run, width: number, height: number, x: number, y: number): Vec {
  const { minX, maxX, minY, maxY } = cameraBounds(run, width, height)
  return [clamp(x, minX, maxX), clamp(y, minY, maxY)]
}

// Smoothly follows the mouse with exponential damping and clamps to the map edges,
// so the character visibly initiates movement while the camera glides continuously.
export class RoomCamera {
  private run?: Run
  private width = 0
  private height = 0
  private x = 0
  private y = 0
  private lastTime = 0

  focus(run: Run, width: number, height: number, _edge: number, time: number): Vec {
    const [targetX, targetY] = clampFocus(run, width, height, run.pos[0], run.pos[1])
    if (this.run !== run || width !== this.width || height !== this.height) {
      this.run = run
      this.width = width
      this.height = height
      this.x = targetX
      this.y = targetY
      this.lastTime = time
      return [this.x, this.y]
    }
    const dt = time >= this.lastTime ? Math.min(0.1, time - this.lastTime) : 0
    this.lastTime = time
    if (Math.hypot(targetX - this.x, targetY - this.y) > 12) {
      this.x = targetX
      this.y = targetY
      return [this.x, this.y]
    }
    if (dt > 0) {
      const alpha = 1 - Math.exp(-followRate * dt)
      this.x += (targetX - this.x) * alpha
      this.y += (targetY - this.y) * alpha
      if (Math.abs(targetX - this.x) < 1e-4) this.x = targetX
      if (Math.abs(targetY - this.y) < 1e-4) this.y = targetY
    }
    return [this.x, this.y]
  }
}

// True planar 2.5D pinhole projection (like Don't Starve): straight ground
// lines converge cleanly with natural depth scaling and no cylinder warping.
export class RoomView {
  readonly footX: number
  readonly footY: number
  readonly originY: number
  readonly focusX: number
  readonly focusY: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly far: number
  readonly near: number
  readonly horizon: number

  constructor(run: Run, readonly width: number, readonly height: number, _edge: number, focus?: Vec) {
    this.originY = height * originRatio
    const [focusX, focusY] = focus ?? clampFocus(run, width, height, run.pos[0], run.pos[1])
    this.focusX = focusX
    this.focusY = focusY
    const map = levelOf(run)
    this.far = map.bounds[1] + 0.5
    this.horizon = this.screenY(this.far)
    this.top = Math.max(this.far, this.groundY(0) - 1)
    this.near = this.groundY(height) + 1.5
    const halfSpan = width / (2 * tile * this.scaleAt(this.top))
    this.left = this.focusX - halfSpan - 1
    this.right = this.focusX + halfSpan + 1
    const [footX, footY] = this.project(run.pos[0], run.pos[1])
    this.footX = footX
    this.footY = footY
  }

  depth(y: number) {
    const dy = y - this.focusY
    return dy * rowStep * this.scaleAt(y)
  }

  screenY(y: number) {
    return this.originY + this.depth(y)
  }

  groundY(screenY: number) {
    const py = screenY - this.originY
    return this.focusY + py / Math.max(minDepthDenom * rowStep, rowStep + perspectiveK * py)
  }

  scaleAt(y: number) {
    return 1 / Math.max(minDepthDenom, 1 - perspectiveK * (y - this.focusY))
  }

  groundX(screenX: number, y = this.focusY) {
    return this.focusX + (screenX - this.width / 2) / (tile * this.scaleAt(y))
  }

  project(x: number, y: number): Vec {
    return [this.width / 2 + (x - this.focusX) * tile * this.scaleAt(y), this.screenY(y)]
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

  contains([l, t, r = l, b = t]: Point) {
    return r >= this.left - 0.5 && l <= this.right + 0.5 && b >= this.top - 1 && t <= this.near + 5
  }
}
