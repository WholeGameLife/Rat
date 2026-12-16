import { frames, hz, owner as tuning, rules, unit, type Point, type Vec } from './config'
import { center, distance, floorFor, path, same, shelter, steps, visible, type Terrain } from './grid'
import { levelOf } from './level'
import { watchers, type Events, type Owner, type OwnerMode, type Run, type Sound } from './model'
import { trackOwner } from './sensors'

const cosLimit = Math.cos((tuning.visionAngleDeg * Math.PI) / 360)

export function alertness(run: Run) {
  const scale = tuning.anger
  const anger = Math.min(scale.max, run.breaches.length * scale.perBreach)
  const fraction = anger / scale.max
  return {
    anger,
    vision: tuning.visionRange + fraction * scale.extraVisionAtMax,
    hearing: fraction * scale.extraHearingAtMax,
    speedPercent: Math.round(fraction * scale.extraSpeedPercentAtMax),
  }
}

export function inSight(owner: Owner, pos: Point, range = tuning.visionRange, run?: Run) {
  const d = distance(owner.pos, pos)
  if (d > range || shelter(pos, run)) return false
  const dot = owner.facing[0] * (pos[0] - owner.pos[0]) + owner.facing[1] * (pos[1] - owner.pos[1])
  return (d <= tuning.nearRange360 || dot >= d * cosLimit) && visible(owner.pos, pos, run && floorFor(run))
}

// A noise inside a passage leads the owner to a reachable mouth, never into the wall.
export function soundPath(run: Run, pos: Point, listener = run.owner) {
  const from = center(listener.pos)
  const floor = floorFor(run)
  const hole = shelter(pos, run)
  if (!hole) return { target: pos, d: steps(from, pos, undefined, floor) }
  const via = (target: Point) => ({ target, d: steps(from, target, undefined, floor) + distance(target, pos) })
  const a = via(hole.a)
  if (!run.breaches.includes(hole.id) && !run.openGates.includes(hole.id)) return a
  const b = via(hole.b)
  return b.d < a.d ? b : a
}

function audible(run: Run, listener: Owner, sounds: Sound[], hearing: number) {
  const priority = tuning.noiseTieBreak
  const from = center(listener.pos)
  return sounds
    .filter(sound => distance(from, center(sound.pos)) <= sound.radius + hearing)
    .map(sound => ({ sound, ...soundPath(run, sound.pos, listener) }))
    .filter(({ sound, d }) => d <= sound.radius + hearing)
    .sort(
      (a, b) =>
        priority.indexOf(a.sound.type) - priority.indexOf(b.sound.type) ||
        a.d - b.d ||
        (a.sound.id < b.sound.id ? -1 : 1)
    )[0]?.target
}

function direct(owner: Owner, mode: OwnerMode, pos: Point, floor: Terrain) {
  const target = center(pos)
  if (owner.mode === mode && same(target, owner.target) && !owner.wait) return
  owner.mode = mode
  owner.target = target
  owner.wait = 0
  owner.path = path(owner.pos, target, undefined, floor)
  const pivot = center(owner.pos)
  // Re-routing between cells must finish the edge before turning a corner.
  if (!same(owner.pos, pivot)) {
    const next = owner.path[0]
    if (!next || (next[0] !== owner.pos[0] && next[1] !== owner.pos[1])) owner.path.unshift(pivot)
  }
}

function lookAround(owner: Owner) {
  const tracing = owner.mode === 'trace'
  const turnTimes = tracing ? tuning.traceTurnSec : tuning.investigateTurnSec
  const angles = tracing ? tuning.traceTurnsDeg : tuning.investigateTurnsDeg
  const duration = tracing ? tuning.lostPauseSec : tuning.investigatePauseSec
  const elapsed = frames(duration) - owner.wait
  const i = turnTimes.findIndex(sec => frames(sec) === elapsed)
  if (i < 0) return
  const [x, y] = owner.arrival
  if (angles[i] === 90) owner.facing = [-y, x]
  else if (angles[i] === -90) owner.facing = [y, -x]
  else owner.facing = [x, y]
}

function advance(owner: Owner, speedPercent: number, patrol: number[][], floor: Terrain) {
  if (owner.wait) {
    if (owner.mode !== 'patrol') lookAround(owner)
    if (--owner.wait === 0) {
      if (owner.mode === 'patrol') owner.waypoint = (owner.waypoint + 1) % patrol.length
      direct(owner, 'patrol', patrol[owner.waypoint], floor)
    }
    return
  }
  const speed =
    owner.mode === 'chase'
      ? tuning.chaseSpeed
      : owner.mode === 'investigate'
        ? tuning.investigateSpeed
        : tuning.patrolSpeed
  if (!owner.path.length && !same(owner.pos, owner.target)) owner.path = path(owner.pos, owner.target, undefined, floor)
  let budget = (speed * (1 + speedPercent / 100)) / hz
  while (owner.path.length && budget > 1e-9) {
    const next = owner.path[0]
    const dir: Vec = [Math.sign(next[0] - owner.pos[0]), Math.sign(next[1] - owner.pos[1])]
    const length = distance(owner.pos, next)
    if (length > 0) owner.facing = dir
    if (length > budget + 1e-9) {
      owner.pos[0] += dir[0] * budget
      owner.pos[1] += dir[1] * budget
      return
    }
    owner.pos = next
    budget -= length
    owner.path.shift()
  }
  if (!same(owner.pos, owner.target)) return
  if (owner.mode === 'chase') {
    if (owner.sees) return
    owner.mode = 'trace'
  }
  owner.arrival = [...owner.facing]
  const pause =
    owner.mode === 'trace'
      ? tuning.lostPauseSec
      : owner.mode === 'investigate'
        ? tuning.investigatePauseSec
        : tuning.patrolPauseSec
  owner.wait = frames(pause)
}

function updateWatcher(run: Run, events: Events, o: Owner, i: number) {
  const floor = floorFor(run)
  const { vision, hearing, speedPercent } = alertness(run)
  const prior = o.mode
  o.sees = inSight(o, run.pos, vision, run)
  const rate = o.sees ? tuning.exposurePerSec[run.gait] : -tuning.decayPerSec
  o.exposure = Math.max(0, Math.min(tuning.exposureMax * unit, o.exposure + (rate * unit) / hz))
  if (o.sees && (o.exposure >= tuning.exposureMax * unit || o.mode === 'trace' || o.mode === 'chase')) {
    direct(o, 'chase', run.pos, floor)
  } else if (o.mode !== 'chase' && events.sounds.length) {
    const target = audible(run, o, events.sounds, hearing)
    if (target) direct(o, 'investigate', target, floor)
  }
  const previous: Vec = [...o.pos]
  advance(o, speedPercent, levelOf(run).patrols[i], floor)
  trackOwner(run, previous, o, i)
  o.sees = inSight(o, run.pos, vision, run)
  const touching = o.mode === 'chase' && o.sees && distance(o.pos, run.pos) <= tuning.contactRange
  o.contact = touching ? o.contact + 1 : 0
  if (o.mode === 'chase' && prior !== 'chase') {
    events.close = true
    events.notice = '被发现了！快绕到掩体后面'
    delete run.action
  }
}

export const pursuing = (o: Owner) => !rules.exitAllowedOwnerStates.includes(o.mode)

export function updateOwner(run: Run, events: Events) {
  const patrols = watchers(run)
  const wasPursued = patrols.some(pursuing)
  patrols.forEach((o, i) => updateWatcher(run, events, o, i))
  if (wasPursued && !patrols.some(pursuing)) events.notice ??= '甩掉追兵了！'
}
