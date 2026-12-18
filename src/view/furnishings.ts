import type { Site, Vec } from '../core/config'
import {
  drawPrism,
  drawSidePanelInset,
  drawStudRow,
  drawTopGrain,
  drawTurnedLeg3D,
  ELLIPSE_RATIO,
  isBedSite,
  isDiningTableSite,
  isSoftPileSite,
  isTallCoolerSite,
  quadBounds,
} from './box3d'
import {
  box,
  gradient,
  hatch,
  ink,
  inkBox,
  itemIcon,
  local,
  oval,
  palette,
  paw,
  shape,
  spark,
  stroke,
  type Ctx,
} from './paint'
import { frontQuad, pt3, scaleAtV, topQuad, type Box3D } from './perspective'

const wood = {
  walnut: '#75462c',
  walnutLight: '#975e3c',
  walnutDark: '#4d2b1b',
  walnutDeep: '#331c12',
  pumpkin: '#b46938',
  pumpkinLight: '#cd834c',
  pumpkinDark: '#874924',
} as const

const fabric = {
  rust: '#a33c34',
  rustLight: '#bc5245',
  rustDark: '#742623',
  rustDeep: '#521a1a',
  peacock: '#3f7376',
  peacockLight: '#5a9093',
  peacockDark: '#2b5156',
  peacockDeep: '#1d383d',
  cream: '#efe3cc',
  creamShade: '#dcc8a8',
} as const

const brass = {
  main: '#d9a84e',
  light: '#edd086',
  dark: '#9b6e24',
} as const

function brassScroll(c: Ctx, cx: number, cy: number, span: number, jewelColor: string = fabric.peacock) {
  const half = Math.max(14, Math.min(span * 0.42, 56))
  const scale = Math.min(0.95, half / 44)
  local(c, cx, cy, scale)
  for (const side of [-1, 1]) {
    stroke(c, ink, 4, [side * 10, 0], [side * 20, -9, side * 32, -7, side * 38, -1], [side * 42, 4, side * 33, 10, side * 27, 5])
    stroke(c, brass.main, 2, [side * 10, 0], [side * 20, -9, side * 32, -7, side * 38, -1], [side * 42, 4, side * 33, 10, side * 27, 5])
  }
  shape(c, [[0, -9], [10, 0], [0, 9], [-10, 0]], brass.main, ink, 1.8)
  shape(c, [[0, -5], [5.5, 0], [0, 5], [-5.5, 0]], jewelColor, ink, 1.2)
  c.restore()
}

function keyholePlate(c: Ctx, cx: number, cy: number, scale = 1) {
  local(c, cx, cy, scale)
  oval(c, 0, 0, 6, 8, brass.main, ink, 1.6)
  oval(c, 0, -2, 2, 2, ink)
  shape(c, [[-1.4, -1], [1.4, -1], [2.2, 4.2], [-2.2, 4.2]], ink)
  c.restore()
}

function bailPull(c: Ctx, cx: number, cy: number, width: number) {
  const half = Math.max(8, Math.min(width, 24))
  inkBox(c, cx - half, cy - 3.5, half * 2, 7, 2.5, brass.main, ink, 1.6)
  for (const side of [-1, 1]) oval(c, cx + side * (half - 4), cy, 2.6, 2.6, brass.light, ink, 1.1)
  stroke(c, ink, 3.6, [cx - half + 5, cy + 2], [cx - half + 8, cy + 8, cx + half - 8, cy + 8, cx + half - 5, cy + 2])
  stroke(c, brass.light, 1.8, [cx - half + 5, cy + 2], [cx - half + 8, cy + 8, cx + half - 8, cy + 8, cx + half - 5, cy + 2])
}

function throwPillow(c: Ctx, x: number, y: number, tilt: number, scale: number, warm: boolean) {
  local(c, x, y, scale, tilt)
  const body = warm ? wood.pumpkinLight : fabric.cream
  const shade = warm ? wood.pumpkinDark : fabric.creamShade
  const accent = warm ? fabric.rustDark : fabric.peacockDark
  shape(c, [[-22, -18], [0, -23, 22, -18], [26, 0, 22, 16], [0, 20, -22, 16], [-26, 0, -22, -18]], body, ink, 2.2)
  hatch(c, -20, 6, 40, 11, 5, 'rgba(31,23,21,0.16)', -0.5)
  box(c, -16, -13, 32, 26, 5, '', shade, 1.4)
  if (warm) paw(c, 0, 0, 0.72, accent)
  else {
    shape(c, [[0, -8], [9, 0], [0, 8], [-9, 0]], accent, ink, 1.4)
    oval(c, 0, 0, 3, 3, brass.main, ink, 1)
  }
  c.restore()
}

function drawBed(c: Ctx, b: Box3D, open: boolean) {
  const s = b.sFront
  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.1, 0.28, 12, wood.walnutDeep)
  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.92, 0.28, 13, wood.walnutDark)
  drawPrism(c, b, {
    z0: 0.18, z1: 0.44,
    front: wood.walnut, frontDark: wood.walnutDark,
    top: wood.walnutLight, side: wood.walnutDark, sideDark: wood.walnutDeep,
  })
  drawPrism(c, b, {
    v0: 0, v1: 0.16, z0: 0.35, z1: 1.56,
    front: wood.walnutLight, frontDark: wood.walnut,
    top: wood.pumpkinLight, side: wood.walnutDark, sideDark: wood.walnutDeep,
    highlight: 'rgba(244,218,166,0.45)',
  })
  const hb = quadBounds(frontQuad(b, 0.08, 0.92, 0.85, 1.42, 0.16))
  if (hb.w > 24 && hb.h > 10) box(c, hb.x, hb.y, hb.w, hb.h, 4, wood.walnutDark, brass.main, 1.4)
  drawPrism(c, b, {
    u0: 0.04, u1: 0.96, v0: 0.14, v1: 0.96, z0: 0.44, z1: 0.84,
    front: fabric.creamShade, frontDark: '#c9b38f',
    top: fabric.cream, topDark: fabric.creamShade,
    side: '#b7a17d', sideDark: '#947e5c',
  })
  drawPrism(c, b, {
    u0: 0.02, u1: 0.98, v0: 0.38, v1: 1.0, z0: 0.34, z1: 0.96,
    front: fabric.peacock, frontDark: fabric.peacockDark,
    top: fabric.peacockLight, topDark: fabric.peacock,
    side: fabric.peacockDark, sideDark: fabric.peacockDeep,
    highlight: 'rgba(235,244,238,0.35)',
  })
  shape(c, topQuad(b, 0.03, 0.97, 0.36, 0.49, 0.98), fabric.cream, ink, 1.9 * Math.min(1, s))
  const pScale = Math.min(0.95, ((b.tbr[0] - b.tbl[0]) / 230) * Math.max(0.7, b.sBack))
  for (const [u, tilt, warm] of [[0.3, -0.1, false], [0.7, 0.1, true]] as const) {
    const p = pt3(b, u, 0.25, 1.02)
    throwPillow(c, p[0], p[1], tilt, pScale, warm)
  }
  drawPrism(c, b, {
    u0: 0, u1: 1, v0: 0.93, v1: 1.0, z0: 0.16, z1: 0.62,
    front: wood.walnut, frontDark: wood.walnutDark,
    top: wood.walnutLight, side: wood.walnutDark,
  })
  if (open) {
    const lp = pt3(b, 0.68, 0.72, 1.0)
    itemIcon(c, 'lint', lp[0], lp[1], 0.7 * scaleAtV(b, 0.72))
  }
}

