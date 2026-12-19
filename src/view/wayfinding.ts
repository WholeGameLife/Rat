import type { Point } from '../core/config'
import { blocked, floorOf, roomAt } from '../core/grid'
import { levelOf, type Level } from '../core/level'
import type { Run } from '../core/model'
import { canSee } from '../core/perception'
import { box, hatch, ink, inkBox, local, oval, palette, paw, shape, stroke, text, type Ctx } from './paint'
import { clamp, type RoomView } from './perspective'

type Sign = { x: number; y: number; dx: number; dy: number; label: string; span: number }
const signs = new Map<Level, Sign[]>()

// Both districts share a one-tile partition. Mark each open span once, never a sealed or chewable panel.
function doorSigns(map: Level) {
  const cached = signs.get(map)
  if (cached) return cached
  const result: Sign[] = []
  const floor = floorOf(map)
  function scan(x: number, y: number, count: number, dx: number, dy: number) {
    let start = 0
    for (let i = 0; i <= count; i++) {
      const cx = x + Math.abs(dy) * i
      const cy = y + Math.abs(dx) * i
      if (i < count && !blocked(cx, cy, floor) && !blocked(cx + dx, cy + dy, floor) &&
          !blocked(cx - dx, cy - dy, floor)) continue
      if (i - start >= 2) {
        const mid = (start + i - 1) / 2
        const px = x + Math.abs(dy) * mid
        const py = y + Math.abs(dx) * mid
        const room = roomAt([px + dx, py + dy], map)
        if (room) {
          const exit = map.exits.find(e => roomAt(e.at, map) === room)
          result.push({ x: px, y: py, dx, dy, span: i - start, label: room.name + (exit ? '  ' + exit.id : '') })
        }
      }
      start = i + 1
    }
  }
  for (const { rect: [l, t, r, b] } of Object.values(map.rooms)) {
    scan(l - 1, t, b - t + 1, -1, 0)
    scan(r + 1, t, b - t + 1, 1, 0)
    scan(l, t - 1, r - l + 1, 0, -1)
    scan(l, b + 1, r - l + 1, 0, 1)
  }
  signs.set(map, result)
  return result
}

export function drawMapDoors(c: Ctx, map: Level, scale: number) {
  for (const { x, y, dx, dy, span } of doorSigns(map)) {
    // A public crossing has a sign on each approach. Draw only the east- or south-facing one.
    if (dx < 0 || dy < 0) continue
    const across = Math.max(5, 2 * scale) / scale
    const along = Math.min(16, Math.max(10, span * scale)) / scale
    const w = dx ? across : along
    const h = dy ? across : along
    box(c, x - w / 2, y - h / 2, w, h, 1 / scale, '#f6dfb9', '#211e32', 1.3 / scale)
  }
}

// Try the centre first. A reader, an exit or an objective must take priority over route lines.
export function roomLabel(room: Level['rooms'][string], scale: number, pins: Point[], details: Point[]) {
  const [l, t, r, b] = room.rect
  const half = room.name.length * 7.5 + 5
  const columns = [(l + r) / 2, l + half / scale, r - half / scale]
  const rows = [(t + b) / 2, b - 12 / scale, t + 12 / scale]
  let best = { x: columns[0], y: rows[0] }
  let lowest = Infinity
  for (const x of columns) {
    for (const y of rows) {
      let cost = 0
      for (const [px, py] of pins) {
        if (Math.abs(px - x) * scale < half + 17 && Math.abs(py - y) * scale < 24) cost += details.length + 1
      }
      for (const [px, py] of details) {
        if (Math.abs(px - x) * scale < half + 3 && Math.abs(py - y) * scale < 13) cost++
      }
      if (cost === 0) return { x, y }
      if (cost < lowest) {
        best = { x, y }
        lowest = cost
      }
    }
  }
  return best
}

type Bounds = [number, number, number, number]

function hashCell(a: number, b: number) {
  return (((a * 73856093) ^ (b * 19349663)) >>> 0)
}

function drawDiamondTiles(
  c: Ctx,
  originX: number,
  originY: number,
  halfDiag: number,
  view: Bounds,
  light: readonly [string, string],
  dark: readonly [string, string],
  grout: string,
  highlight: string,
  withHatch = true
) {
  const [vx0, vy0, vx1, vy1] = view
  c.fillStyle = light[0]
  c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0)
  const uMin = Math.floor((vx0 - originX) / halfDiag) - 1
  const uMax = Math.ceil((vx1 - originX) / halfDiag) + 1
  const vMin = Math.floor((vy0 - originY) / halfDiag) - 1
  const vMax = Math.ceil((vy1 - originY) / halfDiag) + 1
  const lineW = Math.max(1.8, halfDiag * 0.036)
  const bevel = halfDiag * 0.78

  for (let v = vMin; v <= vMax; v++) {
    let u = uMin
    if (((u + v) & 1) !== 0) u++
    const cy = originY + v * halfDiag
    for (; u <= uMax; u += 2) {
      const cx = originX + u * halfDiag
      const isDark = (u & 1) !== 0
      const h = hashCell(u, v)
      const pair = isDark ? dark : light
      const fill = pair[h % 3 === 0 ? 1 : 0]
      shape(
        c,
        [
          [cx, cy - halfDiag],
          [cx + halfDiag, cy],
          [cx, cy + halfDiag],
          [cx - halfDiag, cy],
        ],
        fill,
        grout,
        lineW
      )
      stroke(c, highlight, Math.max(1.2, lineW * 0.55), [cx - bevel, cy], [cx, cy - bevel], [cx + bevel * 0.45, cy - bevel * 0.55])
      if (withHatch && h % 4 === 0) {
        const s = halfDiag * 0.36
        stroke(
          c,
          isDark ? 'rgba(52,26,20,0.22)' : 'rgba(138,94,76,0.18)',
          1.35,
          [cx - s * 0.3, cy + s * 0.55],
          [cx + s * 0.65, cy - s * 0.15]
        )
        stroke(
          c,
          isDark ? 'rgba(52,26,20,0.18)' : 'rgba(138,94,76,0.14)',
          1.2,
          [cx - s * 0.05, cy + s * 0.72],
          [cx + s * 0.76, cy + s * 0.12]
        )
      }
    }
  }
}

