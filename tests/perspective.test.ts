import assert from 'node:assert/strict'
import test from 'node:test'
import { levels } from '../src/core/level'
import { depart, fresh } from '../src/core/profile'
import {
  coverMetrics,
  ELLIPSE_RATIO,
  MOUSE_HEIGHT_PX,
  siteMetrics,
  WALL_HEIGHT_PX,
} from '../src/view/box3d'
import { cameraZoom, defaultPitch, maxPitch, minPitch, projectBox, pt3, RoomCamera, RoomView, roundSection, rowStep, tile } from '../src/view/perspective'
import { pickSite } from '../src/view/world'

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

test('平面针孔 3D 投影保持地面直线笔直且近大远小', () => {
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
  assert.ok(view.scaleAt(44) < cameraZoom && view.scaleAt(53) === cameraZoom && view.scaleAt(58) > cameraZoom)
})

test('三图四角在整周旋转与俯仰极限下脚点留在安全区，地面坐标可逆', () => {
  for (const mapId of maps) {
    const [, , east, south] = levels[mapId].bounds
    for (const col of [1, east - 1]) {
      for (const row of [1, south - 1]) {
        const run = runAt(mapId, [col, row])
        for (const pitch of [minPitch, defaultPitch, maxPitch]) {
          for (let index = 0; index < 16; index++) {
            const view = new RoomView(run, 960, 540, 25, undefined, index * Math.PI / 8, pitch)
            assert.ok(view.footX > 170 && view.footX < 790 && view.footY > 140 && view.footY < 435)
            for (const [across, along] of [[0, 0], [-3, 5.5], [4.2, 1], [3, -6]]) {
              const projected = view.project(col + across, row + along)
              const [groundX, groundY] = view.screenToGround(...projected)
              assert.ok(Math.abs(groundX - col - across) < 1e-7)
              assert.ok(Math.abs(groundY - row - along) < 1e-7)
            }
          }
        }
      }
    }
  }
})

test('转到侧面、背面和斜角时米桶半径不变，墙比冰箱高，盒体顶面可点选', () => {
  const run = runAt('home01', [51, 44])
  const site = levels.home01.sites.find(entry => entry.id === 'K1')!
  for (const pitch of [minPitch, defaultPitch, maxPitch]) {
    for (let index = 0; index < 16; index++) {
      const view = new RoomView(run, 960, 540, 0, run.pos, index * Math.PI / 8, pitch)
      const model = projectBox(view, site.solid!, 96, 26)
      const [west, north, east, south] = model.bounds
      const centerX = west + 0.34 * (east - west)
      const centerY = north + 0.54 * (south - north)
      const section = roundSection(model, 0.34, 0.54)
      for (const [localX, localY] of section.arc(74, 0, true)) {
        const [col, row] = view.screenToGround(model.x + localX, model.y + localY)
        assert.ok(Math.abs(Math.hypot(col - centerX, row - centerY) * tile - 74) < 1e-6)
      }
      const heights = [MOUSE_HEIGHT_PX, 96, 160, WALL_HEIGHT_PX].map(rise => view.project3D(centerX, centerY, rise)[1])
      assert.ok(heights.every((value, position) => !position || value < heights[position - 1]))
      const hit = { ...model, id: site.id, faces: [[model.tbl, model.tbr, model.tfr, model.tfl]] }
      assert.equal(pickSite([hit], ...view.project3D(centerX, centerY, 96)), 'K1')
      assert.equal(pickSite([hit], model.x + 1, model.y + 1), undefined)
    }
  }
})