function drawSoftPile(c: Ctx, b: Box3D, open: boolean) {
  const layers = [
    { u0: 0.02, u1: 0.98, v0: 0.02, v1: 0.98, z0: 0.0, z1: 0.36, f: fabric.peacock, t: fabric.peacockLight, s: fabric.peacockDark },
    { u0: 0.06, u1: 0.94, v0: 0.06, v1: 0.94, z0: 0.34, z1: 0.68, f: fabric.creamShade, t: fabric.cream, s: '#b7a17d' },
    { u0: 0.1, u1: 0.9, v0: 0.1, v1: 0.9, z0: 0.66, z1: 1.0, f: fabric.rust, t: fabric.rustLight, s: fabric.rustDark },
  ]
  for (const layer of layers) {
    drawPrism(c, b, {
      u0: layer.u0, u1: layer.u1, v0: layer.v0, v1: layer.v1, z0: layer.z0, z1: layer.z1,
      front: layer.f, top: layer.t, side: layer.s,
    })
  }
  if (open) {
    const p = pt3(b, 0.55, 0.5, 1.05)
    itemIcon(c, 'lint', p[0], p[1], 0.75 * scaleAtV(b, 0.5))
  }
}

export function drawUpholstery(c: Ctx, b: Box3D, site: Site, open: boolean) {
  if (isBedSite(site)) return drawBed(c, b, open)
  if (isSoftPileSite(site)) return drawSoftPile(c, b, open)
  const couch = site.id === 'L1' || site.id === 'ST2' || site.id === 'LG1'
  const topWash = couch ? fabric.rustLight : fabric.peacockLight
  const main = couch ? fabric.rust : fabric.peacock
  const frontShade = couch ? fabric.rustDark : fabric.peacockDark
  const deep = couch ? fabric.rustDeep : fabric.peacockDeep
  const railWood = couch ? wood.walnut : wood.pumpkinDark
  const railLight = couch ? wood.walnutLight : wood.pumpkin
  const s = b.sFront

  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.14, 0.24, 13, wood.walnutDeep)
  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.9, 0.24, 14, wood.walnutDark)

  drawPrism(c, b, {
    u0: 0.03, u1: 0.97, v0: 0.06, v1: 0.96, z0: 0.18, z1: 0.36,
    front: railWood, frontDark: wood.walnutDark,
    top: railLight, side: wood.walnutDark, sideDark: wood.walnutDeep,
  })
  drawStudRow(c, pt3(b, 0.12, 0.96, 0.27), pt3(b, 0.88, 0.96, 0.27), Math.max(4, Math.min(10, b.cols)), 2.1 * s)

  drawPrism(c, b, {
    u0: 0.03, u1: 0.97, v0: 0.0, v1: 0.28, z0: 0.36, z1: 1.48,
    front: main, frontDark: frontShade,
    top: topWash, topDark: main,
    side: frontShade, sideDark: deep,
    highlight: 'rgba(255,232,190,0.35)',
  })
  drawPrism(c, b, {
    u0: 0.05, u1: 0.95, v0: 0.02, v1: 0.24, z0: 1.44, z1: 1.58,
    front: railLight, frontDark: railWood,
    top: wood.pumpkinLight, side: wood.walnutDark,
  })

  const armU = Math.min(0.16, Math.max(0.1, 0.9 / Math.max(4, b.cols)))
  const count = b.cols >= 8 ? 3 : 2
  const seatSpan = (1 - armU * 2) / count
  for (let i = 0; i < count; i++) {
    const u0 = armU + i * seatSpan + 0.008
    const u1 = armU + (i + 1) * seatSpan - 0.008
    drawPrism(c, b, {
      u0, u1, v0: 0.26, v1: 0.98, z0: 0.36, z1: 0.78,
      front: frontShade, frontDark: deep,
      top: topWash, topDark: main,
      side: deep,
      highlight: 'rgba(255,244,218,0.28)',
      hatchFront: true,
    })
    const tuft = pt3(b, (u0 + u1) * 0.5, 0.28, 1.14)
    oval(c, tuft[0], tuft[1], 3.4 * s, 3.4 * s, brass.main, ink, 1.3 * s)
  }

  const arms: Array<[number, number]> = b.cheek > 0
    ? [[0, armU], [1 - armU, 1]]
    : [[1 - armU, 1], [0, armU]]
  for (const [u0, u1] of arms) {
    drawPrism(c, b, {
      u0, u1, v0: 0.06, v1: 1.0, z0: 0.3, z1: 1.06,
      front: frontShade, frontDark: deep,
      top: topWash, topDark: main,
      side: frontShade, sideDark: deep,
    })
    const med = pt3(b, (u0 + u1) * 0.5, 1.0, 0.72)
    const r = Math.max(4, Math.min(11, (b.fr[0] - b.fl[0]) * armU * 0.32))
    oval(c, med[0], med[1], r, r, railLight, ink, 1.6 * s)
    oval(c, med[0], med[1], r * 0.45, r * 0.45, brass.main, ink, 1 * s)
  }

  const pScale = Math.min(0.88, ((b.fr[0] - b.fl[0]) / 320) * Math.max(0.75, s))
  if (pScale > 0.32) {
    const p1 = pt3(b, armU + seatSpan * 0.45, 0.52, 0.92)
    const p2 = pt3(b, 1 - armU - seatSpan * 0.45, 0.56, 0.9)
    throwPillow(c, p1[0], p1[1], -0.18, pScale, true)
    throwPillow(c, p2[0], p2[1], 0.16, pScale * 0.92, false)
  }
  if (open) {
    const p = pt3(b, 0.65, 0.85, 0.8)
    itemIcon(c, 'lint', p[0], p[1], 0.7 * s)
  }
}

function elevationTeacup(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 8, 19, 6.5, fabric.creamShade, ink, 1.8)
  oval(c, 0, 7, 14, 4.4, fabric.cream, fabric.peacock, 1.3)
  oval(c, 11, 0, 5.5, 4.8, '', ink, 3.8)
  oval(c, 11, 0, 5.5, 4.8, '', fabric.cream, 1.8)
  shape(c, [[-11, -6], [11, -6], [8.5, 6], [-8.5, 6]], fabric.cream, ink, 2)
  oval(c, 0, -6, 11, 3.6, '#6d3926', ink, 1.5)
  c.restore()
}

