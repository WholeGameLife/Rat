import assert from 'node:assert/strict'
import test from 'node:test'
import { config, frames, map, mouse, owner, price, rules, slots, unit, type ItemId, type Vec } from '../src/core/config'
import { axis, blocked, center, directions, distance, index, mouseTerrain, passages, path, roomAt, shelter, steps, visible } from '../src/core/grid'
import { missionSummary } from '../src/core/missions'
import type { Command, Input, Run } from '../src/core/model'
import { alertness, inSight, soundPath } from '../src/core/owner'
import { canSee, explore, inView, known, terrainLight } from '../src/core/perception'
import { buy, deliver, depart, drawLoot, fresh, sell, settle, trial } from '../src/core/profile'
import { blockedExit, foundLoot, nearPassage, terminal, tick, travelTime, walkSpeed } from '../src/core/sim'
import { Store, type StoragePort } from '../src/platform/store'

function act(run: Run, command: Command, length = 1) {
  let result = tick(run, { command })
  for (let i = 1; i < length; i++) result = tick(run)
  return result
}

function advance(run: Run, input: Input, length: number) {
  for (let i = 0; i < length; i++) tick(run, input)
}

const cases = config.referenceCases

test('四个门洞与七条参考路线，包含家具矩形端点', () => {
  const anchors = new Map([...map.exits, ...map.sites, ...map.timers].map(s => [s.id, s.at]))
  for (const at of anchors.values()) assert.equal(blocked(...center(at)), false)
  for (const { via, steps: expected } of cases.paths) {
    let length = 0
    for (let i = 1; i < via.length; i++) {
      length += path(anchors.get(via[i - 1])!, anchors.get(via[i])!).length
    }
    assert.equal(length, expected, via.join(' → '))
  }
  for (const [x, y] of [
    [44, 15],
    [44, 51],
    [18, 33],
    [66, 33],
  ])
    assert.equal(blocked(x, y), false)
  assert.equal(blocked(25, 16), true)
  assert.deepEqual(path([4, 6], [5, 5]), [
    [4, 5],
    [5, 5],
  ])
  const patrol = owner.patrol
  assert.equal(
    patrol.reduce((sum, p, i) => sum + steps(p, patrol[(i + 1) % patrol.length]), 0),
    190
  )
})

test('全屋地面连通，搜点紧邻家具，主要家具四周都有可达位置', () => {
  const queue = [center(map.spawn)]
  const reached = new Set([index(map.spawn)])
  for (const [x, y] of queue) {
    for (const [dx, dy] of directions) {
      const next: Vec = [x + dx, y + dy]
      if (blocked(...next) || reached.has(index(next))) continue
      reached.add(index(next))
      queue.push(next)
    }
  }
  const [, , right, bottom] = map.bounds
  for (let y = 1; y < bottom; y++) {
    for (let x = 1; x < right; x++) {
      if (!blocked(x, y)) assert.ok(reached.has(index([x, y])), `孤立地面 ${x},${y}`)
    }
  }
  for (const site of map.sites) {
    if (!site.solid) continue
    const [l, t, r, b] = site.solid
    const [x, y] = site.at
    assert.equal(Math.max(l - x, x - r, 0) + Math.max(t - y, y - b, 0), 1, site.id)
    if (!['L1', 'L4', 'D1', 'R1', 'R2', 'R3', 'K2', 'K3'].includes(site.id)) continue
    for (const col of [l - 1, r + 1]) assert.ok(reached.has(index([col, (t + b) / 2])), site.id)
    for (const row of [t - 1, b + 1]) assert.ok(reached.has(index([(l + r) / 2, row])), site.id)
  }
})

test('摇杆死区、平手、蹑行与撞墙', () => {
  assert.deepEqual(axis(0.1, 0, [1, 0]), [0, 0])
  assert.deepEqual(axis(0.8, -0.8, [1, 0]), [1, 0])
  assert.deepEqual(axis(0.8, -0.8, [0, 1]), [0, -1])
  const run = depart(fresh(), 37)
  tick(run, { x: 0.45 })
  assert.equal(run.gait, 'sneak')
  advance(run, { x: -1 }, 120)
  assert.deepEqual(run.pos, [1, 6])
  run.pos = [9, 9]
  advance(run, { y: 1 }, 30)
  assert.deepEqual(run.pos, [9, 9])
})