function drawWoodPlanks(
  c: Ctx,
  rx: number,
  ry: number,
  view: Bounds,
  tile: number,
  tones: readonly string[],
  seam: string,
  plankStepsX = 6.5,
  plankStepsY = 1.9
) {
  const [vx0, vy0, vx1, vy1] = view
  const pw = tile * plankStepsX
  const ph = tile * plankStepsY
  const startRow = Math.floor((vy0 - ry) / ph)
  const endRow = Math.ceil((vy1 - ry) / ph)
  const unit = tile / 48
  c.fillStyle = tones[0]
  c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0)

  for (let row = startRow; row <= endRow; row++) {
    const y = ry + row * ph
    const shift = ((row * 3) % 5) * (pw * 0.23)
    const startCol = Math.floor((vx0 - rx - shift) / pw) - 1
    const endCol = Math.ceil((vx1 - rx - shift) / pw)
    for (let col = startCol; col <= endCol; col++) {
      const x = rx + col * pw + shift
      if (x > vx1 || x + pw < vx0) continue
      const h = hashCell(col + 17, row + 31)
      const fill = tones[h % tones.length]
      box(c, x, y, pw, ph, 2.5 * unit, fill, seam, Math.max(1.8, 2.3 * unit))
      stroke(c, 'rgba(255,232,188,0.28)', Math.max(1.2, 2.1 * unit), [x + 5 * unit, y + 4 * unit], [x + pw - 5 * unit, y + 4 * unit])
      const gx = x + (0.22 + (h % 45) * 0.012) * pw
      stroke(
        c,
        'rgba(78,38,22,0.22)',
        Math.max(1.2, 1.8 * unit),
        [x + 12 * unit, y + ph * 0.38],
        [gx - 20 * unit, y + ph * 0.25, gx + 28 * unit, y + ph * 0.52, x + pw - 14 * unit, y + ph * 0.36]
      )
      stroke(
        c,
        'rgba(255,214,154,0.2)',
        Math.max(1, 1.5 * unit),
        [x + 18 * unit, y + ph * 0.72],
        [gx, y + ph * 0.62, gx + 36 * unit, y + ph * 0.8, x + pw - 18 * unit, y + ph * 0.7]
      )
      if (h % 4 === 0) {
        oval(c, gx, y + ph * 0.54, 14 * unit, 4.8 * unit, '', 'rgba(78,38,22,0.34)', 1.5 * unit)
        oval(c, gx + unit, y + ph * 0.54, 6.5 * unit, 2 * unit, 'rgba(78,38,22,0.32)')
      }
      for (const nx of [x + 10 * unit, x + pw - 10 * unit]) {
        oval(c, nx, y + 11 * unit, 2.4 * unit, 2.2 * unit, 'rgba(56,28,18,0.45)')
        oval(c, nx, y + ph - 11 * unit, 2.4 * unit, 2.2 * unit, 'rgba(56,28,18,0.45)')
      }
    }
  }
}

function drawDamaskCarpet(
  c: Ctx,
  rx: number,
  ry: number,
  view: Bounds,
  tile: number,
  tones: readonly [string, string],
  trellis: string,
  motif: string
) {
  const [vx0, vy0, vx1, vy1] = view
  const size = tile * 3.2
  const half = size * 0.5
  const unit = tile / 48
  c.fillStyle = tones[0]
  c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0)
  const r0 = Math.floor((vy0 - ry) / size)
  const r1 = Math.ceil((vy1 - ry) / size)
  const c0 = Math.floor((vx0 - rx) / size)
  const c1 = Math.ceil((vx1 - rx) / size)

  for (let row = r0; row <= r1; row++) {
    const y = ry + row * size
    for (let col = c0; col <= c1; col++) {
      const x = rx + col * size
      if (((row + col) & 1) === 1) {
        c.fillStyle = tones[1]
        c.fillRect(x, y, size, size)
      }
      shape(
        c,
        [
          [x, y + half],
          [x + half, y],
          [x + size, y + half],
          [x + half, y + size],
          [x, y + half],
        ],
        '',
        trellis,
        2.2 * unit
      )
      local(c, x + half, y + half, unit)
      for (const side of [-1, 1]) {
        shape(c, [[0, 18], [side * 7, -4, side * 34, -18, side * 27, 2], [side * 18, 8, 0, 18]], motif)
      }
      shape(c, [[0, 15], [-8, -6], [0, -24], [8, -6]], trellis)
      oval(c, 0, 0, 5.5, 5.5, trellis)
      c.restore()
    }
  }
}