function candyJar(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 13, 15, 5, 'rgba(31,23,21,0.22)')
  oval(c, 0, 0, 16, 14, '#c7dfe0', ink, 2.2)
  for (const [cx, cy, col] of [[-6, 5, fabric.rust], [2, 6, brass.main], [7, 2, fabric.peacock], [-2, -2, '#d97a64'], [4, -4, '#72a889']] as const) {
    oval(c, cx, cy, 3.8, 3.3, col, ink, 1.1)
  }
  box(c, -10, -16, 20, 5.5, 2, brass.main, ink, 1.8)
  oval(c, 0, -19, 4.5, 3.6, brass.light, ink, 1.6)
  c.restore()
}

function candlestick(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 10, 11, 4, brass.dark, ink, 1.6)
  box(c, -2.8, -6, 5.6, 15, 1.8, brass.main, ink, 1.6)
  box(c, -3.2, -22, 6.4, 16, 1.4, fabric.cream, ink, 1.5)
  shape(c, [[0, -31], [4, -24], [0, -21], [-4, -24]], '#f4d275', ink, 1.3)
  c.restore()
}

function elevationPlate(c: Ctx, x: number, y: number, scale: number, kind?: 'toast' | 'cheese') {
  local(c, x, y, scale)
  oval(c, 0, 2, 22, 8.5, fabric.creamShade, ink, 2)
  oval(c, 0, 0, 21, 7.5, fabric.cream, ink, 1.8)
  oval(c, 0, 0, 15, 5.2, '', fabric.peacock, 1.4)
  if (kind) itemIcon(c, kind, 0, -4, 0.66)
  c.restore()
}

export function drawTable(c: Ctx, b: Box3D, site: Site) {
  const dining = isDiningTableSite(site)
  const s = b.sFront
  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.12, 0.82, 11, wood.walnutDeep)
  drawPrism(c, b, {
    u0: 0.1, u1: 0.9, v0: 0.14, v1: 0.86, z0: 0.24, z1: 0.34,
    front: wood.walnutDark, top: wood.walnut, side: wood.walnutDeep,
    weight: 1.8,
  })
  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.9, 0.84, 13, wood.walnut)
  if (dining && b.cols >= 10) drawTurnedLeg3D(c, b, 0.5, 0.9, 0.84, 12, wood.walnutDark)

  drawPrism(c, b, {
    u0: 0.05, u1: 0.95, v0: 0.06, v1: 0.94, z0: 0.62, z1: 0.88,
    front: wood.walnut, frontDark: wood.walnutDark,
    top: wood.walnutLight, side: wood.walnutDark, sideDark: wood.walnutDeep,
    hatchFront: true,
  })
  const apron = quadBounds(frontQuad(b, 0.08, 0.92, 0.65, 0.85, 0.94))
  if (dining && apron.w > 90) {
    const bays = b.cols >= 10 ? 3 : 2
    for (let i = 0; i < bays; i++) {
      const uMid = 0.08 + ((i + 0.5) * 0.84) / bays
      const p = pt3(b, uMid, 0.94, 0.75)
      brassScroll(c, p[0], p[1], apron.w / bays, fabric.rust)
    }
  } else if (apron.w > 46) {
    const p = pt3(b, 0.5, 0.94, 0.75)
    bailPull(c, p[0], p[1], Math.min(20, apron.w * 0.16))
  }

  drawPrism(c, b, {
    u0: -0.02, u1: 1.02, v0: -0.02, v1: 1.02, z0: 0.86, z1: 1.0,
    front: wood.walnutDark, frontDark: wood.walnutDeep,
    top: dining ? wood.walnutLight : wood.pumpkinLight,
    topDark: dining ? wood.walnut : wood.pumpkin,
    side: wood.walnutDeep,
    highlight: 'rgba(244,218,166,0.45)',
  })
  drawTopGrain(c, b, 0.02, 0.98, 0.02, 0.98, 1.0, 3)
  shape(c, topQuad(b, 0.05, 0.95, 0.06, 0.94, 1.0), '', 'rgba(217,168,78,0.55)', 1.3 * s)

  const ru0 = dining ? 0.39 : 0.36
  const ru1 = 1 - ru0
  shape(c, topQuad(b, ru0, ru1, -0.01, 1.02, 1.005), dining ? fabric.rust : fabric.peacock, ink, 1.8 * s)
  const d0 = pt3(b, ru0, 1.02, 1.0)
  const d1 = pt3(b, ru1, 1.02, 1.0)
  const d2 = pt3(b, ru1, 1.02, 0.56)
  const dTip = pt3(b, 0.5, 1.02, 0.44)
  const d3 = pt3(b, ru0, 1.02, 0.56)
  shape(c, [d0, d1, d2, dTip, d3], dining ? fabric.rustDark : fabric.peacockDark, ink, 1.9 * s)
  oval(c, dTip[0], dTip[1] + 2 * s, 2.8 * s, 3.6 * s, brass.main, ink, 1.1 * s)

  const pScale = Math.min(0.95, s * Math.min(1.05, b.cols / 5.5))
  if (dining) {
    const leftP = pt3(b, 0.22, 0.54, 1.0)
    const rightP = pt3(b, 0.78, 0.54, 1.0)
    const midP = pt3(b, 0.5, 0.44, 1.0)
    elevationPlate(c, leftP[0], leftP[1], pScale, 'toast')
    elevationPlate(c, rightP[0], rightP[1], pScale, 'cheese')
    candlestick(c, midP[0], midP[1] - 8 * pScale, pScale * 0.92)
  } else {
    const bookP = pt3(b, 0.24, 0.56, 1.0)
    local(c, bookP[0], bookP[1], pScale * 0.85, -0.06)
    inkBox(c, -20, -8, 40, 16, 2.5, fabric.rust, ink, 1.8)
    box(c, -18, 3, 36, 5, 1, fabric.cream, ink, 1.2)
    c.restore()
    const jarP = pt3(b, 0.52, 0.45, 1.0)
    candyJar(c, jarP[0], jarP[1] - 9 * pScale, pScale * 0.9)
    const cupP = pt3(b, 0.78, 0.58, 1.0)
    elevationTeacup(c, cupP[0], cupP[1] - 4 * pScale, pScale * 0.8)
  }
}

