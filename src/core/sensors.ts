import { frames, sensors, type Point, type Vec } from './config'
import { distance, same } from './grid'
import { watchers, type Run } from './model'

export const sensorSlots = ['scent', 'sound'] as const
export type SensorSlot = (typeof sensorSlots)[number]
export type SensorLoadout = Record<SensorSlot, number>
export type ScentMark = { pos: Vec; facing: Vec; frame: number; left: boolean; source?: number }
export const sensorNames = { scent: '气味探测器', sound: '声音接收器' }

export function validTier(tier: number) {
  return Number.isInteger(tier) && tier >= 0 && tier < sensors.tiers.length
}

export const scentLifetime = (run: Run) => frames(sensors.tiers[run.sensors.scent].scentSec)

function lastPrint(trail: ScentMark[], source: number) {
  for (let i = trail.length - 1; i >= 0; i--) {
    if ((trail[i].source ?? 0) === source) return trail[i]
  }
}

// The trail is time-ordered for expiry, but stride and foot alternation belong to each patrol.
export function trackOwner(run: Run, previous: Point, owner = run.owner, source = 0) {
  const { scentTrail } = run
  const expired = run.frame - scentLifetime(run)
  while (scentTrail.length && scentTrail[0].frame <= expired) scentTrail.shift()
  const wasMoving = owner.moving
  owner.moving = !same(previous, owner.pos)
  if (!owner.moving) return
  const last = lastPrint(scentTrail, source)
  if (wasMoving && last && same(last.facing, owner.facing) && distance(last.pos, owner.pos) < sensors.strideSteps) return
  scentTrail.push({ pos: [...owner.pos], facing: [...owner.facing], frame: run.frame, left: !last?.left, source })
}

// The receiver listens for the owner's footsteps independently of the noises that attract the owner.
export function footstepSignal(run: Run) {
  const { pos, scentTrail } = run
  const patrols = watchers(run)
  let source = -1
  let steps = Infinity
  for (const [i, o] of patrols.entries()) {
    if (!o.moving) continue
    const d = distance(pos, o.pos)
    if (d < steps) {
      source = i
      steps = d
    }
  }
  const range = sensors.tiers[run.sensors.sound].soundMeters
  const meters = steps * sensors.metersPerStep
  if (meters > range + 1e-9) return
  const owner = patrols[source]
  const angle = Math.atan2(owner.pos[1] - pos[1], owner.pos[0] - pos[0])
  const lastStep = lastPrint(scentTrail, source)
  const beat = lastStep ? Math.max(0, 1 - (run.frame - lastStep.frame) / frames(0.32)) : 0
  return { angle, steps, strength: Math.max(0, 1 - meters / range), beat, pos: owner.pos }
}
