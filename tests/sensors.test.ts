import assert from 'node:assert/strict'
import test from 'node:test'
import { Session } from '../src/app'
import { frames, sensors } from '../src/core/config'
import { depart, equipSensor, fresh, restoreProfile, settle, trial } from '../src/core/profile'
import { footstepSignal } from '../src/core/sensors'
import { tick } from '../src/core/sim'
import { Store } from '../src/platform/store'

function memoryStore() {
  const data = new Map<string, string>()
  return new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) })
}

test('外带装备按槽购买，确认后扣款，免费换回，带入物和失败结算独立处理', () => {
  const store = memoryStore()
  const app = new Session(store)
  const p = app.profile
  assert.deepEqual(p.sensors, { scent: 0, sound: 0 })
  p.coins = sensors.tiers[1].price + sensors.tiers[5].price
  app.sensorSlot = 'sound'
  app.equipSensor(5)
  assert.ok(app.prompt)
  assert.equal(p.sensors.sound, 0)
  app.prompt.confirm()
  assert.equal(p.coins, sensors.tiers[1].price)
  assert.deepEqual(store.load().profile.sensors, { scent: 0, sound: 5 })
  assert.equal(equipSensor(p, 'scent', 5), false)
  assert.ok(equipSensor(p, 'scent', 1))
  assert.equal(p.coins, 0)
  assert.ok(equipSensor(p, 'sound', 0))
  assert.ok(equipSensor(p, 'sound', 5))
  assert.deepEqual(p.ownedSensors, { scent: [0, 1], sound: [0, 5] })
  p.stash.crumb = 1
  const run = depart(p, 37, 'crumb')
  assert.equal(run.pocket.length, 1)
  assert.deepEqual(run.sensors, { scent: 1, sound: 5 })
  assert.equal(equipSensor(p, 'sound', 0), false)
  settle(p, run.id, 'caught')
  assert.deepEqual(depart(p, 38).sensors, { scent: 1, sound: 5 })
})

test('六档气味按实际脚步逐个过期，停步时只消散，续局保留原始时间', () => {
  assert.deepEqual(sensors.tiers.map(t => t.scentSec), [3, 5, 7, 9, 12, 15])
  for (const [tier, item] of sensors.tiers.entries()) {
    const p = fresh()
    p.coins = item.price
    assert.ok(equipSensor(p, 'scent', tier))
    const run = depart(p, 37)
    run.owner.target = [70, 15]
    tick(run)
    const first = structuredClone(run.scentTrail[0])
    assert.deepEqual(first.pos, run.owner.pos)
    for (let i = 0; i < 20; i++) tick(run)
    assert.deepEqual(run.scentTrail[0], first)
    assert.equal(run.scentTrail.length, 2)
    run.owner.wait = frames(20)
    const store = memoryStore()
    assert.ok(store.save(p))
    const copy = store.load().profile.run!
    assert.deepEqual(copy.scentTrail, run.scentTrail)
    const expiry = first.frame + frames(item.scentSec)
    while (copy.frame < expiry - 1) tick(copy)
    assert.deepEqual(copy.scentTrail[0], first)
    tick(copy)
    assert.deepEqual(copy.scentTrail, run.scentTrail.slice(1))
    for (let i = 0; i < 20; i++) tick(copy)
    assert.deepEqual(copy.scentTrail, [])
  }
})

test('六档音纹包含半径边界，随声源转向，主人怒气不改变接收范围', () => {
  assert.deepEqual(sensors.tiers.map(t => t.soundMeters), [5, 7, 9, 11, 13, 15])
  const run = depart(fresh(), 37)
  run.owner.moving = true
  run.breaches = ['a', 'b', 'c', 'd', 'e']
  for (const [tier, item] of sensors.tiers.entries()) {
    run.sensors.sound = tier
    run.owner.pos = [run.pos[0] + item.soundMeters, run.pos[1]]
    assert.equal(footstepSignal(run)?.angle, 0)
    run.owner.pos[0] += 0.01
    assert.equal(footstepSignal(run), undefined)
  }
  run.owner.pos = [run.pos[0] - 3, run.pos[1] + 4]
  const signal = footstepSignal(run)!
  assert.equal(signal.angle, Math.atan2(4, -3))
  run.owner.pos = [run.pos[0], run.pos[1] - 1]
  assert.ok(footstepSignal(run)!.strength > signal.strength)
  assert.equal(footstepSignal(run)?.angle, -Math.PI / 2)
  run.owner.wait = 10
  tick(run)
  assert.equal(footstepSignal(run), undefined)
})

test('旧档补发白装并过滤无效档位，红装试玩的轨迹和解锁独立', () => {
  const p = fresh()
  const run = depart(p, 37)
  for (const key of ['sensors', 'ownedSensors']) Reflect.deleteProperty(p, key)
  for (const key of ['sensors', 'scentTrail']) Reflect.deleteProperty(run, key)
  Reflect.deleteProperty(run.owner, 'moving')
  restoreProfile(p)
  assert.deepEqual(run.sensors, { scent: 0, sound: 0 })
  assert.deepEqual(run.scentTrail, [])
  assert.equal(run.owner.moving, false)
  p.ownedSensors.sound = [2, 2, -1, 6, 1.5]
  p.sensors.sound = 5
  run.sensors.sound = 7
  restoreProfile(p)
  assert.deepEqual(p.ownedSensors.sound, [0, 2])
  assert.equal(p.sensors.sound, 0)
  assert.equal(run.sensors.sound, 0)
  const demo = trial('sensors').run!
  assert.deepEqual(demo.sensors, { scent: 5, sound: 5 })
  assert.deepEqual(tick(demo).sounds, [])
  assert.ok(footstepSignal(demo))
  for (let i = 0; i < frames(5); i++) tick(demo)
  assert.ok(demo.scentTrail.some(mark => mark.facing[1] === 1))
  assert.ok(demo.scentTrail.some(mark => mark.facing[0] === -1))
  assert.deepEqual(run.scentTrail, [])
})
