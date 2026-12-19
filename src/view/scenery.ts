import type { Point, Site } from '../core/config'
import { distance, passagesFor } from '../core/grid'
import { gateCell, levelOf } from '../core/level'
import type { Run } from '../core/model'
import { canSee } from '../core/perception'
import { drawPrism, drawSidePanelInset, drawTopGrain, isFrontFacing, withFaceTransform } from './box3d'
import { box, gold, gradient, ink, inkBox, itemIcon, local, oval, palette, paper, paw, shape, stroke, tau, text, type Ctx } from './paint'
import { backQuad, clamp, frontQuad, pt3, scaleAtV, sideQuad, tile, topQuad, type Box3D, type RoomView } from './perspective'

function plant(c: Ctx, b: Box3D) {
  const base = pt3(b, 0.5, 0.58, 0)
  const rim = pt3(b, 0.5, 0.58, 1)
  const s = scaleAtV(b, 0.58)
  const spanW = Math.min(Math.min(b.cols, b.rows) * tile, 190) * s
  const potW = Math.max(24 * s, Math.min(spanW * 0.4, 48 * s))
  const potH = Math.max(24 * s, base[1] - rim[1])
  const cx = base[0]
  const baseY = base[1]
  const rimY = baseY - potH
  const leafScale = s * b.view.verticalScale

  // Back lush broadleaf fronds rising cleanly above the planter into headroom.
  const backLeaves: Array<[number, number, number, number, string]> = [
    [-16, -2, -0.78, 56, '#2d554a'],
    [-6, -6, -0.34, 76, '#376558'],
    [2, -8, 0.08, 82, '#3f7061'],
    [12, -5, 0.46, 72, '#366356'],
    [18, -1, 0.84, 54, '#2e574c'],
  ]
  for (const [dx, dy, ang, len, tint] of backLeaves) {
    local(c, cx + dx * leafScale, rimY + dy * leafScale, leafScale, ang)
    shape(c, [[0, 6], [-17, -len * 0.34, -14, -len * 0.78, 0, -len], [15, -len * 0.72, 18, -len * 0.3, 0, 6]], tint, ink, 2)
    stroke(c, '#8ab69d', 1.5, [0, 2], [0, -len * 0.76])
    c.restore()
  }

  // Soil & back brass rim.
  const rimRy = potW * b.ellipseRatio
  oval(c, cx, rimY, potW, rimRy, '#b5822a', ink, 2 * s)
  oval(c, cx, rimY + 1, potW * 0.86, rimRy * 0.78, '#3a2218', ink, 1.4 * s)

  // Vertically ribbed peacock-teal ceramic planter seated strictly on baseY.
  shape(
    c,
    [
      [cx - potW * 0.94, rimY + 2],
      [cx - potW * 1.02, rimY + potH * 0.42, cx - potW * 0.78, baseY - 3],
      [cx, baseY + rimRy * 0.65, cx + potW * 0.78, baseY - 3],
      [cx + potW * 1.02, rimY + potH * 0.42, cx + potW * 0.94, rimY + 2],
      [cx, rimY + rimRy, cx - potW * 0.94, rimY + 2],
    ],
    gradient(c, rimY, baseY, '#43797b', '#2f5e61', '#1f3f43'),
    ink,
    2.3 * s,
  )
  for (const frac of [-0.62, -0.22, 0.22, 0.62]) {
    stroke(c, 'rgba(20,38,42,0.52)', 1.4 * s, [cx + frac * potW * 0.9, rimY + 6 * s], [cx + frac * potW * 0.72, baseY - 3 * s])
  }
  // Antique brass front lip & foot ring.
  shape(
    c,
    [
      [cx - potW * 1.02, rimY],
      [cx, rimY + rimRy * 1.06, cx + potW * 1.02, rimY],
      [cx + potW * 0.96, rimY + 7 * s],
      [cx, rimY + rimRy * 1.06 + 7 * s, cx - potW * 0.96, rimY + 7 * s],
    ],
    gradient(c, rimY, rimY + 12 * s, '#f2d586', palette.gold, '#9b6e24'),
    ink,
    1.9 * s,
  )

  // Foreground drooping leaves overlapping the front brass rim.
  for (const [dx, dy, ang, len, tint] of [
    [-14, 1, -1.06, 52, '#538773'],
    [0, 3, -0.14, 58, '#629780'],
    [14, 2, 1.04, 50, '#508470'],
  ] as const) {
    local(c, cx + dx * leafScale, rimY + dy * leafScale, leafScale, ang)
    shape(c, [[0, 5], [-14, -len * 0.34, -12, -len * 0.78, 0, -len], [13, -len * 0.72, 15, -len * 0.3, 0, 5]], tint, ink, 1.9)
    stroke(c, '#a6d0b8', 1.4, [0, 1], [0, -len * 0.72])
    c.restore()
  }
}

