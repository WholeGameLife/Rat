import { rules, type Point, type Site } from '../core/config'
import { distance, passagesFor } from '../core/grid'
import { gateCell, levelOf, type Level } from '../core/level'
import type { Run } from '../core/model'
import { canSee } from '../core/perception'
import { box, gold, gradient, ink, itemIcon, local, oval, paper, paw, shape, stroke, tau, text, type Ctx } from './paint'

function plant(c: Ctx, w: number, h: number) {
  const r = Math.min(w, h) / 2
  local(c, w / 2, h / 2, r / 45)
  oval(c, 0, 9, 44, 40, '#af553d', ink, 3)
  oval(c, 0, 0, 45, 41, '#f49e64', ink, 3)
  oval(c, 0, 0, 38, 34, '#734132', '#ffd385', 2)
  for (let i = 0; i < 9; i++) {
    local(c, 0, 0, i < 6 ? 1.1 : 0.66, (i * tau) / 6 + (i < 6 ? 0 : 0.5))
    shape(c, [[0, 0], [-20, -19, -8, -39, 0, -47], [16, -37, 19, -11, 0, 0]],
      ['#56ac81', '#98c963', '#458f70'][i % 3], '#2e5140', 2.4)
    stroke(c, '#daee90', 2, [0, -5], [-3, -17, 1, -36])
    c.restore()
  }
  oval(c, 0, 0, 6, 6, '#ffe588', ink)
  c.restore()
}

function carton(c: Ctx, w: number, h: number) {
  box(c, 0, 0, w, h, 6, '#a95b3b', ink, 3)
  box(c, 0, -5, w, h - 9, 6, gradient(c, 0, h, '#ffce82', '#d78d4a'), ink, 3)
  stroke(c, '#974531', 2.5, [w / 2, -4], [w / 2, h - 15])
  box(c, w / 2 - 12, -4, 24, h - 3, 2, '#efb763a8', '#ab6636', 1.5)
  stroke(c, '#ffe1a5aa', 2, [w / 2 + 8, 0], [w / 2 + 8, h - 20])
  local(c, w * 0.72, h * 0.39, 1, 0.13)
  box(c, -14, -11, 28, 22, 3, paper, '#a9603d', 1.7)
  paw(c, 0, 0, 0.63, '#c87542')
  c.restore()
  for (const x of [10, 20]) stroke(c, '#945339', 2, [x, h - 24], [x, h - 37], [x - 3, h - 32])
}

function shelf(c: Ctx, w: number, h: number, style: string) {
  box(c, 0, 0, w, h, 10, '#924837', ink, 3)
  box(c, 0, -6, w, h - 6, 10, '#d68548', ink, 3)
  box(c, 6, 0, w - 12, h - 19, 6, '#7c4133', '#ffbc6e')
  const tall = h > w
  local(c, w / 2, h / 2 - 9, 1, tall ? Math.PI / 2 : 0)
  const length = (tall ? h : w) - 17
  const depth = (tall ? w : h) - 21
  if (style === 'dishes') {
    const count = Math.max(1, Math.floor(length / 46))
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count - 0.5) * length
      const r = Math.min(26, length / count / 2, depth / 2)
      oval(c, x, 2, r, r * 0.92, '#7cbeb9', ink)
      oval(c, x, -2, r, r * 0.92, '#fff2ca', ink)
      oval(c, x, -2, r * 0.72, r * 0.66, '#ffe2a6', '#53a19c', 2)
      if (i % 2 === 0) itemIcon(c, 'berry', x, -1, 0.65)
    }
  } else {
    const blocks = style === 'blocks'
    const n = Math.round(length / (blocks ? 40 : 19))
    const breadth = length / n
    for (let i = 0; i < n; i++) {
      const x = i * breadth - length / 2
      const y = -depth / 2 + (i * 5) % 9
      const tint = ['#5db89d', '#eb7251', '#ffd36d', '#8791ce'][i % 4]
      box(c, x, y, breadth, depth / 2 - y, 5, tint, ink, 2.2)
      if (blocks) {
        box(c, x + 4, y + 5, breadth - 8, depth / 2 - y - 10, 4, '', '#ffe4a9', 2)
        text(c, 'ABC'[i % 3], x + breadth / 2, 2, 23, paper, 'center', ink, 2)
      } else {
        for (const a of [y + 6, depth / 2 - 7]) stroke(c, paper, 2, [x + 3, a], [x + breadth - 3, a])
      }
    }
  }
  c.restore()
}

