import type { Site, Vec } from '../core/config'
import {
  drawPrism,
  drawSidePanelInset,
  drawStudRow,
  drawTopGrain,
  drawTurnedLeg3D,
  isFrontFacing,
  withFaceTransform,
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
import { backQuad, depthAtUV, frontQuad, pt3, roundSection, scaleAtUV, scaleAtV, sideQuad, tile, topQuad, type Box3D } from './perspective'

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
  const headboard = () => {
    drawPrism(c, b, {
      v0: 0, v1: 0.16, z0: 0.35, z1: 1.56,
      front: wood.walnutLight, frontDark: wood.walnut,
      top: wood.pumpkinLight, side: wood.walnutDark, sideDark: wood.walnutDeep,
      highlight: 'rgba(244,218,166,0.45)',
    })
    const panel = frontQuad(b, 0.08, 0.92, 0.85, 1.42, 0.16)
    if (isFrontFacing(panel)) shape(c, panel, wood.walnutDark, brass.main, 1.4)
  }
  if (!b.visNorth) headboard()
  const footboard = () => {
    drawPrism(c, b, {
      u0: 0, u1: 1, v0: 0.95, v1: 1.0, z0: 0.16, z1: 0.62,
      front: wood.walnut, frontDark: wood.walnutDark,
      top: wood.walnutLight, side: wood.walnutDark, sideDark: wood.walnutDeep,
    })
  }
  if (!b.visSouth) footboard()
  drawPrism(c, b, {
    u0: 0.04, u1: 0.96, v0: 0.14, v1: 0.95, z0: 0.44, z1: 0.84,
    front: fabric.creamShade, frontDark: '#c9b38f',
    top: fabric.cream, topDark: fabric.creamShade,
    side: '#b7a17d', sideDark: '#947e5c',
  })
  drawPrism(c, b, {
    u0: 0.02, u1: 0.98, v0: 0.38, v1: 0.95, z0: 0.34, z1: 0.96,
    front: fabric.peacock, frontDark: fabric.peacockDark,
    top: fabric.peacockLight, topDark: fabric.peacock,
    side: fabric.peacockDark, sideDark: fabric.peacockDeep,
    highlight: 'rgba(235,244,238,0.35)',
  })
  shape(c, topQuad(b, 0.03, 0.97, 0.36, 0.49, 0.98), fabric.cream, ink, 1.9 * Math.min(1, s))
  for (const [u, tilt, warm] of [[0.3, -0.1, false], [0.7, 0.1, true]] as const) {
    const p = pt3(b, u, 0.25, 1.02)
    throwPillow(c, p[0], p[1], tilt, 0.95 * scaleAtUV(b, u, 0.25, 1), warm)
  }
  if (b.visSouth) footboard()
  if (open) {
    const lp = pt3(b, 0.68, 0.72, 1.0)
    itemIcon(c, 'lint', lp[0], lp[1], 0.7 * scaleAtV(b, 0.72))
  }
  if (b.visNorth) headboard()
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
  if (b.visSouth) drawStudRow(c, pt3(b, 0.12, 0.96, 0.27), pt3(b, 0.88, 0.96, 0.27), Math.max(4, Math.min(10, b.cols)), 2.1 * s)

  const backrest = () => {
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
    if (b.visSouth) drawStudRow(c, pt3(b, 0.23, 0.28, 1.14), pt3(b, 0.77, 0.28, 1.14), 3, 3.4 * s)
    if (b.visNorth) shape(c, backQuad(b, 0.08, 0.92, 0.52, 1.32), main, deep, 2 * s)
  }
  if (!b.visNorth) backrest()

  const armU = Math.min(0.16, Math.max(0.1, 0.9 / Math.max(4, b.cols)))
  const arm = (u0: number, u1: number) => {
    drawPrism(c, b, {
      u0, u1, v0: 0.06, v1: 1.0, z0: 0.3, z1: 1.06,
      front: frontShade, frontDark: deep,
      top: topWash, topDark: main,
      side: frontShade, sideDark: deep,
    })
    if (!b.visSouth) return
    const span = (u1 - u0) * b.cols * tile
    withFaceTransform(c, frontQuad(b, u0, u1, 0.3, 1.06), span, b.rise * 0.76, target => {
      const radius = Math.min(11, span * 0.32)
      oval(target, span / 2, b.rise * 0.34, radius, radius, railLight, ink, 1.6)
      oval(target, span / 2, b.rise * 0.34, radius * 0.45, radius * 0.45, brass.main, ink, 1)
    })
  }
  if (!b.visWest) arm(0, armU)
  if (!b.visEast) arm(1 - armU, 1)
  const count = b.cols >= 8 ? 3 : 2
  const seatSpan = (1 - armU * 2) / count
  for (let index = 0; index < count; index++) {
    const seat = b.visWest ? count - 1 - index : index
    const u0 = armU + seat * seatSpan + 0.008
    const u1 = armU + (seat + 1) * seatSpan - 0.008
    drawPrism(c, b, {
      u0, u1, v0: 0.26, v1: 0.98, z0: 0.36, z1: 0.78,
      front: frontShade, frontDark: deep,
      top: topWash, topDark: main,
      side: deep,
      highlight: 'rgba(255,244,218,0.28)',
      hatchFront: true,
    })
  }
  const pillow = (across: number, along: number, angle: number, warm: boolean) => {
    const point = pt3(b, across, along, 0.92)
    throwPillow(c, ...point, angle, 0.88 * scaleAtUV(b, across, along, 0.92), warm)
  }
  pillow(armU + seatSpan * 0.45, 0.52, -0.18, true)
  pillow(1 - armU - seatSpan * 0.45, 0.56, 0.16, false)
  if (open) {
    const p = pt3(b, 0.65, 0.85, 0.8)
    itemIcon(c, 'lint', p[0], p[1], 0.7 * s)
  }
  if (b.visWest) arm(0, armU)
  if (b.visEast) arm(1 - armU, 1)
  if (b.visNorth) backrest()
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
  const legs = (front: boolean) => {
    const along = front ? 0.9 : 0.12
    for (const across of [0.1, 0.9]) drawTurnedLeg3D(c, b, across, along, 0.84, front ? 13 : 11, front ? wood.walnut : wood.walnutDeep)
    if (front && dining && b.cols >= 10) drawTurnedLeg3D(c, b, 0.5, along, 0.84, 12, wood.walnutDark)
  }
  legs(b.visNorth)
  drawPrism(c, b, {
    u0: 0.1, u1: 0.9, v0: 0.14, v1: 0.86, z0: 0.24, z1: 0.34,
    front: wood.walnutDark, top: wood.walnut, side: wood.walnutDeep,
    weight: 1.8,
  })
  legs(!b.visNorth)

  drawPrism(c, b, {
    u0: 0.05, u1: 0.95, v0: 0.06, v1: 0.94, z0: 0.62, z1: 0.88,
    front: wood.walnut, frontDark: wood.walnutDark,
    top: wood.walnutLight, side: wood.walnutDark, sideDark: wood.walnutDeep,
    hatchFront: true,
  })
  const span = b.cols * tile * 0.84
  withFaceTransform(c, frontQuad(b, 0.08, 0.92, 0.64, 0.86, 0.94), span, b.rise * 0.22, target => {
    if (!dining) return bailPull(target, span / 2, b.rise * 0.08, 20)
    const bays = b.cols >= 10 ? 3 : 2
    for (let index = 0; index < bays; index++) brassScroll(target, (index + 0.5) * span / bays, b.rise * 0.11, span / bays, fabric.rust)
  })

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
  if (isFrontFacing(frontQuad(b, ru0, ru1, 0.44, 1, 1.02))) {
    const d0 = pt3(b, ru0, 1.02, 1.0)
    const d1 = pt3(b, ru1, 1.02, 1.0)
    const d2 = pt3(b, ru1, 1.02, 0.56)
    const dTip = pt3(b, 0.5, 1.02, 0.44)
    const d3 = pt3(b, ru0, 1.02, 0.56)
    shape(c, [d0, d1, d2, dTip, d3], dining ? fabric.rustDark : fabric.peacockDark, ink, 1.9 * s)
    oval(c, dTip[0], dTip[1] + 2 * s, 2.8 * s, 3.6 * s, brass.main, ink, 1.1 * s)
  }

  const propScale = (across: number, along: number) => 0.95 * scaleAtUV(b, across, along, 1)
  if (dining) {
    const leftP = pt3(b, 0.22, 0.54, 1.0)
    const rightP = pt3(b, 0.78, 0.54, 1.0)
    const midP = pt3(b, 0.5, 0.44, 1.0)
    elevationPlate(c, leftP[0], leftP[1], propScale(0.22, 0.54), 'toast')
    elevationPlate(c, rightP[0], rightP[1], propScale(0.78, 0.54), 'cheese')
    const pScale = propScale(0.5, 0.44)
    candlestick(c, midP[0], midP[1] - 8 * pScale, pScale * 0.92)
  } else {
    drawPrism(c, b, {
      u0: 0.19, u1: 0.29, v0: 0.49, v1: 0.63, z0: 1, z1: 1.08,
      front: fabric.cream, top: fabric.rust, side: fabric.rustDark, weight: 1.5,
    })
    const pScale = propScale(0.52, 0.45)
    const jarP = pt3(b, 0.52, 0.45, 1.0)
    candyJar(c, jarP[0], jarP[1] - 9 * pScale, pScale * 0.9)
    const cupP = pt3(b, 0.78, 0.58, 1.0)
    const cupScale = propScale(0.78, 0.58)
    elevationTeacup(c, cupP[0], cupP[1] - 4 * cupScale, cupScale * 0.8)
  }
}