function drawSingleCarton(c: Ctx, b: Box3D, u0: number, u1: number, v0: number, v1: number, z1 = 1) {
  const s = (b.sFront + b.sBack) * 0.5
  drawPrism(c, b, {
    u0, u1, v0, v1, z0: 0, z1,
    front: '#b97b43', frontDark: '#8c5529',
    top: '#dba164', topDark: '#c78c4e',
    side: '#8c5529', sideDark: '#643919',
    highlight: 'rgba(248,224,180,0.45)',
    hatchFront: true,
  })
  // Center packing tape seam across top and down the front face.
  const uMid = (u0 + u1) * 0.5
  const tapeW = (u1 - u0) * 0.14
  shape(c, topQuad(b, uMid - tapeW, uMid + tapeW, v0, v1, z1 + 0.005), '#d4b483', ink, 1.4 * s)
  const frontFace = frontQuad(b, u0, u1, 0, z1, v1)
  if (isFrontFacing(frontFace)) {
    shape(c, frontQuad(b, uMid - tapeW, uMid + tapeW, z1 * 0.58, z1, v1), '#c5a16e', ink, 1.4 * s)
    const strapW = (u1 - u0) * 0.08
    shape(c, frontQuad(b, uMid - strapW, uMid + strapW, 0, z1 * 0.98, v1), palette.walnutDark, ink, 1.3 * s)
    const bp = pt3(b, uMid, v1, z1 * 0.45)
    box(c, bp[0] - 6 * s, bp[1] - 5 * s, 12 * s, 10 * s, 2, palette.gold, ink, 1.4 * s)
    if (u1 - u0 > 0.35) {
      const labelQ = frontQuad(b, u0 + (u1 - u0) * 0.1, u0 + (u1 - u0) * 0.34, z1 * 0.55, z1 * 0.84, v1)
      shape(c, labelQ, paper, ink, 1.1 * s)
    }
  }
}

function carton(c: Ctx, b: Box3D) {
  if (b.cols >= 6 && b.cols >= b.rows * 1.4) {
    const order: Array<[number, number, number, number, number]> = b.visWest
      ? [[0.5, 1, 0, 1, 1.0], [0, 0.5, 0.04, 0.96, 0.92]]
      : [[0, 0.5, 0.04, 0.96, 0.92], [0.5, 1, 0, 1, 1.0]]
    for (const [u0, u1, v0, v1, z1] of order) drawSingleCarton(c, b, u0, u1, v0, v1, z1)
  } else if (b.rows >= 6 && b.rows >= b.cols * 1.4) {
    const order: Array<[number, number, number, number, number]> = b.visNorth
      ? [[0, 1, 0.5, 1, 0.88], [0.04, 0.96, 0, 0.5, 1.0]]
      : [[0.04, 0.96, 0, 0.5, 1.0], [0, 1, 0.5, 1, 0.88]]
    for (const [u0, u1, v0, v1, z1] of order) drawSingleCarton(c, b, u0, u1, v0, v1, z1)
  } else {
    drawSingleCarton(c, b, 0, 1, 0, 1, 1.0)
  }
}

