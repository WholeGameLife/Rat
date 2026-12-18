import type { Point, Site } from '../core/config'
import { distance, passagesFor } from '../core/grid'
import { gateCell, levelOf } from '../core/level'
import type { Run } from '../core/model'
import { canSee } from '../core/perception'
import { box, gold, gradient, hatch, ink, inkBox, itemIcon, local, oval, palette, paper, paw, shape, stroke, tau, text, type Ctx } from './paint'
import { clamp, type RoomView } from './perspective'

function plant(c: Ctx, w: number, h: number) {
  const scale = Math.min(w / 112, h / 150)
  local(c, w / 2, h * 0.58, scale)
  oval(c, 0, 48, 42, 8, '#24161255')
  // Tall planter with vertical fluting and a brass rim.
  shape(c, [[-31, 9], [31, 9], [25, 65], [-25, 65]], palette.tealDark, ink, 3)
  for (let x = -21; x <= 21; x += 10) stroke(c, '#b5d3b8', 2, [x, 16], [x * 0.76, 57])
  box(c, -35, 3, 70, 14, 4, palette.gold, ink, 2.5)
  box(c, -29, 7, 58, 5, 2, palette.walnutDark, ink, 1.4)
  // Broad, pointed leaves read clearly from a room-level camera.
  for (const [x, y, r, tint] of [
    [-23, 2, -0.55, palette.sageDark], [-11, -17, -0.28, palette.sage], [0, -30, 0, palette.tealDark],
    [13, -17, 0.32, palette.sage], [25, 3, 0.58, palette.sageDark], [-3, -4, -0.08, palette.sageLight],
  ] as const) {
    local(c, x, y, 1, r)
    shape(c, [[0, 8], [-18, -16, -13, -45, 0, -57], [15, -40, 20, -14, 0, 8]], tint, ink, 2.2)
    stroke(c, '#c0d2b1', 1.7, [0, 3], [0, -38])
    c.restore()
  }
  c.restore()
}

function carton(c: Ctx, w: number, h: number) {
  const depth = Math.min(13, h * 0.18)
  box(c, 0, depth, w, h - depth, 4, palette.walnut, ink, 2.8)
  box(c, 3, depth + 4, w - 6, h - depth - 8, 2, palette.walnutLight, '#5d3324', 1.5)
  // Open top flap gives the box a shallow perspective.
  shape(c, [[0, depth], [w * 0.16, 0], [w * 0.84, 0], [w, depth]], '#d69757', ink, 2.5)
  stroke(c, '#f2c27d', 1.6, [w * 0.16, 4], [w * 0.84, 4])
  // Leather belt and brass buckle on the front face.
  box(c, w * 0.43, depth, w * 0.14, h - depth, 1, palette.walnutDark, ink, 1.4)
  box(c, w * 0.45, h * 0.52, w * 0.1, h * 0.18, 2, palette.gold, ink, 1.6)
  box(c, w * 0.475, h * 0.565, w * 0.05, h * 0.08, 1, palette.walnutDark, ink, 1)
  stroke(c, '#efc27f', 1.4, [8, h - 9], [w - 8, h - 9])
}

function shelf(c: Ctx, w: number, h: number, style: string) {
  box(c, 0, 0, w, h, 7, palette.walnutDark, ink, 3)
  box(c, 0, -6, w, h - 6, 7, palette.walnutLight, ink, 2.5)
  box(c, 7, 1, w - 14, h - 19, 4, '#593126', palette.gold, 1.5)
  const tall = h > w
  local(c, w / 2, h / 2 - 9, 1, tall ? Math.PI / 2 : 0)
  const length = (tall ? h : w) - 17
  const depth = (tall ? w : h) - 21
  if (style === 'dishes') {
    const count = Math.max(1, Math.floor(length / 46))
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count - 0.5) * length
      const r = Math.min(26, length / count / 2, depth / 2)
      oval(c, x, 2, r, r * 0.92, palette.tealDark, ink, 1.8)
      oval(c, x, -2, r, r * 0.92, palette.cream, ink, 1.8)
      oval(c, x, -2, r * 0.72, r * 0.66, palette.creamWarm, palette.teal, 1.6)
      if (i % 2 === 0) itemIcon(c, 'berry', x, -1, 0.65)
    }
  } else {
    const blocks = style === 'blocks'
    const n = Math.round(length / (blocks ? 40 : 19))
    const breadth = length / n
    for (let i = 0; i < n; i++) {
      const x = i * breadth - length / 2
      const y = -depth / 2 + (i * 5) % 9
      const tint = [palette.teal, palette.terracotta, palette.gold, '#9a7770'][i % 4]
      // Upright spines with a single brass title line.
      box(c, x + 1, y, breadth - 2, depth / 2 - y, 2, tint, ink, 1.5)
      if (blocks) {
        box(c, x + 4, y + 5, breadth - 8, depth / 2 - y - 10, 2, '', palette.gold, 1.2)
        text(c, 'ABC'[i % 3], x + breadth / 2, 2, 23, paper, 'center', ink, 2)
      } else {
        stroke(c, palette.creamWarm, 1.5, [x + breadth / 2, y + 7], [x + breadth / 2, depth / 2 - 8])
      }
    }
  }
  c.restore()
}

