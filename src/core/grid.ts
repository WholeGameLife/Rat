import { rules, type Point, type Vec } from './config'
import { gateCell, house, levelOf, type Gate, type Level } from './level'
import type { Run } from './model'

export const directions: Vec[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export const center = ([x, y]: Point): Vec => [Math.round(x), Math.round(y)]
export const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const index = ([x, y]: Point, terrain = solid) => Math.round(y) * terrain.width + Math.round(x)
export const emptyExploration = (terrain = solid): number[] => new Array(Math.ceil(terrain.tiles.length / 32)).fill(0)
export const exploredCell = (explored: number[], i: number) => !!(explored[i >>> 5] & (1 << (i & 31)))
export const blocked = (x: number, y: number, terrain = solid) =>
  x <= 0 || y <= 0 || x >= terrain.width - 1 || y >= terrain.height - 1 || !!terrain.tiles[y * terrain.width + x]

export function sameSurface(x: number, y: number, hitX: number, hitY: number, terrain = solid) {
  const { tiles, width } = terrain
  const id = tiles[y * width + x]
  return id !== 0 && id === tiles[Math.round(hitY) * width + Math.round(hitX)]
}

function passage(p: Level['passages'][number]) {
  const dx = Math.sign(p.b[0] - p.a[0])
  const dy = Math.sign(p.b[1] - p.a[1])
  const tunnel: Vec[] = []
  for (let i = 1; i < distance(p.a, p.b); i++) tunnel.push([p.a[0] + i * dx, p.a[1] + i * dy])
  const cost = rules.gnaw[p.material as keyof typeof rules.gnaw]
  return { ...p, ...cost, tunnel, soft: p.material === 'fabric' }
}
export type Passage = ReturnType<typeof passage>

// Keep dimensions with the tiles. A preview or a second run never changes the active run's stride.
function makeFloor(map: Level) {
  const [left, top, right, bottom] = map.bounds
  const width = right + 1
  const height = bottom + 1
  const cells = width * height
  const tiles = new Uint16Array(cells)
  let surface = 0
  function fill([x1, y1, x2, y2]: Point) {
    const id = ++surface
    for (let y = y1; y <= y2; y++) tiles.fill(id, y * width + x1, y * width + x2 + 1)
  }
  fill([left, top, right, top])
  fill([left, bottom, right, bottom])
  fill([left, top, left, bottom])
  fill([right, top, right, bottom])
  map.walls.forEach(fill)
  for (const cover of map.cover) fill(cover.rect)
  for (const site of map.sites) if (site.solid) fill(site.solid)
  const passages = map.passages.map(passage)
  const inside = new Map<number, Passage | Gate>()
  for (const p of passages) for (const [x, y] of p.tunnel) inside.set(y * width + x, p)
  for (const gate of map.gates) {
    const [x, y] = gateCell(gate)
    inside.set(y * width + x, gate)
  }
  // Path and hearing searches are synchronous. The two floors can share scratch buffers.
  const neighbors = directions.map(([dx, dy]) => dy * width + dx)
  const queue = new Int32Array(cells)
  const prev = new Int32Array(cells)
  const cost = new Int32Array(cells)
  return { tiles, width, height, passages, inside, neighbors, queue, prev, cost }
}

export type Terrain = ReturnType<typeof makeFloor>
const floors = new Map<Level, Terrain>()
export function floorOf(map: Level) {
  let floor = floors.get(map)
  if (!floor) {
    floor = makeFloor(map)
    floors.set(map, floor)
  }
  return floor
}
const solid = floorOf(house)

// A saved step can be between two cell centres. Preserve it only when the
// whole step is still walkable after a map edit. Only migrations use this scan.
export function restorePosition([x, y]: Vec, spawn: Point, terrain = solid): Vec {
  if (!Number.isFinite(x + y)) return center(spawn)
  if (!blocked(Math.floor(x), Math.floor(y), terrain) && !blocked(Math.ceil(x), Math.ceil(y), terrain)) return [x, y]
  let nearest = center(spawn)
  let best = Infinity
  for (let row = 1; row < terrain.height - 1; row++) {
    for (let col = 1; col < terrain.width - 1; col++) {
      const d = (row - y) ** 2 + (col - x) ** 2
      if (d >= best || blocked(col, row, terrain)) continue
      best = d
      nearest = [col, row]
    }
  }
  return nearest
}

export const floorFor = (run: Run) => floorOf(levelOf(run))
export const passages = solid.passages
export const passagesFor = (run: Run) => floorFor(run).passages
export function shelter(pos: Point, run?: Run) {
  const floor = run ? floorFor(run) : solid
  return floor.inside.get(index(pos, floor))
}

// Patrols use the intact floor. Chewed holes and card-operated hatches are mouse-sized.
const mouseFloors = new WeakMap<Run, { count: number; terrain: Terrain }>()
export function mouseTerrain(run: Run) {
  const cached = mouseFloors.get(run)
  const count = run.breaches.length + run.openGates.length
  if (cached?.count === count) return cached.terrain
  const floor = floorFor(run)
  const tiles = floor.tiles.slice()
  for (const p of floor.passages) {
    if (p.soft) tiles[index(p.tunnel[0], floor)] = 0
    if (run.breaches.includes(p.id)) for (const point of p.tunnel) tiles[index(point, floor)] = 0
  }
  for (const gate of levelOf(run).gates) {
    if (run.openGates.includes(gate.id)) tiles[index(gateCell(gate), floor)] = 0
  }
  const terrain = { ...floor, tiles }
  mouseFloors.set(run, { count, terrain })
  return terrain
}

export function roomAt([x, y]: Point, map = house) {
  return Object.values(map.rooms).find(({ rect: [l, t, r, b] }) => x >= l && x <= r && y >= t && y <= b)
}

function find(from: Point, to: Point, explored?: number[], terrain = solid): number {
  const { tiles, queue, prev, cost, neighbors } = terrain
  const start = index(from, terrain)
  const end = index(to, terrain)
  if (tiles[start] !== 0 || tiles[end] !== 0) return Infinity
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
      if (tiles[next] || prev[next] !== -1) continue
      if (explored && !exploredCell(explored, next)) continue
      prev[next] = here
      cost[next] = cost[here] + 1
      queue[tail++] = next
    }
  }
  return Infinity
}