function shelf(c: Ctx, b: Box3D, style: string) {
  const s = (b.sFront + b.sBack) * 0.5
  const verticalShelf = b.rows > b.cols
  drawPrism(c, b, {
    z0: 0, z1: 0.94,
    front: palette.walnut, frontDark: palette.walnutDark,
    top: palette.walnutLight, topDark: palette.walnut,
    side: palette.walnutDark, sideDark: '#331c12',
  })
  drawPrism(c, b, {
    u0: -0.02, u1: 1.02, v0: -0.02, v1: 1.02, z0: 0.92, z1: 1.0,
    front: palette.walnutDark, top: palette.walnutLight, topDark: palette.walnut, side: '#331c12',
    highlight: 'rgba(244,218,166,0.45)',
  })
  drawTopGrain(c, b, 0.03, 0.97, 0.04, 0.96, 1.0, 2)
  const tiers = style === 'books' ? 3 : 2
  const dz = 0.78 / tiers
  if (b.cheek !== 0) {
    if (verticalShelf) {
      for (let tier = 0; tier < tiers; tier++) {
        const z0 = 0.1 + tier * dz + 0.025
        const z1 = 0.1 + (tier + 1) * dz - 0.03
        drawSidePanelInset(c, b, 0.08, 0.92, z0, z1, '#3d2119', ink, 1.5)
        const uSide = b.cheek > 0 ? 1 : 0
        const dividers = Math.max(3, Math.min(7, b.rows))
        for (let d = 1; d < dividers; d++) {
          const v = 0.08 + (0.84 * d) / dividers
          stroke(c, '#d9a84e', 1.3 * s, pt3(b, uSide, v, z0 + 0.02), pt3(b, uSide, v, z1 - 0.02))
        }
      }
    } else {
      drawSidePanelInset(c, b, 0.14, 0.86, 0.12, 0.84, '', '#d9a84e', 1.2)
    }
  }

  for (let tier = 0; tier < tiers; tier++) {
    const z0 = 0.1 + tier * dz + 0.02
    const z1 = 0.1 + (tier + 1) * dz - 0.03
    const bayQuad = frontQuad(b, 0.07, 0.93, z0, z1, 1)
    const localW = Math.max(24, b.cols * 44)
    const localH = Math.max(18, b.rise * (z1 - z0))
    withFaceTransform(c, bayQuad, localW, localH, target => {
      box(target, 0, 0, localW, localH, 2, '#3d2119', ink, 1.6)
      if (style === 'dishes') {
        const count = Math.max(2, Math.min(6, Math.floor(localW / 26)))
        const step = localW / count
        for (let i = 0; i < count; i++) {
          const px = (i + 0.5) * step
          const py = localH * 0.54
          const r = Math.min(step * 0.4, localH * 0.42)
          oval(target, px, py, r, r, palette.cream, ink, 1.5)
          oval(target, px, py, r * 0.68, r * 0.68, palette.creamWarm, palette.teal, 1.2)
        }
      } else if (style === 'blocks') {
        const count = Math.max(2, Math.min(5, Math.floor(localW / 24)))
        const bw = (localW - 6) / count
        for (let i = 0; i < count; i++) {
          const tint = [palette.teal, palette.terracotta, palette.gold, palette.sage][(i + tier) % 4]
          const bx = 3 + i * bw
          const bh = Math.min(localH - 4, bw * 0.95)
          const by = localH - bh - 2
          box(target, bx + 1, by, bw - 2, bh, 2, tint, ink, 1.4)
          if (bw > 16) text(target, 'ABC'[(i + tier) % 3], bx + bw * 0.5, by + bh * 0.52, Math.min(13, bw * 0.55), paper, 'center', ink, 1.5)
        }
      } else {
        const count = Math.max(3, Math.min(12, Math.floor(localW / 11)))
        const bw = (localW - 4) / count
        for (let i = 0; i < count; i++) {
          const tint = [palette.tealDark, palette.terracotta, palette.goldDeep, '#7c5347', palette.sageDark][(i + tier * 2) % 5]
          const topOff = ((i * 7 + tier * 3) % 4) * (localH * 0.06)
          const bx = 2 + i * bw
          box(target, bx + 0.5, 2 + topOff, Math.max(3, bw - 1), localH - 4 - topOff, 1, tint, ink, 1.1)
          stroke(target, palette.creamWarm, 1, [bx + bw * 0.5, 5 + topOff], [bx + bw * 0.5, localH - 5])
        }
      }
    })
  }
  if (style === 'dishes') {
    const p = pt3(b, 0.5, 0.5, 1.0)
    oval(c, p[0], p[1] - 2 * s, 16 * s, 6 * s, palette.cream, ink, 1.6 * s)
    itemIcon(c, 'berry', p[0], p[1] - 6 * s, 0.65 * s)
  } else if (style === 'blocks') {
    const p = pt3(b, 0.5, 0.5, 1.0)
    itemIcon(c, 'block', p[0], p[1] - 6 * s, 0.8 * s)
  }
}

