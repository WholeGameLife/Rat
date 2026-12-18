import type { Point, Site } from '../core/config'
import { distance, passagesFor } from '../core/grid'
import { gateCell, levelOf } from '../core/level'
import type { Run } from '../core/model'
import { canSee } from '../core/perception'
import { drawPrism, drawSidePanelInset, drawTopGrain, ELLIPSE_RATIO, quadBounds } from './box3d'
import { box, gold, gradient, ink, inkBox, itemIcon, local, oval, palette, paper, paw, shape, stroke, tau, text, type Ctx } from './paint'
import { clamp, frontQuad, pt3, scaleAtV, topQuad, type Box3D, type RoomView } from './perspective'

function plant(c: Ctx, b: Box3D) {
  const base = pt3(b, 0.5, 0.58, 0)
  const rim = pt3(b, 0.5, 0.58, 1)
  const s = scaleAtV(b, 0.58)
  const spanW = Math.min(b.fr[0] - b.fl[0], 190 * s)
  const potW = Math.max(24 * s, Math.min(spanW * 0.4, 48 * s))
  const potH = Math.max(24 * s, base[1] - rim[1])
  const cx = base[0]
  const baseY = base[1]
  const rimY = baseY - potH
  const leafScale = Math.max(0.65, Math.min(1.25, potW / 32))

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
  const rimRy = Math.max(7 * s, potW * ELLIPSE_RATIO * 0.52)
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
  const s = b.sFront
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
  shape(c, frontQuad(b, uMid - tapeW, uMid + tapeW, z1 * 0.58, z1, v1), '#c5a16e', ink, 1.4 * s)
  // Leather strap & brass buckle around the front box.
  const strapW = (u1 - u0) * 0.08
  shape(c, frontQuad(b, uMid - strapW, uMid + strapW, 0, z1 * 0.98, v1), palette.walnutDark, ink, 1.3 * s)
  const bp = pt3(b, uMid, v1, z1 * 0.45)
  box(c, bp[0] - 6 * s, bp[1] - 5 * s, 12 * s, 10 * s, 2, palette.gold, ink, 1.4 * s)
  // Paper shipping label on left corner.
  if (u1 - u0 > 0.35) {
    const lp = quadBounds(frontQuad(b, u0 + (u1 - u0) * 0.1, u0 + (u1 - u0) * 0.34, z1 * 0.55, z1 * 0.84, v1))
    if (lp.w > 10 && lp.h > 8) box(c, lp.x, lp.y, lp.w, lp.h, 1.5, paper, ink, 1.1)
  }
}

function carton(c: Ctx, b: Box3D) {
  if (b.cols >= 6 && b.cols >= b.rows * 1.4) {
    drawSingleCarton(c, b, 0, 0.5, 0.04, 0.96, 0.92)
    drawSingleCarton(c, b, 0.5, 1, 0, 1, 1.0)
  } else if (b.rows >= 6 && b.rows >= b.cols * 1.4) {
    drawSingleCarton(c, b, 0.04, 0.96, 0, 0.5, 1.0)
    drawSingleCarton(c, b, 0, 1, 0.5, 1, 0.88)
  } else {
    drawSingleCarton(c, b, 0, 1, 0, 1, 1.0)
  }
}

