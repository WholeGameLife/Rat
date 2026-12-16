import { frames, hz, owner as tuning, unit, type Point, type Vec } from './config'
import { center, distance, path, same, shelter, steps, visible } from './grid'
import type { Events, Owner, OwnerMode, Run, Sound } from './model'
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

export function inSight(owner: Owner, pos: Point, range = tuning.visionRange) {
  const d = distance(owner.pos, pos)
  if (d > range || shelter(pos)) return false
  const dot = owner.facing[0] * (pos[0] - owner.pos[0]) + owner.facing[1] * (pos[1] - owner.pos[1])
  return (d <= tuning.nearRange360 || dot >= d * cosLimit) && visible(owner.pos, pos)
}

// A noise inside a passage leads the owner to a reachable mouth, never into the wall.
export function soundPath(run: Run, pos: Point) {
  const from = center(run.owner.pos)
  const hole = shelter(pos)
  if (!hole) return { target: pos, d: steps(from, pos) }
  const via = (target: Point) => ({ target, d: steps(from, target) + distance(target, pos) })
  const a = via(hole.a)
  if (!run.breaches.includes(hole.id)) return a
  const b = via(hole.b)
  return b.d < a.d ? b : a
}

function audible(run: Run, sounds: Sound[], hearing: number) {
  const priority = tuning.noiseTieBreak
  return sounds
    .map(sound => ({ sound, ...soundPath(run, sound.pos) }))
    .filter(({ sound, d }) => d <= sound.radius + hearing)
    .sort(
      (a, b) =>
        priority.indexOf(a.sound.type) - priority.indexOf(b.sound.type) ||
        a.d - b.d ||
        (a.sound.id < b.sound.id ? -1 : 1)
    )[0]?.target
}

function direct(owner: Owner, mode: OwnerMode, pos: Point) {
  const target = center(pos)
  if (owner.mode === mode && same(target, owner.target) && !owner.wait) return
  owner.mode = mode
  owner.target = target
  owner.wait = 0
  owner.path = path(owner.pos, target)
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

function advance(owner: Owner, speedPercent: number) {
  if (owner.wait) {
    if (owner.mode !== 'patrol') lookAround(owner)
    if (--owner.wait === 0) {
      if (owner.mode === 'patrol') owner.waypoint = (owner.waypoint + 1) % tuning.patrol.length
      direct(owner, 'patrol', tuning.patrol[owner.waypoint])
    }
    return
  }
  const speed =
    owner.mode === 'chase'
      ? tuning.chaseSpeed
      : owner.mode === 'investigate'
        ? tuning.investigateSpeed
        : tuning.patrolSpeed
  if (!owner.path.length && !same(owner.pos, owner.target)) owner.path = path(owner.pos, owner.target)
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

export function updateOwner(run: Run, events: Events) {
  const o = run.owner
  const { vision, hearing, speedPercent } = alertness(run)
  const prior = o.mode
  o.sees = inSight(o, run.pos, vision)
  const rate = o.sees ? tuning.exposurePerSec[run.gait] : -tuning.decayPerSec
  o.exposure = Math.max(0, Math.min(tuning.exposureMax * unit, o.exposure + (rate * unit) / hz))
  if (o.sees && (o.exposure >= tuning.exposureMax * unit || o.mode === 'trace' || o.mode === 'chase')) {
    direct(o, 'chase', run.pos)
  } else if (o.mode !== 'chase' && events.sounds.length) {
    const target = audible(run, events.sounds, hearing)
    if (target) direct(o, 'investigate', target)
  }
  const previous: Vec = [...o.pos]
  advance(o, speedPercent)
  trackOwner(run, previous)
  o.sees = inSight(o, run.pos, vision)
  const touching = o.mode === 'chase' && o.sees && distance(o.pos, run.pos) <= tuning.contactRange
  o.contact = touching ? o.contact + 1 : 0
  if (o.mode === 'chase' && prior !== 'chase') {
    events.close = true
    events.notice = '被发现了！快绕到家具后面'
    delete run.action
  } else if (prior === 'trace' && o.mode === 'patrol') {
    events.notice = '甩掉他了！'
  }
}
