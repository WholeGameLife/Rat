import type { Site, Vec } from '../core/config'
import type { Level } from '../core/level'
import { gradient, hatch, ink, oval, shape, stroke, type Ctx } from './paint'
import { backQuad, frontQuad, lerpPt, pt3, rowStep, scaleAtUV, scaleAtV, sideQuad, tile, topQuad, type Box3D } from './perspective'

export const MOUSE_HEIGHT_PX = 60
export const WALL_HEIGHT_PX = 188
export const ELLIPSE_RATIO = rowStep / tile

export type HeightSpec = {
  rise: number
  headroom: number
}

const bedIds = new Set(['GS1', 'GS6', 'R3'])
const softPileIds = new Set(['LD1', 'LD3', 'O3', 'GL3'])
const diningTableIds = new Set(['D1', 'BN1', 'PR3', 'KT5', 'N3', 'H6', 'J3', 'S2'])
const tallCoolerIds = new Set(['PR4', 'KT1', 'H5', 'J2', 'J5'])
const tallCabinetIds = new Set(['LD4'])
const lockerIds = new Set(['U3', 'U4', 'U5'])
const luggageSiteIds = new Set(['BG2', 'U2', 'H7'])
const riceBarrelIds = new Set(['K1'])

export function isBedSite(site: Site) {
  return bedIds.has(site.id)
}

export function isSoftPileSite(site: Site) {
  return softPileIds.has(site.id)
}

export function isDiningTableSite(site: Site) {
  return diningTableIds.has(site.id)
}

export function isTallCoolerSite(site: Site) {
  return tallCoolerIds.has(site.id)
}

export function isLockerSite(site: Site) {
  return lockerIds.has(site.id)
}

export function isLuggageSite(site: Site) {
  return luggageSiteIds.has(site.id)
}

export function isRiceBarrelSite(site: Site) {
  return riceBarrelIds.has(site.id)
}

export function siteMetrics(site: Site, map: Level): HeightSpec {
  if (!site.solid) return { rise: 0, headroom: 0 }
  if (site.id === 'LG3') return { rise: 102, headroom: 123 }
  if (site.id === 'LG2' || site.id === 'LG4') return { rise: 92, headroom: 166 }
  if (site.id === 'K2') return { rise: 160, headroom: 16 }
  if (tallCoolerIds.has(site.id)) return { rise: 142, headroom: 18 }
  if (site.id === 'L3') return { rise: 96, headroom: 42 }
  if (site.id === 'W1') return { rise: 136, headroom: 34 }
  if (tallCabinetIds.has(site.id)) return { rise: 128, headroom: 18 }
  if (riceBarrelIds.has(site.id)) return { rise: 96, headroom: 26 }
  if (lockerIds.has(site.id)) return { rise: 90, headroom: 16 }
  if (luggageSiteIds.has(site.id)) return { rise: 70, headroom: 20 }
  if (map.id === 'metro' && site.pool === 'cabinet') return { rise: 100, headroom: 22 }
  switch (site.pool) {
    case 'keepsake':
    case 'treat':
      return { rise: 58, headroom: 26 }
    case 'basket':
      return { rise: 64, headroom: 20 }
    case 'grain':
      return { rise: 82, headroom: 20 }
    case 'toybox':
      return { rise: 76, headroom: 28 }
    case 'tray':
      return diningTableIds.has(site.id)
        ? { rise: 90, headroom: 34 }
        : { rise: 68, headroom: 30 }
    case 'soft':
      if (bedIds.has(site.id)) return { rise: 66, headroom: 46 }
      if (softPileIds.has(site.id)) return { rise: 58, headroom: 18 }
      return { rise: 68, headroom: 46 }
    case 'fresh':
      return { rise: 94, headroom: 28 }
    case 'cabinet':
      return { rise: 96, headroom: 36 }
    default:
      return { rise: 72, headroom: 20 }
  }
}

export function coverMetrics(style: string): HeightSpec {
  switch (style) {
    case 'plant':
      return { rise: 68, headroom: 88 }
    case 'books':
      return { rise: 128, headroom: 18 }
    case 'dishes':
      return { rise: 102, headroom: 22 }
    case 'blocks':
      return { rise: 96, headroom: 20 }
    case 'pipe':
      return { rise: 82, headroom: 18 }
    case 'luggage':
      return { rise: 70, headroom: 20 }
    case 'carton':
    default:
      return { rise: 64, headroom: 14 }
  }
}

export function quadBounds(pts: Vec[]) {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [px, py] of pts) {
    if (px < minX) minX = px
    if (px > maxX) maxX = px
    if (py < minY) minY = py
    if (py > maxY) maxY = py
  }
  return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) }
}

export function quadSignedArea(pts: Vec[]) {
  if (pts.length < 3) return 0
  const [p0, p1, p2] = pts
  return (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])
}

