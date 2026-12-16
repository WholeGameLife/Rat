import type { Point } from '../core/config'
import { blocked, floorOf, roomAt } from '../core/grid'
import { levelOf, type Level } from '../core/level'
import type { Run } from '../core/model'
import { box, local, oval, paper, paw, shape, stroke, text, type Ctx } from './paint'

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

// Main corridors and service lanes use different materials, visible even at the edge of the fog.
const floors: Record<string, string[]> = {
  Guest: ['#a65453', '#b35c5a'], Gallery: ['#5f657e', '#666d85'], Suite: ['#784463', '#844c69'],
  Bags: ['#af7860', '#bc866b'], Lobby: ['#af4652', '#ba5055'], Banquet: ['#994154', '#a74c5c'],
  Laundry: ['#8cc1bf', '#a4d2c9'], Prep: ['#cf9b73', '#deb085'], Kitchen: ['#7fa797', '#86b7a7'],
  P: ['#45616f', '#4b6876'], N: ['#528385', '#5c9092'], U: ['#766886', '#81738d'], E: ['#8f7164', '#a3826f'],
  W: ['#4d8285', '#538d8d'], F: ['#599990', '#69a69a'], H: ['#418284', '#528f90'], J: ['#908166', '#a9946c'],
  O: ['#416577', '#426e7e'], S: ['#616c8b', '#697899'], V: ['#526e89', '#627e98'], Y: ['#476575', '#4c6e7d'],
}

function floorTile(c: Ctx, id: string, metro: boolean, x: number, y: number, size: number, n: number) {
  const carpet = !metro && !['Laundry', 'Prep', 'Kitchen'].includes(id)
  const fill = floors[id]?.[n % 2] ?? '#8b8f92'
  const line = carpet ? '#ffcf842b' : metro ? '#1d3d536b' : '#76515b55'
  box(c, x, y, size, size, carpet ? 0 : 5, fill, line, 2)
  if (carpet) {
    const d = size / 2
    shape(c, [[x, y + d], [x + d, y], [x + size, y + d], [x + d, y + size], [x, y + d]], '', '#ffe19a38', 3)
    local(c, x + d, y + d)
    for (const side of [-1, 1]) {
      shape(c, [[0, 21], [side * 8, -6, side * 44, -21, side * 34, 0], [side * 24, 8, 0, 21]], '#fec27645')
    }
    shape(c, [[0, 17], [-10, -8], [0, -30], [10, -8]], '#ffe4ad70')
    c.restore()
  } else if (metro) {
    stroke(c, '#d6ffff39', 3, [x + 12, y + 5], [x + size - 12, y + 5])
    if (n % 3 === 0 && (id === 'O' || id === 'P')) {
      box(c, x + 27, y + 27, size - 54, size - 54, 10, '#34495b', '#94b1b2', 3)
      for (let d = 39; d < size - 31; d += 14) {
        stroke(c, '#708995', 7, [x + d, y + 33], [x + d, y + size - 33])
      }
    } else {
      for (const d of [11, size - 11]) oval(c, x + d, y + size - 11, 3.5, 3.5, '#19334773')
    }
  } else {
    shape(c, [[x + 4, y + 4], [x + 47, y + 4], [x + 4, y + 47]], '#ffffef48')
    if (id === 'Laundry' && n % 3 === 0) {
      for (const [a, b, r] of [[78, 71, 20], [97, 44, 9], [55, 52, 6]]) {
        oval(c, x + a, y + b, r, r, '#f1ffff2a', '#f5ffff69')
        oval(c, x + a - r * 0.3, y + b - r * 0.4, r / 5, r / 5, '#ffffff9a')
      }
    }
  }
}

function plaque(c: Ctx, metro: boolean, px: number, py: number, label: string, dx: number, dy: number) {
  const tint = metro ? '#b7fbda' : '#ffcf81'
  box(c, px - 66, py - 20, 132, 40, metro ? 5 : 14, metro ? '#25465a' : '#652e41', tint, 2.5)
  text(c, label, px, py + 1, 19, paper, 'center', '', 0, 75)
  local(c, px + (dx === -1 ? -50 : 50), py, 1, Math.atan2(dy, dx))
  stroke(c, tint, 3, [-5, -7], [4, 0], [-5, 7])
  c.restore()
  paw(c, px + (dx === -1 ? 50 : -50), py, 0.62, tint)
}

export function drawDistricts(c: Ctx, run: Run, tile: number, [left, top, right, bottom]: Point) {
  const map = levelOf(run)
  const metro = map.id === 'metro'
  const size = tile * (metro ? 3 : 3.5)
  c.fillStyle = metro ? '#2d4858' : '#845142'
  c.fillRect(left, top, right - left, bottom - top)
  for (const [id, { rect: [l, t, r, b] }] of Object.entries(map.rooms)) {
    const x = (l - 0.5) * tile
    const y = (t - 0.5) * tile
    const w = (r - l + 1) * tile
    const h = (b - t + 1) * tile
    if (x > right || y > bottom || x + w < left || y + h < top) continue
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    const startX = Math.max(0, Math.floor((left - x) / size))
    const startY = Math.max(0, Math.floor((top - y) / size))
    for (let i = startY; y + i * size < Math.min(bottom, y + h); i++) {
      for (let j = startX; x + j * size < Math.min(right, x + w); j++) {
        floorTile(c, id, metro, x + j * size, y + i * size, size, i * 7 + j * 5)
      }
    }
    if (!metro) {
      box(c, x + 9, y + 9, w - 18, h - 18, 14, '', '#f7cd85', 5)
      box(c, x + 19, y + 19, w - 38, h - 38, 10, '', '#fde0a9', 2)
    } else if (id === 'N' || id === 'V' || id === 'Y') {
      const lineY = id === 'N' ? y + tile : y + h - tile
      box(c, x, lineY - 17, w, 34, 0, '#27364a', '#ffcc5a', 4)
      for (let u = x + Math.max(0, Math.floor((left - x) / 48)) * 48; u < Math.min(x + w, right); u += 48) {
        stroke(c, '#f9be49', 13, [u, lineY + 9], [u + 17, lineY - 9])
      }
    } else if (id === 'F' || id === 'H') {
      for (const side of [-1, 1]) {
        const row = y + h / 2 + side * tile
        stroke(c, '#fff5c2a8', 4, [x, row], [x + w, row])
        for (let u = x + tile; u < x + w; u += tile * 3) {
          if (u >= left && u <= right) stroke(c, '#fff5c2af', 6, [u, row - 16], [u + side * 18, row], [u, row + 16])
        }
      }
    }
    c.restore()
  }
  for (const { x, y, dx, dy, label } of doorSigns(map)) {
    if ((run.pos[0] - x) * dx + (run.pos[1] - y) * dy >= 0) continue
    const px = (x - dx * 1.6) * tile
    const py = (y - dy * 1.6) * tile
    if (px < left - 90 || px > right + 90 || py < top - 30 || py > bottom + 30) continue
    plaque(c, metro, px, py, label, dx, dy)
  }
  const sx = (map.spawn[0] + 3) * tile
  const sy = (map.spawn[1] + (metro ? 1.7 : -2.2)) * tile
  if (sx + 66 >= left && sx - 66 <= right && sy + 66 >= top && sy - 20 <= bottom) {
    plaque(c, metro, sx, sy, map.rooms[metro ? 'F' : 'Bags'].name, 1, metro ? 0 : -1)
    plaque(c, metro, sx, sy + 46, map.rooms[metro ? 'O' : 'Prep'].name, metro ? 0 : 1, metro ? 1 : 0)
  }
}
