import assert from 'node:assert/strict'
import test from 'node:test'
import { levels } from '../src/core/level'
import { depart, fresh } from '../src/core/profile'
import { RoomCamera, RoomView } from '../src/view/perspective'

const maps = ['home01', 'hotel', 'metro'] as const
const sizes = [[960, 540], [1280, 540]] as const

function runAt(mapId: (typeof maps)[number], pos: [number, number]) {
  const profile = fresh()
  profile.mapId = mapId
  const run = depart(profile, 37)
  run.pos = pos
  return run
}

for (const [width, height] of sizes) {
  test(`RoomView ${width}x${height}：三图边缘脚点和投影稳定`, () => {
    for (const mapId of maps) {
      const level = levels[mapId]
      const y = level.spawn[1]
      for (const x of [1, level.bounds[2] - 1]) {
        const run = runAt(mapId, [x, y])
        const view = new RoomView(run, width, height, 0)
        const [px, py] = view.project(...run.pos)
        assert.ok(Math.abs(px - view.footX) < 1e-7 && Math.abs(py - view.footY) < 1e-7)
        assert.ok(x === 1 ? px < width / 2 : px > width / 2)
        assert.ok(px > 0 && px < width && py > Math.max(0, view.horizon) && py < height)
        assert.ok(Math.abs(view.groundY(view.horizon) - view.far) < 1e-7)
        for (const row of [view.top, y - 0.5, y + 0.5, view.near]) {
          assert.ok(view.groundX(0, row) >= view.left && view.groundX(width, row) <= view.right)
          const [sx, sy] = view.project(x, row)
          assert.ok(Math.abs(view.groundX(sx, row) - x) < 1e-7)
          assert.ok(Math.abs(view.groundY(sy) - row) < 1e-7)
        }
        assert.ok(view.scaleAt(view.top) < view.scaleAt(view.focusY) && view.scaleAt(view.focusY) < view.scaleAt(view.near))
      }
    }
  })
}

test('平面针孔 2.5D 投影保持地面直线笔直且近大远小', () => {
  const run = runAt('hotel', [76, 53])
  const view = new RoomView(run, 960, 540, 0, [76, 53])
  // Any straight line on the ground (vertical x=82 or diagonal x=70+0.6*(y-45))
  // must stay collinear in screen space (no rolling-log curvature or kink at dy=0).
  const lines = [
    (y: number): [number, number] => [82, y],
    (y: number): [number, number] => [70 + 0.6 * (y - 45), y],
  ]
  for (const line of lines) {
    const p0 = view.project(...line(44))
    const p1 = view.project(...line(53))
    const p2 = view.project(...line(58))
    const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])
    assert.ok(Math.abs(cross) < 1e-6, `expected collinear projection, got cross=${cross}`)
  }
  assert.ok(view.scaleAt(44) < 1 && view.scaleAt(53) === 1 && view.scaleAt(58) > 1)
})

test('角色移动时镜头立即平滑跟随，停步后回正，无生硬切屏', () => {
  const run = runAt('hotel', [76, 53])
  const camera = new RoomCamera()
  let time = 0
  const start = camera.focus(run, 960, 540, 0, time)
  assert.deepEqual(start, [76, 53])

  let prevX = start[0]
  for (let i = 1; i <= 15; i++) {
    run.pos = [76 + i * 0.1, 53]
    time += 1 / 30
    const [fx, fy] = camera.focus(run, 960, 540, 0, time)
    assert.ok(fx > prevX && fx < run.pos[0], `camera should smoothly follow without deadzone or overshoot`)
    assert.equal(fy, 53)
    prevX = fx
  }

  // After stopping, camera smoothly converges to the player's position.
  for (let i = 0; i < 30; i++) {
    time += 1 / 30
    camera.focus(run, 960, 540, 0, time)
  }
  const [endX] = camera.focus(run, 960, 540, 0, time)
  assert.ok(Math.abs(endX - run.pos[0]) < 0.01)
})

test('靠近地图外边界时镜头贴边停稳，穿过 H1 门槛连续无跳变', () => {
  const edgeRun = runAt('home01', [4, 6])
  const camera = new RoomCamera()
  const edgeFocus = camera.focus(edgeRun, 960, 540, 0, 0)
  edgeRun.pos = [2, 2]
  const afterEdge = camera.focus(edgeRun, 960, 540, 0, 0.5)
  assert.deepEqual(afterEdge, edgeFocus)
  const edgeView = new RoomView(edgeRun, 960, 540, 0, afterEdge)
  assert.ok(edgeView.horizon > 0 && edgeView.footY > edgeView.horizon && edgeView.footX > 0)

  const gateRun = runAt('hotel', [62, 73])
  const gateCam = new RoomCamera()
  let t = 0
  const ys: number[] = []
  for (let i = 0; i <= 20; i++) {
    gateRun.pos = [62, 73 - i * 0.1]
    t += 1 / 30
    const focus = gateCam.focus(gateRun, 1280, 540, 0, t)
    const view = new RoomView(gateRun, 1280, 540, 0, focus)
    ys.push(view.project(62, 72)[1])
  }
  for (let i = 1; i < ys.length; i++) {
    assert.ok(ys[i] >= ys[i - 1] && ys[i] - ys[i - 1] < 6)
  }
})