function drawSingleLuggage(c: Ctx, b: Box3D, u0: number, u1: number, v0: number, v1: number, z1: number, red: boolean, open: boolean) {
  const base = red ? palette.burgundy : palette.walnut
  const light = red ? palette.terracotta : palette.walnutLight
  const dark = red ? palette.burgundyDeep : palette.walnutDark
  const s = (b.sFront + b.sBack) * 0.5

  drawPrism(c, b, {
    u0, u1, v0, v1, z0: 0, z1,
    front: base, frontDark: dark,
    top: open ? '#2a1815' : light,
    topDark: open ? '#1a0f0e' : base,
    side: dark, sideDark: '#2c1710',
    highlight: 'rgba(248,224,188,0.4)',
    hatchFront: true,
  })
  const showFront = isFrontFacing(frontQuad(b, u0, u1, 0, z1, v1))
  // Two leather luggage straps wrapping seamlessly over top & front faces.
  for (const frac of [0.22, 0.78]) {
    const su = u0 + (u1 - u0) * frac
    const hw = (u1 - u0) * 0.045
    shape(c, topQuad(b, su - hw, su + hw, v0, v1, z1 + 0.005), palette.walnutDark, ink, 1.3 * s)
    if (showFront) {
      shape(c, frontQuad(b, su - hw, su + hw, 0, z1, v1), palette.walnutDark, ink, 1.4 * s)
      const bp = pt3(b, su, v1, z1 * 0.45)
      box(c, bp[0] - 5.5 * s, bp[1] - 5 * s, 11 * s, 10 * s, 2, gold, ink, 1.4 * s)
    }
  }
  // Arched carrying handle centered on top.
  const hm = pt3(b, (u0 + u1) * 0.5, (v0 + v1) * 0.5, z1)
  local(c, hm[0], hm[1], Math.min(1.05, s))
  shape(c, [[-14, 0], [-12, -11, 12, -11, 14, 0]], '', ink, 5)
  shape(c, [[-14, 0], [-12, -11, 12, -11, 14, 0]], '', palette.walnutDark, 2.4)
  c.restore()
  // Vintage parchment luggage sticker on front face.
  if (showFront) {
    const tagQ = frontQuad(b, u0 + (u1 - u0) * 0.36, u0 + (u1 - u0) * 0.64, z1 * 0.34, z1 * 0.7, v1)
    withFaceTransform(c, tagQ, 32, 22, target => {
      box(target, 0, 0, 32, 22, 3, paper, ink, 1.6)
      paw(target, 11, 11, 0.52, palette.terracottaDark)
    })
  }
}