function refrigerator(c: Ctx, b: Box3D, open: boolean, vending = false) {
  const s = b.sFront
  const longSideUnit = b.rows > b.cols && b.rows >= 8
  const vEnd = longSideUnit ? 0.66 : 1.0
  const frontFace = vending ? '#3b5c63' : '#b9ccc2'
  const frontDark = vending ? '#29434a' : '#9ab3a8'
  const topFace = vending ? '#658f94' : '#dce4d4'
  const topDark = vending ? '#4d7378' : '#c6d4c4'
  const sideFace = vending ? '#243a40' : '#7a988e'
  const sideDark = vending ? '#18282c' : '#58746c'

  for (const u of [0.14, 0.86]) drawTurnedLeg3D(c, b, u, vEnd * 0.92, 0.08, 12, wood.walnutDark, '')
  drawPrism(c, b, {
    v0: 0, v1: vEnd, z0: 0.04, z1: 1.0,
    front: frontFace,
    frontDark,
    top: topFace,
    topDark,
    side: sideFace,
    sideDark,
    highlight: 'rgba(255,252,240,0.45)',
  })
  if (b.cheek !== 0) {
    const uSide = b.cheek > 0 ? 1 : 0
    if (b.rows > b.cols) {
      for (const [z0, z1] of [[0.6, 0.94], [0.09, 0.56]] as const) {
        drawSidePanelInset(c, b, 0.08, vEnd - 0.06, z0, z1, vending ? '#34535a' : '#9bb6aa', ink, 1.8)
        stroke(
          c,
          brass.main,
          Math.max(2, 3 * s),
          pt3(b, uSide, vEnd * 0.78, z0 + (z1 - z0) * 0.22),
          pt3(b, uSide, vEnd * 0.78, z1 - (z1 - z0) * 0.22),
        )
      }
    } else {
      drawSidePanelInset(c, b, 0.14, vEnd * 0.86, 0.12, 0.88, '', 'rgba(28,44,44,0.45)', 1.4)
      for (let i = 0; i < 4; i++) {
        const z = 0.16 + i * 0.055
        stroke(c, 'rgba(24,38,40,0.6)', 1.4 * s, pt3(b, uSide, 0.22, z), pt3(b, uSide, vEnd * 0.78, z))
      }
    }
  }
  const doors: Array<[number, number]> = [[0.62, 0.95], [0.09, 0.58]]
  for (const [z0, z1] of doors) {
    const dq = quadBounds(frontQuad(b, 0.07, 0.93, z0, z1, vEnd))
    inkBox(c, dq.x, dq.y, dq.w, dq.h, Math.min(7, dq.w * 0.08), vending ? '#4d767c' : '#c8d9cf', ink, 2.2 * Math.min(1, s))
    if (vending && z0 > 0.5) {
      box(c, dq.x + 6, dq.y + 6, Math.max(4, dq.w - 12), Math.max(4, dq.h - 12), 3, '#c8e0df', ink, 1.5)
    } else {
      const handleW = Math.max(6, Math.min(10, dq.w * 0.08))
      const handleH = Math.min(32 * s, dq.h * 0.45)
      inkBox(c, dq.x + 8 * s, dq.y + (dq.h - handleH) * 0.5, handleW, handleH, 3, brass.main, ink, 1.6)
    }
  }
  const np = pt3(b, 0.66, vEnd, 0.78)
  local(c, np[0], np[1], Math.min(0.85, s), 0.1)
  inkBox(c, -14, -14, 28, 30, 2, fabric.cream, ink, 1.5)
  paw(c, 0, 2, 0.5, wood.walnut)
  oval(c, 0, -11, 4, 4, fabric.rust, ink, 1.2)
  c.restore()
  if (open) {
    const cq = quadBounds(frontQuad(b, 0.8, 0.93, 0.14, 0.54, vEnd))
    box(c, cq.x, cq.y, Math.max(5, cq.w), cq.h, 2, wood.walnutDeep, ink, 1.8)
  }
  if (longSideUnit) {
    drawPrism(c, b, {
      u0: 0.05, u1: 0.95, v0: vEnd, v1: 1.0, z0: 0.04, z1: 0.5,
      front: vending ? '#324f56' : '#a8beb3',
      frontDark: sideFace,
      top: topFace,
      topDark,
      side: sideDark,
      highlight: 'rgba(255,252,240,0.38)',
    })
    const trayP = pt3(b, 0.5, (vEnd + 1) * 0.5, 0.52)
    oval(c, trayP[0], trayP[1], 22 * s, 22 * s * ELLIPSE_RATIO, fabric.cream, ink, 1.6 * s)
    itemIcon(c, 'cheese', trayP[0], trayP[1] - 4 * s, 0.72 * s)
  }
}

function miniDeskLamp(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 10, 10, 3.6, brass.dark, ink, 1.6)
  box(c, -2.5, -2, 5, 12, 1.5, brass.main, ink, 1.5)
  shape(c, [[-13, -1], [-8, -17], [8, -17], [13, -1]], '#f0d28b', ink, 1.8)
  c.restore()
}

function miniVase(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  for (const [dx, dy, ang] of [[-6, -15, -0.38], [0, -19, 0], [6, -14, 0.38]]) {
    oval(c, dx, dy, 3.6, 7.2, palette.sage, ink, 1.3, ang)
  }
  oval(c, 0, 1, 8.5, 9.5, fabric.peacock, ink, 1.8)
  box(c, -4.5, -10, 9, 5, 1.5, brass.main, ink, 1.4)
  c.restore()
}

function cabinetTopProps(c: Ctx, b: Box3D, site: Site) {
  const mid = pt3(b, 0.5, 0.48, 1.0)
  const s = scaleAtV(b, 0.48) * Math.min(1, b.cols / 5.5)
  if (site.id === 'L3') {
    local(c, mid[0], mid[1] - 4 * s, s)
    stroke(c, ink, 1.8, [-12, -20], [-26, -34])
    stroke(c, ink, 1.8, [12, -20], [24, -33])
    inkBox(c, -48, -20, 96, 30, 5, wood.walnutDark, ink, 2.2)
    inkBox(c, -41, -15, 52, 20, 3, '#5e7c80', ink, 1.6)
    for (const dx of [22, 34]) oval(c, dx, 3, 3, 3, brass.light, ink, 1.2)
    c.restore()
  } else if (site.id === 'R2') {
    const p1 = pt3(b, 0.28, 0.5, 1.0)
    const p2 = pt3(b, 0.52, 0.52, 1.0)
    const pin = pt3(b, 0.74, 0.5, 1.0)
    itemIcon(c, 'ribbon', p1[0], p1[1] - 6 * s, 0.85 * s)
    itemIcon(c, 'thread', p2[0], p2[1] - 4 * s, 0.82 * s)
    oval(c, pin[0], pin[1] - 2 * s, 11 * s, 8 * s, fabric.rust, ink, 1.8 * s)
  } else if (site.id === 'R1') {
    const d = pt3(b, 0.36, 0.5, 1.0)
    const bl = pt3(b, 0.66, 0.52, 1.0)
    itemIcon(c, 'duck', d[0], d[1] - 8 * s, 0.95 * s)
    itemIcon(c, 'block', bl[0], bl[1] - 6 * s, 0.85 * s)
  } else if (site.id === 'D3') {
    local(c, mid[0], mid[1] - 3 * s, s)
    for (const side of [-1, 1]) shape(c, [[0, 0], [side * 28, -22, side * 36, 5, 0, 3]], brass.main, ink, 2.2)
    inkBox(c, -9, -7, 18, 14, 3, brass.light, ink, 1.8)
    c.restore()
  } else if (site.pool === 'fresh') {
    local(c, mid[0], mid[1] - 4 * s, s)
    box(c, -7, 4, 14, 6, 2, fabric.creamShade, ink, 1.6)
    oval(c, 0, 2, 30, 9.5, fabric.cream, ink, 2)
    itemIcon(c, 'toast', -9, -6, 0.7)
    itemIcon(c, 'berry', 10, -4, 0.65)
    c.restore()
  } else if (b.cols >= 5) {
    const lp = pt3(b, 0.24, 0.45, 1.0)
    const vp = pt3(b, 0.78, 0.45, 1.0)
    miniDeskLamp(c, lp[0], lp[1] - 8 * s, s * 0.92)
    miniVase(c, vp[0], vp[1] - 7 * s, s * 0.88)
  }
}