function drawQuarryTiles(
  c: Ctx,
  rx: number,
  ry: number,
  view: Bounds,
  tile: number,
  tones: readonly string[],
  grout: string,
  staggered: boolean,
  stepsX: number,
  stepsY: number,
  decor: 'none' | 'kids' | 'laundry' | 'metro' | 'drain'
) {
  const [vx0, vy0, vx1, vy1] = view
  const tw = tile * stepsX
  const th = tile * stepsY
  const unit = tile / 48
  c.fillStyle = tones[0]
  c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0)
  const r0 = Math.floor((vy0 - ry) / th)
  const r1 = Math.ceil((vy1 - ry) / th)
  for (let row = r0; row <= r1; row++) {
    const y = ry + row * th
    const shift = staggered && (row & 1) !== 0 ? tw * 0.5 : 0
    const c0 = Math.floor((vx0 - rx - shift) / tw) - 1
    const c1 = Math.ceil((vx1 - rx - shift) / tw)
    for (let col = c0; col <= c1; col++) {
      const x = rx + col * tw + shift
      if (x > vx1 || x + tw < vx0) continue
      const h = hashCell(col + 11, row + 23)
      const fill = tones[decor === 'laundry' ? (row + col) & 1 : h % tones.length]
      box(c, x, y, tw, th, decor === 'kids' ? 6 * unit : 3 * unit, fill, grout, Math.max(1.8, 2.2 * unit))
      stroke(c, 'rgba(255,248,232,0.28)', 1.6 * unit, [x + 6 * unit, y + 5 * unit], [x + tw - 6 * unit, y + 5 * unit])
      if (decor === 'kids') {
        if (h % 3 === 0) paw(c, x + tw * 0.5, y + th * 0.5, 1.55 * unit, 'rgba(255,245,214,0.24)')
        else {
          box(c, x + 7 * unit, y + 7 * unit, tw - 14 * unit, th - 14 * unit, 4 * unit, '', 'rgba(72,44,34,0.16)', 1.3 * unit)
        }
      } else if (decor === 'laundry') {
        const cs = 7 * unit
        shape(c, [[x, y - cs], [x + cs, y], [x, y + cs], [x - cs, y]], '#4d7673', grout, 1.2 * unit)
        if (h % 5 === 0) {
          for (const [ox, oy, rad] of [[0.58, 0.55, 15], [0.72, 0.34, 7.5], [0.42, 0.42, 5.5]]) {
            oval(c, x + tw * ox, y + th * oy, rad * unit, rad * unit, 'rgba(245,255,252,0.22)', 'rgba(255,255,255,0.46)', 1.3 * unit)
          }
        }
      } else if (decor === 'drain' && h % 4 === 0) {
        const pad = tw * 0.22
        box(c, x + pad, y + pad, tw - pad * 2, th - pad * 2, 7 * unit, '#304352', '#8aa5a8', 2.4 * unit)
        for (let gx = x + pad + 10 * unit; gx < x + tw - pad - 6 * unit; gx += 12 * unit) {
          stroke(c, '#6f8792', 4.5 * unit, [gx, y + pad + 6 * unit], [gx, y + th - pad - 6 * unit])
        }
      } else if (decor === 'metro') {
        for (const ox of [10 * unit, tw - 10 * unit]) {
          oval(c, x + ox, y + th - 10 * unit, 2.8 * unit, 2.8 * unit, 'rgba(24,42,56,0.42)')
        }
      }
    }
  }
}

function drawGoldDiamond(c: Ctx, cx: number, cy: number, rx: number, ry: number, lineColor: string, dotColor: string, lineW: number) {
  shape(
    c,
    [
      [cx, cy - ry],
      [cx + rx, cy],
      [cx, cy + ry],
      [cx - rx, cy],
      [cx, cy - ry],
    ],
    '',
    lineColor,
    lineW
  )
  shape(
    c,
    [
      [cx, cy - ry * 0.36],
      [cx + rx * 0.36, cy],
      [cx, cy + ry * 0.36],
      [cx - rx * 0.36, cy],
    ],
    dotColor
  )
}

