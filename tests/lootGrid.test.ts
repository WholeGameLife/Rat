import assert from 'node:assert/strict'
import test from 'node:test'
import type { ItemId } from '../src/core/config'
import { lootGrid } from '../src/core/lootGrid'
import { dimensions } from '../src/core/pocket'
import { trial } from '../src/core/profile'
import { foundLoot, tick } from '../src/core/sim'
import { Store } from '../src/platform/store'

for (const legacy of [false, true]) {
  const label = legacy ? '旧档缺少布局和稀有度时重建剩余格子' : '新档从占位到换档续搜保留原坐标'
  test(`提前取走车头后，${label}`, () => {
    const profile = trial('treasure')
    const run = profile.run!
    const box = run.containers.Z3
    const [train, crumb, berry] = box.loot
    const search = { type: 'search', id: 'Z3' } as const
    tick(run, { command: search })
    const original = structuredClone(box.grid!)
    assert.deepEqual(foundLoot(box), [])
    for (let i = 1; i < 120; i++) tick(run)
    assert.deepEqual(box.grid, original)
    tick(run, { command: { type: 'take', site: 'Z3', id: train.id } })
    tick(run, { command: { type: 'cancel' } })
    if (legacy) {
      delete box.grid
      delete box.search!.tiers
    }
    const data = new Map<string, string>()
    const store = new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) })
    assert.ok(store.save(profile))
    const copy = store.load().profile.run!
    const resumed = copy.containers.Z3
    tick(copy, { command: { ...search, fast: true } })
    assert.deepEqual(copy.pocket, [train])
    assert.deepEqual(foundLoot(resumed), [])
    const expected = legacy ? lootGrid([crumb, berry]) : original
    for (const { id } of [crumb, berry]) assert.deepEqual(resumed.grid?.cells[id], expected.cells[id])
    for (let i = 1; i < 15; i++) tick(copy)
    assert.deepEqual(foundLoot(resumed), [crumb])
    for (let i = 0; i < 26; i++) tick(copy)
    assert.ok(resumed.opened)
    assert.deepEqual(foundLoot(resumed), [crumb, berry])
    assert.deepEqual(resumed.grid?.cells[berry.id], expected.cells[berry.id])
  })
}

test('宝贝匣左侧是车头，右侧自上而下放饼干屑和莓果干', () => {
  const grid = lootGrid([
    { id: 'a', kind: 'train' },
    { id: 'b', kind: 'crumb' },
    { id: 'c', kind: 'berry' },
  ])
  assert.deepEqual(grid.cells, {
    a: { x: 0, y: 0, w: 2, h: 3 },
    b: { x: 2, y: 0, w: 1, h: 1 },
    c: { x: 2, y: 1, w: 1, h: 2 },
  })
  assert.equal(grid.rows, 3)
  assert.equal(grid.cols, 3)
})

test('三辆车头并排展示，单格小物品按顺序排在同一行', () => {
  const trains = lootGrid(['a', 'b', 'c'].map(id => ({ id, kind: 'train' })))
  assert.equal(trains.cols, 6)
  assert.equal(trains.rows, 3)
  const small = lootGrid([{ id: 'a', kind: 'crumb' }, { id: 'b', kind: 'oat' }])
  assert.equal(small.cells.a.x, 0)
  assert.equal(small.cells.b.x, 1)
  assert.equal(small.cells.b.y, 0)
})

test('混合大小和朝向时保持原尺寸，所有格子都在界内且互不重叠', () => {
  const groups: ItemId[][] = [['crumb'], ['toast', 'thread'], ['duck', 'train', 'thread'], ['duck', 'duck', 'duck']]
  for (const group of groups) {
    const items = group.map((kind, i) => ({ id: `item-${i}`, kind }))
    const grid = lootGrid(items)
    const occupied = new Set<number>()
    for (const item of items) {
      const { x, y, w, h } = grid.cells[item.id]
      assert.deepEqual({ w, h }, dimensions(item.kind))
      assert.ok(x >= 0 && y >= 0 && x + w <= grid.cols && y + h <= grid.rows)
      for (let row = y; row < y + h; row++) {
        for (let col = x; col < x + w; col++) {
          const key = row * grid.cols + col
          assert.ok(!occupied.has(key))
          occupied.add(key)
        }
      }
    }
  }
})