test('种子 37、零种子回退、委托保底与首晚交付', () => {
  const draws = drawLoot(cases.randomDraws.seed, 1)
  assert.deepEqual(drawLoot(0, 1), draws)
  for (const [key, expected] of Object.entries(cases.randomDraws.firstBySite)) {
    assert.deepEqual(
      draws.containers[key].loot.map(i => i.kind),
      expected
    )
  }
  const profile = fresh()
  const run = depart(profile, 37)
  assert.deepEqual(
    run.containers.L1.loot.map(i => i.kind),
    ['lint', 'crumb']
  )
  advance(run, { x: 1 }, 50)
  advance(run, { y: 1 }, 30)
  assert.deepEqual(run.pos, [9, 9])
  assert.equal(act(run, { type: 'search', id: 'L1' }, 48).open, 'L1')
  for (const item of [...run.containers.L1.loot]) act(run, { type: 'take', site: 'L1', id: item.id })
  advance(run, { y: -1 }, 30)
  advance(run, { x: -1 }, 50)
  const result = act(run, { type: 'extract', id: 'A' }, 60)
  assert.equal(result.outcome, 'extracted')
  const receipt = settle(profile, run.id, result.outcome, result.exit)
  assert.equal(receipt.value, 9)
  assert.equal(settle(profile, run.id, 'timeout'), receipt)
  assert.equal(deliver(profile, 'Q1'), true)
  assert.equal(deliver(profile, 'Q1'), false)
  assert.equal(profile.coins, 15)
  assert.equal(profile.quest, 1)
  assert.deepEqual(profile.stash, { lint: 0, crumb: 0 })
})

test('早餐委托保底只覆盖欠缺的抽位，带入物与仓库余量合算', () => {
  const profile = fresh()
  profile.quest = 1
  profile.stash = { oat: 2, cap: 1 }
  const run = depart(profile, 37, 'oat')
  assert.equal(profile.stash.oat, 1)
  assert.deepEqual(run.containers, drawLoot(37, run.id).containers)
  settle(profile, run.id, 'caught')
  assert.equal(profile.stash.oat, 1)
  const retry = depart(profile, 37)
  assert.equal(retry.containers.D2.loot[0].kind, 'oat')
  assert.deepEqual(retry.containers.K1, drawLoot(37, retry.id).containers.K1)
  assert.equal(deliver(profile, 'Q2'), false)
  settle(profile, retry.id, 'abandoned')
  profile.stash.oat = 2
  assert.equal(deliver(profile, 'Q2'), true)
  assert.equal(deliver(profile, 'Q2'), false)
  assert.equal(profile.coins, 25)
})

test('点心柜一键搜索，负重只改变移动速度，搜索时长和声距相同', () => {
  const expected = cases.searchCheckpoint
  for (const heavy of [false, true]) {
    const run = trial('searchCheckpoint').run!
    assert.deepEqual(Object.keys(run.containers), config.slice.sites)
    assert.deepEqual(run.timers, ['T2'])
    assert.equal(steps(run.owner.pos, run.pos), expected.ownerDistance)
    if (heavy) {
      run.ground.push({ item: { id: 'extra', kind: 'marble' }, pos: [...run.pos] })
      act(run, { type: 'take', id: 'extra' })
    }
    assert.equal(walkSpeed(run), heavy ? 2.7 : 3)
    const events = act(run, { type: 'search', id: expected.sourceId })
    assert.equal(run.action?.duration, expected.frames)
    assert.equal(events.sounds[0].radius, expected.noise)
    assert.equal(run.owner.mode, expected.ownerStateOnSound)
    advance(run, {}, expected.frames - 2)
    assert.equal(run.containers.K3.opened, false)
    assert.equal(tick(run).open, 'K3')
    assert.deepEqual(foundLoot(run.containers.K3).map(i => i.kind), ['cheese'])
  }
})

test('四种背包都能满载回家，负重影响步行估时，钻洞固定用时', () => {
  for (const bag of ['cloth', 'patch', 'saddle', 'travel'] as const) {
    for (const expected of cases.checkpoint) {
      const profile = trial('checkpoint')
      const run = profile.run!
      run.bag = bag
      const [a, b] = map.exits
      assert.equal(blockedExit(run, b), '')
      assert.equal(walkSpeed(run), 2.7)
      if (expected.action === 'drop') {
        const id = run.pocket.find(i => i.kind === expected.item)!.id
        act(run, { type: 'drop', id })
        assert.equal(walkSpeed(run), 3)
      }
      assert.equal(slots(run.pocket), expected.slots)
      assert.equal(price(run.pocket), expected.value)
      if (expected.exit === 'A') {
        assert.equal(travelTime(run, a), expected.seconds)
      } else {
        assert.equal(act(run, { type: 'extract', id: 'B' }, frames(expected.seconds) - 1).outcome, undefined)
        const result = tick(run)
        assert.equal(result.outcome, 'extracted')
        assert.equal(result.exit, 'B')
        assert.equal(settle(profile, run.id, result.outcome, result.exit).value, expected.value)
        if (expected.action === 'keepAll') {
          assert.equal(profile.stash.cheese, 1)
          assert.equal(deliver(profile, 'Q3'), true)
          assert.equal(profile.coins, 70)
          assert.equal(deliver(profile, 'Q3'), false)
        }
      }
    }
  }
})

