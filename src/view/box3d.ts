import type { Site, Vec } from '../core/config'
import type { Level } from '../core/level'
import { gradient, hatch, ink, oval, shape, stroke, type Ctx } from './paint'
import { frontQuad, lerpPt, pt3, rowStep, scaleAtV, sideQuad, tile, topQuad, type Box3D } from './perspective'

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
  if (site.id === 'K2') return { rise: 160, headroom: 16 }
  if (tallCoolerIds.has(site.id)) return { rise: 142, headroom: 18 }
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
  const s = b.sFront
  const dx = 9 * s * stretch
  const dy = 7 * s * stretch
  const cast: Vec[] = [
    [b.bl[0] - 2 * b.sBack, b.bl[1] + 1 * b.sBack],
    [b.br[0] + dx * 0.7, b.br[1] + dy * 0.5],
    [b.fr[0] + dx, b.fr[1] + dy],
    [b.fl[0] - 3 * s, b.fl[1] + dy],
  ]
  shape(c, cast, 'rgba(33,17,15,0.28)')
  hatchQuad(c, cast, Math.max(4.5, 6 * s), 'rgba(33,17,15,0.18)', 0.52)
  const contact: Vec[] = [
    [b.bl[0] - 1 * b.sBack, b.bl[1]],
    [b.br[0] + 1 * b.sBack, b.br[1]],
    [b.fr[0] + 2 * s, b.fr[1] + 3 * s],
    [b.fl[0] - 2 * s, b.fl[1] + 3 * s],
  ]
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
  const weight = (opts.weight ?? 2.4) * Math.max(0.72, Math.min(1.15, b.sFront))

  if (b.cheek !== 0) {
    const sideU = b.cheek > 0 ? u1 : u0
    const sq: Vec[] = b.cheek > 0
      ? [pt3(b, sideU, v1, z1), pt3(b, sideU, v0, z1), pt3(b, sideU, v0, z0), pt3(b, sideU, v1, z0)]
      : [pt3(b, sideU, v0, z1), pt3(b, sideU, v1, z1), pt3(b, sideU, v1, z0), pt3(b, sideU, v0, z0)]
    const sb = quadBounds(sq)
    const sideFill = opts.sideDark ? gradient(c, sb.y, sb.y + sb.h, opts.side, opts.sideDark) : opts.side
    shape(c, sq, sideFill, line, weight * 0.92)
    if (opts.hatchSide !== false) {
      hatchQuad(c, sq, Math.max(4.5, 5.5 * b.sFront), 'rgba(22,12,10,0.22)', b.cheek > 0 ? -0.6 : 0.6)
    }
  }

  const fq = frontQuad(b, u0, u1, z0, z1, v1)
  const fb = quadBounds(fq)
  const frontFill = opts.frontDark ? gradient(c, fb.y, fb.y + fb.h, opts.front, opts.frontDark) : opts.front
  shape(c, fq, frontFill, line, weight)
  if (opts.hatchFront) {
    const lower = frontQuad(b, u0 + 0.02, u1 - 0.02, z0, z0 + (z1 - z0) * 0.24, v1)
    hatchQuad(c, lower, Math.max(4.5, 5.5 * b.sFront), 'rgba(26,14,12,0.18)', -0.52)
  }

  const tq = topQuad(b, u0, u1, v0, v1, z1)
  const tb = quadBounds(tq)
  const topFill = opts.topDark ? gradient(c, tb.y, tb.y + tb.h, opts.topDark, opts.top) : opts.top
  shape(c, tq, topFill, line, weight * 0.95)
  if (opts.highlight) {
    stroke(c, opts.highlight, Math.max(1.1, 1.5 * b.sFront), lerpPt(tq[3], tq[0], 0.08), lerpPt(tq[2], tq[1], 0.08))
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
  shape(c, sq, fill, line, weight * Math.max(0.7, b.sFront))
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
  const s = scaleAtV(b, v)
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
