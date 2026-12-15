import { map, rules, type Point } from '../core/config'
import { distance, passages } from '../core/grid'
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

export function drawCover(c: Ctx, tile: number, left: number, top: number, right: number, bottom: number) {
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

export function drawPassages(c: Ctx, run: Run, tile: number, t: number) {
  for (const p of passages) {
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