export function drawCabinet(c: Ctx, b: Box3D, site: Site, open: boolean) {
  if (site.id === 'K2' || isTallCoolerSite(site)) {
    return refrigerator(c, b, open, site.id === 'H5')
  }
  const gift = site.id === 'D3'
  const cool = site.pool === 'fresh' || site.pool === 'toybox'
  const bodyFill = gift ? fabric.rust : cool ? fabric.peacock : wood.walnut
  const panelFill = gift ? fabric.rustDark : cool ? fabric.peacockDark : wood.pumpkinDark
  const topFill = gift ? fabric.rustLight : cool ? fabric.peacockLight : wood.walnutLight
  const trimFill = gift ? fabric.rustDeep : cool ? fabric.peacockDeep : wood.walnutDark
  const jewelFill = gift ? brass.light : cool ? fabric.rust : fabric.peacock
  const s = b.sFront

  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.9, 0.14, 12, trimFill)
  drawPrism(c, b, {
    u0: 0.02, u1: 0.98, v0: 0.02, v1: 0.98, z0: 0.08, z1: 0.92,
    front: bodyFill, frontDark: trimFill,
    top: topFill, side: panelFill, sideDark: trimFill,
    hatchFront: true,
  })
  if (b.cheek !== 0) {
    drawSidePanelInset(c, b, 0.16, 0.84, 0.2, 0.82, '', brass.main, 1.3)
    if (gift) {
      const u = b.cheek > 0 ? 0.98 : 0.02
      shape(c, [pt3(b, u, 0.42, 0.92), pt3(b, u, 0.58, 0.92), pt3(b, u, 0.58, 0.08), pt3(b, u, 0.42, 0.08)], brass.main, ink, 1.5 * s)
    }
  }
  drawPrism(c, b, {
    u0: -0.01, u1: 1.01, v0: -0.01, v1: 1.01, z0: 0.9, z1: 1.0,
    front: trimFill, top: topFill, topDark: bodyFill, side: trimFill,
    highlight: 'rgba(244,218,166,0.45)',
  })
  drawTopGrain(c, b, 0.03, 0.97, 0.04, 0.96, 1.0, 2)

  if (gift) {
    shape(c, topQuad(b, 0.43, 0.57, 0, 1, 1.005), brass.main, ink, 1.6 * s)
    shape(c, topQuad(b, 0, 1, 0.42, 0.58, 1.005), brass.main, ink, 1.6 * s)
    shape(c, frontQuad(b, 0.43, 0.57, 0.08, 0.92, 0.985), brass.main, ink, 1.8 * s)
    const kp = pt3(b, 0.5, 0.99, 0.5)
    keyholePlate(c, kp[0], kp[1], Math.min(1.1, s))
  } else {
    const frontRect = quadBounds(frontQuad(b, 0.05, 0.95, 0.14, 0.86, 0.98))
    const cols = b.cols >= 8 ? 3 : b.cols >= 5 ? 2 : 1
    const rows = frontRect.h >= 54 && cols <= 2 ? 2 : 1
    const du = 0.86 / cols
    const dz = 0.7 / rows
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const u0 = 0.07 + col * du + 0.015
        const u1 = 0.07 + (col + 1) * du - 0.015
        const z1 = 0.85 - row * dz - 0.02
        const z0 = 0.85 - (row + 1) * dz + 0.02
        const pulled = open && row === 0 && col === 0
        const cell = quadBounds(frontQuad(b, u0, u1, z0, z1, 0.985))
        if (pulled) {
          inkBox(c, cell.x, cell.y, cell.w, cell.h, 3, wood.walnutDeep, ink, 1.8)
          const pull = Math.min(10 * s, cell.h * 0.35)
          inkBox(c, cell.x + 2, cell.y + pull, cell.w - 4, cell.h * 0.85, 3, panelFill, ink, 2)
          box(c, cell.x + 5, cell.y + 3, cell.w - 10, Math.max(4, pull), 1.5, fabric.creamShade, ink, 1.1)
        } else {
          inkBox(c, cell.x, cell.y, cell.w, cell.h, 3, panelFill, ink, 2)
          if (cell.w > 18 && cell.h > 14) box(c, cell.x + 4, cell.y + 4, cell.w - 8, cell.h - 8, 2, '', brass.main, 1.1)
        }
        const cx = cell.x + cell.w * 0.5
        const cy = cell.y + cell.h * 0.5 + (pulled ? 4 * s : 0)
        if (cell.w >= 76 && cell.h >= 34) {
          brassScroll(c, cx, cy - 4 * s, cell.w * 0.72, jewelFill)
          bailPull(c, cx, cy + Math.min(10 * s, cell.h * 0.24), cell.w * 0.18)
        } else if (cell.h >= 40) {
          keyholePlate(c, cx, cy, Math.min(0.85, s))
        } else {
          bailPull(c, cx, cy, cell.w * 0.22)
        }
      }
    }
  }
  cabinetTopProps(c, b, site)
}

export function drawCornerScatter(c: Ctx, w: number, h: number, open: boolean) {
  const midX = w * 0.5
  const baseY = h * 0.72
  const sx = w / 66
  const sy = h / 32
  oval(c, midX, baseY + 2 * sy, w * 0.48, h * 0.34, 'rgba(54,32,24,0.28)')
  oval(c, midX - 2 * sx, baseY, w * 0.4, h * 0.25, '#8c6d56', ink, 1.4 * Math.min(1.2, sx))
  hatch(c, midX - w * 0.32, baseY - 5 * sy, w * 0.64, 10 * sy, Math.max(3.5, 4.5 * sx), 'rgba(31,23,21,0.18)', -0.5)
  shape(
    c,
    [
      [midX - 18 * sx, baseY - 2 * sy],
      [midX - 8 * sx, baseY - 9 * sy],
      [midX + 6 * sx, baseY - 5 * sy],
      [midX - 2 * sx, baseY + 4 * sy],
    ],
    fabric.creamShade,
    ink,
    1.3 * sx,
  )
  for (const [dx, dy, r] of [[-11, 1, 3.2], [11, -3, 2.8], [16, 4, 2.4], [-3, 5, 2.2]]) {
    oval(c, midX + dx * sx, baseY + dy * sy, r * sx, r * 0.78 * sy, '#c78c47', ink, 1 * sx)
  }
  if (!open) {
    itemIcon(c, 'lint', midX - 10 * sx, baseY - 6 * sy, 0.52 * sx)
    itemIcon(c, 'crumb', midX + 10 * sx, baseY - 5 * sy, 0.54 * sx)
  }
}