function drawScrollMedallion(c: Ctx, cx: number, cy: number, rx: number, ry: number, tile: number) {
  const unit = tile / 48
  const vine = 'rgba(232,178,102,0.42)'
  const vineStrong = 'rgba(242,196,120,0.52)'
  const fillSoft = 'rgba(224,162,92,0.16)'

  c.save()
  c.translate(cx, cy)
  // Concentric woven damask rings.
  oval(c, 0, 0, rx, ry, fillSoft, vine, 2.1 * unit)
  oval(c, 0, 0, rx * 0.9, ry * 0.9, '', vine, 1.35 * unit)
  oval(c, 0, 0, rx * 0.62, ry * 0.62, '', vineStrong, 1.8 * unit)

  // Beaded filigree ring & radiating bellflower/acanthus scrollwork.
  const petals = 8
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const tx = -sin
    const ty = cos

    // Outer scallop bead.
    oval(c, cos * rx * 0.95, sin * ry * 0.95, 3.8 * unit, 4.2 * unit, vineStrong)

    // Symmetrical baroque S-scrolls flanking each axis.
    for (const side of [-1, 1]) {
      const p0x = cos * rx * 0.36
      const p0y = sin * ry * 0.36
      const c1x = cos * rx * 0.54 + tx * side * rx * 0.24
      const c1y = sin * ry * 0.54 + ty * side * ry * 0.24
      const c2x = cos * rx * 0.78 + tx * side * rx * 0.06
      const c2y = sin * ry * 0.78 + ty * side * ry * 0.06
      const p3x = cos * rx * 0.86 + tx * side * rx * 0.16
      const p3y = sin * ry * 0.86 + ty * side * ry * 0.16
      stroke(c, vineStrong, 2 * unit, [p0x, p0y], [c1x, c1y, c2x, c2y, p3x, p3y])
      oval(c, p3x, p3y, 3.2 * unit, 3.4 * unit, vine)
    }

    // Alternating fleur-de-lis & leaf tips pointing outwards.
    const tipX = cos * rx * 1.12
    const tipY = sin * ry * 1.12
    const baseX = cos * rx * 0.68
    const baseY = sin * ry * 0.68
    const sideW = (i % 2 === 0 ? 0.11 : 0.08) * rx
    shape(
      c,
      [
        [baseX, baseY],
        [cos * rx * 0.88 + tx * sideW, sin * ry * 0.88 + ty * sideW],
        [tipX, tipY],
        [cos * rx * 0.88 - tx * sideW, sin * ry * 0.88 - ty * sideW],
      ],
      i % 2 === 0 ? vine : fillSoft,
      vineStrong,
      1.4 * unit
    )
  }

  // Inner 8-petal vintage rosette.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    oval(c, Math.cos(a) * rx * 0.2, Math.sin(a) * ry * 0.2, rx * 0.14, ry * 0.085, vine, vineStrong, 1.2 * unit, a)
  }
  oval(c, 0, 0, rx * 0.11, ry * 0.11, vineStrong, 'rgba(136,42,36,0.6)', 1.5 * unit)
  c.restore()
}

function drawCornerScroll(c: Ctx, x: number, y: number, sx: number, sy: number, span: number, color: string, lineW: number) {
  c.save()
  c.translate(x, y)
  c.scale(sx, sy)
  stroke(c, color, lineW, [0, span * 0.9], [0, span * 0.18, span * 0.18, 0, span * 0.9, 0])
  stroke(c, color, lineW * 0.85, [span * 0.14, span * 0.52], [span * 0.44, span * 0.44, span * 0.44, span * 0.14, span * 0.52, span * 0.14])
  oval(c, span * 0.22, span * 0.22, lineW * 1.4, lineW * 1.4, color)
  c.restore()
}

