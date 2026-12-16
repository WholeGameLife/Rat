import assert from 'node:assert/strict'
import test from 'node:test'
import { frames, owner } from '../src/core/config'
import { center } from '../src/core/grid'
import { levels, type MapId } from '../src/core/level'
import { watchers } from '../src/core/model'
import { depart, fresh } from '../src/core/profile'
import { footstepSignal } from '../src/core/sensors'
import { blockedExit, tick } from '../src/core/sim'

function start(mapId: MapId) {
  const profile = fresh()
  profile.mapId = mapId
  return depart(profile, 37)
}

test('三张图交替推进时各自沿本图路线巡逻，脚印按巡逻员独立记录', () => {
  const runs = [start('metro'), start('hotel'), start('home01')]
  for (let i = 0; i < frames(owner.patrolPauseSec + 1); i++) {
    for (const run of runs) tick(run)
  }
  for (const run of runs) {
    const routes = levels[run.mapId].patrols
    assert.deepEqual(watchers(run).map(o => o.target), routes.map(route => route[1]))
    for (const [source, o] of watchers(run).entries()) {
      assert.ok(o.moving)
      assert.notDeepEqual(o.pos, routes[source][0])
      const marks = run.scentTrail.filter(m => m.source === source)
      assert.ok(marks.length >= 2)
      assert.notEqual(marks[0].left, marks[1].left)
    }
  }
})

test('月台小门开通后，换乘厅巡检员仍按绕行距离判断响铃', () => {
  const run = start('metro')
  const door = levels.metro.gates.find(g => g.id === 'M1')!
  const guard = run.guards[0]
  guard.pos = center(door.a)
  guard.wait = frames(2)
  run.openGates.push(door.id)
  run.pending.push({ type: 'timer', id: 'far', pos: center(door.b), radius: 8, due: 1 })
  tick(run)
  assert.equal(guard.mode, 'patrol')
  run.pending.push({ type: 'timer', id: 'near', pos: [118, 75], radius: 8, due: 2 })
  tick(run)
  assert.equal(guard.mode, 'investigate')
  assert.deepEqual(guard.target, [118, 75])
  assert.ok(guard.moving)
  assert.equal(run.owner.mode, 'patrol')
  assert.equal(run.guards[1].mode, 'patrol')
})

test('最后一名巡逻员停止追踪时才提示脱险并允许撤离', () => {
  const run = start('hotel')
  const exit = levels.hotel.exits[0]
  for (const [i, o] of watchers(run).entries()) {
    o.mode = 'trace'
    o.wait = i + 1
  }
  assert.equal(tick(run).notice, undefined)
  assert.ok(blockedExit(run, exit))
  assert.equal(tick(run).notice, '甩掉追兵了！')
  assert.equal(blockedExit(run, exit), '')
  assert.equal(tick(run).notice, undefined)
})

test('大地图默认饱食度在整局的六分之五耗尽并立刻响第一声', () => {
  for (const map of [levels.hotel, levels.metro]) {
    const run = start(map.id)
    const first = frames(map.limitSec * 5 / 6)
    while (run.frame < first - 1) tick(run)
    assert.ok(run.satiety > 0)
    assert.ok(tick(run).sounds.some(s => s.type === 'hunger'))
    assert.equal(run.satiety, 0)
  }
})

test('邮运库第三名巡检员闻声转向，打断 C 口撤离并独立追上鼠鼠', () => {
  const run = start('metro')
  const exit = levels.metro.exits.find(e => e.id === 'C')!
  const guard = run.guards[1]
  run.pos = center(exit.at)
  guard.pos = [181, 6]
  guard.facing = [-1, 0]
  guard.wait = frames(5)
  tick(run, { command: { type: 'extract', id: exit.id } })
  assert.equal(run.action?.type, 'extract')
  run.pending.push({ type: 'timer', id: 'bell', pos: center(exit.at), radius: 5, due: 2 })
  tick(run)
  assert.equal(guard.mode, 'investigate')
  assert.ok(guard.sees)
  assert.equal(run.action, undefined)
  assert.ok(blockedExit(run, exit))
  for (let i = 0; i < frames(4); i++) {
    const { outcome } = tick(run)
    if (!outcome) continue
    assert.equal(outcome, 'caught')
    assert.equal(guard.mode, 'chase')
    assert.equal(guard.contact, frames(owner.contactSec))
    assert.equal(run.owner.mode, 'patrol')
    return
  }
  assert.fail('近距离追逐没有触发抓获')
})

test('接收器跟随最近的移动脚步，近处停步后切换到另一侧声源', () => {
  const run = start('metro')
  run.pos = [185, 6]
  const [west, east] = run.guards
  west.pos = [181, 6]
  east.pos = [187, 6]
  west.target = east.target = center(run.pos)
  tick(run)
  assert.equal(footstepSignal(run)?.pos, east.pos)
  assert.equal(footstepSignal(run)?.angle, 0)
  east.wait = frames(1)
  tick(run)
  assert.equal(footstepSignal(run)?.pos, west.pos)
  assert.equal(footstepSignal(run)?.angle, Math.PI)
  west.wait = frames(1)
  tick(run)
  assert.equal(footstepSignal(run), undefined)
})