export function luggage(c: Ctx, b: Box3D, red = false, open = false) {
  if (b.cols >= 8) {
    const parts: Array<[number, number, number, number, number, boolean, boolean]> = b.visWest
      ? [[0.54, 1, 0.02, 1, 0.82, !red, false], [0, 0.54, 0.06, 0.96, 1.0, red, open]]
      : [[0, 0.54, 0.06, 0.96, 1.0, red, open], [0.54, 1, 0.02, 1, 0.82, !red, false]]
    for (const [u0, u1, v0, v1, z1, isRed, isOpen] of parts) drawSingleLuggage(c, b, u0, u1, v0, v1, z1, isRed, isOpen)
  } else if (b.rows >= 6 && b.rows > b.cols) {
    const parts: Array<[number, number, number, number, number, boolean, boolean]> = b.visNorth
      ? [[0, 1, 0.52, 1, 0.82, !red, false], [0.04, 0.96, 0, 0.52, 1.0, red, open]]
      : [[0.04, 0.96, 0, 0.52, 1.0, red, open], [0, 1, 0.52, 1, 0.82, !red, false]]
    for (const [u0, u1, v0, v1, z1, isRed, isOpen] of parts) drawSingleLuggage(c, b, u0, u1, v0, v1, z1, isRed, isOpen)
  } else {
    drawSingleLuggage(c, b, 0, 1, 0, 1, 1.0, red, open)
  }
}

export function serviceDesk(c: Ctx, b: Box3D, site: Site, open: boolean, locker: boolean) {
  const newsstand = site.id === 'W1'
  const trim = locker ? palette.gold : palette.tealLight
  const base = newsstand ? palette.walnutDark : '#3b535e'
  const top = newsstand ? palette.tealDark : palette.teal
  const s = (b.sFront + b.sBack) * 0.5

  drawPrism(c, b, {
    z0: 0, z1: 1.0,
    front: base, frontDark: '#23343c',
    top, topDark: base,
    side: '#263840', sideDark: '#19252b',
    highlight: 'rgba(204,234,230,0.35)',
    hatchFront: true,
  })
  if (b.cheek !== 0) drawSidePanelInset(c, b, 0.14, 0.86, 0.14, 0.86, '', trim, 1.3)

  // Lower searchable drawer bay.
  const faceW = Math.max(60, b.cols * 44)
  const drawerH = Math.max(18, b.rise * 0.22)
  withFaceTransform(c, frontQuad(b, 0.08, 0.92, 0.06, 0.28, 1), faceW, drawerH, target => {
    inkBox(target, 0, 0, faceW, drawerH, 4, open ? '#221614' : palette.walnut, ink, 2)
    if (!open && faceW > 32) {
      const hw = Math.min(48, faceW * 0.44)
      box(target, faceW * 0.5 - hw * 0.5, drawerH * 0.5 - 4, hw, 8, 3, trim, ink, 1.5)
    }
  })

  const upperH = Math.max(36, b.rise * 0.58)
  withFaceTransform(c, frontQuad(b, 0.08, 0.92, 0.34, 0.92, 1), faceW, upperH, target => {
    if (newsstand) {
      box(target, 6, 8, Math.max(8, faceW - 12), Math.max(8, upperH * 0.58), 3, palette.tealDark, ink, 1.8)
      text(target, '报  刊', faceW * 0.5, upperH * 0.84, Math.min(16, faceW * 0.16), palette.gold, 'center', ink, 1.4)
    } else if (locker) {
      const cx = faceW * 0.5
      const cy = upperH * 0.5
      const r = Math.max(10, Math.min(faceW, upperH) * 0.38)
      oval(target, cx, cy, r, r, base, trim, 2.5)
      for (let i = 0; i < 8; i++) {
        const ang = (i * tau) / 8
        stroke(target, trim, 2.6, [cx + Math.cos(ang) * r * 0.62, cy + Math.sin(ang) * r * 0.62], [cx + Math.cos(ang) * r * 0.88, cy + Math.sin(ang) * r * 0.88])
      }
      oval(target, cx, cy, r * 0.45, r * 0.45, top, ink, 2)
      stroke(target, paper, 2.4, [cx, cy], [cx + r * 0.25, cy - r * 0.25])
    } else {
      const signW = Math.min(faceW * 0.86, 136)
      const signH = Math.min(upperH * 0.62, 34)
      const cx = faceW * 0.5
      const cy = upperH * 0.5
      box(target, cx - signW * 0.5, cy - signH * 0.5, signW, signH, 5, '#24334b', ink, 1.8)
      text(target, site.name, cx, cy + 1, Math.max(11, Math.min(18, signH * 0.55)), trim, 'center', '', 0, signW - 10)
    }
  })
  if (newsstand) {
    // Striped vintage awning overhanging the top front edge (visible from all 360°!).
    const stripes = 6
    for (let i = 0; i < stripes; i++) {
      const u0 = i / stripes
      const u1 = (i + 1) / stripes
      shape(
        c,
        [pt3(b, u0, 0.2, 1.18), pt3(b, u1, 0.2, 1.18), pt3(b, u1, 1.14, 0.92), pt3(b, u0, 1.14, 0.92)],
        i % 2 ? palette.cream : palette.terracotta,
        ink,
        1.5 * s,
      )
    }
  }
}

