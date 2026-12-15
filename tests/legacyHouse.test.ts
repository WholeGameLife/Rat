import assert from 'node:assert/strict'
import test from 'node:test'
import { config, owner } from '../src/core/config'
import { blocked, emptyExploration, mouseTerrain } from '../src/core/grid'
import { known } from '../src/core/perception'
import { depart, fresh } from '../src/core/profile'
import { Store } from '../src/platform/store'

test('0.3 旧局迁移鼠道、待响事件和探索记录，重读不会重复扩展坐标', () => {
  const profile = fresh()
  const run = depart(profile, 37)
  run.version = '0.3'
  run.breaches = ['sofa']
  run.pos = [10, 11.5]
  run.ground = [{ pos: [10, 12], item: { id: 'floor', kind: 'marble' } }]
  run.pending = [{ pos: [10, 13], type: 'marble', id: 'ring', radius: 9, due: 36 }]
  run.owner.pos = [58, 10]
  run.owner.waypoint = 1
  run.owner.target = [43, 12]
  run.owner.path = [[57, 10]]
  run.explored = new Array(Math.ceil(73 * 57 / 32)).fill(0)
  for (const x of [53, 54]) {
    const i = 40 * 73 + x
    run.explored[i >>> 5] |= 1 << (i & 31)
  }
  const data = new Map<string, string>()
  const store = new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) })
  assert.ok(store.save(profile))
  const migrated = store.load().profile
  const copy = migrated.run!
  assert.equal(copy.version, config.designVersion)
  assert.deepEqual(copy.breaches, ['sofa'])
  assert.deepEqual(copy.pos, [10, 13])
  assert.ok(blocked(...copy.pos))
  assert.equal(blocked(...copy.pos, mouseTerrain(copy)), false)
  assert.deepEqual(copy.ground[0].pos, [10, 15])
  assert.deepEqual(copy.pending[0].pos, [10, 16])
  assert.equal(copy.pending[0].due, 36)
  assert.deepEqual(copy.owner.target, owner.patrol[1])
  assert.deepEqual(copy.owner.path, [])
  assert.equal(copy.explored.length, emptyExploration().length)
  for (let x = 61; x <= 66; x++) assert.ok(known(copy, [x, 49]))
  assert.ok(store.save(migrated))
  assert.deepEqual(store.load().profile.run, copy)
})