function shelf(c: Ctx, b: Box3D, style: string) {
  const s = b.sFront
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
    const bay = quadBounds(frontQuad(b, 0.07, 0.93, z0, z1, 1))
    if (bay.w < 14 || bay.h < 10) continue
    box(c, bay.x, bay.y, bay.w, bay.h, 2, '#3d2119', ink, 1.6)
    if (style === 'dishes') {
      const count = Math.max(2, Math.min(6, Math.floor(bay.w / (24 * s))))
      const step = bay.w / count
      for (let i = 0; i < count; i++) {
        const px = bay.x + (i + 0.5) * step
        const py = bay.y + bay.h * 0.54
        const r = Math.min(step * 0.4, bay.h * 0.42)
        oval(c, px, py, r, r, palette.cream, ink, 1.5)
        oval(c, px, py, r * 0.68, r * 0.68, palette.creamWarm, palette.teal, 1.2)
      }
    } else if (style === 'blocks') {
      const count = Math.max(2, Math.min(5, Math.floor(bay.w / (22 * s))))
      const bw = (bay.w - 6) / count
      for (let i = 0; i < count; i++) {
        const tint = [palette.teal, palette.terracotta, palette.gold, palette.sage][(i + tier) % 4]
        const bx = bay.x + 3 + i * bw
        const bh = Math.min(bay.h - 4, bw * 0.95)
        const by = bay.y + bay.h - bh - 2
        box(c, bx + 1, by, bw - 2, bh, 2, tint, ink, 1.4)
        if (bw > 16) text(c, 'ABC'[(i + tier) % 3], bx + bw * 0.5, by + bh * 0.52, Math.min(13, bw * 0.55), paper, 'center', ink, 1.5)
      }
    } else {
      const count = Math.max(3, Math.min(12, Math.floor(bay.w / (10 * s))))
      const bw = (bay.w - 4) / count
      for (let i = 0; i < count; i++) {
        const tint = [palette.tealDark, palette.terracotta, palette.goldDeep, '#7c5347', palette.sageDark][(i + tier * 2) % 5]
        const topOff = ((i * 7 + tier * 3) % 4) * (bay.h * 0.06)
        const bx = bay.x + 2 + i * bw
        box(c, bx + 0.5, bay.y + 2 + topOff, Math.max(3, bw - 1), bay.h - 4 - topOff, 1, tint, ink, 1.1)
        stroke(c, palette.creamWarm, 1, [bx + bw * 0.5, bay.y + 5 + topOff], [bx + bw * 0.5, bay.y + bay.h - 5])
      }
    }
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
  const s = b.sFront

  drawPrism(c, b, {
    u0, u1, v0, v1, z0: 0, z1,
    front: base, frontDark: dark,
    top: open ? '#2a1815' : light,
    topDark: open ? '#1a0f0e' : base,
    side: dark, sideDark: '#2c1710',
    highlight: 'rgba(248,224,188,0.4)',
    hatchFront: true,
  })
  // Two leather luggage straps wrapping seamlessly over top & front faces.
  for (const frac of [0.22, 0.78]) {
    const su = u0 + (u1 - u0) * frac
    const hw = (u1 - u0) * 0.045
    shape(c, topQuad(b, su - hw, su + hw, v0, v1, z1 + 0.005), palette.walnutDark, ink, 1.3 * s)
    shape(c, frontQuad(b, su - hw, su + hw, 0, z1, v1), palette.walnutDark, ink, 1.4 * s)
    const bp = pt3(b, su, v1, z1 * 0.45)
    box(c, bp[0] - 5.5 * s, bp[1] - 5 * s, 11 * s, 10 * s, 2, gold, ink, 1.4 * s)
  }
  // Arched carrying handle centered on top.
  const hm = pt3(b, (u0 + u1) * 0.5, (v0 + v1) * 0.5, z1)
  local(c, hm[0], hm[1], Math.min(1.05, s))
  shape(c, [[-14, 0], [-12, -11, 12, -11, 14, 0]], '', ink, 5)
  shape(c, [[-14, 0], [-12, -11, 12, -11, 14, 0]], '', palette.walnutDark, 2.4)
  c.restore()
  // Vintage parchment luggage sticker on front face.
  const tag = pt3(b, (u0 + u1) * 0.5, v1, z1 * 0.52)
  if ((b.fr[0] - b.fl[0]) * (u1 - u0) > 60) {
    local(c, tag[0], tag[1], Math.min(0.85, s * 0.8), -0.14)
    box(c, -16, -11, 32, 22, 3, paper, ink, 1.6)
    paw(c, -5, 0, 0.52, palette.terracottaDark)
    c.restore()
  }
}