test('换物、丢弃、捡回保持唯一编号，越界和重复操作无效', () => {
  const run = trial('searchCheckpoint').run!
  const box = run.containers.K3
  const id = box.loot[0].id
  const take = { type: 'take', id, site: 'K3' } as const
  act(run, take)
  assert.equal(slots(run.pocket), 4)
  act(run, { type: 'search', id: 'K3' }, cases.searchCheckpoint.frames)
  const old = run.pocket[0].id
  act(run, { ...take, exchange: [old, old] })
  assert.equal(box.loot[0].id, id)
  act(run, { ...take, exchange: [old] })
  assert.equal(box.loot[0].id, old)
  act(run, { ...take, id: old })
  act(run, { type: 'drop', id })
  act(run, { type: 'drop', id })
  assert.equal(run.ground.length, 1)
  act(run, { type: 'take', id })
  act(run, { type: 'take', id })
  assert.equal(run.ground.length, 0)
  assert.equal(new Set(run.pocket.map(i => i.id)).size, 3)
  assert.equal(run.pocket.length, 3)
  assert.equal(box.loot.length, 0)
})

test('每秒实际移动距离与蹑行、走路、冲刺三档速度一致', () => {
  for (const [input, speed] of [[{ x: 0.3 }, 1.65], [{ x: 1 }, 3], [{ x: 1, sprint: true }, 5.4]] as const) {
    const run = depart(fresh(), 37)
    advance(run, input, frames(1))
    assert.ok(Math.abs(run.pos[0] - map.spawn[0] - speed) < 1e-8)
  }
})

test('体力耗尽必须松手重按，150 秒饱食度为 20，200 秒首次肚子叫', () => {
  const run = depart(fresh(), 37)
  advance(run, { x: 1, sprint: true }, 120)
  assert.equal(run.stamina, 0)
  assert.equal(run.sprintLock, true)
  advance(run, { x: -1, sprint: true }, 100)
  assert.equal(run.gait, 'walk')
  tick(run, { x: 1 })
  tick(run, { x: 1, sprint: true })
  assert.equal(run.gait, 'sprint')
  const idle = depart(fresh(), 37)
  advance(idle, {}, frames(150))
  assert.equal(idle.satiety, 20 * unit)
  advance(idle, {}, frames(50) - 1)
  assert.ok(idle.satiety > 0)
  assert.equal(tick(idle).sounds[0]?.type, 'hunger')
  assert.equal(idle.satiety, 0)
  advance(idle, {}, frames(8) - 1)
  assert.equal(tick(idle).sounds[0]?.type, 'hunger')
  advance(idle, {}, frames(32) - 1)
  assert.equal(tick(idle).outcome, 'timeout')
})

test('桌子截断视线，追逐只能在持续接触 15 帧后判定被捉', () => {
  const [left, top, right, bottom] = map.sites.find(s => s.id === 'D1')!.solid!
  const middle = (left + right) / 2
  assert.equal(visible([middle, top - 1], [middle, bottom + 1]), false)
  assert.equal(visible([left - 1, top - 1], [left - 1, bottom + 1]), true)
  assert.equal(visible([left - 1, top], [left, top - 1]), false)
  const run = depart(fresh(), 37)
  const pos: Vec = [middle, top - 1]
  run.pos = [...pos]
  Object.assign(run.owner, { mode: 'chase', pos: [...pos], target: [...pos] })
  advance(run, {}, 14)
  assert.equal(run.owner.contact, 14)
  run.pos = [middle, bottom + 1]
  tick(run)
  assert.equal(run.owner.contact, 0)
  assert.equal(run.owner.mode, 'trace')
  run.pos = [...pos]
  advance(run, {}, 14)
  assert.equal(run.owner.mode, 'chase')
  assert.equal(tick(run).outcome, 'caught')
})

test('闹钟一次性使用，声源延迟与同帧声音优先级', () => {
  const run = depart(fresh(), 37)
  const timer = map.timers.find(t => t.id === 'T1')!
  run.pos = center(timer.at)
  act(run, { type: 'timer', id: 'T1' }, 18)
  assert.deepEqual(run.usedTimers, ['T1'])
  assert.equal(run.pending[0].due, 108)
  run.pos = [50, 10]
  advance(run, {}, 89)
  run.pending.unshift({ id: 'sofa', pos: [69, 10], radius: 14, type: 'gnaw', due: 108 })
  assert.equal(tick(run).sounds.length, 2)
  assert.equal(run.owner.mode, 'investigate')
  assert.deepEqual(run.owner.target, timer.at)
  run.pos = center(timer.at)
  act(run, { type: 'timer', id: 'T1' })
  assert.equal(run.action, undefined)
})