// Grand Hotel Lobby crimson-and-gold woven runner centered at x=76, width 10.8 steps, y=48..64.
function drawLobbyCarpet(c: Ctx, tile: number, view: Bounds) {
  const [vx0, vy0, vx1, vy1] = view
  const cx = 76 * tile
  const rw = 10.8 * tile
  const x = cx - rw / 2
  const y = 48 * tile
  const rh = 16 * tile
  if (x - tile > vx1 || y - tile > vy1 || x + rw + tile < vx0 || y + rh + tile < vy0) return

  const unit = tile / 48
  const band = 0.92 * tile
  const pad = 0.18 * tile
  const goldMain = '#e1b156'
  const goldSoft = '#c9933c'

  // Floor drop shadow & woven end fringes.
  box(c, x - 4 * unit, y + 6 * unit, rw + 8 * unit, rh + 6 * unit, 4 * unit, 'rgba(34,16,14,0.3)')
  for (const edgeY of [y, y + rh]) {
    const dir = edgeY === y ? -1 : 1
    const fringeStep = 10 * unit
    for (let fx = x + 10 * unit; fx <= x + rw - 10 * unit; fx += fringeStep) {
      const len = (Math.round(fx / fringeStep) & 1) === 0 ? 11 * unit : 8 * unit
      stroke(c, '#58251e', 4.5 * unit, [fx, edgeY], [fx, edgeY + dir * len])
      stroke(c, '#e8ca86', 2.4 * unit, [fx, edgeY], [fx, edgeY + dir * (len - 1.5 * unit)])
    }
  }

  // Outer crimson hem & dark burgundy border band.
  box(c, x, y, rw, rh, 3 * unit, '#6c2222', ink, 3 * unit)
  box(c, x + pad, y + pad, rw - pad * 2, rh - pad * 2, 2 * unit, '#4f181a', goldMain, 2.2 * unit)

  // Inner crimson wool field.
  const ix = x + pad + band
  const iy = y + pad + band * 0.85
  const iw = rw - (pad + band) * 2
  const ih = rh - (pad + band * 0.85) * 2
  box(c, ix, iy, iw, ih, 2 * unit, '#a53833', goldMain, 2.5 * unit)
  box(c, ix + 8 * unit, iy + 8 * unit, iw - 16 * unit, ih - 16 * unit, 1.5 * unit, '#ae413a', 'rgba(235,190,104,0.55)', 1.5 * unit)
  box(c, ix + 15 * unit, iy + 15 * unit, iw - 30 * unit, ih - 30 * unit, 1.5 * unit, '#a13531', 'rgba(92,24,24,0.32)', 1.4 * unit)

  // Subtle wool weave texture across the crimson field.
  hatch(c, ix + 10 * unit, iy + 10 * unit, iw - 20 * unit, ih - 20 * unit, 14 * unit, 'rgba(64,18,18,0.08)', 0)

  // Repeating golden hollow diamonds along both side border bands.
  const sideDiamondStep = 1.04 * tile
  const dRx = band * 0.31
  const dRy = sideDiamondStep * 0.37
  for (const bx of [x + pad + band * 0.5, x + rw - pad - band * 0.5]) {
    for (let by = iy + sideDiamondStep * 0.45; by <= iy + ih - sideDiamondStep * 0.35; by += sideDiamondStep) {
      drawGoldDiamond(c, bx, by, dRx, dRy, goldMain, goldSoft, 2.1 * unit)
    }
  }
  // Top & bottom border diamond chains + 4 corner rosettes.
  const topDiamondStep = 1.06 * tile
  for (const by of [y + pad + band * 0.425, y + rh - pad - band * 0.425]) {
    for (let bx = ix + topDiamondStep * 0.55; bx <= ix + iw - topDiamondStep * 0.45; bx += topDiamondStep) {
      drawGoldDiamond(c, bx, by, topDiamondStep * 0.34, band * 0.25, goldMain, goldSoft, 2 * unit)
    }
  }
  for (const bx of [x + pad + band * 0.5, x + rw - pad - band * 0.5]) {
    for (const by of [y + pad + band * 0.425, y + rh - pad - band * 0.425]) {
      drawGoldDiamond(c, bx, by, band * 0.32, band * 0.28, goldMain, '#f2cf7e', 2.2 * unit)
    }
  }

  // Corner vine scrollwork inside the crimson field.
  const cSpan = 1.45 * tile
  drawCornerScroll(c, ix + 18 * unit, iy + 18 * unit, 1, 1, cSpan, 'rgba(232,180,104,0.44)', 2 * unit)
  drawCornerScroll(c, ix + iw - 18 * unit, iy + 18 * unit, -1, 1, cSpan, 'rgba(232,180,104,0.44)', 2 * unit)
  drawCornerScroll(c, ix + 18 * unit, iy + ih - 18 * unit, 1, -1, cSpan, 'rgba(232,180,104,0.44)', 2 * unit)
  drawCornerScroll(c, ix + iw - 18 * unit, iy + ih - 18 * unit, -1, -1, cSpan, 'rgba(232,180,104,0.44)', 2 * unit)

  // Keep the faded weave quieter than the mouse's silhouette.
  c.save()
  c.globalAlpha = 0.42
  drawScrollMedallion(c, cx, 54 * tile, 3.05 * tile, 3.55 * tile, tile)
  drawScrollMedallion(c, cx, 60.4 * tile, 1.85 * tile, 1.95 * tile, tile)
  // Vertical connecting vine tendrils along the center spine.
  stroke(c, 'rgba(232,178,102,0.36)', 1.8 * unit, [cx, 57.6 * tile], [cx, 58.5 * tile])
  for (const side of [-1, 1]) {
    stroke(
      c,
      'rgba(232,178,102,0.36)',
      1.8 * unit,
      [cx, 57.8 * tile],
      [cx + side * 1.1 * tile, 57.4 * tile, cx + side * 1.7 * tile, 58.2 * tile, cx + side * 0.9 * tile, 58.5 * tile]
    )
  }
  c.restore()
}

