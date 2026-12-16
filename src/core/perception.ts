import { mouse, type Point } from './config'
import { distance, emptyExploration, exploredCell, floorFor, index, mouseTerrain, path, ray, sameSurface, visible, type Terrain } from './grid'
import { levelOf } from './level'
import type { Run } from './model'

const { range, clearRadius } = mouse.vision

export function inView(from: Point, to: Point, terrain?: Terrain) {
  return distance(from, to) < range && visible(from, to, terrain)
}

export function canSee(run: Run, to: Point) {
  return inView(run.pos, to, mouseTerrain(run))
}

export function known(run: Run, point: Point) {
  return exploredCell(run.explored, index(point, floorFor(run)))
}

// Only terrain is remembered. Moving objects are checked against the current sight line.
export function explore(run: Run, from: Point = run.pos) {
  const [x, y] = from
  const terrain = mouseTerrain(run)
  const [, , right, bottom] = levelOf(run).bounds
  const left = Math.max(0, Math.ceil(x - range))
  const top = Math.max(0, Math.ceil(y - range))
  for (let row = top; row <= Math.min(bottom, y + range); row++) {
    for (let col = left; col <= Math.min(right, x + range); col++) {
      const i = row * (right + 1) + col
      if (exploredCell(run.explored, i) || !terrainLight(from, col, row, terrain)) continue
      run.explored[i >>> 5] |= 1 << (i & 31)
    }
  }
}

// Checkpoints and older saves only record visited sites. Approximate the trail between those stops.
export function restoreTrail(run: Run) {
  const map = levelOf(run)
  run.explored = emptyExploration(floorFor(run))
  let from: Point = map.spawn
  explore(run, from)
  const stops = map.sites.filter(site => run.route.includes(site.id))
  stops.sort((a, b) => run.route.indexOf(a.id) - run.route.indexOf(b.id))
  for (const to of [...stops.map(site => site.at), run.pos]) {
    for (const cell of path(from, to, undefined, mouseTerrain(run))) explore(run, cell)
    from = to
  }
  explore(run)
}

// Reveal the top of the first obstacle hit, never the floor or another object behind it.
export function terrainLight(from: Point, x: number, y: number, terrain?: Terrain) {
  const dx = x - from[0]
  const dy = y - from[1]
  const d = Math.hypot(dx, dy)
  if (d > range) return 0
  const hit = ray(from, dx, dy, 1, terrain)
  let surfaceLight = 1
  if (hit < 1) {
    const justInside = hit + 1e-6
    if (!sameSurface(x, y, from[0] + dx * justInside, from[1] + dy * justInside, terrain)) return 0
    surfaceLight = Math.max(0.32, 1 - 0.12 * Math.max(0, d * (1 - hit) - 1))
  }
  const u = Math.max(0, (d - clearRadius) / (range - clearRadius))
  return surfaceLight * (1 - u * u * (3 - 2 * u))
}