test('移动、松手、暴露中断钻洞，终局冲突只认最高优先级', () => {
  assert.equal(terminal(true, true, true), 'caught')
  assert.equal(terminal(false, true, true), 'timeout')
  const run = depart(fresh(), 37)
  const extract = { type: 'extract', id: 'A' } as const
  act(run, extract, 45)
  tick(run, { x: 1 })
  assert.equal(run.action, undefined)
  act(run, extract, 20)
  act(run, { type: 'cancel' })
  assert.equal(run.action, undefined)
  act(run, extract, 50)
  run.owner.exposure = 90 * unit
  tick(run)
  assert.equal(run.action, undefined)
  run.owner.exposure = 0
  run.frame = frames(rules.limitSec) - 60
  assert.equal(act(run, extract, 60).outcome, 'timeout')
})

test('仓库批量出售保护委托物，升级逐次生效，失败保留成长', () => {
  const profile = fresh()
  profile.stash = { lint: 3, crumb: 1, cheese: 2 }
  assert.equal(sell(profile), 62)
  assert.deepEqual(profile.stash, { lint: 1, crumb: 1, cheese: 0 })
  assert.equal(buy(profile, 'U1'), false)
  profile.stash = { lint: 3, ribbon: 2, oat: 2 }
  profile.coins = 135
  for (const { id } of config.upgrades) {
    assert.equal(buy(profile, id), true)
    assert.equal(buy(profile, id), false)
  }
  const run = depart(profile, 37)
  assert.equal(run.bag, 'patch')
  assert.equal(run.regenDelay, 30)
  assert.equal(run.satiety, 95 * unit)
  assert.equal(profile.coins, 0)
  settle(profile, run.id, 'timeout')
  assert.equal(profile.upgrades.length, 3)
})

class Memory implements StoragePort {
  data: Record<string, string> = {}
  fail = false
  read(key: string) {
    return this.data[key]
  }
  write(key: string, data: string) {
    if (this.fail) throw new Error('模拟写入失败')
    this.data[key] = data
  }
}

test('视野从近到远渐暗，墙和沙发遮挡，门洞透光', () => {
  const { clearRadius, range } = mouse.vision
  const [x, y] = map.spawn
  assert.equal(terrainLight(map.spawn, x + Math.floor(clearRadius), y), 1)
  const fade = terrainLight(map.spawn, x + Math.round((clearRadius + range) / 2), y)
  assert.ok(fade > 0 && fade < 1)
  assert.equal(terrainLight(map.spawn, x + range, y), 0)
  assert.equal(inView(map.spawn, [x + range, y]), false)
  const origin: Vec = [1, 6]
  const inside: Vec = [origin[0] + range - 1, origin[1] - 3]
  const outside: Vec = [origin[0] + range - 1, origin[1] - 5]
  assert.ok(visible(origin, inside) && visible(origin, outside))
  assert.equal(inView(origin, inside), true)
  assert.equal(inView(origin, outside), false)
  assert.equal(inView([9, 9], [9, 17]), false)
  assert.ok(terrainLight([9, 9], 9, 10) > 0)
  assert.equal(terrainLight([9, 9], 9, 17), 0)
  assert.equal(inView([42, 9], [46, 9]), false)
  assert.equal(inView([42, 15], [46, 15]), true)
})

test('地图只沿探索过的通道估时，离开后记住地形并隐藏动态目标', () => {
  const run = depart(fresh(), 37)
  const [a, b] = map.exits
  assert.ok(known(run, a.at))
  assert.equal(known(run, b.at), false)
  assert.equal(travelTime(run, b), Infinity)
  explore(run, b.at)
  assert.ok(known(run, b.at))
  assert.deepEqual(path(run.pos, b.at, run.explored), [])
  assert.equal(travelTime(run, b), Infinity)
  advance(run, { x: 1 }, frames(4))
  assert.ok(known(run, a.at))
  assert.equal(inView(run.pos, a.at), false)
  assert.equal(travelTime(run, a), 6)
  assert.equal(known(depart(fresh(), 37), b.at), false)
})

test('重启保留本局迷雾，旧存档可补回通向出发点的路径', () => {
  const port = new Memory()
  const store = new Store(port)
  const profile = fresh()
  const run = depart(profile, 37)
  advance(run, { x: 1 }, frames(5))
  assert.ok(store.save(profile))
  assert.deepEqual(new Store(port).load().profile.run?.explored, run.explored)
  Reflect.deleteProperty(run, 'explored')
  assert.ok(store.save(profile))
  const restored = new Store(port).load().profile.run!
  assert.deepEqual(restored.pos, run.pos)
  assert.equal(travelTime(restored, map.exits[0]), 7)
  assert.equal(known(restored, map.exits[1].at), false)
})