function pipes(c: Ctx, b: Box3D) {
  const alongV = b.rows > b.cols
  // Steel support saddle plinth under pipes.
  drawPrism(c, b, {
    z0: 0, z1: 0.28,
    front: '#263447', frontDark: '#1b2535',
    top: '#384c60', side: '#1d263a',
  })
  // Pipe barrels running along the longer axis in true perspective.
  const count = alongV ? Math.max(1, Math.min(3, Math.round(b.cols / 2.2))) : Math.max(1, Math.min(3, Math.round(b.rows / 2.2)))
  const reverse = alongV ? b.visWest : b.visNorth
  for (let index = 0; index < count; index++) {
    const position = reverse ? count - 1 - index : index
    const f0 = (position + 0.05) / count
    const f1 = (position + 0.95) / count
    drawPrism(c, b, {
      u0: alongV ? f0 : 0.02,
      u1: alongV ? f1 : 0.98,
      v0: alongV ? 0.02 : f0,
      v1: alongV ? 0.98 : f1,
      z0: 0.24,
      z1: 0.96,
      front: '#517890', frontDark: '#263348',
      top: '#91bbc0', topDark: '#517890',
      side: '#375365', sideDark: '#1d263a',
      highlight: 'rgba(220,242,245,0.45)',
    })
    // Flanged steel pipe collars.
    for (const cPos of [0.16, 0.84]) {
      drawPrism(c, b, {
        u0: alongV ? f0 - 0.02 : cPos - 0.04,
        u1: alongV ? f1 + 0.02 : cPos + 0.04,
        v0: alongV ? cPos - 0.04 : f0 - 0.02,
        v1: alongV ? cPos + 0.04 : f1 + 0.02,
        z0: 0.2,
        z1: 1.04,
        front: '#375365', top: '#7e949f', side: '#233447',
        weight: 1.8,
      })
    }
    const ends = alongV
      ? [frontQuad(b, f0, f1, 0.24, 0.96, 0.98), backQuad(b, f0, f1, 0.24, 0.96, 0.02)]
      : [sideQuad(b, -1, f0, f1, 0.24, 0.96, 0.02), sideQuad(b, 1, f0, f1, 0.24, 0.96, 0.98)]
    for (const end of ends) {
      const span = (alongV ? b.cols : b.rows) * tile * (f1 - f0)
      withFaceTransform(c, end, span, 58, target => {
        const radius = Math.min(20, span * 0.36)
        oval(target, span / 2, 29, radius, radius, '#2d4456', ink, 2)
        oval(target, span / 2, 29, radius * 0.55, radius * 0.55, '#192533', '#7e949f', 1.4)
      })
    }
  }
  // Red industrial valve wheel mounted atop the center pipe.
  const vp = pt3(b, 0.5, 0.5, 1.05)
  const vs = scaleAtV(b, 0.5)
  local(c, vp[0], vp[1] - 4 * vs, vs)
  oval(c, 0, 0, 16, 9, '#642e32', ink, 2.4)
  stroke(c, '#f87142', 4, [-14, 0], [14, 0])
  stroke(c, '#f87142', 3.4, [0, -8], [0, 8])
  oval(c, 0, 0, 15, 8, '', '#ff8558', 3.6)
  oval(c, 0, 0, 4.5, 3, gold, ink, 1.5)
  c.restore()
}

