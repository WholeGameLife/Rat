import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { Session } from '../src/app'
import { hz, map, rules } from '../src/core/config'
import { distance, mouseTerrain, steer } from '../src/core/grid'
import { depart, trial } from '../src/core/profile'
import { walkSpeed } from '../src/core/sim'
import { Store } from '../src/platform/store'

function game(t: TestContext) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, '__DEBUG__')
  Object.defineProperty(globalThis, '__DEBUG__', { value: false, configurable: true })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, '__DEBUG__', previous)
    else Reflect.deleteProperty(globalThis, '__DEBUG__')
  })
  const data = new Map<string, string>()
  const store = new Store({ read: key => data.get(key) ?? null, write: (key, value) => data.set(key, value) })
  const app = new Session(store)
  depart(app.profile, 5)
  app.panel = 'run'
  return { app, store }
}

test('镜头旋转时键盘和摇杆都按画面方向移动，斜走等速，慢推仍蹑行', context => {
  const { app } = game(context)
  const run = app.run
  for (const yaw of [0, Math.PI / 4, Math.PI / 2, Math.PI, -Math.PI / 3]) {
    app.camera.yaw = yaw
    for (const code of ['KeyW', 'ArrowUp', 'stick']) {
      const [col, row] = run.pos
      if (code === 'stick') app.stick = { id: 3, x: 0, y: 0, dx: 0, dy: -1 }
      else app.keys.add(code)
      app.step()
      const step = walkSpeed(run) / hz
      assert.ok(Math.abs(run.pos[0] - col - Math.sin(yaw) * step) < 1e-7)
      assert.ok(Math.abs(run.pos[1] - row + Math.cos(yaw) * step) < 1e-7)
      app.release()
    }
    app.keys.add('KeyW')
    app.keys.add('KeyD')
    const start = [...run.pos]
    app.step()
    assert.ok(Math.abs(distance(run.pos, start) - walkSpeed(run) / hz) < 1e-7)
    app.keys.add('ControlLeft')
    app.step()
    assert.equal(run.gait, 'sneak')
    app.release()
  }
})

test('斜向起步后旋转镜头不改变自动走近的世界路径', context => {
  const { app } = game(context)
  app.run.pos = [4.2, 6.3]
  app.pointToSite('L1')
  for (let frame = 0; frame < hz * 3; frame++) {
    app.camera.orbit(0.07, 0)
    app.step()
  }
  assert.equal(app.target?.id, 'L1')
  assert.equal(app.run.gait, 'idle')
  assert.equal(app.panel, 'run')
})

test('连续移动不能穿过关闭的 M2，开门后允许偏心穿过一格宽通道', () => {
  const run = trial('metroGate').run!
  for (const open of [false, true]) {
    if (open) run.openGates.push('M2')
    const terrain = mouseTerrain(run)
    for (const offset of [-0.2, 0, 0.2, 0.41]) {
      run.pos = [123 + offset, 24]
      for (let frame = 0; frame < 20; frame++) steer(run.pos, [0, -1], 0.1, terrain)
      if (open && offset < 0.4) assert.equal(run.pos[1], 22)
      else assert.ok(run.pos[1] > 23.5)
    }
  }
})

test('点远处沙发从格间起步转弯，到达后等待第二次点按搜索', t => {
  const { app } = game(t)
  const run = app.run
  run.pos = [4, 6.47]
  const sofa = map.sites.find(s => s.id === 'L1')!
  app.pointToSite('L1')
  assert.equal(app.focus, 'L1')
  assert.equal(app.target, undefined)
  for (let i = 0; i < hz * 3; i++) {
    const [x, y] = run.pos
    app.step()
    const moved = Math.abs(run.pos[0] - x) + Math.abs(run.pos[1] - y)
    assert.ok(moved <= walkSpeed(run) / hz + 1e-8)
    if (moved) assert.equal(run.gait, 'walk')
    assert.equal(run.action, undefined)
  }
  assert.equal(run.gait, 'idle')
  assert.equal(app.focus, 'L1')
  assert.ok(distance(run.pos, sofa.at) <= rules.interactRange)
  assert.ok(distance(run.pos, sofa.at) > 1)
  app.pointToSite('L1')
  app.step()
  assert.equal(app.site, 'L1')
  assert.equal(app.panel, 'bag')
})

test('大堂前台可直接搜索，点两侧陈设只走近对应搜点，确认后再搜索', t => {
  const { app } = game(t)
  for (const id of ['LG2', 'LG3', 'LG4']) {
    app.release()
    app.panel = 'run'
    app.profile = trial('hotelLobby')
    const start = [...app.run.pos]
    app.pointToSite(id)
    if (id !== 'LG3') {
      for (let i = 0; i < hz * 3; i++) app.step()
      assert.equal(app.panel, 'run')
      assert.equal(app.run.gait, 'idle')
      assert.equal(app.run.action, undefined)
      assert.equal(app.target?.id, id)
      assert.equal(Math.sign(app.run.pos[0] - start[0]), id === 'LG2' ? -1 : 1)
      app.pointToSite(id)
    }
    app.step()
    if (id === 'LG3') assert.deepEqual(app.run.pos, start)
    assert.equal(app.panel, 'bag')
    assert.equal(app.site, id)
  }
})

test('地图、背包、暂停、方向键、摇杆和指令取消靠近，恢复后保持原地', t => {
  const { app, store } = game(t)
  const cancel = [
    () => { app.mapOpen = true; app.mapOpen = false },
    () => { app.toggleBag(); app.closeBag() },
    () => { app.pause(); app.resume() },
    () => { app.keys.add('KeyA'); app.step(); app.keys.clear() },
    () => { app.stick = { id: 3, x: 0, y: 0, dx: 0, dy: 0 }; app.step(); app.stick = undefined },
    () => { app.commands.push({ type: 'cancel' }); app.step() },
  ]
  for (const stop of cancel) {
    app.pointToSite('L1')
    app.step()
    assert.equal(app.focus, 'L1')
    stop()
    const pos = [...app.run.pos]
    app.step()
    assert.deepEqual(app.run.pos, pos)
    assert.equal(app.focus, undefined)
  }
  app.pointToSite('L1')
  app.save()
  const resumed = new Session(store)
  resumed.resume()
  resumed.step()
  assert.deepEqual(resumed.run.pos, app.run.pos)
  assert.equal(resumed.focus, undefined)
})

test('失去视野、受追逐或路径未探索时会停止，缺少容器时忽略点按', t => {
  const { app } = game(t)
  const run = app.run
  app.pointToSite('L1')
  run.pos = [32, 6]
  app.step()
  assert.deepEqual(run.pos, [32, 6])
  assert.equal(app.focus, undefined)
  run.pos = [4, 6]
  app.pointToSite('L1')
  run.owner.mode = 'chase'
  app.step()
  assert.deepEqual(run.pos, [4, 6])
  assert.equal(app.focus, undefined)
  run.owner.mode = 'patrol'
  run.explored.fill(0)
  app.pointToSite('L1')
  assert.equal(app.focus, undefined)
  run.pos = [9, 9]
  delete run.containers.L1
  app.pointToSite('L1')
  assert.equal(app.commands.length, 0)
})