test('镜头拖动区分点按、多指和取消，越过整圈不误触搜索，可回正', () => {
  const camera = new RoomCamera()
  camera.beginDrag(1, 0, 0, 'K1')
  camera.dragTo(2, 100, 100)
  assert.equal(camera.yaw, 0)
  assert.equal(camera.endDrag(1, 3, 1, false), 'K1')
  camera.beginDrag(3, 0, 0, 'K1')
  assert.equal(camera.endDrag(3, 0, 0, true), undefined)
  camera.beginDrag(4, 0, 0, 'K1')
  camera.dragTo(4, 200, 400)
  assert.ok(Math.abs(camera.yaw - Math.PI / 2) < 1e-8)
  assert.equal(camera.pitch, maxPitch)
  assert.equal(camera.endDrag(4, 800, -400, false), undefined)
  assert.ok(Math.abs(camera.yaw) < 1e-8)
  assert.equal(camera.pitch, minPitch)
  camera.orbit(1, 0)
  camera.reset()
  assert.deepEqual([camera.yaw, camera.pitch], [0, defaultPitch])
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

test('projectBox 3D 透视盒体在左中右视角下侧面、近大远小和顶底高度均正确', () => {
  const run = runAt('home01', [30, 20])
  const rect = [28, 14, 34, 17] as const
  const leftView = new RoomView(run, 960, 540, 0, [42, 20])
  const centerView = new RoomView(run, 960, 540, 0, [31, 20])
  const rightView = new RoomView(run, 960, 540, 0, [20, 20])

  const leftBox = projectBox(leftView, rect, 60, 20)
  const centerBox = projectBox(centerView, rect, 60, 20)
  const rightBox = projectBox(rightView, rect, 60, 20)

  assert.equal(leftBox.cheek, 1, '物体在画面左侧时应露出右侧面')
  assert.equal(centerBox.cheek, 0, '物体跨中线时不应露出侧面')
  assert.equal(rightBox.cheek, -1, '物体在画面右侧时应露出左侧面')
  for (const box of [leftBox, centerBox, rightBox]) {
    assert.ok(box.sBack < box.sFront && box.elevBack < box.elevFront)
    assert.ok(box.tbl[1] < box.bl[1] && box.tfl[1] < box.fl[1])
    assert.ok(box.br[0] - box.bl[0] < box.fr[0] - box.fl[0], '底面应近宽远窄')
    assert.ok(box.tbr[0] - box.tbl[0] < box.tfr[0] - box.tfl[0], '顶面应近宽远窄')
    const midTop = pt3(box, 0.5, 0.5, 1)
    const midBot = pt3(box, 0.5, 0.5, 0)
    assert.ok(midTop[1] < midBot[1] && midTop[0] >= 0 && midTop[0] <= box.w)
  }
})

test('双基准尺度常量与三张地图所有摆放物物理高度层级严格合理', () => {
  const home = levels.home01
  const hotel = levels.hotel
  const metro = levels.metro
  const hSite = (map: typeof home, id: string) => siteMetrics(map.sites.find(s => s.id === id)!, map).rise

  assert.equal(MOUSE_HEIGHT_PX, 60, '基准 A：鼠鼠直立身高应为 60px')
  assert.equal(WALL_HEIGHT_PX, 188, '基准 B：室内切面隔断墙统一高度应为 188px（高于所有室内家具）')
  assert.ok(Math.abs(ELLIPSE_RATIO - rowStep / tile) < 1e-7, '圆形投影短长轴比应严格等于地面俯视压缩比')

  assert.ok(hSite(home, 'Z1') < hSite(home, 'D4'), '矮几铁盒应低于编织篮')
  assert.ok(hSite(home, 'D4') > MOUSE_HEIGHT_PX, '编织篮应略高于鼠鼠')
  assert.ok(hSite(home, 'D4') < hSite(home, 'L4'), '编织篮应低于茶几')
  assert.ok(hSite(home, 'L4') < hSite(home, 'D2'), '茶几应低于立式谷物袋')
  assert.ok(hSite(home, 'D2') < hSite(home, 'D1'), '谷物袋应低于餐桌')
  assert.ok(hSite(home, 'D1') < hSite(home, 'K1'), '餐桌应略低于家用大米桶')
  assert.ok(hSite(home, 'K1') > MOUSE_HEIGHT_PX * 1.5, '第一张图米桶高度应显著高于鼠鼠（>=1.5倍鼠高）')
  assert.ok(coverMetrics('books').rise < hSite(home, 'K2'), '高书架应低于双开门大冰箱')
  assert.ok(hSite(home, 'K2') < WALL_HEIGHT_PX, '室内切面墙应高于双开门大冰箱，避免像矮栅栏')
  assert.ok(hSite(hotel, 'GS4') < hSite(hotel, 'GS5') && hSite(hotel, 'GS5') < hSite(hotel, 'BN1'))
  assert.ok(hSite(hotel, 'BN1') < hSite(hotel, 'PR4'), '婚宴长桌应低于奶油冰柜')
  assert.ok(hSite(hotel, 'LD4') > hSite(hotel, 'BN1') && hSite(hotel, 'LD4') < hSite(hotel, 'PR4'))
  assert.ok(hSite(metro, 'F3') < hSite(metro, 'H1') && hSite(metro, 'H1') < hSite(metro, 'W1'))
  assert.ok(hSite(metro, 'W1') < hSite(metro, 'H5') && hSite(metro, 'H5') < hSite(home, 'K2'))
  assert.ok(coverMetrics('carton').rise < coverMetrics('dishes').rise && coverMetrics('dishes').rise < coverMetrics('books').rise)
})