export function luggage(c: Ctx, w: number, h: number, red = false, open = false) {
  const base = red ? palette.burgundy : palette.walnut
  const light = red ? palette.terracotta : palette.walnutLight
  const band = palette.walnutDark
  box(c, w / 2 - 28, -8, 56, 22, 7, band, ink, 2.5)
  inkBox(c, 0, 5, w, h - 5, 7, base, ink, 3)
  inkBox(c, 0, 0, w, h - 14, 7, open ? ink : gradient(c, 0, h, light, base), ink, 2.5)
  hatch(c, 6, h - 24, w - 12, 10, 6, 'rgba(31,23,21,0.16)', -0.5)
  box(c, 7, 7, w - 14, h - 28, 5, '', 'rgba(245,235,216,0.48)', 1.5)
  for (const x of [0.2 * w, 0.8 * w]) {
    box(c, x - 7, 0, 14, h - 2, 3, band, ink, 1.7)
    box(c, x - 13, h - 36, 26, 21, 5, gold, ink, 2)
    box(c, x - 8, h - 31, 16, 11, 2, band, ink, 1.5)
  }
  local(c, w / 2, h * 0.43, Math.min(1.7, w / 140, h / 100), -0.19)
  box(c, -26, -18, 52, 36, 4, paper, ink, 2)
  paw(c, -8, 0, 0.84, palette.terracottaDark)
  for (const y of [-8, -2, 4]) stroke(c, palette.walnut, 2, [7, y], [18, y])
  c.restore()
}

export function serviceDesk(c: Ctx, w: number, h: number, site: Site, open: boolean, locker: boolean) {
  const newsstand = site.id === 'W1'
  const trim = locker ? palette.gold : palette.tealLight
  const base = newsstand ? palette.walnutDark : '#3b535e'
  const top = newsstand ? palette.tealDark : palette.teal
  inkBox(c, 0, 0, w, h, 10, base, ink, 3.6)
  inkBox(c, 2, -5, w - 4, h * 0.72, 10, gradient(c, 0, h, top, base), ink, 3.6)
  box(c, 12, 4, w - 24, h * 0.72 - 20, 6, '', trim, 2)
  inkBox(c, 11, h * 0.72, w - 22, h * 0.28 - 8, 6, open ? '#2a1d1a' : palette.walnut, ink, 2.8)
  if (!open) box(c, w / 2 - 34, h * 0.85 - 8, 68, 12, 5, trim, ink, 2)
  local(c, w / 2, h * 0.35 - 5, Math.min(w / 270, h / 150))
  if (newsstand) {
    // Old-town newspaper kiosk with a striped canopy and ticket window.
    box(c, -w * 0.43, -h * 0.2, w * 0.86, h * 0.22, 3, palette.terracotta, ink, 2.2)
    for (let i = -3; i <= 3; i++) {
      shape(c, [[i * 22 - 12, -h * 0.19], [i * 22 + 3, -h * 0.19], [i * 22 + 13, 0], [i * 22 - 3, 0]], i % 2 ? palette.cream : palette.terracottaDark, ink, 1.1)
    }
    box(c, -w * 0.32, h * 0.04, w * 0.64, h * 0.28, 3, palette.tealDark, ink, 2)
    box(c, -w * 0.25, h * 0.1, w * 0.5, h * 0.12, 1, palette.creamWarm, ink, 1.3)
    for (let i = -2; i <= 2; i++) box(c, i * 17 - 5, h * 0.1, 10, h * 0.12, 1, i % 2 ? palette.terracotta : palette.teal, ink, 1)
    text(c, '报  刊', 0, h * 0.42, Math.min(17, w / 7), palette.gold, 'center', ink, 1.5)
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

/** Draw a single hand-inked occluder in local top-left coordinates. */
export function drawProp(c: Ctx, style: string, w: number, h: number) {
  if (style === 'plant') plant(c, w, h)
  else if (style === 'carton') carton(c, w, h)
  else if (style === 'pipe') pipes(c, w, h)
  else if (style === 'luggage') luggage(c, w, h)
  else shelf(c, w, h, style)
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