export function isFrontFacing(pts: Vec[], minArea = 1.5) {
  return quadSignedArea(pts) > minArea
}

export function withFaceTransform(
  c: Ctx,
  quad: Vec[],
  w: number,
  h: number,
  paint: (target: Ctx) => void,
  clip = true,
) {
  if (!isFrontFacing(quad)) return
  const [tl, tr, br, bl] = quad
  const dx = tr[0] - tl[0]
  const dy = tr[1] - tl[1]
  const heightX = (bl[0] - tl[0] + br[0] - tr[0]) * 0.5
  const heightY = (bl[1] - tl[1] + br[1] - tr[1]) * 0.5
  if (Math.hypot(dx, dy) < 1.5 || heightY < 1.5) return
  c.save()
  if (clip) {
    c.beginPath()
    c.moveTo(tl[0], tl[1])
    c.lineTo(tr[0], tr[1])
    c.lineTo(br[0], br[1])
    c.lineTo(bl[0], bl[1])
    c.closePath()
    c.clip()
  }
  c.transform(dx / w, dy / w, heightX / h, heightY / h, tl[0], tl[1])
  paint(c)
  c.restore()
}

export function hatchQuad(
  c: Ctx,
  pts: Vec[],
  spacing = 6,
  color = 'rgba(31,23,21,0.18)',
  angle = -0.62,
) {
  const { x, y, w, h } = quadBounds(pts)
  if (w < 3 || h < 3) return
  c.save()
  c.beginPath()
  c.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1])
  c.closePath()
  c.clip()
  hatch(c, x, y, w, h, spacing, color, angle)
  c.restore()
}

export function drawBoxShadow(c: Ctx, b: Box3D, stretch = 1) {
  const s = (b.sFront + b.sBack) * 0.5
  const dx = 8 * s * stretch
  const dy = 6 * s * stretch
  const base: Vec[] = [b.bl, b.br, b.fr, b.fl]
  const cast: Vec[] = base.map(([px, py]) => [px + dx, py + dy])
  shape(c, cast, 'rgba(33,17,15,0.28)')
  hatchQuad(c, cast, Math.max(4.5, 6 * s), 'rgba(33,17,15,0.18)', 0.52)
  const cx = (b.bl[0] + b.br[0] + b.fr[0] + b.fl[0]) * 0.25
  const cy = (b.bl[1] + b.br[1] + b.fr[1] + b.fl[1]) * 0.25
  const contact: Vec[] = base.map(([px, py]) => {
    const vx = px - cx
    const vy = py - cy
    const len = Math.max(1, Math.hypot(vx, vy))
    return [px + (vx / len) * 2.5 * s, py + (vy / len) * 2.5 * s]
  })
  shape(c, contact, 'rgba(26,12,10,0.4)')
}

export type PrismOpts = {
  u0?: number
  u1?: number
  v0?: number
  v1?: number
  z0?: number
  z1?: number
  front: string
  frontDark?: string
  back?: string
  backDark?: string
  top: string
  topDark?: string
  side: string
  sideDark?: string
  line?: string
  weight?: number
  highlight?: string
  hatchFront?: boolean
  hatchSide?: boolean
}

