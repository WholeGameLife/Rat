import { map, mouse, type Point } from './config'
import { blocked, distance, emptyExploration, exploredCell, index, path, ray, visible } from './grid'
import type { Run } from './model'

const { range, clearRadius } = mouse.vision
const [, , right, bottom] = map.bounds

export function inView(from: Point, to: Point) {
  return distance(from, to) < range && visible(from, to)
}

export function known(run: Run, point: Point) {
  return exploredCell(run.explored, index(point))
}

// Only terrain is remembered. Moving objects are checked against the current sight line.
export function explore(run: Run, from: Point = run.pos) {
  const [x, y] = from
  const left = Math.max(0, Math.ceil(x - range))
  const top = Math.max(0, Math.ceil(y - range))
  for (let row = top; row <= Math.min(bottom, y + range); row++) {
    for (let col = left; col <= Math.min(right, x + range); col++) {
      const i = row * (right + 1) + col
      if (exploredCell(run.explored, i) || !terrainLight(from, col, row)) continue
      run.explored[i >>> 5] |= 1 << (i & 31)
    }
  }
}

// Checkpoints and older saves only record visited sites. Approximate the trail between those stops.
export function restoreTrail(run: Run) {
  run.explored = emptyExploration()
  let from: Point = map.spawn
  explore(run, from)
  const stops = map.sites.filter(site => run.route.includes(site.id))
  stops.sort((a, b) => run.route.indexOf(a.id) - run.route.indexOf(b.id))
  for (const to of [...stops.map(site => site.at), run.pos]) {
    for (const cell of path(from, to)) explore(run, cell)
    from = to
  }
  explore(run)
}

// Light the facing surface of an obstacle, then cast a shadow over everything behind it.
export function terrainLight(from: Point, x: number, y: number) {
  const dx = x - from[0]
  const dy = y - from[1]
  const d = Math.hypot(dx, dy)
  if (d > range) return 0
  const hit = ray(from, dx, dy, 1)
  if (hit < 1 && (!blocked(x, y) || d * (1 - hit) > 1)) return 0
  const u = Math.max(0, (d - clearRadius) / (range - clearRadius))
  return 1 - u * u * (3 - 2 * u)
}