test('玻璃珠作为普通收集品带回，旧档的引响事件失效，重读不重复入仓', () => {
  const port = new Memory()
  const store = new Store(port)
  const profile = fresh()
  profile.stash.marble = 1
  const run = depart(profile, 37, 'marble')
  Object.assign(run, { pending: [{ type: 'marble', id: 'legacy', pos: run.pos, radius: 14, due: 60 }] })
  act(run, { type: 'extract', id: 'A' }, 25)
  assert.equal(store.save(profile), true)
  const second = new Store(port)
  const copy = second.load().profile
  assert.equal(copy.run?.action, undefined)
  assert.equal(copy.stash.marble, 0)
  assert.deepEqual(copy.run?.pocket, run.pocket)
  assert.deepEqual(copy.run?.pending, [])
  const loot = copy.run!.containers.L1.loot.shift()!
  copy.run!.pocket.push(loot)
  settle(copy, run.id, 'extracted', 'A')
  assert.equal(second.save(copy), true)
  for (let i = 0; i < 2; i++) {
    const again = new Store(port).load().profile
    assert.equal(settle(again, run.id, 'extracted', 'A').value, 5)
    assert.equal(again.stash.lint, 1)
    assert.equal(again.stash.marble, 1)
    assert.equal(again.collection.lint, 1)
  }
  assert.ok(Object.values(port.data).every(raw => Buffer.byteLength(raw) < config.save.maxTargetBytesPerKey))
})

test('双槽回读、CRC 校验、原序号重试与双损坏处理', () => {
  const port = new Memory()
  const store = new Store(port)
  const profile = fresh()
  assert.equal(store.save(profile), true)
  profile.coins = 15
  port.fail = true
  assert.equal(store.save(profile), false)
  port.fail = false
  assert.equal(store.save(profile), true)
  const [a, b] = config.save.keys
  const record = JSON.parse(port.data[b])
  assert.equal(JSON.parse(record.payload).revision, 2)
  record.checksum++
  port.data[b] = JSON.stringify(record)
  const restored = new Store(port).load()
  assert.equal(restored.profile.coins, 0)
  assert.ok(restored.recovered)
  port.data[a] = 'broken'
  assert.equal(new Store(port).load().corrupt, true)
})

test('带入物的卖价排除在单局纪录之外', () => {
  const profile = fresh()
  const kind: ItemId = 'cheese'
  profile.stash[kind] = 1
  const run = depart(profile, 37, kind)
  settle(profile, run.id, 'extracted', 'A')
  assert.equal(profile.best?.value, 0)
  assert.equal(profile.stash[kind], 1)
})

test('所有搜点、巡逻点和鼠道口都可达，咬通后双向缩短鼠路且不改变主人的路线', () => {
  for (const at of [...owner.patrol, ...map.sites.map(s => s.at)]) assert.ok(Number.isFinite(steps(map.spawn, at)))
  const untouched = depart(fresh(), 37)
  for (const p of passages) {
    const detour = steps(p.a, p.b)
    const direct = distance(p.a, p.b)
    assert.ok(Number.isFinite(detour) && detour > direct, p.id)
    assert.ok(p.tunnel.every(cell => blocked(...cell)), p.id)
    for (const [from, to] of [[p.a, p.b], [p.b, p.a]]) {
      const run = depart(fresh(), 37)
      run.pos = center(from)
      run.owner.wait = frames(10)
      run.owner.facing = [0, -1]
      assert.equal(nearPassage(run)?.p.id, p.id)
      assert.equal(steps(from, to, undefined, mouseTerrain(run)), detour)
      assert.equal(canSee(run, to), false)
      const result = act(run, { type: 'gnaw', id: p.id }, frames(p.seconds))
      assert.equal(result.save, true, p.id)
      assert.deepEqual(run.breaches, [p.id])
      assert.equal(canSee(run, to), true, p.id)
      assert.equal(steps(from, to, run.explored, mouseTerrain(run)), direct)
      assert.equal(path(from, to, run.explored, mouseTerrain(run)).length, direct)
      assert.equal(steps(from, to), detour)
      assert.equal(steps(from, to, undefined, mouseTerrain(untouched)), detour)
      advance(run, { x: Math.sign(to[0] - from[0]), y: Math.sign(to[1] - from[1]) }, direct * 10)
      assert.deepEqual(run.pos, to, p.id)
      act(run, { type: 'gnaw', id: p.id })
      assert.equal(run.action, undefined)
      assert.equal(alertness(run).anger, 20)
    }
  }
})

test('沙发可从前面钻入、藏身和原路退出，内部声源引主人到洞口，咬通才可穿行', () => {
  const profile = fresh()
  const run = depart(profile, 37)
  run.pos = [9, 9]
  act(run, { type: 'burrow', id: 'sofa' }, frames(0.4))
  assert.deepEqual(run.pos, [10, 10])
  assert.equal(shelter(run.pos)?.id, 'sofa')
  advance(run, { y: 1 }, 15)
  assert.deepEqual(run.pos, [10, 10])
  advance(run, { y: -1 }, 10)
  assert.deepEqual(run.pos, [10, 9])
  assert.equal(shelter(run.pos), undefined)
  act(run, { type: 'burrow', id: 'sofa' }, frames(0.4))
  run.owner.pos = [10, 8]
  run.owner.facing = [0, 1]
  run.owner.wait = 5
  assert.equal(inSight(run.owner, run.pos), false)
  assert.deepEqual(soundPath(run, run.pos), { target: [10, 9], d: 2 })
  const first = act(run, { type: 'gnaw', id: 'sofa' })
  assert.equal(first.sounds[0].type, 'gnaw')
  assert.equal(run.owner.mode, 'investigate')
  assert.deepEqual(run.owner.target, [10, 9])
  advance(run, {}, frames(1.6) - 1)
  assert.equal(run.owner.sees, false)
  assert.equal(run.owner.contact, 0)
  const port = new Memory()
  assert.ok(new Store(port).save(profile))
  const copy = new Store(port).load().profile.run!
  assert.deepEqual(copy.pos, [10, 10])
  assert.equal(alertness(copy).anger, 20)
  advance(copy, { y: 1 }, 70)
  assert.deepEqual(copy.pos, [10, 17])
  assert.equal(copy.owner.sees, false)
  assert.ok(Number.isFinite(travelTime(copy, map.exits[0])))
})

