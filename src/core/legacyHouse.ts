import { map, owner, type Vec } from './config'
import { blocked, center, emptyExploration, exploredCell, index, mouseTerrain, same, type Terrain } from './grid'
import type { Run } from './model'
import { explore, restoreTrail } from './perception'

// Each insertion stretches the edge immediately before that old grid coordinate.
function axis(last: number, insertions: Record<number, number>) {
  const positions = [0]
  const original = [0]
  for (let i = 1; i <= last; i++) {
    const from = positions[i - 1]
    const to = from + 1 + (insertions[i] ?? 0)
    positions.push(to)
    for (let n = from + 1; n <= to; n++) original[n] = to - n <= n - from ? i : i - 1
  }
  function translate(value: number) {
    const a = Math.floor(value)
    const b = Math.ceil(value)
    return positions[a] + (positions[b] - positions[a]) * (value - a)
  }
  return { translate, original }
}

const horizontal = axis(72, { 12: 2, 17: 4, 28: 2, 54: 4, 63: 2, 68: 2 })
const vertical = axis(56, { 12: 3, 16: 2, 31: 1, 34: 1, 37: 1, 38: 1, 54: 1 })

function relocate(pos: Vec, terrain?: Terrain): Vec {
  const x = horizontal.translate(pos[0])
  const y = vertical.translate(pos[1])
  if (!Number.isFinite(x + y)) return center(map.spawn)
  if (!blocked(Math.floor(x), Math.floor(y), terrain) && !blocked(Math.ceil(x), Math.ceil(y), terrain)) return [x, y]
  const [left, top, right, bottom] = map.bounds
  let nearest = center(map.spawn)
  let best = Infinity
  for (let row = top + 1; row < bottom; row++) {
    for (let col = left + 1; col < right; col++) {
      const d = (row - y) ** 2 + (col - x) ** 2
      if (d >= best || blocked(col, row, terrain)) continue
      best = d
      nearest = [col, row]
    }
  }
  return nearest
}

export function migrateHouse(run: Run) {
  const terrain = mouseTerrain(run)
  run.pos = relocate(run.pos, terrain)
  for (const obj of [...run.ground, ...run.pending]) obj.pos = relocate(obj.pos, terrain)
  const o = run.owner
  o.pos = relocate(o.pos)
  if (!owner.patrol[o.waypoint]) o.waypoint = owner.startPatrolIndex
  o.target = o.mode === 'patrol' || !o.target ? center(owner.patrol[o.waypoint]) : relocate(o.target)
  // Reach a grid centre before replanning. The old waypoint list can cut across new furniture.
  o.path = same(o.pos, center(o.pos)) ? [] : [center(o.pos)]

  const previous = run.explored
  if (!previous?.length) return restoreTrail(run)
  run.explored = emptyExploration()
  for (const [y, oldY] of vertical.original.entries()) {
    for (const [x, oldX] of horizontal.original.entries()) {
      if (!exploredCell(previous, oldY * 73 + oldX)) continue
      const i = index([x, y])
      run.explored[i >>> 5] |= 1 << (i & 31)
    }
  }
  explore(run)
}