// Vintage red-green-gold parlor rug around home01 sofa [8, 10, 25, 16].
function drawParlorRug(c: Ctx, tile: number, view: Bounds) {
  const [vx0, vy0, vx1, vy1] = view
  const x = 7 * tile
  const y = 11.5 * tile
  const rw = 19 * tile
  const rh = 11 * tile
  if (x - tile > vx1 || y - tile > vy1 || x + rw + tile < vx0 || y + rh + tile < vy0) return

  const unit = tile / 48
  const cx = x + rw * 0.5
  const cy = y + rh * 0.5
  const band = 1.05 * tile
  const goldMain = '#e2b258'
  const greenDark = '#2d534c'
  const greenMid = '#3d6f67'
  const redField = '#a53a34'

  box(c, x - 4 * unit, y + 6 * unit, rw + 8 * unit, rh + 5 * unit, 8 * unit, 'rgba(42,22,18,0.28)')
  // Cream woven tassels on left & right short ends.
  for (const edgeX of [x, x + rw]) {
    const dir = edgeX === x ? -1 : 1
    for (let fy = y + 18 * unit; fy <= y + rh - 18 * unit; fy += 11 * unit) {
      const len = (Math.round(fy / (11 * unit)) & 1) === 0 ? 15 * unit : 11 * unit
      stroke(c, '#6a3e28', 5.5 * unit, [edgeX, fy], [edgeX + dir * len, fy + unit])
      stroke(c, '#eedcb8', 2.8 * unit, [edgeX, fy], [edgeX + dir * (len - 2 * unit), fy + unit])
    }
  }

  // Forest-green outer border & gold pinstripes.
  box(c, x, y, rw, rh, 6 * unit, greenDark, ink, 3 * unit)
  box(c, x + 7 * unit, y + 7 * unit, rw - 14 * unit, rh - 14 * unit, 4 * unit, greenMid, goldMain, 2.2 * unit)

  // Rust-red inner field.
  const ix = x + band
  const iy = y + band
  const iw = rw - band * 2
  const ih = rh - band * 2
  box(c, ix, iy, iw, ih, 4 * unit, redField, goldMain, 2.5 * unit)
  box(c, ix + 9 * unit, iy + 9 * unit, iw - 18 * unit, ih - 18 * unit, 3 * unit, '#9a312d', 'rgba(232,186,102,0.52)', 1.5 * unit)
  hatch(c, ix + 10 * unit, iy + 10 * unit, iw - 20 * unit, ih - 20 * unit, 15 * unit, 'rgba(54,18,16,0.08)', 0)

  // Gold diamond border along all 4 sides of the green frame.
  const step = 1.25 * tile
  for (const by of [y + band * 0.5, y + rh - band * 0.5]) {
    for (let bx = ix + step * 0.5; bx <= ix + iw - step * 0.4; bx += step) {
      drawGoldDiamond(c, bx, by, step * 0.3, band * 0.24, goldMain, '#c44b3d', 2 * unit)
    }
  }
  for (const bx of [x + band * 0.5, x + rw - band * 0.5]) {
    for (let by = iy + step * 0.5; by <= iy + ih - step * 0.4; by += step) {
      drawGoldDiamond(c, bx, by, band * 0.24, step * 0.3, goldMain, '#c44b3d', 2 * unit)
    }
  }

  // Gold corner scrollwork.
  const cSpan = 1.5 * tile
  drawCornerScroll(c, ix + 18 * unit, iy + 18 * unit, 1, 1, cSpan, 'rgba(238,194,108,0.5)', 2.1 * unit)
  drawCornerScroll(c, ix + iw - 18 * unit, iy + 18 * unit, -1, 1, cSpan, 'rgba(238,194,108,0.5)', 2.1 * unit)
  drawCornerScroll(c, ix + 18 * unit, iy + ih - 18 * unit, 1, -1, cSpan, 'rgba(238,194,108,0.5)', 2.1 * unit)
  drawCornerScroll(c, ix + iw - 18 * unit, iy + ih - 18 * unit, -1, -1, cSpan, 'rgba(238,194,108,0.5)', 2.1 * unit)

  // Central emerald-teal diamond medallion with golden rosette.
  const mRx = 3.8 * tile
  const mRy = 2.8 * tile
  shape(
    c,
    [
      [cx, cy - mRy],
      [cx + mRx, cy],
      [cx, cy + mRy],
      [cx - mRx, cy],
    ],
    greenMid,
    goldMain,
    2.6 * unit
  )
  shape(
    c,
    [
      [cx, cy - mRy * 0.78],
      [cx + mRx * 0.78, cy],
      [cx, cy + mRy * 0.78],
      [cx - mRx * 0.78, cy],
    ],
    greenDark,
    'rgba(242,206,126,0.55)',
    1.6 * unit
  )
  drawScrollMedallion(c, cx, cy, mRx * 0.56, mRy * 0.62, tile)
}

function drawDiningRug(c: Ctx, tile: number, view: Bounds) {
  const [vx0, vy0, vx1, vy1] = view
  const rw = 18 * tile
  const rh = 9.6 * tile
  const x = 63 * tile - rw / 2
  const y = 20 * tile - rh / 2
  if (x - tile > vx1 || y - tile > vy1 || x + rw + tile < vx0 || y + rh + tile < vy0) return
  const unit = tile / 48
  box(c, x - 3 * unit, y + 6 * unit, rw + 6 * unit, rh + 4 * unit, 6 * unit, 'rgba(42,22,18,0.26)')
  box(c, x, y, rw, rh, 5 * unit, '#7d2f2e', ink, 2.8 * unit)
  box(c, x + 0.85 * tile, y + 0.85 * tile, rw - 1.7 * tile, rh - 1.7 * tile, 4 * unit, '#e8d7b9', '#d7a54c', 2.4 * unit)
  box(c, x + 1.45 * tile, y + 1.45 * tile, rw - 2.9 * tile, rh - 2.9 * tile, 3 * unit, '#9e3e37', '#d7a54c', 1.8 * unit)
  drawScrollMedallion(c, 63 * tile, 20 * tile, 2.8 * tile, 2.3 * tile, tile)
}

function drawKidsRug(c: Ctx, tile: number, view: Bounds) {
  const [vx0, vy0, vx1, vy1] = view
  const cx = 11 * tile
  const cy = 56.5 * tile
  const rx = 6.8 * tile
  const ry = 4.9 * tile
  if (cx - rx > vx1 || cy - ry > vy1 || cx + rx < vx0 || cy + ry < vy0) return
  const unit = tile / 48
  oval(c, cx, cy + 5 * unit, rx + 3 * unit, ry + 3 * unit, 'rgba(46,28,22,0.22)')
  const rings: [number, string][] = [
    [1, '#b85442'],
    [0.84, '#e7c27c'],
    [0.68, '#5b8f86'],
    [0.5, '#f0e2c6'],
    [0.32, '#c8644f'],
  ]
  for (const [k, fill] of rings) {
    oval(c, cx, cy, rx * k, ry * k, fill, ink, k === 1 ? 2.8 * unit : 1.6 * unit)
  }
  paw(c, cx, cy, 1.8 * unit, '#f4e5c8')
}