export function drawProp(c: Ctx, style: string, b: Box3D) {
  if (style === 'plant') plant(c, b)
  else if (style === 'carton') carton(c, b)
  else if (style === 'pipe') pipes(c, b)
  else if (style === 'luggage') luggage(c, b)
  else shelf(c, b, style)
}

export function teeth(c: Ctx, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  for (const dx of [-10, 0]) box(c, dx, -6, 10, 14, 3, '#fff7df', ink, 1.7)
  stroke(c, '#c64b3c', 3.2, [-11, -6], [-4, -10, 0, -7], [5, -10, 11, -6])
  c.restore()
}

function openingAt(c: Ctx, cell: Point, soft: boolean) {
  local(c, cell[0], cell[1])
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11
    oval(c, Math.cos(a) * 14, Math.sin(a) * 13, 5, 4, soft ? paper : '#ffc276', ink, 1.5)
  }
  oval(c, 0, 0, 16, 15, '#211725', '#7f4337', 2)
  c.restore()
}

export function drawPassages(c: Ctx, run: Run, view: RoomView, t: number) {
  for (const p of passagesFor(run)) {
    const [ax, ay] = p.a
    const [bx, by] = p.b
    if (!view.contains([Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)])) continue
    const first = p.tunnel[0]
    const last = p.tunnel[p.tunnel.length - 1]
    const start = view.project(first[0], first[1])
    const end = view.project(last[0], last[1])
    const sides = [[p.a, start, view.project(ax, ay)], [p.b, end, view.project(bx, by)]] as const
    if (run.breaches.includes(p.id)) {
      if (!p.tunnel.some(cell => canSee(run, cell))) continue
      stroke(c, palette.creamEdge, 28, start, end)
      stroke(c, ink, 24, start, end)
      for (const [x, y] of p.tunnel.slice(1, -1)) {
        if (canSee(run, [x, y])) paw(c, ...view.project(x, y), 0.49, palette.tealLight)
      }
      if (canSee(run, first)) openingAt(c, start, p.soft)
      if (first !== last && canSee(run, last)) openingAt(c, end, p.soft)
      for (const [mouth, at, outside] of sides) {
        if (!canSee(run, mouth)) continue
        local(c, ...at, 1, Math.atan2(outside[1] - at[1], outside[0] - at[0]))
        stroke(c, palette.tealLight, 3, [4, -5], [10, 0], [4, 5])
        c.restore()
      }
      continue
    }
    if (p.soft && canSee(run, first)) openingAt(c, start, true)
    const action = run.action
    const chewing = action?.type === 'gnaw' && action.id === p.id
    const closest = distance(run.pos, p.a) <= distance(run.pos, p.b) ? p.a : p.b
    for (const [mouth, at, outside] of sides) {
      if (!canSee(run, mouth)) continue
      const angle = Math.atan2(at[1] - outside[1], at[0] - outside[0])
      if (chewing) {
        if (mouth !== closest) continue
        // Start at the near face of the wall, even for a one-cell tunnel.
        const other = mouth === p.a ? end : start
        const border = distance(at, outside) / 2
        const u = action.elapsed / action.duration
        const length = (distance(at, other) + border) * u
        local(c, ...at, 1, angle)
        c.translate(-border, 0)
        const width = 6 + u * 18
        stroke(c, p.soft ? paper : gold, width + 4, [0, 0], [length, 0])
        stroke(c, ink, width, [0, 0], [length, 0])
        for (let i = 0; i < 6; i++) {
          const flight = (t * 3 + i / 6) % 1
          const side = i % 2 ? -1 : 1
          local(c, length - 7 - 28 * flight, side * (7 + 22 * flight), 1 - flight, side * 6 * flight)
          if (p.soft) itemIcon(c, 'lint', 0, 0, 0.42)
          else box(c, -5, -3, 11, 6, 1, gold, ink, 1.5)
          c.restore()
        }
        c.restore()
        continue
      }
      if (!p.soft || mouth !== p.a) {
        local(c, ...at, 1, angle)
        stroke(c, ink, 3, [-15, -8], [-7, -7], [-11, 0], [-4, 5], [-13, 8])
        c.restore()
      }
      local(c, at[0] + Math.cos(angle) * 7, at[1] + Math.sin(angle) * 7 + Math.sin(t * 3.4) * 2)
      oval(c, 0, 0, 14, 14, '#833b36', gold, 2.4)
      teeth(c, 0, 0, 0.89)
      c.restore()
    }
  }
}

