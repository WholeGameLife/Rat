import assert from 'node:assert/strict'
import test from 'node:test'
import type { Point } from '../src/core/config'
import { blocked, distance, floorOf, index, mouseTerrain, steps, traceRoute, type Terrain } from '../src/core/grid'
import { gateCell, levels } from '../src/core/level'
import { depart, fresh } from '../src/core/profile'

// Flood once per layout. Crossing an unsealed outer tile would wrap the grid's row offsets.
function reachable(spawn: Point, floor: Terrain) {
  const { width, height, tiles, neighbors } = floor
  const start = index(spawn, floor)
  assert.equal(tiles[start], 0)
  const reached = new Set([start])
  for (const i of reached) {
    if (i < width || i >= width * (height - 1) || i % width === 0 || i % width === width - 1) {
      assert.fail(`外墙缺口 ${i % width},${Math.floor(i / width)}`)
    }
    for (const offset of neighbors) if (!tiles[i + offset]) reached.add(i + offset)
  }
  return reached
}

for (const map of [levels.hotel, levels.metro]) {
  const floor = floorOf(map)
  const shortcut = map.gates.find(g => g.kind === 'shortcut')!
  const vault = map.gates.find(g => g.kind === 'vault')!
  const treasures = map.id === 'hotel' ? ['ST4', 'ST5', 'ST6'] : ['U3', 'U4', 'U5']

  test(map.name + '：选图预览逐格可通行，捷径节省步数按相同搜点和出口计算', () => {
    const routes = map.routes.map(r => traceRoute(map, r))
    assert.deepEqual(routes.map(r => r.cells.length - 1), map.id === 'hotel' ? [221, 278, 206] : [131, 257, 239])
    for (const [i, route] of routes.entries()) {
      assert.deepEqual(route.cells[0], map.spawn)
      const end = route.cells[route.cells.length - 1]
      assert.ok(map.exits.some(e => distance(e.at, end) === 0))
      const walls = route.cells.filter(([x, y]) => blocked(x, y, floor))
      assert.deepEqual(walls, i === 2 ? [gateCell(shortcut)] : [])
      for (let j = 1; j < route.cells.length; j++) assert.equal(distance(route.cells[j - 1], route.cells[j]), 1)
    }
    const cardRoute = map.routes[2]
    const publicRoute = traceRoute(map, { ...cardRoute, stops: cardRoute.stops.filter(id => id !== shortcut.id) })
    assert.deepEqual(routes[2].shortcut, { id: shortcut.id, saved: publicRoute.cells.length - routes[2].cells.length })
  })

  test(`${map.name}：无卡可达公共搜点、任务、巡逻线、撤离点和每个鼠道口`, () => {
    const reached = reachable(map.spawn, floor)
    const accessible = (p: Point) => reached.has(index(p, floor))
    const locked = map.sites.filter(s => !accessible(s.at)).map(s => s.id)
    assert.deepEqual(locked.sort(), treasures)
    for (const { id, at } of [...map.exits, ...map.timers]) assert.ok(accessible(at), id)
    for (const at of [...map.missionSpots, ...map.patrols.flat()]) assert.ok(accessible(at), String(at))
    for (const p of floor.passages) {
      assert.ok(accessible(p.a) && accessible(p.b), p.id)
      for (const [x, y] of p.tunnel) assert.ok(blocked(x, y, floor), p.id)
    }
    for (const gate of map.gates) {
      assert.ok(accessible(gate.a), gate.id)
      assert.ok(blocked(...gateCell(gate), floor), gate.id)
    }
    assert.ok(accessible(shortcut.b))
    assert.ok(!accessible(vault.b))
  })

  test(`${map.name}：捷径省至少 45 步，咬通全部鼠道仍需房卡，开门后全图连通`, () => {
    const profile = fresh()
    profile.mapId = map.id
    const run = depart(profile, 37)
    const { a, b } = shortcut
    const detour = steps(a, b, undefined, mouseTerrain(run))
    run.openGates.push(shortcut.id)
    const direct = steps(a, b, undefined, mouseTerrain(run))
    assert.equal(direct, 2)
    assert.ok(Number.isFinite(detour) && detour - direct >= 45)

    run.breaches.push(...map.passages.map(p => p.id))
    const closed = mouseTerrain(run)
    const outside = reachable(map.spawn, closed)
    assert.ok(!outside.has(index(vault.b, closed)))
    for (const { id, at } of map.sites) {
      if (treasures.includes(id)) assert.ok(!outside.has(index(at, closed)), id)
    }
    run.openGates.push(vault.id)
    const open = mouseTerrain(run)
    assert.equal(steps(vault.a, vault.b, undefined, open), 2)
    const all = reachable(map.spawn, open)
    for (const { id, at } of map.sites) assert.ok(all.has(index(at, open)), id)
    const orphan = open.tiles.findIndex((surface, i) => !surface && !all.has(i))
    assert.equal(orphan, -1, `孤立地面 ${orphan % open.width},${Math.floor(orphan / open.width)}`)
  })
}