function drawRoomFloor(c: Ctx, map: Level, id: string, rx: number, ry: number, rw: number, rh: number, tile: number, view: Bounds) {
  const unit = tile / 48
  if (map.id === 'home01') {
    if (id === 'L') {
      drawWoodPlanks(c, rx, ry, view, tile, ['#c98550', '#d5935c', '#be7b47', '#d18e56'], '#6d3c23')
      drawParlorRug(c, tile, view)
    } else if (id === 'D') {
      drawWoodPlanks(c, rx, ry, view, tile, ['#9f6045', '#ae6d4e', '#94563d', '#a86649'], '#522c1d', 7, 1.95)
      drawDiningRug(c, tile, view)
    } else if (id === 'K') {
      drawDiamondTiles(c, rx, ry, tile * 1.1, view, ['#eee3ce', '#e4d6bd'], ['#84b0a1', '#75a293'], '#486860', 'rgba(255,252,240,0.42)')
    } else {
      drawQuarryTiles(c, rx, ry, view, tile, ['#cf8b72', '#e2b675', '#7ca89d', '#98aeb5'], '#6b4a3e', false, 2.75, 2.75, 'kids')
      drawKidsRug(c, tile, view)
    }
    return
  }

  if (map.id === 'hotel') {
    if (id === 'Lobby') {
      // The diamond lattice, runner and front desk have a shared centre line.
      drawDiamondTiles(c, 76 * tile, 48 * tile, tile * 1.48, view, ['#ebd3be', '#e2c5ae'], ['#b87e70', '#a96f63'], '#52342c', 'rgba(255,244,228,0.34)')
      drawLobbyCarpet(c, tile, view)
    } else if (id === 'Guest') {
      drawDamaskCarpet(c, rx, ry, view, tile, ['#a84a43', '#b3554c'], 'rgba(236,192,110,0.28)', 'rgba(238,184,104,0.22)')
    } else if (id === 'Gallery') {
      drawWoodPlanks(c, rx, ry, view, tile, ['#936548', '#a37353', '#84593e', '#9b6c4d'], '#4a2c1c', 5.2, 1.65)
      // Central gallery velvet aisle runner.
      const runnerH = 6.2 * tile
      const runnerY = ry + rh * 0.5 - runnerH * 0.5
      if (runnerY < view[3] && runnerY + runnerH > view[1]) {
        box(c, rx + 2 * tile, runnerY, rw - 4 * tile, runnerH, 4 * unit, '#7b2f35', ink, 2.6 * unit)
        box(c, rx + 2.4 * tile, runnerY + 0.5 * tile, rw - 4.8 * tile, runnerH - tile, 2 * unit, '#8e383d', '#deb058', 2 * unit)
      }
    } else if (id === 'Suite') {
      drawDamaskCarpet(c, rx, ry, view, tile, ['#86383f', '#924249'], 'rgba(236,192,112,0.32)', 'rgba(238,186,108,0.24)')
    } else if (id === 'Bags') {
      drawWoodPlanks(c, rx, ry, view, tile, ['#c69878', '#d4a789', '#ba8b6c', '#cca080'], '#6b4530', 5.6, 1.8)
    } else if (id === 'Banquet') {
      drawDamaskCarpet(c, rx, ry, view, tile, ['#933434', '#a13e3c'], 'rgba(240,196,112,0.34)', 'rgba(240,188,104,0.24)')
    } else if (id === 'Laundry') {
      drawQuarryTiles(c, rx, ry, view, tile, ['#dde7e1', '#94bbb4'], '#4e716d', false, 2.6, 2.6, 'laundry')
    } else if (id === 'Prep') {
      drawQuarryTiles(c, rx, ry, view, tile, ['#d5a783', '#e1bb9a', '#ca9a76'], '#734b38', true, 3.2, 2.1, 'none')
    } else {
      drawDiamondTiles(c, rx, ry, tile * 1.15, view, ['#e7dcc8', '#ddd0b9'], ['#7da493', '#6e9684'], '#435e54', 'rgba(255,252,240,0.36)')
    }
    // Inlaid brass-and-walnut perimeter trim for hotel rooms.
    box(c, rx + 8 * unit, ry + 8 * unit, rw - 16 * unit, rh - 16 * unit, 6 * unit, '', '#d9a854', 3.4 * unit)
    box(c, rx + 16 * unit, ry + 16 * unit, rw - 32 * unit, rh - 32 * unit, 4 * unit, '', 'rgba(246,216,146,0.68)', 1.5 * unit)
    return
  }

  // Metro station rooms: vintage hand-inked terrazzo, stone slabs, and brass safety strips.
  if (id === 'F' || id === 'H' || id === 'W') {
    drawDiamondTiles(c, rx, ry, tile * 1.35, view, ['#c8d2c7', '#bcc8bd'], ['#5f8987', '#537b7a'], '#314b50', 'rgba(242,250,245,0.26)', false)
    if (id === 'F' || id === 'H') {
      for (const side of [-1, 1]) {
        const rowY = ry + rh / 2 + side * tile
        if (rowY + 24 * unit < view[1] || rowY - 24 * unit > view[3]) continue
        stroke(c, 'rgba(246,232,184,0.65)', 3.6 * unit, [rx, rowY], [rx + rw, rowY])
        const step = tile * 3
        const u0 = rx + Math.max(1, Math.floor((view[0] - rx) / step)) * step
        for (let u = u0; u < Math.min(rx + rw, view[2] + step); u += step) {
          stroke(c, 'rgba(246,232,184,0.72)', 5 * unit, [u, rowY - 14 * unit], [u + side * 16 * unit, rowY], [u, rowY + 14 * unit])
        }
      }
    }
  } else if (id === 'E' || id === 'J') {
    drawQuarryTiles(c, rx, ry, view, tile, ['#9f7d67', '#ae8b74', '#92705c'], '#4b362b', true, 3.2, 2.2, 'none')
  } else if (id === 'U') {
    drawQuarryTiles(c, rx, ry, view, tile, ['#7a6878', '#867485', '#6e5d6d'], '#3b303c', false, 2.8, 2.8, 'metro')
  } else {
    const drain = id === 'O' || id === 'P'
    const paletteSet =
      id === 'N' || id === 'V' || id === 'Y'
        ? ['#567a7e', '#61868a', '#4d6f74']
        : id === 'S'
          ? ['#666d80', '#71788c', '#5c6375']
          : ['#4a6874', '#547380', '#435f6b']
    drawQuarryTiles(c, rx, ry, view, tile, paletteSet, '#253946', false, 3, 3, drain ? 'drain' : 'metro')
    if (id === 'N' || id === 'V' || id === 'Y') {
      const lineY = id === 'N' ? ry + tile : ry + rh - tile
      if (lineY + 24 * unit >= view[1] && lineY - 24 * unit <= view[3]) {
        box(c, rx, lineY - 15 * unit, rw, 30 * unit, 0, '#2a3746', '#e4b252', 3.4 * unit)
        const stripeStep = 44 * unit
        const u0 = rx + Math.max(0, Math.floor((view[0] - rx) / stripeStep)) * stripeStep
        for (let u = u0; u < Math.min(rx + rw, view[2] + stripeStep); u += stripeStep) {
          stroke(c, '#e8b553', 11 * unit, [u, lineY + 8 * unit], [u + 15 * unit, lineY - 8 * unit])
        }
      }
    }
  }
}