test('远程啃咬无效，移动、取消、追击和超时都不会误开通道或加怒气', () => {
  const run = depart(fresh(), 37)
  const bite = { type: 'gnaw', id: 'sofa' } as const
  assert.equal(act(run, bite).sounds.length, 0)
  run.pos = [10, 9]
  act(run, bite, 20)
  tick(run, { x: -1 })
  assert.equal(run.action, undefined)
  act(run, bite, 47)
  act(run, { type: 'cancel' })
  assert.equal(run.action, undefined)
  act(run, bite, 47)
  Object.assign(run.owner, { pos: [10, 7], facing: [0, 1], exposure: 100 * unit })
  tick(run)
  assert.equal(run.owner.mode, 'chase')
  assert.equal(run.action, undefined)
  assert.equal(alertness(run).anger, 0)
  const last = depart(fresh(), 37)
  last.pos = [10, 9]
  last.frame = frames(rules.limitSec) - 48
  assert.equal(act(last, bite, 48).outcome, 'timeout')
  assert.deepEqual(last.breaches, [])
})

test('怒气扩大视距和听距，加快巡逻、查看和追逐，达到上限后停止叠加', () => {
  for (const count of [0, 1, 5, 7]) {
    const run = depart(fresh(), 37)
    run.breaches = passages.slice(0, count).map(p => p.id)
    const level = Math.min(count, 5)
    assert.deepEqual(alertness(run), { anger: level * 20, vision: 10 + level, hearing: level, speedPercent: level * 6 })
    run.pos = [15, 6]
    Object.assign(run.owner, { pos: [4, 6], facing: [1, 0], target: [20, 6] })
    tick(run)
    assert.equal(run.owner.sees, count > 0)
    const speed = 1 + level * 0.06
    assert.ok(Math.abs(run.owner.pos[0] - 4 - owner.patrolSpeed * speed / 30) < 1e-8)
    run.pos = [25, 6]
    run.pending.push({ type: 'gnaw', id: 'noise', radius: 10, pos: [15, 6], due: 2 })
    const before = run.owner.pos[0]
    tick(run)
    assert.equal(run.owner.mode, count ? 'investigate' : 'patrol')
    if (count) assert.ok(Math.abs(run.owner.pos[0] - before - owner.investigateSpeed * speed / 30) < 1e-8)
    const start = run.owner.pos[0]
    run.pos = [9, 6]
    run.owner.exposure = 100 * unit
    tick(run)
    assert.equal(run.owner.mode, 'chase')
    assert.ok(Math.abs(run.owner.pos[0] - start - owner.chaseSpeed * speed / 30) < 1e-8)
  }
})

test('混合稀有度逐件计时，提前拿走车头后饼干屑和莓果干仍在原定帧揭晓', () => {
  const [trainFrames, crumbFrames, berryFrames] = [120, 24, 42]
  const run = depart(fresh(), 37)
  run.pos = center(map.sites.find(s => s.id === 'Z1')!.at)
  const box = run.containers.Z1
  box.loot = [
    { id: 'Z1:0', kind: 'train' },
    { id: 'Z1:1', kind: 'crumb' },
    { id: 'Z1:2', kind: 'berry' },
  ]
  const [train, crumb, berry] = box.loot
  const take = { type: 'take', site: 'Z1', id: train.id } as const
  act(run, take)
  assert.deepEqual(run.pocket, [])
  act(run, { type: 'search', id: 'Z1' }, trainFrames - 1)
  assert.equal(run.action?.duration, trainFrames + crumbFrames + berryFrames)
  assert.deepEqual(foundLoot(box), [])
  act(run, take)
  assert.deepEqual(run.pocket, [])
  assert.deepEqual(foundLoot(box), [train])
  act(run, take, crumbFrames - 1)
  assert.deepEqual(run.pocket, [train])
  assert.deepEqual(foundLoot(box), [])
  tick(run)
  assert.deepEqual(foundLoot(box), [crumb])
  advance(run, {}, berryFrames - 1)
  assert.deepEqual(foundLoot(box), [crumb])
  assert.equal(box.opened, false)
  assert.equal(tick(run).open, 'Z1')
  assert.deepEqual(foundLoot(box), [crumb, berry])
  assert.equal(box.opened, true)
})