export function path(from: Point, to: Point, explored?: number[], terrain = solid) {
  const result: Vec[] = []
  if (!Number.isFinite(find(from, to, explored, terrain))) return result
  const { width, prev } = terrain
  const start = index(from, terrain)
  for (let i = index(to, terrain); i !== start; i = prev[i]) result.push([i % width, Math.floor(i / width)])
  return result.reverse()
}

// Public routes only visit vault entrances. A shortcut stop crosses its hatch from a to b.
export function traceRoute(map: Level, route: Level['routes'][number]) {
  const floor = floorOf(map)
  const anchors = new Map([...map.exits, ...map.sites].map(s => [s.id, s.at]))
  for (const gate of map.gates) anchors.set(gate.id, gate.a)
  const stops = route.stops.map(id => anchors.get(id)!)
  const cells = [center(stops[0])]
  let shortcut: { id: string; saved: number } | undefined
  for (let i = 1; i < stops.length; i++) {
    const from = cells[cells.length - 1]
    const leg = path(from, stops[i], undefined, floor)
    cells.push(...leg)
    const gate = map.gates.find(g => g.kind === 'shortcut' && g.id === route.stops[i])
    if (gate) {
      cells.push(gateCell(gate), center(gate.b))
      const next = stops[i + 1]
      const detour = steps(from, next, undefined, floor)
      const direct = leg.length + 2 + steps(gate.b, next, undefined, floor)
      shortcut = { id: gate.id, saved: detour - direct }
    }
  }
  return { name: route.name, cells, stops: stops.slice(1, -1), shortcut }
}

export function steps(from: Point, to: Point, explored?: number[], terrain = solid) {
  const a: Vec = [Math.floor(from[0]), Math.floor(from[1])]
  const b: Vec = [Math.ceil(from[0]), Math.ceil(from[1])]
  if (same(a, b)) return find(a, to, explored, terrain)
  const via = (cell: Vec) => visible(from, cell, terrain)
    ? distance(cell, from) + find(cell, to, explored, terrain)
    : Infinity
  const best = Math.min(via(a), via(b))
  if (a[0] === b[0] || a[1] === b[1]) return best
  return Math.min(best, via([a[0], b[1]]), via([b[0], a[1]]))
}

// Traverse grid boundaries in ray order. At a corner both touching cells obstruct sight.
export function ray([ox, oy]: Point, dx: number, dy: number, limit: number, terrain = solid) {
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
    if (crossX && blocked(x + sx, y, terrain)) return t
    if (crossY && blocked(x, y + sy, terrain)) return t
    if (crossX) {
      x += sx
      nx += tx
    }
    if (crossY) {
      y += sy
      ny += ty
    }
    if (crossX && crossY && blocked(x, y, terrain)) return t
  }
  return limit
}

export const visible = (a: Point, b: Point, terrain = solid) => ray(a, b[0] - a[0], b[1] - a[1], 1, terrain) >= 1
export const within = (from: Point, to: Point, terrain = solid) =>
  distance(from, to) <= rules.interactRange && visible(from, to, terrain)

export function axis(x: number, y: number, last: Point): Vec {
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  if (Math.max(ax, ay) < rules.sneakThreshold[0]) return [0, 0]
  if (ax > ay || (ax === ay && !last[1])) return [Math.sign(x), 0]
  return [0, Math.sign(y)]
}

export function steer(pos: Vec, direction: Vec, amount: number, terrain: Terrain) {
  const radius = 0.2
  for (const axis of [0, 1]) {
    const delta = direction[axis] * amount
    if (Math.abs(delta) < 1e-9) continue
    const sign = Math.sign(delta)
    const other = pos[1 - axis]
    const next = pos[axis] + delta
    const edge = Math.round(next + sign * radius)
    const occupied = (cross: number) => axis === 0 ? blocked(edge, cross, terrain) : blocked(cross, edge, terrain)
    if (occupied(Math.round(other - radius + 1e-9)) || occupied(Math.round(other + radius - 1e-9))) {
      pos[axis] = edge - sign * (0.5 + radius)
    } else {
      pos[axis] = Math.abs(next - Math.round(next)) < 1e-9 ? Math.round(next) : next
    }
  }
}

export function move(pos: Vec, dir: Vec, amount: number, terrain = solid) {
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
  if (blocked(...target, terrain)) return
  const delta = Math.abs(next - pos[along])
  if (amount < delta - 1e-9) pos[along] += sign * amount
  else {
    pos[along] = next
    if (amount > delta + 1e-9) move(pos, dir, amount - delta, terrain)
  }
}
