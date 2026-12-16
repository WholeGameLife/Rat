import { frames, hz, items, rules, xorshift32, type ItemId, type Vec } from './config'
import { center, distance, mouseTerrain, roomAt, visible } from './grid'
import { house } from './level'
import type { Events, Ground, Run } from './model'

type FindPoint = { at: Vec; kind: ItemId; id: string; found: boolean }
type GuardPoint = { at: Vec; elapsed: number }
export type Mission = { type: 'find'; points: FindPoint[] } | { type: 'guard'; points: GuardPoint[] }
export type MissionSummary = { type: Mission['type']; progress: number; goal: number; coins: number }

const tuning = rules.mission
const guardFrames = frames(tuning.guardSec)
const collectibles: ItemId[] = ['marble', 'cap', 'berry', 'oat', 'peanut', 'cheese', 'stamp']

// Continue from a copy of the loot draw state. Spread the points across different rooms.
export function spawnMission(random: number, runId: number, ground: Ground[], map = house): Mission {
  function roll() {
    random = xorshift32(random || rules.seedFallback)
    return random / 2 ** 32
  }
  function draw<T>(pool: T[]) {
    return pool.splice(Math.floor(roll() * pool.length), 1)[0]
  }
  const guard = roll() < 0.5
  const rooms = Object.values(map.rooms)
    .map(room => map.missionSpots.filter(at => roomAt(at, map) === room))
    .filter(spots => spots.length > 0)
  const spots = Array.from({ length: tuning.points }, () => {
    const room = draw(rooms)
    return center(room[Math.floor(roll() * room.length)])
  })
  if (guard) return { type: 'guard', points: spots.map(at => ({ at, elapsed: 0 })) }

  const kinds = [...collectibles]
  const points = spots.map((at, i) => {
    const id = `${runId}:mission:${i}`
    const kind = draw(kinds)
    ground.push({ pos: [...at], item: { id, kind } })
    return { at, kind, id, found: false }
  })
  return { type: 'find', points }
}

export function missionSummary(mission: Mission): MissionSummary {
  const progress = mission.type === 'find'
    ? mission.points.filter(p => p.found).length
    : Math.floor(Math.max(...mission.points.map(p => p.elapsed)) / hz)
  const goal = mission.type === 'find' ? mission.points.length : tuning.guardSec
  return { type: mission.type, progress, goal, coins: progress >= goal ? tuning.coins : 0 }
}

export function missionPickup(mission: Mission, id: string) {
  if (mission.type === 'find') return mission.points.find(p => !p.found && p.id === id)
}

const completed = `任务完成，回窝领取 ${tuning.coins} 米币`

// Only the first successful transfer of the marked item counts, even after a drop or exchange.
export function recordPickup(mission: Mission, id: string, events: Events) {
  const point = missionPickup(mission, id)
  if (!point) return
  point.found = true
  const { progress, goal } = missionSummary(mission)
  events.notice = progress === goal ? completed : `找到${items[point.kind].name}  ·  ${progress}/${goal}`
}

export function updateGuard(run: Run, events: Events) {
  const mission = run.mission
  if (mission.type !== 'guard' || mission.points.some(p => p.elapsed >= guardFrames)) return
  for (const point of mission.points) {
    if (distance(run.pos, point.at) <= tuning.guardRadius && visible(run.pos, point.at, mouseTerrain(run))) {
      if (++point.elapsed === guardFrames) {
        events.notice = completed
        events.save = true
      }
    } else if (point.elapsed) {
      if (point.elapsed >= hz) events.notice ??= '离开驻守圈，计时重置'
      point.elapsed = 0
      events.save = true
    }
  }
}