function drawSingleGrainSack(
  c: Ctx,
  b: Box3D,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  open: boolean,
  z0 = 0,
  z1 = 1,
) {
  const vMid = (v0 + v1) * 0.5
  const uMid = (u0 + u1) * 0.5
  const s = scaleAtV(b, vMid)
  const botMid = pt3(b, uMid, vMid, z0)
  const topMid = pt3(b, uMid, vMid, z1)
  const leftB = pt3(b, u0, vMid, z0)
  const rightB = pt3(b, u1, vMid, z0)
  const frontY = pt3(b, uMid, v1, z0)[1]
  const backY = pt3(b, uMid, v0, z0)[1]
  const rx = Math.max(18 * s, Math.min((rightB[0] - leftB[0]) * 0.45, 62 * s))
  const ry = Math.max(8 * s, Math.min(rx * ELLIPSE_RATIO, (frontY - backY) * 0.42))
  const bodyH = Math.max(24 * s, botMid[1] - topMid[1])
  const rimRx = rx * 0.68
  const rimRy = Math.max(5 * s, rimRx * ELLIPSE_RATIO * 0.85)
  shape(
    c,
    [
      [topMid[0] - rimRx, topMid[1] + 2 * s],
      [topMid[0] + rimRx, topMid[1] + 2 * s],
      [botMid[0] + rx * 1.08, botMid[1] - bodyH * 0.36, botMid[0] + rx * 0.96, botMid[1] + ry * 0.35],
      [botMid[0], botMid[1] + ry, botMid[0] - rx * 0.96, botMid[1] + ry * 0.35],
      [botMid[0] - rx * 1.08, botMid[1] - bodyH * 0.36, topMid[0] - rimRx, topMid[1] + 2 * s],
    ],
    gradient(c, topMid[1], botMid[1] + ry, '#d3b688', '#bfa073', '#96774c'),
    ink,
    2.4 * Math.min(1.1, s),
  )
  for (const frac of [-0.45, 0, 0.45]) {
    stroke(
      c,
      'rgba(78,48,22,0.28)',
      1.2 * s,
      [topMid[0] + frac * rimRx, topMid[1] + 14 * s],
      [botMid[0] + frac * rx * 0.85, botMid[1] + ry * 0.45],
    )
  }
  oval(c, topMid[0], topMid[1] + 2 * s, rimRx, rimRy, wood.walnutDeep, ink, 2 * s)
  if (!open) {
    oval(c, topMid[0], topMid[1] + 1 * s, rimRx * 0.84, rimRy * 0.76, '#efe0be', ink, 1.2 * s)
    itemIcon(c, 'oat', topMid[0] - rimRx * 0.28, topMid[1] - 2 * s, Math.min(0.8, 0.72 * s))
    itemIcon(c, 'peanut', topMid[0] + rimRx * 0.28, topMid[1] - 1 * s, Math.min(0.8, 0.72 * s))
  }
  oval(c, topMid[0], topMid[1] + 5 * s, rimRx * 1.06, rimRy * 0.92, '', '#d9bf94', 4.8 * s)
  oval(c, topMid[0], topMid[1] + 5 * s, rimRx * 1.06, rimRy * 0.92, '', ink, 1.8 * s)
  stroke(
    c,
    wood.walnutDark,
    2.4 * s,
    [topMid[0] - rimRx * 0.98, topMid[1] + 13 * s],
    [topMid[0], topMid[1] + 18 * s, topMid[0] + rimRx * 0.98, topMid[1] + 13 * s],
  )
}

