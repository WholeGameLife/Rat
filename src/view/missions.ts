import { frames, hz, items, rules, type Point } from '../core/config'
import { distance, roomAt } from '../core/grid'
import { gateCell, levelOf, type Level } from '../core/level'
import { missionSummary, type Mission } from '../core/missions'
import type { Run } from '../core/model'
import { canSee } from '../core/perception'
import { box, dark, gold, ink, inkBox, itemIcon, local, oval, palette, paper, shape, spark, stroke, text, type Ctx } from './paint'
import type { RoomView } from './perspective'

const mint = palette.teal
const tuning = rules.mission
const duration = frames(tuning.guardSec)

function pin(c: Ctx, x: number, y: number, n: number, checked: boolean) {
  local(c, x, y)
  shape(c, [[0, -14], [14, 0], [0, 14], [-14, 0]], checked ? mint : gold, dark, 2)
  if (checked) stroke(c, '#19574b', 2.8, [-5, 0], [-1, 4], [6, -4])
  else text(c, String(n), 0, 0, 15, dark)
  c.restore()
}

// Match the numbers on the map to the markers in each room.
export function missionCard(c: Ctx, mission: Mission, x: number, y: number, width: number, map: Level) {
  const { progress, goal } = missionSummary(mission)
  const complete = progress === goal
  const find = mission.type === 'find'
  const right = x + width
  inkBox(c, x, y, width, 174, 8, palette.cream, ink, 2.4)
  text(c, find ? '本局寻物' : '本局驻守', x + 15, y + 22, 19, ink, 'left')
  const label = complete ? '已完成' : `${progress} / ${goal}${find ? ' 件' : ' 秒'}`
  text(c, label, right - 15, y + 22, 18, complete ? palette.tealDark : palette.terracottaDark, 'right')
  const hint = find ? '拾取全部标记物品' : '任选一圈驻守，离圈重计'
  text(c, complete ? `回窝领取 ${tuning.coins} 米币` : hint, x + 15, y + 48, 16, complete ? palette.tealDark : palette.inkSoft, 'left')
  stroke(c, 'rgba(31,23,21,0.3)', 1.5, [x + 14, y + 65], [right - 14, y + 65])
  for (const [i, point] of mission.points.entries()) {
    const cy = y + 86 + i * 33
    const checked = 'found' in point ? point.found : point.elapsed >= duration
    const color = checked ? palette.tealDark : complete ? '#8c7a6e' : ink
    pin(c, x + 26, cy, i + 1, checked)
    text(c, roomAt(point.at, map)!.name, x + 50, cy, 16, color, 'left')
    if ('kind' in point) {
      itemIcon(c, point.kind, right - 107, cy, 0.66)
      text(c, items[point.kind].name, right - 16, cy, 16, color, 'right')
    } else {
      const state = checked ? '已驻守' : complete ? '—' : point.elapsed ? '驻守中' : '可驻守'
      text(c, state, right - 16, cy, 16, point.elapsed ? palette.tealDark : color, 'right')
    }
  }
}

export function missionMarkers(c: Ctx, run: Run, scale: number) {
  const { mission } = run
  const map = levelOf(run)
  const anchors = [run.pos, ...map.exits.map(e => e.at), ...map.gates.map(gateCell)]
  const pins: Point[] = []
  const { progress, goal } = missionSummary(mission)
  for (const [i, point] of mission.points.entries()) {
    const checked = 'found' in point ? point.found : point.elapsed >= duration
    if (progress === goal && !checked) continue
    const [x, y] = point.at
    // Offset the pin when a nearby exit, reader or player would disappear under it.
    local(c, x, y, 1 / scale)
    const offsets = [[0, 0], [0, -30], [0, 30], [-34, 0], [34, 0]]
    const [dx, dy] = offsets.find(([dx, dy]) => {
      const pos = [x + dx / scale, y + dy / scale]
      const [, , right, bottom] = map.bounds
      return pos[0] > 0 && pos[0] < right && pos[1] > 0 && pos[1] < bottom &&
        !anchors.some(p => distance(p, pos) * scale < 29) && !pins.some(p => distance(p, pos) * scale < 29)
    }) ?? offsets[0]
    pins.push([x + dx / scale, y + dy / scale])
    if (dx || dy) stroke(c, checked ? mint : gold, 2, [0, 0], [dx, dy])
    pin(c, dx, dy, i + 1, checked)
    c.restore()
  }
  return pins
}

export function missionInRoom(c: Ctx, run: Run, view: RoomView, time: number) {
  const { mission } = run
  if (mission.type === 'guard' && mission.points.some(p => p.elapsed >= duration)) return
  for (const [i, point] of mission.points.entries()) {
    if (('found' in point && point.found) || !canSee(run, point.at)) continue
    const [x, y] = view.project(point.at[0], point.at[1])
    const scale = view.scaleAtPoint(point.at[0], point.at[1])
    const wave = Math.sin(time * 3)
    if ('kind' in point) {
      local(c, x, y, scale)
      oval(c, 0, 12, 31, 13, 'rgba(31,23,21,0.38)')
      oval(c, 0, 10, 27, 11.5, 'rgba(236,192,102,0.24)', gold, 2.4)
      oval(c, 0, 10, 20, 8, 'rgba(245,235,216,0.26)', ink, 1.2)
      itemIcon(c, point.kind, 0, -5 + 3 * wave, 1.24)
      spark(c, 22, -18, 6 + 1.8 * wave, '#fff2c4')
      spark(c, -21, -12, 4 + 1.2 * wave, gold)
      const labelY = distance(run.pos, point.at) < 3 ? (view.footY - y) / scale + 51 : -55
      inkBox(c, -61, labelY - 17, 122, 34, 8, palette.cream, ink, 2.4)
      pin(c, -40, labelY, i + 1, false)
      text(c, items[point.kind].name, 14, labelY, 16, ink)
      c.restore()
    } else {
      const ring = view.ring(point.at, tuning.guardRadius)
      shape(c, ring, point.elapsed ? '#82d4c439' : '#ffce5729', '#492735aa', 6)
      c.setLineDash?.([11, 7])
      stroke(c, gold, 3, ...ring)
      c.setLineDash?.([])
      if (point.elapsed) {
        stroke(c, mint, 6, ...view.ring(point.at, tuning.guardRadius, point.elapsed / duration))
      } else {
        local(c, x, y)
        box(c, -71, -19, 142, 38, 14, dark, gold, 2)
        pin(c, -51, 0, i + 1, false)
        text(c, `驻守 ${tuning.guardSec} 秒`, 13, 0, 17, paper)
        c.restore()
      }
    }
  }
}

export function guardProgress(c: Ctx, mission: Mission, x: number, y: number) {
  if (mission.type !== 'guard') return
  const active = mission.points.find(p => p.elapsed > 0 && p.elapsed < duration)
  if (!active) return
  inkBox(c, x - 107, y - 26, 214, 52, 8, palette.cream, ink, 2.5)
  text(c, `驻守中   ${Math.floor(active.elapsed / hz)} / ${tuning.guardSec} 秒`, x, y - 7, 18, ink)
  box(c, x - 87, y + 9, 174, 8, 2, ink)
  box(c, x - 86, y + 10, (172 * active.elapsed) / duration, 6, 1, palette.teal)
}
