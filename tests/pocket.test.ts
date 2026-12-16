import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { Session } from '../src/app'
import { frames, itemIds, map, slots, type Item } from '../src/core/config'
import { bags, cellCount, dimensions, firstFit, fits, insideBag, usedCells } from '../src/core/pocket'
import { buy, depart, equipBag, fresh, restoreProfile, settle } from '../src/core/profile'
import { blockedExit, tick, walkSpeed } from '../src/core/sim'
import { Store } from '../src/platform/store'
import { dragItem, endDrag, startDrag } from '../src/view/search'

function searchCushion(t: TestContext) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, '__DEBUG__')
  Object.defineProperty(globalThis, '__DEBUG__', { value: false, configurable: true })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, '__DEBUG__', previous)
    else Reflect.deleteProperty(globalThis, '__DEBUG__')
  })
  const data = new Map<string, string>()
  const app = new Session(new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) }))
  depart(app.profile, 5).pos = [9, 9]
  app.panel = 'run'
  app.interact()
  for (let i = 0; i < 24; i++) app.step()
  assert.equal(app.site, 'L1')
  assert.equal(app.run.action?.duration, 48)
  assert.equal(app.loot.length, 1)
  app.selectItem(app.loot[0])
  return app
}

test('搜索中放置已揭晓物品并在同帧关包，下一帧入袋、停搜并保留未揭晓物品', t => {
  const app = searchCushion(t)
  const box = app.run.containers.L1
  const [first, hidden] = box.loot
  const at = { x: 1, y: 1, rotated: false }
  app.placeItem(app.bagSelection!, at)
  app.closeBag()
  app.step()
  assert.deepEqual(app.run.pocket, [first])
  assert.deepEqual(app.run.layout[first.id], at)
  assert.equal(app.run.action, undefined)
  assert.equal(app.panel, 'run')
  assert.equal(box.opened, false)
  assert.equal(box.search?.done, 1)
  assert.deepEqual(box.loot, [hidden])
})

const screen = { width: 960, height: 540, scale: 1, ratio: 1, edge: 0, menuBottom: 0 }

function tapItem(app: Session, item: Item) {
  app.time += 0.1
  startDrag(app, item, 1, 700, 200)
  endDrag(app, screen, 700, 200, false)
}

test('满包双击保留原物品，双击放回普通物品后可立即装袋并继续搜索', t => {
  const app = searchCushion(t)
  const run = app.run
  const box = run.containers.L1
  const [first, hidden] = box.loot
  const hiddenCell = { ...box.grid!.cells[hidden.id] }
  for (let i = 0; i < 4; i++) {
    const item: Item = { id: 'block-' + i, kind: 'block' }
    run.layout[item.id] = firstFit(run, item)!
    run.pocket.push(item)
  }
  tapItem(app, first)
  tapItem(app, first)
  assert.match(app.toast, /空位不够/)
  assert.deepEqual(box.loot, [first, hidden])
  const block = run.pocket[0]
  const free = run.layout[block.id]
  tapItem(app, block)
  assert.equal(run.pocket.length, 4)
  tapItem(app, block)
  assert.equal(app.prompt, undefined)
  assert.equal(run.layout[block.id], undefined)
  assert.ok(box.grid!.cells[block.id])
  assert.deepEqual(app.loot, [block, first])
  assert.ok(!run.ground.some(g => g.item.id === block.id))
  tapItem(app, first)
  tapItem(app, first)
  assert.deepEqual(run.layout[first.id], free)
  assert.deepEqual(box.grid!.cells[hidden.id], hiddenCell)
  assert.deepEqual(app.loot, [block])
  for (let i = 0; i < 24; i++) app.step()
  assert.deepEqual(app.loot, [block, hidden])
})

test('慢点、取消和拖动会打断双击，单独开包双击普通物品只放下一次', t => {
  const app = searchCushion(t)
  const item = app.loot[0]
  tapItem(app, item)
  app.time += 0.5
  tapItem(app, item)
  startDrag(app, item, 2, 700, 200)
  endDrag(app, screen, 700, 200, true)
  tapItem(app, item)
  startDrag(app, item, 3, 700, 200)
  dragItem(app.drag!, 760, 210)
  endDrag(app, screen, 700, 200, false)
  tapItem(app, item)
  assert.equal(app.run.pocket.length, 0)
  tapItem(app, item)
  assert.deepEqual(app.run.pocket, [item])
  app.closeBag()
  app.toggleBag()
  tapItem(app, item)
  tapItem(app, item)
  assert.equal(app.run.pocket.length, 0)
  assert.equal(app.run.ground.filter(g => g.item.id === item.id).length, 1)
})

test('拖动已揭晓物品时搜索完成，仍保留选择和拖动状态', t => {
  const app = searchCushion(t)
  const item = app.bagSelection!
  startDrag(app, item, 1, 385, 162)
  const drag = app.drag!
  dragItem(drag, 723, 179)
  for (let i = 0; i < 24; i++) app.step()
  assert.ok(app.run.containers.L1.opened)
  assert.equal(app.panel, 'bag')
  assert.equal(app.bagSelection, item)
  assert.equal(app.drag, drag)
})