export function drawPrism(c: Ctx, b: Box3D, opts: PrismOpts) {
  const u0 = opts.u0 ?? 0
  const u1 = opts.u1 ?? 1
  const v0 = opts.v0 ?? 0
  const v1 = opts.v1 ?? 1
  const z0 = opts.z0 ?? 0
  const z1 = opts.z1 ?? 1
  const line = opts.line ?? ink
  const sAvg = scaleAtUV(b, (u0 + u1) * 0.5, (v0 + v1) * 0.5)
  const weight = (opts.weight ?? 2.4) * Math.max(0.72, Math.min(1.15, sAvg))

  const drawVerticalFace = (
    quad: Vec[],
    topColor: string,
    botColor: string | undefined,
    faceWeight: number,
    doHatch: boolean,
    hatchAngle: number,
    lowerBand?: Vec[],
  ) => {
    if (!isFrontFacing(quad)) return
    const fb = quadBounds(quad)
    const fill = botColor ? gradient(c, fb.y, fb.y + fb.h, topColor, botColor) : topColor
    shape(c, quad, fill, line, faceWeight)
    if (doHatch) {
      hatchQuad(c, lowerBand ?? quad, Math.max(4.5, 5.5 * sAvg), lowerBand ? 'rgba(26,14,12,0.18)' : 'rgba(22,12,10,0.2)', hatchAngle)
    }
  }

  // East (u = u1) and West (u = u0) vertical faces — exact backface culling.
  const eastQ = sideQuad(b, 1, v0, v1, z0, z1, u1)
  const westQ = sideQuad(b, -1, v0, v1, z0, z1, u0)
  drawVerticalFace(eastQ, opts.side, opts.sideDark, weight * 0.94, opts.hatchSide !== false, -0.6)
  drawVerticalFace(westQ, opts.side, opts.sideDark, weight * 0.94, opts.hatchSide !== false, 0.6)

  // North back (v = v0) and South front (v = v1) vertical faces — exact backface culling.
  const northQ = backQuad(b, u0, u1, z0, z1, v0)
  const backLit = opts.back ?? opts.side
  const backDark = opts.backDark ?? opts.sideDark ?? opts.frontDark
  drawVerticalFace(northQ, backLit, backDark, weight * 0.96, opts.hatchSide !== false, 0.52)

  const southQ = frontQuad(b, u0, u1, z0, z1, v1)
  const southLower = opts.hatchFront ? frontQuad(b, u0 + 0.02, u1 - 0.02, z0, z0 + (z1 - z0) * 0.24, v1) : undefined
  drawVerticalFace(southQ, opts.front, opts.frontDark, weight, !!opts.hatchFront, -0.52, southLower)

  const tq = topQuad(b, u0, u1, v0, v1, z1)
  const tb = quadBounds(tq)
  const topFill = opts.topDark ? gradient(c, tb.y, tb.y + tb.h, opts.topDark, opts.top) : opts.top
  shape(c, tq, topFill, line, weight * 0.95)
  if (opts.highlight) {
    // Highlight whichever top rim faces the camera most cleanly.
    const edge = b.visNorth
      ? [lerpPt(tq[0], tq[3], 0.08), lerpPt(tq[1], tq[2], 0.08)]
      : [lerpPt(tq[3], tq[0], 0.08), lerpPt(tq[2], tq[1], 0.08)]
    stroke(c, opts.highlight, Math.max(1.1, 1.5 * sAvg), edge[0], edge[1])
  }
}

export function drawTopGrain(
  c: Ctx,
  b: Box3D,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  z: number,
  lines: number,
  color = 'rgba(46,22,14,0.22)',
) {
  for (let i = 1; i <= lines; i++) {
    const v = v0 + ((v1 - v0) * i) / (lines + 1)
    const p0 = pt3(b, u0 + 0.05 * (u1 - u0), v, z)
    const p1 = pt3(b, u1 - 0.05 * (u1 - u0), v, z)
    stroke(c, color, Math.max(0.9, 1.2 * scaleAtV(b, v)), p0, p1)
  }
}

export function drawSidePanelInset(
  c: Ctx,
  b: Box3D,
  v0: number,
  v1: number,
  z0: number,
  z1: number,
  fill: string,
  line = ink,
  weight = 1.6,
) {
  if (b.cheek === 0) return
  const sq = sideQuad(b, b.cheek, v0, v1, z0, z1)
  if (!isFrontFacing(sq)) return
  shape(c, sq, fill, line, weight * Math.max(0.7, (b.sFront + b.sBack) * 0.5))
}

export function drawTurnedLeg3D(
  c: Ctx,
  b: Box3D,
  u: number,
  v: number,
  zTop: number,
  widthAtUnit: number,
  fill: string,
  brassTip = '#d9a84e',
) {
  const top = pt3(b, u, v, zTop)
  const bot = pt3(b, u, v, 0)
  const s = scaleAtUV(b, u, v)
  const half = Math.max(2.6, widthAtUnit * 0.5 * s)
  const h = Math.max(4, bot[1] - top[1])
  shape(
    c,
    [
      [top[0] - half, top[1]],
      [top[0] + half, top[1]],
      [bot[0] + half * 0.78, top[1] + h * 0.58],
      [bot[0] + half * 0.55, bot[1]],
      [bot[0] - half * 0.55, bot[1]],
      [bot[0] - half * 0.78, top[1] + h * 0.58],
    ],
    fill,
    ink,
    Math.max(1.5, 2 * s),
  )
  if (brassTip) {
    const tipH = Math.max(2.5, h * 0.22)
    shape(
      c,
      [
        [bot[0] - half * 0.6, bot[1] - tipH],
        [bot[0] + half * 0.6, bot[1] - tipH],
        [bot[0] + half * 0.55, bot[1]],
        [bot[0] - half * 0.55, bot[1]],
      ],
      brassTip,
      ink,
      Math.max(1, 1.3 * s),
    )
  }
}

export function drawStudRow(c: Ctx, a: Vec, bPt: Vec, count: number, radius: number, fill = '#d9a84e') {
  if (count < 2) return
  for (let i = 0; i < count; i++) {
    const p = lerpPt(a, bPt, i / (count - 1))
    oval(c, p[0], p[1], radius, radius, fill, ink, Math.max(0.8, radius * 0.45))
  }
}