export function drawDistricts(c: Ctx, run: Run, tile: number, [left, top, right, bottom]: Point) {
  const map = levelOf(run)
  c.fillStyle = map.id === 'metro' ? '#2c4452' : map.id === 'home01' ? '#9e6844' : '#7d4d3e'
  c.fillRect(left, top, right - left, bottom - top)
  for (const [id, { rect: [l, t, r, b] }] of Object.entries(map.rooms)) {
    const x = (l - 0.5) * tile
    const y = (t - 0.5) * tile
    const w = (r - l + 1) * tile
    const h = (b - t + 1) * tile
    if (x > right || y > bottom || x + w < left || y + h < top) continue
    const clipped: Bounds = [Math.max(left, x), Math.max(top, y), Math.min(right, x + w), Math.min(bottom, y + h)]
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    drawRoomFloor(c, map, id, x, y, w, h, tile, clipped)
    c.restore()
  }
}

function plaque(c: Ctx, metro: boolean, px: number, py: number, label: string, dx: number, dy: number, scale = 1) {
  const fill = metro ? '#e1eae7' : palette.cream
  const accent = metro ? palette.tealDark : palette.terracottaDark
  local(c, px, py, scale)
  box(c, -61, -16, 124, 36, metro ? 4 : 6, 'rgba(31,23,21,0.26)')
  inkBox(c, -63, -18, 126, 36, metro ? 4 : 6, fill, ink, 2.4)
  text(c, label, 0, 1, 17, ink, 'center', '', 0, 74)
  local(c, dx < -0.1 ? -47 : 47, 0, 1, Math.atan2(dy, dx))
  stroke(c, accent, 2.8, [-4, -6], [4, 0], [-4, 6])
  c.restore()
  paw(c, dx < -0.1 ? 47 : -47, 0, 0.56, accent)
  c.restore()
}

// Draw upright doorway and spawn wayfinding plaques in screen space using perspective projection.
export function drawDirections(c: Ctx, run: Run, view: RoomView) {
  const map = levelOf(run)
  const metro = map.id === 'metro'
  for (const { x, y, dx, dy, label } of doorSigns(map)) {
    if ((run.pos[0] - x) * dx + (run.pos[1] - y) * dy >= 0) continue
    const wx = x - dx * 1.6
    const wy = y - dy * 1.6
    if (!view.contains([wx, wy]) || !canSee(run, [x, y]) || !canSee(run, [wx, wy])) continue
    const [px, py] = view.project(wx, wy)
    const scale = clamp(view.scaleAtPoint(wx, wy), 0.74, 1.12)
    const [targetX, targetY] = view.project(x, y)
    plaque(c, metro, px, py - 10 * scale, label, targetX - px, targetY - py, scale)
  }
  const guides: [string, number, number][] =
    map.id === 'metro'
      ? [['F', 1, 0], ['O', 0, 1]]
      : map.id === 'hotel'
        ? [['Bags', 1, -1], ['Prep', 1, 0]]
        : []
  if (!guides.length) return
  const wx = map.spawn[0] + 3
  const wy = map.spawn[1] + (metro ? 1.7 : -2.2)
  if (!view.contains([wx, wy]) || !canSee(run, [wx, wy])) return
  const [px, py] = view.project(wx, wy)
  const scale = clamp(view.scaleAtPoint(wx, wy), 0.76, 1.12)
  guides.forEach(([roomId, dx, dy], idx) => {
    const room = map.rooms[roomId]
    const [targetX, targetY] = view.project(wx + dx, wy + dy)
    if (room) plaque(c, metro, px, py - 10 * scale + idx * 42 * scale, room.name, targetX - px, targetY - py, scale)
  })
}