test('手动开包不列出脚边物品，满包拾取只选中指定物品并允许换入', t => {
  const app = searchCushion(t)
  app.closeBag()
  const run = app.run
  for (let i = 0; i < 4; i++) {
    const block = { id: `block-${i}`, kind: 'block' } as const
    run.layout[block.id] = firstFit(run, block)!
    run.pocket.push(block)
  }
  const other = { id: 'other', kind: 'oat' } as const
  const chosen = { id: 'chosen', kind: 'berry' } as const
  run.ground.push({ item: other, pos: run.pos }, { item: chosen, pos: run.pos })
  app.toggleBag()
  assert.equal(app.site, undefined)
  assert.deepEqual(app.loot, [])
  assert.equal(app.bagSelection, undefined)
  app.closeBag()

  app.focus = chosen.id
  app.interact()
  assert.equal(app.panel, 'bag')
  assert.deepEqual(app.loot, [])
  assert.equal(app.bagSelection, chosen)
  const outgoing = run.pocket[0]
  app.placeItem(chosen, run.layout[outgoing.id])
  assert.ok(app.prompt)
  app.prompt.confirm()
  assert.ok(run.pocket.includes(chosen))
  assert.ok(run.ground.some(g => g.item === outgoing))
  assert.ok(run.ground.some(g => g.item === other))
  assert.equal(app.bagSelection, undefined)
})

test('口袋首次购买扣款，重复换装免费，拼布口袋需要升级，出洞后禁止换装', () => {
  const p = fresh()
  assert.equal(p.bag, 'cloth')
  assert.deepEqual(p.ownedBags, ['cloth'])
  p.coins = 24
  assert.equal(equipBag(p, 'saddle'), false)
  assert.equal(p.coins, 24)
  assert.equal(p.bag, 'cloth')
  p.coins = 115
  assert.ok(equipBag(p, 'saddle'))
  assert.equal(p.coins, 90)
  assert.ok(equipBag(p, 'cloth'))
  assert.ok(equipBag(p, 'saddle'))
  assert.equal(p.coins, 90)
  assert.ok(equipBag(p, 'travel'))
  assert.equal(p.coins, 30)
  assert.equal(equipBag(p, 'patch'), false)
  p.stash.lint = 2
  assert.ok(buy(p, 'U1'))
  assert.equal(p.coins, 0)
  assert.ok(equipBag(p, 'patch'))
  assert.deepEqual([...p.ownedBags].sort(), ['cloth', 'patch', 'saddle', 'travel'])
  const run = depart(p, 37)
  assert.equal(run.bag, 'patch')
  assert.equal(equipBag(p, 'travel'), false)
  assert.equal(p.bag, 'patch')
})

test('所有物品至少占一格，旋转后占格不变，双翼挎包四角不可用', () => {
  assert.deepEqual(bags.map(b => cellCount(b.id)), [16, 20, 26, 36])
  for (const kind of itemIds) {
    const { w, h } = dimensions(kind)
    assert.ok(Number.isInteger(w) && Number.isInteger(h) && w >= 1 && h >= 1, kind)
    assert.deepEqual(dimensions(kind, true), { w: h, h: w })
    assert.equal(usedCells([{ kind, id: 'a' }]), w * h)
  }
  for (const x of [0, 5]) {
    for (const y of [0, 4]) assert.equal(insideBag('saddle', 'oat', { x, y, rotated: false }), false)
    assert.ok(insideBag('saddle', 'thread', { x, y: 1, rotated: false }))
  }
  // 起点在可用格，物品末端进入缺角或越出边界时也不能放下。
  assert.equal(insideBag('saddle', 'cheese', { x: 4, y: 0, rotated: false }), false)
  assert.equal(insideBag('cloth', 'cheese', { x: 3, y: 0, rotated: false }), false)
  assert.ok(insideBag('cloth', 'cheese', { x: 3, y: 0, rotated: true }))
})

test('物品移动和旋转不能覆盖其他物品，存档保留口袋、位置和朝向', () => {
  const p = fresh()
  p.coins = 25
  equipBag(p, 'saddle')
  p.stash.cheese = 1
  const run = depart(p, 37, 'cheese')
  const { id } = run.pocket[0]
  const at = { x: 5, y: 2, rotated: true }
  tick(run, { command: { type: 'moveItem', id, at } })
  assert.deepEqual(run.layout[id], at)
  const item = { id: 'snack', kind: 'oat' } as const
  run.ground.push({ item, pos: [...run.pos] })
  const take = { type: 'take', id: item.id } as const
  tick(run, { command: { ...take, at: { x: 5, y: 3, rotated: false } } })
  assert.equal(run.ground.length, 1)
  assert.equal(run.pocket.length, 1)
  const free = { x: 4, y: 3, rotated: false }
  tick(run, { command: { ...take, at: free } })
  assert.deepEqual(run.layout[item.id], free)
  tick(run, { command: { type: 'moveItem', id, at: free } })
  assert.deepEqual(run.layout[id], at)
  const data = new Map<string, string>()
  const store = new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) })
  assert.ok(store.save(p))
  const copy = store.load().profile
  assert.deepEqual(copy.ownedBags, p.ownedBags)
  assert.equal(copy.bag, 'saddle')
  assert.equal(copy.run?.bag, 'saddle')
  assert.deepEqual(copy.run?.layout, run.layout)
  assert.deepEqual(copy.run?.pocket, run.pocket)
})