function refrigerator(context: Ctx, model: Box3D, site: Site, open: boolean) {
  const vending = site.id === 'H5'
  const westDoor = site.at[0] < model.bounds[0]
  const split = model.rows > model.cols && model.rows >= 8
  const end = split ? 0.66 : 1
  const surface = vending ? '#3b5c63' : '#b9ccc2'
  const shade = vending ? '#29434a' : '#9ab3a8'
  const top = vending ? '#658f94' : '#dce4d4'
  const topDark = vending ? '#4d7378' : '#c6d4c4'
  const side = vending ? '#243a40' : '#7a988e'
  const sideDark = vending ? '#18282c' : '#58746c'
  const stand = () => {
    drawPrism(context, model, {
      u0: 0.05, u1: 0.95, v0: end, z0: 0.04, z1: 0.5,
      front: vending ? '#324f56' : '#a8beb3', frontDark: side, top, topDark, side: sideDark,
      highlight: 'rgba(255,252,240,0.38)',
    })
    const along = (end + 1) / 2
    const scale = scaleAtUV(model, 0.5, along, 0.52)
    const tray = pt3(model, 0.5, along, 0.52)
    shape(context, roundSection(model, 0.5, along).arc(22, 0.52, true), fabric.cream, ink, 1.6 * scale)
    itemIcon(context, 'cheese', tray[0], tray[1] - 4 * scale, 0.72 * scale)
  }
  if (split && model.visNorth) stand()
  for (const across of [0.14, 0.86]) {
    for (const along of [0.08, 0.92]) drawTurnedLeg3D(context, model, across, end * along, 0.08, 12, wood.walnutDark, '')
  }
  drawPrism(context, model, {
    v1: end, z0: 0.04, front: westDoor ? side : surface, frontDark: westDoor ? sideDark : shade,
    top, topDark, side, sideDark, highlight: 'rgba(255,252,240,0.45)',
  })
  const face = westDoor ? sideQuad(model, -1, 0, end, 0.04, 1) : frontQuad(model, 0, 1, 0.04, 1, end)
  const width = (westDoor ? (model.bounds[3] - model.bounds[1]) * end : model.cols) * tile
  const height = model.rise * 0.96
  withFaceTransform(context, face, width, height, target => {
    box(target, 0, 0, width, height, 0, gradient(target, 0, height, surface, shade), ink, 2.4)
    for (const [start, stop] of [[0.05, 0.4], [0.44, 0.95]]) {
      const left = width * 0.05
      const offset = start * height
      const span = width * 0.9
      const rise = (stop - start) * height
      const ajar = open && start > 0.4
      if (ajar) inkBox(target, left, offset, span, rise, 6, wood.walnutDeep, ink, 2)
      inkBox(target, left + (ajar ? 14 : 0), offset, span - (ajar ? 14 : 0), rise, 6, vending ? '#4d767c' : '#c8d9cf', ink, 2.2)
      if (vending && start < 0.4) {
        box(target, left + 6, offset + 6, span - 12, rise - 12, 3, '#c8e0df', ink, 1.5)
      } else {
        inkBox(target, left + (ajar ? 25 : 11), offset + rise * 0.25, 9, rise * 0.5, 3, brass.main, ink, 1.6)
      }
    }
    local(target, width * 0.66, height * 0.22, 0.85, 0.1)
    inkBox(target, -14, -14, 28, 30, 2, fabric.cream, ink, 1.5)
    paw(target, 0, 2, 0.5, wood.walnut)
    oval(target, 0, -11, 4, 4, fabric.rust, ink, 1.2)
    target.restore()
  })
  const vent = westDoor ? sideQuad(model, 1, 0.22, end * 0.84, 0.12, 0.38) : backQuad(model, 0.16, 0.84, 0.12, 0.38)
  withFaceTransform(context, vent, 180, 34, target => {
    for (let offset = 3; offset < 34; offset += 7) stroke(target, '#172b2caa', 2, [0, offset], [180, offset])
  })
  if (split && !model.visNorth) stand()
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
    const half = 48 / (b.cols * tile)
    drawPrism(c, b, {
      u0: 0.5 - half, u1: 0.5 + half, v0: 0.41, v1: 0.56, z0: 1, z1: 1.3,
      front: wood.walnutDark, side: wood.walnutDeep, top: wood.walnutLight,
    })
    withFaceTransform(c, frontQuad(b, 0.5 - half, 0.5 + half, 1, 1.3, 0.56), 96, 30, target => {
      inkBox(target, 7, 5, 52, 20, 3, '#5e7c80', ink, 1.6)
      for (const offset of [70, 82]) oval(target, offset, 17, 3, 3, brass.light, ink, 1.2)
    })
    for (const side of [-1, 1]) stroke(c, ink, 1.8, pt3(b, 0.5 + half * 0.24 * side, 0.47, 1.3), pt3(b, 0.5 + half * 0.55 * side, 0.47, 1.42))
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
    return refrigerator(c, b, site, open)
  }
  const gift = site.id === 'D3'
  const cool = site.pool === 'fresh' || site.pool === 'toybox'
  const bodyFill = gift ? fabric.rust : cool ? fabric.peacock : wood.walnut
  const panelFill = gift ? fabric.rustDark : cool ? fabric.peacockDark : wood.pumpkinDark
  const topFill = gift ? fabric.rustLight : cool ? fabric.peacockLight : wood.walnutLight
  const trimFill = gift ? fabric.rustDeep : cool ? fabric.peacockDeep : wood.walnutDark
  const jewelFill = gift ? brass.light : cool ? fabric.rust : fabric.peacock
  const s = b.sFront
  const west = site.at[0] < b.bounds[0]
  const east = site.at[0] > b.bounds[2]
  const sideOpening = west || east

  for (const along of [0.1, 0.9]) {
    for (const across of [0.1, 0.9]) drawTurnedLeg3D(c, b, across, along, 0.14, 12, trimFill)
  }
  drawPrism(c, b, {
    u0: 0.02, u1: 0.98, v0: 0.02, v1: 0.98, z0: 0.08, z1: 0.92,
    front: bodyFill, frontDark: trimFill,
    top: topFill, side: panelFill, sideDark: trimFill,
    hatchFront: true,
  })
  if (b.cheek !== 0) {
    const drawerCheek = !gift && ((west && b.cheek < 0) || (east && b.cheek > 0))
    if (!drawerCheek) drawSidePanelInset(c, b, 0.16, 0.84, 0.2, 0.82, '', brass.main, 1.3)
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
    if (b.visSouth) {
      shape(c, frontQuad(b, 0.43, 0.57, 0.08, 0.92, 0.985), brass.main, ink, 1.8 * s)
      keyholePlate(c, ...pt3(b, 0.5, 0.99, 0.5), Math.min(1.1, s))
    }
    if (b.visNorth) shape(c, backQuad(b, 0.43, 0.57, 0.08, 0.92, 0.02), brass.main, ink, 1.8 * s)
  } else {
    const spanCells = sideOpening ? b.rows : b.cols
    const spanWorld = sideOpening ? b.bounds[3] - b.bounds[1] : b.bounds[2] - b.bounds[0]
    const columns = spanCells >= 8 ? 3 : spanCells >= 5 ? 2 : 1
    const rows = b.rise * 0.72 >= 54 && columns <= 2 ? 2 : 1
    const north = !sideOpening && site.at[1] < b.bounds[1]
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const start = 0.085 + column * 0.86 / columns
        const end = start + 0.86 / columns - 0.03
        const top = 0.83 - row * 0.7 / rows
        const bottom = top - 0.7 / rows + 0.04
        const pulled = open && row === 0 && column === 0
        const face = west
          ? sideQuad(b, -1, start, end, bottom, top, 0.02)
          : east
            ? sideQuad(b, 1, start, end, bottom, top, 0.98)
            : north
              ? backQuad(b, start, end, bottom, top, 0.02)
              : frontQuad(b, start, end, bottom, top, 0.98)
        const width = (end - start) * spanWorld * tile
        const height = (top - bottom) * b.rise
        withFaceTransform(c, face, width, height, target => {
          inkBox(target, 0, 0, width, height, 3, pulled ? wood.walnutDeep : panelFill, ink, 2)
          const drop = pulled ? Math.min(10, height * 0.35) : 0
          if (pulled) {
            inkBox(target, 2, drop, width - 4, height * 0.85, 3, panelFill, ink, 2)
            box(target, 5, 3, width - 10, drop, 1.5, fabric.creamShade, ink, 1.1)
          } else box(target, 4, 4, width - 8, height - 8, 2, '', brass.main, 1.1)
          const center = (height + drop) / 2
          if (width >= 76 && height >= 34) {
            brassScroll(target, width / 2, center - 4, width * 0.72, jewelFill)
            bailPull(target, width / 2, center + Math.min(10, height * 0.24), width * 0.18)
          } else if (height >= 40) keyholePlate(target, width / 2, center, 0.85)
          else bailPull(target, width / 2, center, width * 0.22)
        })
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

function drawGrainSack(context: Ctx, model: Box3D, across: number, along: number, radius: number, open: boolean, base = 0, rim = 1) {
  const { arc, at, visible } = roundSection(model, across, along)
  const scale = scaleAtUV(model, across, along, rim)
  const top = pt3(model, across, along, rim)
  const bottom = pt3(model, across, along, base)
  const lip = radius * 0.68
  const waist = base + (rim - base) * 0.4
  const foot = base + (rim - base) * 0.12
  const edge = (side: number, height: number) => {
    const ring = arc(radius, height)
    return ring[side > 0 ? ring.length - 1 : 0]
  }
  shape(context, [
    ...arc(lip, rim),
    [...edge(1, waist), ...edge(1, foot)],
    ...arc(radius * 0.9, base).reverse(),
    [...edge(-1, foot), ...edge(-1, waist), ...arc(lip, rim)[0]],
  ], gradient(context, top[1], bottom[1] + radius * scale, '#dfc294', '#bfa073', '#96774c'), ink, 2.4 * scale)
  for (let index = 0; index < 14; index++) {
    const angle = index * Math.PI / 7
    if (!visible(angle, radius)) continue
    stroke(context, 'rgba(78,48,22,0.32)', 1.2 * scale, at(lip, angle, rim),
      [...at(radius, angle, waist), ...at(radius * 0.87, angle, foot)])
  }
  shape(context, arc(lip, rim, true), open ? wood.walnutDeep : '#efe0be', ink, 6 * scale)
  stroke(context, '#d9bf94', 3.4 * scale, ...arc(lip, rim, true))
  if (!open) {
    const grainScale = Math.min(0.74, radius / 80) * scale
    const oat = at(lip * 0.34, Math.PI, rim)
    const peanut = at(lip * 0.34, 0, rim)
    itemIcon(context, 'oat', ...oat, grainScale)
    itemIcon(context, 'peanut', ...peanut, grainScale)
  }
}

function barrel(context: Ctx, model: Box3D, open: boolean) {
  const across = 0.34
  const along = 0.54
  const radius = 74
  const scale = scaleAtUV(model, across, along, 0.5)
  const { arc, at, visible } = roundSection(model, across, along)
  const top = pt3(model, across, along, 1)
  const foot = pt3(model, across, along, 0.13)
  const timber = gradient(context, top[1], foot[1] + radius * scale, wood.pumpkinLight, wood.pumpkin, wood.pumpkinDark)
  shape(context, arc(radius + 4, 0.13, true), 'rgba(31,18,14,0.38)')
  shape(context, [...arc(radius, 1), ...arc(radius, 0.13).reverse()], timber, ink, 2.6 * scale)
  for (let index = 0; index < 18; index++) {
    const angle = index * Math.PI / 9
    if (!visible(angle, radius)) continue
    stroke(context, '#59290899', 1.5 * scale, at(radius, angle, 1), at(radius, angle, 0.13))
  }
  for (const height of [0.28, 0.77]) {
    const band = [...arc(radius + 1, height + 0.085), ...arc(radius + 1, height).reverse()]
    const bounds = quadBounds(band)
    shape(context, band, gradient(context, bounds.y, bounds.y + bounds.h, brass.light, brass.main, brass.dark), ink, 1.6 * scale)
    for (let index = 0; index < 12; index++) {
      const angle = index * Math.PI / 6
      if (visible(angle, radius)) oval(context, ...at(radius + 1, angle, height + 0.042), 2 * scale, 2 * scale, brass.light, ink, scale)
    }
  }
  const front = Math.PI / 2
  if (visible(front, radius)) {
    shape(context, [at(radius, front, 0.72), at(radius, front - 0.2, 0.56), at(radius, front, 0.4), at(radius, front + 0.2, 0.56)], fabric.cream, ink, 2 * scale)
    oval(context, ...at(radius, front, 0.56), 4 * scale, 4 * scale, fabric.rust, ink, scale)
  }
  shape(context, arc(radius, 1, true), wood.pumpkinLight, ink, 2.4 * scale)
  shape(context, arc(66, 1, true), wood.walnutDeep, ink, 1.6 * scale)
  shape(context, arc(61, 1, true), '#f4ebd4', '#c9b590', 1.3 * scale)
  if (open) {
    const scoop = at(19, -0.4, 1)
    stroke(context, ink, 9 * scale, scoop, at(34, -0.4, 1.2))
    stroke(context, wood.pumpkinLight, 6 * scale, scoop, at(34, -0.4, 1.2))
    oval(context, ...scoop, 11 * scale, 7 * scale, wood.walnutLight, ink, 1.6 * scale)
    itemIcon(context, 'oat', ...at(25, Math.PI, 1.02), 0.74 * scale)
  } else {
    const lid = roundSection(model, across - 0.036, along - 0.025)
    shape(context, [...lid.arc(62, 1.05), ...lid.arc(62, 1).reverse()], wood.walnutDark, ink, 1.8 * scale)
    shape(context, lid.arc(62, 1.05, true), wood.walnutLight, ink, 2 * scale)
    for (const angle of [0.3, -0.3]) {
      stroke(context, wood.walnutDark, 1.5 * scale, lid.at(61, angle, 1.05), lid.at(61, Math.PI - angle, 1.05))
    }
    const grip = [lid.at(12, Math.PI, 1.05), lid.at(10, Math.PI, 1.13), lid.at(10, 0, 1.13), lid.at(12, 0, 1.05)]
    stroke(context, ink, 6 * scale, ...grip)
    stroke(context, brass.main, 3 * scale, ...grip)
  }
}

export function drawRiceBarrel(context: Ctx, model: Box3D, open: boolean) {
  drawPrism(context, model, {
    u0: 0.02, u1: 0.98, v0: 0.04, v1: 0.96, z0: 0, z1: 0.13,
    front: wood.walnut, frontDark: wood.walnutDark,
    top: wood.walnutLight, topDark: wood.walnut,
    side: wood.walnutDark, sideDark: wood.walnutDeep, weight: 2,
  })
  drawTopGrain(context, model, 0.04, 0.96, 0.08, 0.92, 0.13, 3)
  const sack = () => drawGrainSack(context, model, 0.76, 0.5, 60, false, 0.13, 0.78)
  const sackBehind = depthAtUV(model, 0.76, 0.5) < depthAtUV(model, 0.34, 0.54)
  if (sackBehind) sack()
  barrel(context, model, open)
  if (!sackBehind) sack()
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
  const s = scaleAtUV(b, (u0 + u1) * 0.5, (v0 + v1) * 0.5)
  const du = u1 - u0
  const dv = v1 - v0
  drawPrism(c, b, {
    u0: u0 + du * 0.04, u1: u1 - du * 0.04, v0: v0 + dv * 0.03, v1: v1 - dv * 0.03,
    z0: 0.0, z1: z1 * 0.9,
    front: '#b87c42', frontDark: '#8f5829',
    top: wood.walnutDeep, side: '#8f5829', sideDark: '#693d1a',
    hatchFront: true,
  })
  const weave = (face: Vec[], width: number) => {
    const height = z1 * b.rise * 0.9
    withFaceTransform(c, face, width, height, target => {
      for (const fraction of [0.24, 0.48, 0.72]) {
        stroke(target, 'rgba(72,38,16,0.55)', 1.4, [0, height * fraction], [width, height * fraction])
      }
      const strips = Math.max(3, Math.round(width / 38))
      for (let index = 1; index < strips; index++) {
        const offset = index * width / strips
        stroke(target, 'rgba(72,38,16,0.48)', 1.3, [offset, 0], [offset, height])
      }
    })
  }
  const left = u0 + du * 0.04
  const right = u1 - du * 0.04
  const far = v0 + dv * 0.03
  const near = v1 - dv * 0.03
  weave(frontQuad(b, left, right, 0, z1 * 0.9, near), du * b.cols * tile)
  weave(backQuad(b, left, right, 0, z1 * 0.9, far), du * b.cols * tile)
  weave(sideQuad(b, 1, far, near, 0, z1 * 0.9, right), dv * b.rows * tile)
  weave(sideQuad(b, -1, far, near, 0, z1 * 0.9, left), dv * b.rows * tile)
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
  if (isFrontFacing(fl)) shape(c, fl, fabric.cream, ink, 1.7 * s)
}

export function drawBasket(context: Ctx, model: Box3D, grain: boolean, open: boolean) {
  if (grain) {
    const sacks: Array<[number, number, number, boolean]> = model.cols >= 7 && model.rows >= 4
      ? [[0.5, 0.29, 1, false], [0.22, 0.65, 0.92, open], [0.78, 0.65, 0.84, false]]
      : [[0.27, 0.46, 1, open], [0.73, 0.54, 0.86, false]]
    sacks.sort((first, second) => depthAtUV(model, first[0], first[1]) - depthAtUV(model, second[0], second[1]))
    for (const [across, along, height, opened] of sacks) drawGrainSack(context, model, across, along, 60, opened, 0, height)
    return
  }
  const baskets: Array<[number, number, number, number, number, boolean]> = model.cols >= 7
    ? [[0, 0.53, 0.04, 0.94, 1, open], [0.53, 1, 0.12, 1, 0.82, false]]
    : model.rows >= 6 && model.rows > model.cols
      ? [[0.04, 0.96, 0, 0.52, 1, open], [0, 1, 0.52, 1, 0.82, false]]
      : [[0.02, 0.98, 0.02, 0.98, 1, open]]
  const depth = ([west, east, north, south]: (typeof baskets)[number]) =>
    depthAtUV(model, (west + east) / 2, (north + south) / 2)
  baskets.sort((first, second) => depth(first) - depth(second))
  for (const basket of baskets) drawSingleBasketUnit(context, model, ...basket)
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
  const accessory = () => {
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
  if (b.visWest) accessory()

  drawPrism(c, b, {
    u0: boxU0 + 0.015, u1: boxU1 - 0.015, v0: boxV0 + 0.02, v1: boxV1 - 0.02, z0: baseZ, z1: bodyTopZ,
    front: main, frontDark: darkFill,
    top: open ? velvet : lightFill,
    side: darkFill, sideDark: deepFill,
    hatchFront: true,
  })
  const trim = frontQuad(b, boxU0 + 0.05, boxU1 - 0.05, baseZ + 0.06, bodyTopZ - 0.05, boxV1 - 0.015)
  if (isFrontFacing(trim)) stroke(c, brass.main, 1.3 * s, ...trim, trim[0])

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
    if (!b.visNorth) shape(c, innerLid, velvet, brass.main, 1.3 * s)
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
    const center = roundSection(b, (boxU0 + boxU1) / 2, (boxV0 + boxV1) / 2)
    shape(c, center.arc(18, 1.01, true), fabric.cream, brass.main, 1.5 * s)
    itemIcon(c, treat ? 'berry' : 'stamp', tp[0], tp[1] - 2 * s, Math.min(0.72, 0.65 * s))
    if (b.cols >= 5) {
      const sp = pt3(b, boxU1 - 0.1, boxV0 + 0.22, 1.02)
      spark(c, sp[0], sp[1], 4.5 * s, brass.light)
    }
  }
  if (isFrontFacing(trim)) {
    const lock = pt3(b, (boxU0 + boxU1) * 0.5, boxV1, bodyTopZ - 0.02)
    inkBox(c, lock[0] - 7 * s, lock[1] - 5 * s, 14 * s, 11 * s, 2.5, brass.main, ink, 1.5 * s)
    keyholePlate(c, lock[0], lock[1] + s, 0.5 * s)
  }
  if (!b.visWest) accessory()
}