export function luggage(c: Ctx, w: number, h: number, red = false, open = false) {
  const base = red ? '#a2383f' : '#365365'
  const light = red ? '#e57753' : '#6fb3ba'
  const band = red ? '#7b3544' : '#7b4b3e'
  box(c, w / 2 - 33, -6, 66, 24, 10, band, ink, 3)
  box(c, 0, 4, w, h - 4, 18, base, ink, 3)
  box(c, 0, 0, w, h - 12, 18, open ? ink : gradient(c, 0, h, light, base), ink, 3)
  box(c, 7, 7, w - 14, h - 26, 14, '', '#fff2b580', 2)
  for (const x of [0.2 * w, 0.8 * w]) {
    box(c, x - 9, 0, 18, h - 2, 4, band, ink, 2)
    box(c, x - 13, h - 36, 26, 21, 5, gold, ink, 2)
    box(c, x - 8, h - 31, 16, 11, 2, band, ink, 1.5)
  }
  local(c, w / 2, h * 0.43, Math.min(1.7, w / 140, h / 100), -0.19)
  box(c, -26, -18, 52, 36, 4, paper, ink, 2)
  paw(c, -8, 0, 0.84, '#b55941')
  for (const y of [-8, -2, 4]) stroke(c, '#c28757', 2, [7, y], [18, y])
  c.restore()
}

export function serviceDesk(c: Ctx, w: number, h: number, site: Site, open: boolean, locker: boolean) {
  const hotel = site.id === 'LG3'
  const trim = hotel || locker ? '#ffce73' : '#a6fae2'
  const base = hotel ? '#763341' : '#304863'
  const top = hotel ? '#e89564' : '#7ab5bf'
  box(c, 0, 0, w, h, 16, base, ink, 4)
  box(c, 2, -5, w - 4, h * 0.72, 16, gradient(c, 0, h, top, base), ink, 4)
  box(c, 12, 4, w - 24, h * 0.72 - 20, 12, '', trim, 2)
  box(c, 11, h * 0.72, w - 22, h * 0.28 - 8, 9, open ? '#271d2e' : top, ink, 3)
  if (!open) box(c, w / 2 - 34, h * 0.85 - 8, 68, 12, 6, trim, ink, 2)
  local(c, w / 2, h * 0.35 - 5, Math.min(w / 270, h / 150))
  if (hotel) {
    oval(c, 0, -33, 10, 6, gold, ink, 2)
    oval(c, 0, -1, 35, 29, gradient(c, -30, 27, '#fff3aa', '#e68c37'), ink, 3)
    box(c, -44, 8, 88, 15, 7, gold, ink, 3)
    box(c, -51, 20, 102, 11, 5, base, ink, 3)
    stroke(c, paper, 4, [-23, -12], [-20, -20, -11, -20])
  } else if (locker) {
    oval(c, 0, 0, 36, 36, base, trim, 3)
    for (let i = 0; i < 8; i++) {
      local(c, 0, 0, 1, i * tau / 8)
      stroke(c, trim, 4, [24, 0], [31, 0])
      c.restore()
    }
    oval(c, 0, 0, 18, 18, top, ink, 3)
    stroke(c, paper, 4, [0, 0], [8, -9])
  } else {
    box(c, -76, -25, 152, 50, 7, '#24334b', ink, 2)
    text(c, site.name, 0, 1, 23, trim, 'center', '', 0, 138)
  }
  c.restore()
}