test('旧 U1 存档缺少全部口袋字段时恢复拼布口袋，临时扩容只持续到本局结束', () => {
  const p = fresh()
  p.upgrades.push('U1')
  const run = depart(p, 37)
  run.pocket = Array.from({ length: 7 }, (_, i) => ({ id: `old-${i}`, kind: 'lint' }))
  const old = JSON.parse(JSON.stringify(p))
  delete old.bag
  delete old.ownedBags
  delete old.run.bag
  delete old.run.layout
  old.run.capacity = 7
  const data = new Map<string, string>()
  const store = new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) })
  assert.ok(store.save(old))
  const profile = store.load().profile
  assert.deepEqual(profile.ownedBags, ['cloth', 'patch'])
  assert.equal(profile.bag, 'patch')
  assert.equal(profile.run?.bag, 'travel')
  assert.deepEqual(profile.run.pocket, run.pocket)
  for (const item of profile.run.pocket) assert.ok(fits(profile.run, item, profile.run.layout[item.id]))
  assert.ok(store.save(profile))
  const resumed = store.load().profile
  assert.equal(resumed.run?.bag, 'travel')
  assert.deepEqual(resumed.run.layout, profile.run.layout)
  settle(resumed, run.id, 'extracted', 'A')
  assert.equal(resumed.stash.lint, 7)
  assert.equal(depart(resumed, 38).bag, 'patch')
})

test('失效口袋编号回退到棉布口袋，缺少坐标的移动指令保留原位置', () => {
  const p = fresh()
  p.stash.cheese = 1
  const run = depart(p, 37, 'cheese')
  Object.assign(p, { bag: 'retired', ownedBags: ['retired', 'cloth', 'cloth'] })
  Object.assign(run, { bag: 'retired' })
  restoreProfile(p)
  assert.deepEqual(p.ownedBags, ['cloth'])
  assert.equal(p.bag, 'cloth')
  assert.equal(run.bag, 'cloth')
  const { id } = run.pocket[0]
  const before = { ...run.layout[id] }
  const command = JSON.parse(JSON.stringify({ type: 'moveItem', id }))
  tick(run, { command })
  assert.deepEqual(run.layout[id], before)
})

test('开始搜索即展示容器，搜索中整理口袋和丢弃物品会继续推进搜索', () => {
  const p = fresh()
  p.stash.cheese = 1
  const run = depart(p, 37, 'cheese')
  run.pos = [9, 9]
  const { id } = run.pocket[0]
  assert.equal(tick(run, { command: { type: 'search', id: 'L1' } }).open, 'L1')
  const at = { x: 3, y: 2, rotated: true }
  tick(run, { command: { type: 'moveItem', id, at } })
  assert.deepEqual(run.layout[id], at)
  tick(run, { command: { type: 'drop', id } })
  assert.equal(run.ground[0].item.id, id)
  assert.equal(run.layout[id], undefined)
  assert.equal(run.action?.type, 'search')
  assert.equal(run.action?.elapsed, 3)
})

test('棉布口袋只受格数限制，装满 16 格可从任一出口带回', () => {
  const p = fresh()
  const run = depart(p, 37)
  for (let i = 0; i < 17; i++) {
    const item = { id: `crumb-${i}`, kind: 'crumb' } as const
    run.ground.push({ item, pos: [...run.pos] })
    tick(run, { command: { type: 'take', id: item.id } })
  }
  assert.equal(run.pocket.length, 16)
  assert.equal(run.ground.length, 1)
  assert.equal(firstFit(run, run.ground[0].item), undefined)
  for (const item of run.pocket) assert.ok(fits(run, item, run.layout[item.id]))
  assert.equal(slots(run.pocket), 16)
  assert.equal(walkSpeed(run), 2.7)
  for (const exit of map.exits) {
    const profile = structuredClone(p)
    const loaded = profile.run!
    loaded.pos = [exit.at[0], exit.at[1]]
    assert.equal(blockedExit(loaded, exit), '')
    let events = tick(loaded, { command: { type: 'extract', id: exit.id } })
    for (let i = 1; i < frames(exit.holdSec); i++) events = tick(loaded)
    assert.equal(events.outcome, 'extracted')
    assert.equal(events.exit, exit.id)
    settle(profile, loaded.id, events.outcome, events.exit)
    assert.equal(profile.stash.crumb, 16)
  }
})