test('搜索只能先拿已揭晓物品，移动中止后读档续搜，不重复掉落或记录路线', () => {
  const profile = fresh()
  const run = depart(profile, 37)
  run.pos = center(map.sites.find(s => s.id === 'Z1')!.at)
  const box = run.containers.Z1
  const [first, second, last] = box.loot
  const search = { type: 'search', id: 'Z1' } as const
  const take = { type: 'take', site: 'Z1', id: first.id } as const
  act(run, search, 41)
  assert.equal(run.action?.duration, 126)
  assert.deepEqual(foundLoot(box), [])
  assert.equal(tick(run).save, true)
  assert.deepEqual(foundLoot(box), [first])
  act(run, { ...take, id: second.id })
  assert.equal(run.pocket.length, 0)
  act(run, take)
  act(run, take)
  assert.deepEqual(run.pocket, [first])
  assert.deepEqual(foundLoot(box), [])
  tick(run, { x: -1 })
  assert.equal(run.action, undefined)
  assert.deepEqual(run.route, ['A'])
  const port = new Memory()
  assert.ok(new Store(port).save(profile))
  const copy = new Store(port).load().profile.run!
  act(copy, search)
  assert.equal(copy.action?.duration, 126)
  assert.equal(copy.action?.elapsed, 42 + 1)
  advance(copy, {}, 40)
  assert.deepEqual(foundLoot(copy.containers.Z1), [])
  tick(copy)
  assert.equal(copy.action?.elapsed, 84)
  assert.deepEqual(foundLoot(copy.containers.Z1), [second])
  assert.equal(act(copy, { ...take, id: second.id }, 42).open, 'Z1')
  assert.deepEqual(copy.containers.Z1.loot, [last])
  assert.deepEqual(copy.pocket, [first, second])
  assert.deepEqual(copy.route, ['A', 'Z1'])
  assert.equal(act(copy, search).open, 'Z1')
  copy.pos = [9, 9]
  act(copy, { type: 'search', id: 'L1' }, 48)
  assert.deepEqual(copy.route, ['A', 'Z1', 'L1'])
  assert.equal(missionSummary(copy.mission).progress, 0)
})

test('同种子复现任务，各点分属不同房间，驻守圈在可达空地上', () => {
  const types = new Set<string>()
  const spots = new Set<number>()
  for (let seed = 1; seed <= 100; seed++) {
    const run = depart(fresh(), seed)
    const { mission } = run
    assert.deepEqual(depart(fresh(), seed).mission, mission)
    assert.equal(mission.points.length, 3)
    assert.equal(new Set(mission.points.map(p => roomAt(p.at))).size, 3)
    types.add(mission.type)
    for (const point of mission.points) spots.add(index(point.at))
  }
  assert.deepEqual(types, new Set(['find', 'guard']))
  assert.equal(spots.size, map.missionSpots.length)
  for (const spot of map.missionSpots) {
    assert.ok(Number.isFinite(steps(map.spawn, spot)))
    const radius = rules.mission.guardRadius
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        assert.equal(blocked(spot[0] + dx, spot[1] + dy), false)
      }
    }
  }
})

test('寻物只计入成功装袋的标记物，满包、同名物品和重复拾取不增加进度，续局保留已找到的点', () => {
  const profile = fresh()
  const run = depart(profile, 4)
  assert.ok(run.mission.type === 'find')
  const [first, ...rest] = run.mission.points
  const take = { type: 'take', id: first.id } as const
  assert.equal(act(run, take).save, undefined)
  run.pos = [...first.at]
  for (let i = 0; i < 16; i++) {
    const item = { kind: first.kind, id: `filler:${i}` }
    run.ground.push({ item, pos: [...run.pos] })
    act(run, { type: 'take', id: item.id })
  }
  assert.equal(run.pocket.length, 16)
  assert.equal(act(run, take).save, undefined)
  assert.equal(missionSummary(run.mission).progress, 0)
  assert.equal(act(run, { ...take, exchange: ['filler:0'] }).save, true)
  assert.equal(first.found, true)
  act(run, { type: 'drop', id: first.id })
  act(run, take)
  assert.equal(missionSummary(run.mission).progress, 1)
  for (const item of [...run.pocket]) act(run, { type: 'drop', id: item.id })
  const port = new Memory()
  assert.ok(new Store(port).save(profile))
  const resumed = new Store(port).load().profile
  const copy = resumed.run!
  assert.deepEqual(copy.mission, run.mission)
  assert.equal(copy.ground.filter(g => g.item.id === first.id).length, 1)
  for (const point of rest) {
    copy.pos = [...point.at]
    assert.ok(act(copy, { type: 'take', id: point.id }).save)
  }
  assert.equal(missionSummary(copy.mission).progress, 3)
  assert.equal(settle(resumed, run.id, 'extracted', 'A').mission?.coins, rules.mission.coins)
})