export function drawRiceBarrel(c: Ctx, b: Box3D, open: boolean) {
  const s = b.sFront
  drawPrism(c, b, {
    u0: 0.02, u1: 0.98, v0: 0.04, v1: 0.96, z0: 0.0, z1: 0.13,
    front: wood.walnut, frontDark: wood.walnutDark,
    top: wood.walnutLight, topDark: wood.walnut,
    side: wood.walnutDark, sideDark: wood.walnutDeep,
    weight: 2,
  })
  drawTopGrain(c, b, 0.04, 0.96, 0.08, 0.92, 0.13, 3)

  drawSingleGrainSack(c, b, 0.62, 0.95, 0.14, 0.86, false, 0.13, 0.78)

  const vCenter = 0.56
  const uCenter = 0.35
  const sb = scaleAtV(b, vCenter)
  const baseCenter = pt3(b, uCenter, vCenter, 0.13)
  const topCenter = pt3(b, uCenter, vCenter, 1.0)
  const spanPx = pt3(b, 0.62, vCenter, 0.13)[0] - pt3(b, 0.06, vCenter, 0.13)[0]
  const rx = Math.max(36 * sb, Math.min(spanPx * 0.42, 74 * sb))
  const ry = rx * ELLIPSE_RATIO
  const topRx = rx * 0.96
  const topRy = topRx * ELLIPSE_RATIO
  const cx = baseCenter[0]
  const botY = baseCenter[1]
  const topY = topCenter[1]
  const bodyH = Math.max(40 * sb, botY - topY)

  oval(c, cx + 4 * sb, botY + 3 * sb, rx * 1.06, ry * 1.04, 'rgba(31,18,14,0.34)')

  shape(
    c,
    [
      [cx - topRx, topY],
      [cx + topRx, topY],
      [cx + rx * 1.06, topY + bodyH * 0.52, cx + rx * 0.94, botY],
      [cx, botY + ry * 1.05, cx - rx * 0.94, botY],
      [cx - rx * 1.06, topY + bodyH * 0.52, cx - topRx, topY],
    ],
    gradient(c, topY, botY + ry, wood.pumpkinLight, wood.pumpkin, wood.pumpkinDark),
    ink,
    2.5 * Math.min(1.1, sb),
  )

  for (const frac of [-0.72, -0.42, -0.14, 0.14, 0.42, 0.72]) {
    const xTop = cx + frac * topRx * 0.94
    const xMid = cx + frac * rx * 1.02
    const xBot = cx + frac * rx * 0.9
    const yEdge = Math.sqrt(Math.max(0, 1 - frac * frac))
    stroke(
      c,
      'rgba(58,28,14,0.52)',
      1.4 * sb,
      [xTop, topY + topRy * yEdge * 0.85],
      [xMid, topY + bodyH * 0.52, xBot, botY + ry * yEdge * 0.85],
    )
  }

  for (const hFrac of [0.26, 0.74]) {
    const hy = topY + bodyH * hFrac
    const hRx = rx * (hFrac < 0.5 ? 1.02 : 1.01)
    const hRy = hRx * ELLIPSE_RATIO * 0.68
    const bandH = 7.5 * sb
    shape(
      c,
      [
        [cx - hRx, hy],
        [cx, hy + hRy, cx + hRx, hy],
        [cx + hRx * 0.99, hy + bandH],
        [cx, hy + hRy + bandH, cx - hRx * 0.99, hy + bandH],
      ],
      gradient(c, hy, hy + hRy + bandH, brass.light, brass.main, brass.dark),
      ink,
      1.8 * sb,
    )
    for (const rFrac of [-0.55, 0, 0.55]) {
      const rxPos = cx + rFrac * hRx * 0.85
      const ryPos = hy + hRy * (1 - rFrac * rFrac * 0.75) + bandH * 0.5
      oval(c, rxPos, ryPos, 2.1 * sb, 2.1 * sb, brass.light, ink, 0.9 * sb)
    }
  }

  oval(c, cx, topY, topRx, topRy, wood.pumpkinLight, ink, 2.3 * sb)
  oval(c, cx, topY + 1 * sb, topRx * 0.84, topRy * 0.8, wood.walnutDeep, ink, 1.6 * sb)
  oval(c, cx, topY + 2 * sb, topRx * 0.8, topRy * 0.72, '#f4ebd4', '#c9b590', 1.3 * sb)
  shape(
    c,
    [
      [cx - topRx * 0.64, topY + 2 * sb],
      [cx - topRx * 0.2, topY - topRy * 0.55, cx + topRx * 0.3, topY - topRy * 0.35],
      [cx + topRx * 0.62, topY + 2 * sb],
      [cx, topY + topRy * 0.55, cx - topRx * 0.64, topY + 2 * sb],
    ],
    '#fbf5e4',
    '#bda884',
    1.2 * sb,
  )
  if (!open) {
    const lidX = cx - topRx * 0.16
    const lidY = topY - 4 * sb
    oval(c, lidX, lidY, topRx * 0.78, topRy * 0.74, wood.walnutLight, ink, 2 * sb)
    stroke(c, wood.walnutDark, 1.4 * sb, [lidX - topRx * 0.55, lidY], [lidX + topRx * 0.55, lidY])
    inkBox(c, lidX - 11 * sb, lidY - 6 * sb, 22 * sb, 7 * sb, 2.5, wood.walnutDark, ink, 1.4 * sb)
  } else {
    local(c, cx + topRx * 0.12, topY - 3 * sb, sb, -0.35)
    inkBox(c, -4, -22, 8, 20, 2, wood.pumpkinLight, ink, 1.5)
    oval(c, 0, -2, 11, 7, wood.walnutLight, ink, 1.6)
    c.restore()
    itemIcon(c, 'oat', cx - topRx * 0.28, topY - 2 * sb, 0.74 * sb)
  }
  const medY = topY + bodyH * 0.52 + ry * 0.48
  shape(
    c,
    [[cx, medY - 12 * s], [cx + 12 * s, medY], [cx, medY + 12 * s], [cx - 12 * s, medY]],
    fabric.cream,
    ink,
    1.6 * s,
  )
  oval(c, cx, medY, 4 * s, 4 * s, fabric.rust, ink, 1 * s)
}

function drawSingleBasketUnit(
  c: Ctx,
  b: Box3D,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  z1: number,
  open: boolean,
) {
  const s = scaleAtV(b, (v0 + v1) * 0.5)
  const du = u1 - u0
  const dv = v1 - v0
  drawPrism(c, b, {
    u0: u0 + du * 0.04, u1: u1 - du * 0.04, v0: v0 + dv * 0.03, v1: v1 - dv * 0.03,
    z0: 0.0, z1: z1 * 0.9,
    front: '#b87c42', frontDark: '#8f5829',
    top: wood.walnutDeep, side: '#8f5829', sideDark: '#693d1a',
    hatchFront: true,
  })
  for (const zFrac of [0.24, 0.48, 0.72]) {
    const z = z1 * zFrac
    stroke(c, 'rgba(72,38,16,0.55)', 1.4 * s, pt3(b, u0 + du * 0.05, v1 - dv * 0.03, z), pt3(b, u1 - du * 0.05, v1 - dv * 0.03, z))
    if (b.cheek !== 0) {
      const u = b.cheek > 0 ? u1 - du * 0.04 : u0 + du * 0.04
      stroke(c, 'rgba(54,28,12,0.55)', 1.3 * s, pt3(b, u, v0 + dv * 0.04, z), pt3(b, u, v1 - dv * 0.04, z))
    }
  }
  const weaveCols = Math.max(3, Math.min(6, Math.round(b.cols * du) + 1))
  for (let i = 1; i < weaveCols; i++) {
    const u = u0 + du * (0.04 + (0.92 * i) / weaveCols)
    stroke(c, 'rgba(72,38,16,0.48)', 1.3 * s, pt3(b, u, v1 - dv * 0.03, 0.04), pt3(b, u, v1 - dv * 0.03, z1 * 0.88))
  }
  drawPrism(c, b, {
    u0, u1, v0, v1, z0: z1 * 0.84, z1,
    front: '#dfb16c', frontDark: '#be8944',
    top: '#dfb16c', topDark: '#c99752',
    side: '#b8823e',
  })
  shape(c, topQuad(b, u0 + du * 0.08, u1 - du * 0.08, v0 + dv * 0.1, v1 - dv * 0.1, z1 + 0.005), wood.walnutDeep, ink, 1.8 * s)
  if (!open) {
    const p1 = pt3(b, u0 + du * 0.36, (v0 + v1) * 0.52, z1 + 0.02)
    const p2 = pt3(b, u0 + du * 0.66, (v0 + v1) * 0.48, z1 + 0.02)
    itemIcon(c, 'ribbon', p1[0], p1[1] - 4 * s, 0.68 * s)
    itemIcon(c, 'lint', p2[0], p2[1] - 4 * s, 0.68 * s)
  }
  const fl: Vec[] = [
    pt3(b, u0 + du * 0.28, v1, z1 * 0.94),
    pt3(b, u0 + du * 0.72, v1, z1 * 0.94),
    pt3(b, u0 + du * 0.68, v1, z1 * 0.66),
    pt3(b, (u0 + u1) * 0.5, v1, z1 * 0.54),
    pt3(b, u0 + du * 0.32, v1, z1 * 0.66),
  ]
  shape(c, fl, fabric.cream, ink, 1.7 * s)
}