export function luggage(c: Ctx, b: Box3D, red = false, open = false) {
  if (b.cols >= 8) {
    drawSingleLuggage(c, b, 0, 0.54, 0.06, 0.96, 1.0, red, open)
    drawSingleLuggage(c, b, 0.54, 1, 0.02, 1, 0.82, !red, false)
  } else if (b.rows >= 6 && b.rows > b.cols) {
    drawSingleLuggage(c, b, 0.04, 0.96, 0, 0.52, 1.0, red, open)
    drawSingleLuggage(c, b, 0, 1, 0.52, 1, 0.82, !red, false)
  } else {
    drawSingleLuggage(c, b, 0, 1, 0, 1, 1.0, red, open)
  }
}

export function serviceDesk(c: Ctx, b: Box3D, site: Site, open: boolean, locker: boolean) {
  const newsstand = site.id === 'W1'
  const trim = locker ? palette.gold : palette.tealLight
  const base = newsstand ? palette.walnutDark : '#3b535e'
  const top = newsstand ? palette.tealDark : palette.teal
  const s = b.sFront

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
  const drawer = quadBounds(frontQuad(b, 0.08, 0.92, 0.06, 0.28, 1))
  inkBox(c, drawer.x, drawer.y, drawer.w, drawer.h, 4, open ? '#221614' : palette.walnut, ink, 2)
  if (!open && drawer.w > 28) {
    box(c, drawer.x + drawer.w * 0.5 - Math.min(24 * s, drawer.w * 0.22), drawer.y + drawer.h * 0.5 - 4 * s, Math.min(48 * s, drawer.w * 0.44), 8 * s, 3, trim, ink, 1.5)
  }

  const upper = quadBounds(frontQuad(b, 0.08, 0.92, 0.34, 0.92, 1))
  if (newsstand) {
    // Striped vintage awning overhanging the top front edge.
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
    box(c, upper.x + 6, upper.y + 8, Math.max(8, upper.w - 12), Math.max(8, upper.h * 0.58), 3, palette.tealDark, ink, 1.8)
    text(c, '报  刊', upper.x + upper.w * 0.5, upper.y + upper.h * 0.84, Math.min(15 * s, upper.w * 0.16), palette.gold, 'center', ink, 1.4)
  } else if (locker) {
    const cx = upper.x + upper.w * 0.5
    const cy = upper.y + upper.h * 0.5
    const r = Math.max(10, Math.min(upper.w, upper.h) * 0.38)
    oval(c, cx, cy, r, r, base, trim, 2.5 * s)
    for (let i = 0; i < 8; i++) {
      const ang = (i * tau) / 8
      stroke(c, trim, 2.6 * s, [cx + Math.cos(ang) * r * 0.62, cy + Math.sin(ang) * r * 0.62], [cx + Math.cos(ang) * r * 0.88, cy + Math.sin(ang) * r * 0.88])
    }
    oval(c, cx, cy, r * 0.45, r * 0.45, top, ink, 2 * s)
    stroke(c, paper, 2.4 * s, [cx, cy], [cx + r * 0.25, cy - r * 0.25])
  } else {
    const signW = Math.min(upper.w * 0.86, 130 * s)
    const signH = Math.min(upper.h * 0.62, 34 * s)
    const cx = upper.x + upper.w * 0.5
    const cy = upper.y + upper.h * 0.5
    box(c, cx - signW * 0.5, cy - signH * 0.5, signW, signH, 5, '#24334b', ink, 1.8)
    text(c, site.name, cx, cy + 1, Math.max(11, Math.min(18 * s, signH * 0.55)), trim, 'center', '', 0, signW - 10)
  }
}