function pipes(c: Ctx, w: number, h: number) {
  if (h > w) {
    c.translate(w, 0)
    c.rotate(Math.PI / 2)
  }
  const length = Math.max(w, h)
  const depth = Math.min(w, h)
  const count = Math.max(1, Math.round(depth / 72))
  const d = depth / count
  box(c, 0, 0, length, depth, 8, '#263447', '#1d263a', 3)
  for (let i = 0; i < count; i++) {
    const y = i * d
    const fill = gradient(c, y, y + d, '#45657c', '#91bbc0', '#517890', '#263348')
    box(c, 2, y + 2, length - 4, d - 4, 6, fill, '#263447', 3)
    for (const x of [8, length - 30]) {
      box(c, x, y, 22, d, 5, '#375365', '#1d263a', 3)
      box(c, x + 4, y + 5, 14, d * 0.56, 4, '#7e949f')
      oval(c, x + 11, y + 12, 4, 4, '#ffcb68', '#253349', 1.5)
    }
    if (!i && length > 110) {
      const x = length / 2
      const mid = y + d / 2
      oval(c, x, mid, 20, 20, '#642e32', ink, 3)
      for (const angle of [0, Math.PI / 2]) {
        local(c, x, mid, 1, angle)
        stroke(c, '#f87142', 5, [-19, 0], [19, 0])
        c.restore()
      }
      oval(c, x, mid, 19, 19, '', '#ff8558', 5)
      oval(c, x, mid, 6, 6, gold, ink)
    }
  }
}

export function drawCover(c: Ctx, map: Level, tile: number, [left, top, right, bottom]: Point) {
  for (const { rect: [x, y, a, b], style } of map.cover) {
    const dx = (x - 0.5) * tile
    const dy = (y - 0.5) * tile
    const w = (a - x + 1) * tile
    const h = (b - y + 1) * tile
    if (dx > right + 15 || dy > bottom + 15 || dx + w < left - 15 || dy + h < top - 15) continue
    local(c, dx, dy)
    box(c, -4, 7, w + 9, h + 5, 14, '#311a2e55')
    if (style === 'plant') plant(c, w, h)
    else if (style === 'carton') carton(c, w, h)
    else if (style === 'pipe') pipes(c, w, h)
    else if (style === 'luggage') luggage(c, w, h)
    else shelf(c, w, h, style)
    c.restore()
  }
}

export function teeth(c: Ctx, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  for (const dx of [-10, 0]) box(c, dx, -6, 10, 14, 3, '#fff7df', ink, 1.7)
  stroke(c, '#c64b3c', 3.2, [-11, -6], [-4, -10, 0, -7], [5, -10, 11, -6])
  c.restore()
}

function opening(c: Ctx, cell: Point, tile: number, soft: boolean) {
  local(c, cell[0] * tile, cell[1] * tile)
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11
    oval(c, Math.cos(a) * 14, Math.sin(a) * 13, 5, 4, soft ? paper : '#ffc276', ink, 1.5)
  }
  oval(c, 0, 0, 16, 15, '#211725', '#7f4337', 2)
  c.restore()
}