export function drawBasket(c: Ctx, b: Box3D, grain: boolean, open: boolean) {
  if (grain) {
    if (b.cols >= 7) {
      drawSingleGrainSack(c, b, 0.26, 0.74, 0.04, 0.64, false, 0, 1.0)
      drawSingleGrainSack(c, b, 0.02, 0.52, 0.24, 0.96, open, 0, 0.92)
      drawSingleGrainSack(c, b, 0.48, 0.98, 0.28, 0.98, false, 0, 0.84)
    } else if (b.cols >= 5) {
      drawSingleGrainSack(c, b, 0.02, 0.54, 0.08, 0.92, open, 0, 1.0)
      drawSingleGrainSack(c, b, 0.46, 0.98, 0.14, 0.96, false, 0, 0.86)
    } else {
      drawSingleGrainSack(c, b, 0.06, 0.94, 0.08, 0.94, open, 0, 1.0)
    }
    return
  }
  if (b.cols >= 7) {
    drawSingleBasketUnit(c, b, 0.0, 0.54, 0.04, 0.94, 1.0, open)
    drawSingleBasketUnit(c, b, 0.52, 1.0, 0.12, 1.0, 0.82, false)
  } else if (b.rows >= 6 && b.rows > b.cols) {
    drawSingleBasketUnit(c, b, 0.04, 0.96, 0.0, 0.52, 1.0, open)
    drawSingleBasketUnit(c, b, 0.0, 1.0, 0.5, 1.0, 0.82, false)
  } else {
    drawSingleBasketUnit(c, b, 0.02, 0.98, 0.02, 0.98, 1.0, open)
  }
}

export function drawKeepsakeBox(c: Ctx, b: Box3D, treat: boolean, open: boolean) {
  const main = treat ? fabric.rust : fabric.peacock
  const darkFill = treat ? fabric.rustDark : fabric.peacockDark
  const lightFill = treat ? fabric.rustLight : fabric.peacockLight
  const deepFill = treat ? fabric.rustDeep : fabric.peacockDeep
  const velvet = treat ? '#54202b' : '#253c40'
  const s = b.sFront

  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.14, 0.18, 9, wood.walnutDeep)
  for (const u of [0.1, 0.9]) drawTurnedLeg3D(c, b, u, 0.9, 0.18, 10, wood.walnutDark)
  drawPrism(c, b, {
    u0: 0.01, u1: 0.99, v0: 0.02, v1: 0.98, z0: 0.12, z1: 0.44,
    front: wood.walnut, frontDark: wood.walnutDark,
    top: wood.walnutLight, topDark: wood.walnut,
    side: wood.walnutDark, sideDark: wood.walnutDeep,
    highlight: 'rgba(244,218,166,0.38)',
    hatchFront: true,
  })
  drawTopGrain(c, b, 0.04, 0.96, 0.06, 0.94, 0.44, 2)

  const boxU0 = b.cols >= 5 ? 0.1 : 0.08
  const boxU1 = b.cols >= 5 ? 0.68 : 0.92
  const boxV0 = 0.14
  const boxV1 = 0.88
  const baseZ = 0.44
  const bodyTopZ = 0.86

  drawPrism(c, b, {
    u0: boxU0 + 0.015, u1: boxU1 - 0.015, v0: boxV0 + 0.02, v1: boxV1 - 0.02, z0: baseZ, z1: bodyTopZ,
    front: main, frontDark: darkFill,
    top: open ? velvet : lightFill,
    side: darkFill, sideDark: deepFill,
    hatchFront: true,
  })
  const frontR = quadBounds(frontQuad(b, boxU0 + 0.05, boxU1 - 0.05, baseZ + 0.06, bodyTopZ - 0.05, boxV1 - 0.015))
  if (frontR.w > 18 && frontR.h > 9) box(c, frontR.x, frontR.y, frontR.w, frontR.h, 3, '', brass.main, 1.3)

  if (open) {
    shape(c, topQuad(b, boxU0 + 0.05, boxU1 - 0.05, boxV0 + 0.06, boxV1 - 0.06, bodyTopZ + 0.01), velvet, ink, 1.6 * s)
    const lid: Vec[] = [
      pt3(b, boxU0, boxV0, bodyTopZ + 0.01),
      pt3(b, boxU1, boxV0, bodyTopZ + 0.01),
      pt3(b, boxU1, boxV0 + 0.14, 1.34),
      pt3(b, boxU0, boxV0 + 0.14, 1.34),
    ]
    shape(c, lid, lightFill, ink, 2.1 * s)
    const innerLid: Vec[] = [
      pt3(b, boxU0 + 0.05, boxV0 + 0.02, bodyTopZ + 0.07),
      pt3(b, boxU1 - 0.05, boxV0 + 0.02, bodyTopZ + 0.07),
      pt3(b, boxU1 - 0.05, boxV0 + 0.12, 1.26),
      pt3(b, boxU0 + 0.05, boxV0 + 0.12, 1.26),
    ]
    shape(c, innerLid, velvet, brass.main, 1.3 * s)
  } else {
    drawPrism(c, b, {
      u0: boxU0, u1: boxU1, v0: boxV0, v1: boxV1, z0: bodyTopZ - 0.02, z1: 1.0,
      front: lightFill, frontDark: main,
      top: lightFill, topDark: main,
      side: darkFill,
      highlight: 'rgba(248,232,190,0.6)',
    })
    shape(c, topQuad(b, boxU0 + 0.06, boxU1 - 0.06, boxV0 + 0.08, boxV1 - 0.08, 1.005), '', brass.light, 1.2 * s)
    const tp = pt3(b, (boxU0 + boxU1) * 0.5, (boxV0 + boxV1) * 0.5, 1.01)
    const medRx = Math.min(18 * s, frontR.w * 0.22)
    oval(c, tp[0], tp[1], medRx, medRx * ELLIPSE_RATIO, fabric.cream, brass.main, 1.5 * s)
    itemIcon(c, treat ? 'berry' : 'stamp', tp[0], tp[1] - 2 * s, Math.min(0.72, 0.65 * s))
    if (frontR.w > 54) {
      const sp = pt3(b, boxU1 - 0.1, boxV0 + 0.22, 1.02)
      spark(c, sp[0], sp[1], 4.5 * s, brass.light)
    }
  }
  const cp = pt3(b, (boxU0 + boxU1) * 0.5, boxV1, bodyTopZ - 0.02)
  inkBox(c, cp[0] - 7 * s, cp[1] - 5 * s, 14 * s, 11 * s, 2.5, brass.main, ink, 1.5 * s)
  keyholePlate(c, cp[0], cp[1] + 1 * s, 0.5 * s)

  if (b.cols >= 5) {
    const auxP = pt3(b, 0.83, 0.54, baseZ)
    if (treat) {
      candyJar(c, auxP[0], auxP[1] - 11 * s, Math.min(0.86, 0.78 * s))
    } else {
      local(c, auxP[0], auxP[1] - 4 * s, Math.min(0.85, 0.78 * s), 0.08)
      inkBox(c, -16, -7, 32, 14, 2, fabric.cream, ink, 1.6)
      stroke(c, brass.dark, 1.3, [-14, -5], [0, 3], [14, -5])
      oval(c, 0, 2, 4.2, 4.2, fabric.rust, ink, 1.1)
      c.restore()
    }
  }
}
