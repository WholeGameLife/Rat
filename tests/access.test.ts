import assert from 'node:assert/strict'
import test from 'node:test'
import { config, frames } from '../src/core/config'
import { blocked, center, floorFor, mouseTerrain } from '../src/core/grid'
import { gateCell, levels, swipeSec } from '../src/core/level'
import { watchers, type Profile } from '../src/core/model'
import { alertness } from '../src/core/owner'
import { buyCard, depart, fresh, settle } from '../src/core/profile'
import { nearby, tick } from '../src/core/sim'
import { Store } from '../src/platform/store'

function reload(profile: Profile) {
  const data = new Map<string, string>()
  const store = new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) })
  assert.ok(store.save(profile))
  return store.load().profile
}

const shortcut = levels.hotel.gates.find(g => g.id === 'H1')!

test('卡片只扣款一次，局中禁购，无卡时不能刷卡或咬门', () => {
  const profile = fresh()
  profile.mapId = 'hotel'
  assert.equal(buyCard(profile, 'H1'), false)
  profile.coins = 500
  assert.ok(buyCard(profile, 'H2'))
  assert.equal(buyCard(profile, 'H2'), false)
  assert.equal(profile.coins, 500 - levels.hotel.gates.find(g => g.id === 'H2')!.price)
  const run = depart(profile, 37)
  assert.equal(buyCard(profile, 'H1'), false)
  run.pos = center(shortcut.a)
  for (const type of ['unlock', 'gnaw'] as const) {
    tick(run, { command: { type, id: 'H1' } })
    assert.equal(run.action, undefined)
    assert.ok(blocked(...gateCell(shortcut), mouseTerrain(run)))
  }
})

test('远程刷卡无效，移动、取消或遭遇追逐会中断刷卡', () => {
  for (const reason of ['move', 'cancel', 'chase']) {
    const profile = fresh()
    profile.mapId = 'hotel'
    profile.coins = shortcut.price
    assert.ok(buyCard(profile, 'H1'))
    const run = depart(profile, 37)
    const command = { type: 'unlock', id: 'H1' } as const
    tick(run, { command })
    assert.equal(run.action, undefined)
    run.pos = center(shortcut.b)
    tick(run, { command })
    assert.ok(run.action, reason)
    if (reason === 'move') tick(run, { x: 1 })
    if (reason === 'cancel') tick(run, { command: { type: 'cancel' } })
    if (reason === 'chase') {
      Object.assign(run.guards[0], { mode: 'trace', pos: center(run.pos) })
      tick(run)
      assert.equal(run.guards[0].mode, 'chase')
    }
    assert.equal(run.action, undefined, reason)
    assert.deepEqual(run.openGates, [])
  }
})

for (const map of [levels.hotel, levels.metro]) {
  test(map.name + '仅带本图门卡，开门状态随局保存，失败保卡并重置门锁', () => {
    const profile = fresh()
    profile.coins = 1000
    for (const id of ['H1', 'H2', 'M1', 'M2']) assert.ok(buyCard(profile, id))
    profile.mapId = map.id
    const run = depart(profile, 37)
    const cards = map.gates.map(g => g.id)
    assert.deepEqual(run.cards, cards)
    for (const guard of watchers(run)) {
      guard.pos = center(map.spawn)
      guard.wait = frames(10)
    }
    for (const gate of map.gates) {
      const cell = gateCell(gate)
      run.pos = center(gate.a)
      assert.ok(nearby(run).some(t => t.type === 'unlock' && t.id === gate.id))
      const events = tick(run, { command: { type: 'unlock', id: gate.id } })
      assert.equal(events.sounds.some(s => s.type === 'gnaw'), false)
      for (let i = 1; i < frames(swipeSec) - 1; i++) tick(run)
      assert.ok(blocked(...cell, mouseTerrain(run)))
      assert.ok(tick(run).save)
      assert.equal(blocked(...cell, mouseTerrain(run)), false)
      assert.ok(blocked(...cell, floorFor(run)))
    }
    assert.deepEqual(run.breaches, [])
    assert.equal(alertness(run).anger, 0)
    const saved = reload(profile)
    assert.deepEqual(saved.run!.openGates, cards)
    for (const gate of map.gates) assert.equal(blocked(...gateCell(gate), mouseTerrain(saved.run!)), false)
    settle(saved, run.id, 'caught')
    const next = depart(saved, 38)
    assert.deepEqual(next.cards, cards)
    assert.deepEqual(next.openGates, [])
    for (const gate of map.gates) assert.ok(blocked(...gateCell(gate), mouseTerrain(next)))
  })
}

test('0.4 进行中的家庭旧档补齐地图、门卡和巡逻字段并保留进度', () => {
  const profile = fresh()
  const run = depart(profile, 37)
  run.version = '0.4'
  run.frame = frames(28)
  run.pos = [24, 59]
  for (const key of ['mapId', 'cards']) Reflect.deleteProperty(profile, key)
  for (const key of ['mapId', 'cards', 'openGates', 'guards']) Reflect.deleteProperty(run, key)
  const saved = reload(profile)
  assert.equal(saved.mapId, 'home01')
  assert.deepEqual(saved.cards, [])
  assert.deepEqual(saved.run, { ...run, version: config.designVersion, mapId: 'home01', cards: [], openGates: [], guards: [] })
})
