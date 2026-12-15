import { map, rules, type Point, type Vec } from './config'

const [left, top, right, bottom] = map.bounds
const width = right + 1
const cells = width * (bottom + 1)
const solid = new Uint8Array(cells)
export const directions: Vec[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
const neighbors = directions.map(([dx, dy]) => dy * width + dx)
export const center = ([x, y]: Point): Vec => [Math.round(x), Math.round(y)]
export const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const index = ([x, y]: Point) => Math.round(y) * width + Math.round(x)
export const emptyExploration = (): number[] => new Array(Math.ceil(cells / 32)).fill(0)
export const exploredCell = (explored: number[], i: number) => !!(explored[i >>> 5] & (1 << (i & 31)))
const coords = (i: number): Vec => [i % width, Math.floor(i / width)]
export const blocked = (x: number, y: number) =>
  x <= left || y <= top || x >= right || y >= bottom || !!solid[y * width + x]

function fill([x1, y1, x2, y2]: Point) {
  for (let y = y1; y <= y2; y++) solid.fill(1, y * width + x1, y * width + x2 + 1)
}
fill([left, top, right, top])
fill([left, bottom, right, bottom])
fill([left, top, left, bottom])
fill([right, top, right, bottom])
map.walls.forEach(fill)
for (const site of map.sites) if (site.solid) fill(site.solid)

// A single scratch queue serves path, hearing and travel-time queries. No search state goes into saves.
const queue = new Int16Array(cells)
const prev = new Int16Array(cells)
const cost = new Int16Array(cells)
function find(from: Point, to: Point, explored?: number[]): number {
  const start = index(from)
  const end = index(to)
  if (solid[start] || solid[end]) return Infinity
  if (explored && (!exploredCell(explored, start) || !exploredCell(explored, end))) return Infinity
  let head = 0
  let tail = 0
  queue[tail++] = start
  prev.fill(-1)
  prev[start] = start
  cost[start] = 0
  while (head < tail) {
    const here = queue[head++]
    if (here === end) return cost[here]
    for (const offset of neighbors) {
      const next = here + offset
      if (solid[next] || prev[next] !== -1) continue
      if (explored && !exploredCell(explored, next)) continue
      prev[next] = here
      cost[next] = cost[here] + 1
      queue[tail++] = next
    }
  }
  return Infinity
}

export function path(from: Point, to: Point, explored?: number[]) {
  const result: Vec[] = []
  if (!Number.isFinite(find(from, to, explored))) return result
  for (let i = index(to); i !== index(from); i = prev[i]) result.push(coords(i))
  return result.reverse()
}

// The player is always on an edge or a cell centre. Consider both ends of an unfinished step.
export function steps(from: Point, to: Point, explored?: number[]) {
  const a: Vec = [Math.floor(from[0]), Math.floor(from[1])]
  const b: Vec = [Math.ceil(from[0]), Math.ceil(from[1])]
  if (same(a, b)) return find(a, to, explored)
  return Math.min(distance(a, from) + find(a, to, explored), distance(b, from) + find(b, to, explored))
}

// Traverse grid boundaries in ray order. At a corner both touching cells obstruct sight.
export function ray([ox, oy]: Point, dx: number, dy: number, limit: number) {
  let x = Math.round(ox)
  let y = Math.round(oy)
  const sx = Math.sign(dx)
  const sy = Math.sign(dy)
  const tx = dx ? 1 / Math.abs(dx) : Infinity
  const ty = dy ? 1 / Math.abs(dy) : Infinity
  let nx = dx ? (x + 0.5 * sx - ox) / dx : Infinity
  let ny = dy ? (y + 0.5 * sy - oy) / dy : Infinity
  while (Math.min(nx, ny) <= limit) {
    const t = Math.min(nx, ny)
    const crossX = nx <= ny + 1e-9
    const crossY = ny <= nx + 1e-9
    if (crossX && blocked(x + sx, y)) return t
    if (crossY && blocked(x, y + sy)) return t
    if (crossX) {
      x += sx
      nx += tx
    }
    if (crossY) {
      y += sy
      ny += ty
    }
    if (crossX && crossY && blocked(x, y)) return t
  }
  return limit
}

export const visible = (a: Point, b: Point) => ray(a, b[0] - a[0], b[1] - a[1], 1) >= 1
export const within = (from: Point, to: Point) => distance(from, to) <= rules.interactRange && visible(from, to)

export function axis(x: number, y: number, last: Point): Vec {
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  if (Math.max(ax, ay) < rules.sneakThreshold[0]) return [0, 0]
  if (ax > ay || (ax === ay && !last[1])) return [Math.sign(x), 0]
  return [0, Math.sign(y)]
}

export function move(pos: Vec, dir: Vec, amount: number) {
  const along = dir[0] ? 0 : 1
  const other = 1 - along
  // Turn at the closest grid centre, spending movement on alignment instead of teleporting.
  const offset = Math.round(pos[other]) - pos[other]
  if (Math.abs(offset) >= amount) {
    pos[other] += Math.sign(offset) * amount
    return
  }
  pos[other] = Math.round(pos[other])
  amount -= Math.abs(offset)
  const sign = dir[along]
  const next = sign > 0 ? Math.floor(pos[along]) + 1 : Math.ceil(pos[along]) - 1
  const target: Vec = [...pos]
  target[along] = next
  if (blocked(...target)) return
  const delta = Math.abs(next - pos[along])
  if (amount < delta - 1e-9) pos[along] += sign * amount
  else {
    pos[along] = next
    if (amount > delta + 1e-9) move(pos, dir, amount - delta)
  }
}
