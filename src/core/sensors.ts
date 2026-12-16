import { frames, sensors, type Point, type Vec } from './config'
import { distance, same } from './grid'
import type { Run } from './model'

export const sensorSlots = ['scent', 'sound'] as const
export type SensorSlot = (typeof sensorSlots)[number]
export type SensorLoadout = Record<SensorSlot, number>
export type ScentMark = { pos: Vec; facing: Vec; frame: number; left: boolean }
export const sensorNames = { scent: '气味探测器', sound: '声音接收器' }

export function validTier(tier: number) {
  return Number.isInteger(tier) && tier >= 0 && tier < sensors.tiers.length
}

export const scentLifetime = (run: Run) => frames(sensors.tiers[run.sensors.scent].scentSec)

// Sample actual movement, including turns. The owner's future route is never part of a reading.
export function trackOwner(run: Run, previous: Point) {
  const { owner, scentTrail } = run
  const expired = run.frame - scentLifetime(run)
  while (scentTrail.length && scentTrail[0].frame <= expired) scentTrail.shift()
  const wasMoving = owner.moving
  owner.moving = !same(previous, owner.pos)
  if (!owner.moving) return
  const last = scentTrail[scentTrail.length - 1]
  if (wasMoving && last && same(last.facing, owner.facing) && distance(last.pos, owner.pos) < sensors.strideSteps) return
  scentTrail.push({ pos: [...owner.pos], facing: [...owner.facing], frame: run.frame, left: !last?.left })
}

// The receiver listens for the owner's footsteps independently of the noises that attract the owner.
export function footstepSignal(run: Run) {
  const { owner, pos, scentTrail } = run
  if (!owner.moving) return
  const range = sensors.tiers[run.sensors.sound].soundMeters
  const steps = distance(pos, owner.pos)
  const meters = steps * sensors.metersPerStep
  if (meters > range + 1e-9) return
  const angle = Math.atan2(owner.pos[1] - pos[1], owner.pos[0] - pos[0])
  const lastStep = scentTrail[scentTrail.length - 1]
  const beat = lastStep ? Math.max(0, 1 - (run.frame - lastStep.frame) / frames(0.32)) : 0
  return { angle, steps, strength: Math.max(0, 1 - meters / range), beat }
}