function pipes(c: Ctx, b: Box3D) {
  const s = b.sFront
  const alongV = b.rows > b.cols
  // Steel support saddle plinth under pipes.
  drawPrism(c, b, {
    z0: 0, z1: 0.28,
    front: '#263447', frontDark: '#1b2535',
    top: '#384c60', side: '#1d263a',
  })
  // Pipe barrels running along the longer axis in true perspective.
  const count = alongV ? Math.max(1, Math.min(3, Math.round(b.cols / 2.2))) : Math.max(1, Math.min(3, Math.round(b.rows / 2.2)))
  for (let i = 0; i < count; i++) {
    const f0 = i / count + 0.05 / count
    const f1 = (i + 1) / count - 0.05 / count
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
    // Circular pipe end-cap on front face when pipes run along V.
    if (alongV) {
      const cap = pt3(b, (f0 + f1) * 0.5, 0.98, 0.6)
      const r = Math.max(6, Math.min(18 * s, ((b.fr[0] - b.fl[0]) * (f1 - f0)) * 0.36))
      oval(c, cap[0], cap[1], r, r, '#2d4456', ink, 2 * s)
      oval(c, cap[0], cap[1], r * 0.55, r * 0.55, '#192533', '#7e949f', 1.4 * s)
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

/** Draw a single hand-inked 2.5D occluder in local Box3D coordinates. */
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

// Either mouth can be visible while the wall cell itself is still opaque. Draw one reader per door.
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
    // Keep the passage on its real grid cell. Mount the reader on the
    // adjacent jamb so its light is visible even while standing in the door.
    local(c, x, y, view.scaleAt(cell[1]))
    const vertical = a[0] === b[0]
    if (open) {
      const from = view.project(a[0], a[1])
      const to = view.project(b[0], b[1])
      local(c, 0, 0, 1, Math.atan2(to[1] - from[1], to[0] - from[0]))
      box(c, -23, -16, 46, 32, 6, ink)
      for (const dir of [-1, 1]) {
        stroke(c, gold, 3, [-23, dir * 16], [23, dir * 16])
        stroke(c, tint, 3, [dir * 8, -6], [dir * 15, 0], [dir * 8, 6])
      }
      c.restore()
    }
    if (vertical) {
      stroke(c, ink, 6, [24, -8], [83, -8])
      stroke(c, gold, 2, [24, -8], [83, -8])
      c.translate(83, -12)
    } else {
      stroke(c, ink, 6, [0, -16], [0, -64])
      stroke(c, gold, 2, [0, -16], [0, -64])
      c.translate(0, -64)
    }
    inkBox(c, -24, -22, 48, 44, 5, palette.walnutDark, ink, 2.5)
    box(c, -18, -14, 36, 25, 5, tint, ink, 1.5)
    if (open) {
      c.save()
      if (vertical) c.rotate(Math.PI / 2)
      for (const d of [-1, 1]) stroke(c, ink, 2.5, [d * 4, -6], [d * 9, -1], [d * 4, 4])
      c.restore()
    } else {
      box(c, -18, -9, 36, 5, 1, ink)
      box(c, -13, 1, 11, 5, 1, paper)
    }
    box(c, -15, 15, 30, 4, 2, ink)
    box(c, -15, 15, 30 * (swipe ? action.elapsed / action.duration : 1), 4, 2, swipe ? palette.sageLight : tint)
    c.restore()
    const state = open ? '已开' : swipe ? '刷卡中' : owned ? '可刷卡' : '未购'
    const label = gate.name + ' · ' + state
    const w = label.length * 16 + 12
    const cx = clamp(x, w / 2 + 6, view.width - w / 2 - 6)
    const besideMouse = Math.abs(cx - view.footX) < w / 2 + 48
    let cy = y - (vertical ? 58 : 112) * view.scaleAt(cell[1])
    if (besideMouse && cy > view.footY - 96 && cy < view.footY + 27) {
      cy = swipe || y > view.footY ? view.footY + 42 : view.footY - 104
    }
    inkBox(c, cx - w / 2, cy - 15, w, 30, 4, paper, ink, 2)
    text(c, label, cx, cy, 16, ink)
  }
}
