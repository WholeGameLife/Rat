import assert from 'node:assert/strict'
import test from 'node:test'
import { blocked, floorFor, mouseTerrain } from '../src/core/grid'
import { depart, fresh, restoreProfile } from '../src/core/profile'

test('酒店旧局迁移会避开新前台障碍，保留局内状态与探索', () => {
  const profile = fresh()
  profile.mapId = 'hotel'
  const run = depart(profile, 123)
  run.hotelGeometryRevision = undefined
  // The rounded cell is clear, but the other end of the step is now inside LG2.
  run.pos = [67.25, 50]
  run.ground.push({ item: { id: 'old-ground', kind: 'crumb' }, pos: [69, 50] })
  run.breaches.push('reception')
  run.route.push('LG2')
  const explored = [...run.explored]
  const patrol = run.owner.pos.slice()
  const loot = run.containers.LG2.loot.map(item => item.id)

  restoreProfile(profile)

  const restored = profile.run!
  assert.equal(restored.hotelGeometryRevision, 1)
  assert.deepEqual(restored.pos, [67, 50])
  const drop = restored.ground.find(g => g.item.id === 'old-ground')
  assert.ok(drop)
  assert.equal(blocked(...drop.pos, mouseTerrain(restored)), false)
  assert.deepEqual(restored.owner.pos, patrol)
  assert.equal(explored.every((bits, i) => (restored.explored[i] & bits) === bits), true)
  assert.deepEqual(restored.breaches, ['reception'])
  assert.ok(restored.route.includes('LG2'))
  assert.deepEqual(restored.containers.LG2.loot.map(item => item.id), loot)
})

test('旧巡逻路径穿过新柜台时先对齐格心，巡逻目标避开已咬开的鼠道', () => {
  const profile = fresh()
  profile.mapId = 'hotel'
  const run = depart(profile, 123)
  delete run.hotelGeometryRevision
  run.breaches.push('reception')
  run.owner.pos = [66.8, 50]
  run.owner.target = [72, 50]
  run.owner.path = [[67, 50], [68, 50], [69, 50], [70, 50], [71, 50], [72, 50]]
  const guard = run.guards[0]
  guard.pos = [69, 50]
  guard.target = [73, 49]
  guard.path = [[70, 50]]

  restoreProfile(profile)

  assert.deepEqual(run.owner.pos, [66.8, 50])
  assert.deepEqual(run.owner.target, [72, 50])
  assert.deepEqual(run.owner.path, [[67, 50]])
  assert.equal(blocked(73, 49, mouseTerrain(run)), false)
  assert.equal(blocked(...guard.pos, floorFor(run)), false)
  assert.equal(blocked(...guard.target, floorFor(run)), false)
  assert.deepEqual(guard.path, [])
})

test('新酒店局直接带几何版本，正常位置与物品位置保持原位', () => {
  const profile = fresh()
  profile.mapId = 'hotel'
  const run = depart(profile, 456)
  const pos = [...run.pos]
  run.ground.push({ item: { id: 'stable-ground', kind: 'crumb' }, pos: [8, 101] })

  restoreProfile(profile)

  assert.deepEqual(profile.run!.pos, pos)
  assert.deepEqual(profile.run!.ground.find(g => g.item.id === 'stable-ground')?.pos, [8, 101])
  assert.equal(profile.run!.hotelGeometryRevision, 1)
})