export function drawThresholds(context: Ctx, run: Run, view: RoomView) {
  for (const gate of levelOf(run).gates) {
    if (!run.openGates.includes(gate.id) || (!canSee(run, gate.a) && !canSee(run, gate.b))) continue
    const cell = gateCell(gate)
    const forward = [(gate.b[0] - gate.a[0]) / 2, (gate.b[1] - gate.a[1]) / 2]
    const point = (along: number, across: number) => view.project(
      cell[0] + along * forward[0] - across * forward[1],
      cell[1] + along * forward[1] + across * forward[0],
    )
    shape(context, [point(-0.5, -0.48), point(0.5, -0.48), point(0.5, 0.48), point(-0.5, 0.48)], ink, gold, 2)
    for (const direction of [-1, 1]) {
      stroke(context, palette.sageLight, 3, point(direction * 0.1, -0.2), point(direction * 0.32, 0), point(direction * 0.1, 0.2))
    }
  }
}

export function drawGates(c: Ctx, run: Run, view: RoomView) {
  for (const gate of levelOf(run).gates) {
    const { a, b, id } = gate
    const cell = gateCell(gate)
    if (!view.contains(cell) || (!canSee(run, a) && !canSee(run, b))) continue
    const [x, y] = view.project(...cell)
    if (x < -24 || x > view.width + 24 || y > view.height + 24) continue
    const open = run.openGates.includes(id)
    const owned = run.cards.includes(id)
    const action = run.action
    const swipe = action?.type === 'unlock' && action.id === id
    const tint = open ? palette.sageLight : owned ? palette.tealLight : gold
    const from = view.project(a[0], a[1])
    const to = view.project(b[0], b[1])
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
    const vertical = a[0] === b[0]
    const jambX = cell[0] + (vertical ? 1 : 0)
    const jambY = cell[1] - (vertical ? 0 : 1)
    const [readerX, readerY] = view.project3D(jambX, jambY, 93)
    const scale = view.scaleAtPoint(jambX, jambY)
    const overlaps = Math.abs(readerX - view.footX) < 56 && readerY > view.footY - 90 && readerY < view.footY + 34
    const offset = overlaps ? Math.min(readerY, view.footY - 109) : readerY
    local(c, readerX, offset, scale)
    inkBox(c, -24, -22, 48, 44, 5, palette.walnutDark, ink, 2.5)
    box(c, -18, -14, 36, 25, 5, tint, ink, 1.5)
    if (open) {
      c.save()
      c.rotate(angle)
      for (const d of [-1, 1]) stroke(c, ink, 2.5, [d * 4, -6], [d * 9, -1], [d * 4, 4])
      c.restore()
    } else {
      box(c, -18, -9, 36, 5, 1, ink)
      box(c, -13, 1, 11, 5, 1, paper)
    }
    box(c, -15, 15, 30, 4, 2, ink)
    box(c, -15, 15, 30 * (swipe ? action.elapsed / action.duration : 1), 4, 2, swipe ? palette.sageLight : tint)
    c.restore()
    if (swipe) continue
    const state = open ? '已开' : owned ? '可刷卡' : '未购'
    const label = gate.name + ' · ' + state
    const w = label.length * 16 + 12
    const cx = clamp(x, w / 2 + 6, view.width - w / 2 - 6)
    const besideMouse = Math.abs(cx - view.footX) < w / 2 + 48
    let cy = Math.max(77, offset - 46 * scale)
    if (besideMouse && cy > view.footY - 96 && cy < view.footY + 27) {
      cy = y > view.footY ? view.footY + 42 : view.footY - 104
    }
    inkBox(c, cx - w / 2, cy - 15, w, 30, 4, paper, ink, 2)
    text(c, label, cx, cy, 16, ink)
  }
}