export function drawPassages(c: Ctx, run: Run, tile: number, t: number, [left, top, right, bottom]: Point) {
  for (const p of passagesFor(run)) {
    if (Math.min(p.a[0], p.b[0]) * tile > right || Math.max(p.a[0], p.b[0]) * tile < left ||
        Math.min(p.a[1], p.b[1]) * tile > bottom + tile || Math.max(p.a[1], p.b[1]) * tile < top - tile) continue
    const first = p.tunnel[0]
    const last = p.tunnel[p.tunnel.length - 1]
    if (run.breaches.includes(p.id)) {
      const start = first.map(n => n * tile)
      const end = last.map(n => n * tile)
      stroke(c, '#f8d694', 32, start, end)
      stroke(c, '#452635', 28, start, end)
      for (const cell of p.tunnel.slice(1, -1)) paw(c, cell[0] * tile, cell[1] * tile, 0.49, '#86e7ba')
      opening(c, first, tile, p.soft)
      if (first !== last) opening(c, last, tile, p.soft)
      for (const [cell, mouth] of [[first, p.a], [last, p.b]]) {
        const angle = Math.atan2(mouth[1] - cell[1], mouth[0] - cell[0])
        local(c, cell[0] * tile, cell[1] * tile, 1, angle)
        stroke(c, '#87efca', 3, [4, -5], [10, 0], [4, 5])
        c.restore()
      }
      continue
    }
    if (p.soft) opening(c, first, tile, true)
    for (const [cell, mouth] of [[first, p.a], [last, p.b]]) {
      if (!canSee(run, mouth)) continue
      const dx = cell[0] - mouth[0]
      const dy = cell[1] - mouth[1]
      const action = run.action
      const chewing = action?.type === 'gnaw' && action.id === p.id
      const bob = Math.sin(t * (chewing ? 28 : 3.4))
      local(c, cell[0] * tile, cell[1] * tile)
      if (chewing && distance(run.pos, mouth) <= rules.interactRange) {
        const u = action.elapsed / action.duration
        local(c, 0, 0, 1, Math.atan2(dy, dx))
        const length = (p.tunnel.length - 0.5) * tile * u
        const width = 6 + u * 22
        stroke(c, p.soft ? paper : '#f5b266', width + 4, [-10, 0], [length - 10, 0])
        stroke(c, '#391e2a', width, [-10, 0], [length - 10, 0])
        for (let i = 0; i < 6; i++) {
          const flight = (t * 3 + i / 6) % 1
          const side = i % 2 ? -1 : 1
          local(c, length - 7 - 28 * flight, side * (7 + 22 * flight), 1 - flight, side * 6 * flight)
          if (p.soft) itemIcon(c, 'lint', 0, 0, 0.42)
          else box(c, -5, -3, 11, 6, 1, gold, ink, 1.5)
          c.restore()
        }
        c.restore()
        c.restore()
        continue
      }
      if (!p.soft || cell !== first) {
        local(c, 0, 0, 1, Math.atan2(dy, dx))
        stroke(c, ink, 3, [-15, -8], [-7, -7], [-11, 0], [-4, 5], [-13, 8])
        c.restore()
      }
      local(c, dx * 7, dy * 7 + bob * 2, chewing ? 1.04 + bob * 0.13 : 1)
      oval(c, 0, 0, 14, 14, '#833b36', gold, 2.4)
      teeth(c, 0, 0, 0.89)
      c.restore()
      c.restore()
    }
  }
}

// Either mouth can be visible while the wall cell itself is still opaque. Draw one reader per door.
export function drawGates(c: Ctx, run: Run, tile: number) {
  for (const gate of levelOf(run).gates) {
    const { a, b, id } = gate
    if (!canSee(run, a) && !canSee(run, b)) continue
    const open = run.openGates.includes(id)
    const owned = run.cards.includes(id)
    const tint = open ? '#8aedbb' : owned ? '#8edaff' : '#ffb174'
    const [x, y] = gateCell(gate)
    local(c, x * tile, y * tile)
    box(c, -25, -25, 50, 50, 7, '#291e32', ink, 3)
    if (open) {
      local(c, 0, 0, 1, a[0] === b[0] ? Math.PI / 2 : 0)
      for (const side of [-1, 1]) {
        stroke(c, tint, 4, [-23, side * 21], [23, side * 21])
        stroke(c, tint, 3, [side * 8, -6], [side * 15, 0], [side * 8, 6])
      }
      c.restore()
    } else {
      box(c, -18, -14, 36, 25, 5, tint, ink, 1.5)
      box(c, -18, -9, 36, 5, 1, ink)
      box(c, -13, 1, 11, 5, 1, paper)
      const action = run.action
      const swipe = action?.type === 'unlock' && action.id === id
      const progress = swipe ? action.elapsed / action.duration : 1
      box(c, -15, 16, 30 * progress, 4, 2, swipe ? '#8aedbb' : tint)
      if (swipe) {
        c.restore()
        continue
      }
    }
    const label = `${id} · ${open ? '已开' : owned ? '可刷卡' : '未购'}`
    const dy = run.pos[1] < y ? 51 : -51
    const w = label.length * 15
    box(c, -w / 2, dy - 16, w, 32, 12, '#291e32f5', tint, 2)
    text(c, label, 0, dy, 16, tint)
    c.restore()
  }
}