test('旧局补发同种子任务，重复读档不再生成地面物品', () => {
  const profile = fresh()
  const run = depart(profile, 7)
  const expected = structuredClone(run.mission)
  run.ground = [{ pos: [4, 6], item: { id: 'old', kind: 'marble' } }]
  Reflect.deleteProperty(run, 'mission')
  const store = new Store(new Memory())
  assert.ok(store.save(profile))
  const restored = store.load().profile
  assert.deepEqual(restored.run!.mission, expected)
  assert.equal(restored.run!.ground.length, 4)
  assert.ok(store.save(restored))
  assert.deepEqual(store.load().profile.run!.ground, restored.run!.ground)
})

test('开路和搜索不发奖，任一圈连续驻守 30 秒后回窝只发一次，失败丢失，下一局清零', () => {
  const profile = fresh()
  const run = depart(profile, 37)
  for (const id of ['sofa', 'parcel', 'west']) {
    const p = passages.find(p => p.id === id)!
    run.pos = center(p.a)
    act(run, { type: 'gnaw', id }, frames(p.seconds))
  }
  assert.equal(alertness(run).anger, 60)
  for (const [id, duration] of [['L1', 48], ['R1', 84], ['K1', 48]] as const) {
    run.pos = center(map.sites.find(s => s.id === id)!.at)
    assert.equal(act(run, { type: 'search', id }, duration).open, id)
  }
  assert.deepEqual(missionSummary(run.mission), { type: 'guard', progress: 0, goal: 30, coins: 0 })
  assert.ok(run.mission.type === 'guard')
  const [first, second] = run.mission.points
  run.owner.wait = frames(60)
  run.pos = [...first.at]
  advance(run, {}, frames(12))
  assert.equal(missionSummary(run.mission).progress, 12)
  run.pos = [...second.at]
  tick(run)
  assert.equal(first.elapsed, 0)
  assert.equal(second.elapsed, 1)
  run.pos[0] += rules.mission.guardRadius
  advance(run, {}, frames(30) - 2)
  assert.equal(second.elapsed, frames(30) - 1)
  assert.equal(missionSummary(run.mission).coins, 0)
  const store = new Store(new Memory())
  assert.ok(store.save(profile))
  const copy = store.load().profile.run!
  assert.deepEqual(copy.mission, run.mission)
  tick(copy, { x: 1 })
  assert.equal(missionSummary(copy.mission).progress, 0)
  assert.equal(tick(run).save, true)
  assert.equal(missionSummary(run.mission).coins, 30)
  assert.equal(profile.coins, 0)
  for (const outcome of ['caught', 'abandoned', 'timeout'] as const) {
    const failed = structuredClone(profile)
    assert.equal(settle(failed, run.id, outcome).mission?.coins, 0)
    assert.equal(failed.coins, 0)
  }
  run.pos = center(map.spawn)
  const result = act(run, { type: 'extract', id: 'A' }, frames(2))
  assert.equal(result.outcome, 'extracted')
  const receipt = settle(profile, run.id, result.outcome, result.exit)
  assert.equal(receipt.mission?.coins, 30)
  assert.equal(receipt.value, 0)
  assert.equal(settle(profile, run.id, 'extracted', 'A'), receipt)
  assert.equal(profile.coins, 30)
  const next = depart(profile, 37)
  assert.equal(missionSummary(next.mission).progress, 0)
  assert.equal(alertness(next).anger, 0)
})

test('v0.2 旧局保留原搜点和口袋，补齐藏点并将被新掩体覆盖的对象移到空地', () => {
  const profile = fresh()
  const run = depart(profile, 37)
  run.version = '0.2'
  Reflect.deleteProperty(run, 'breaches')
  for (const id of ['Z1', 'Z2', 'Z3', 'Z4']) delete run.containers[id]
  run.pos = [10, 18]
  run.owner.pos = [19, 23]
  run.owner.path = [[20, 23]]
  run.pocket.push(run.containers.L1.loot.pop()!)
  run.ground.push({ pos: [22, 2], item: run.containers.L1.loot.pop()! })
  run.containers.L1.opened = true
  const port = new Memory()
  assert.ok(new Store(port).save(profile))
  const restored = new Store(port).load().profile.run!
  assert.equal(restored.version, config.designVersion)
  assert.deepEqual(restored.pocket, run.pocket)
  assert.deepEqual(restored.containers.L1, run.containers.L1)
  assert.equal(restored.containers.Z1.loot.length, 3)
  assert.deepEqual(restored.breaches, [])
  for (const p of [restored.pos, restored.owner.pos, restored.ground[0].pos]) assert.equal(blocked(...p), false)
  assert.deepEqual(restored.owner.path, [])
  tick(restored)
})
