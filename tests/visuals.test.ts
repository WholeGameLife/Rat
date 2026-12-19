import assert from 'node:assert/strict'
import test from 'node:test'
import { itemIds } from '../src/core/config'
import { levels } from '../src/core/level'
import { depart, fresh } from '../src/core/profile'
import { coverMetrics, isLockerSite, isLuggageSite, isRiceBarrelSite, siteMetrics } from '../src/view/box3d'
import {
  drawBasket,
  drawCabinet,
  drawCornerScatter,
  drawKeepsakeBox,
  drawRiceBarrel,
  drawTable,
  drawUpholstery,
} from '../src/view/furnishings'
import { drawMouse, mousePose } from '../src/view/mouse'
import { itemIcon, type Ctx } from '../src/view/paint'
import { defaultPitch, maxPitch, minPitch, projectBox, RoomView } from '../src/view/perspective'
import { receptionPrint, receptionSide } from '../src/view/prints'
import { drawProp, luggage, serviceDesk } from '../src/view/scenery'

function mockCtx() {
  const calls: string[] = []
  const noop = () => {}
  const gradient = { addColorStop: noop }
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    globalAlpha: 1,
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    translate: noop,
    scale: (x: number, y: number) => calls.push(`scale:${x},${y}`),
    rotate: noop,
    transform: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: (centerX: number, centerY: number, radiusX: number, radiusY: number) => {
      assert.ok(Number.isFinite(centerX + centerY + radiusX + radiusY) && radiusX >= 0 && radiusY >= 0)
    },
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    rect: noop,
    clip: noop,
    fill: () => calls.push('fill'),
    stroke: () => calls.push('stroke'),
    fillText: noop,
    strokeText: noop,
    setLineDash: noop,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
  }
  return { ctx: ctx as unknown as Ctx, calls }
}

test('鼠鼠四向朝向判定：前后左右分别对应正面、背面与左右侧面', () => {
  assert.deepEqual(mousePose([1, 0]), { pose: 'side', flip: 1 })
  assert.deepEqual(mousePose([-1, 0]), { pose: 'side', flip: -1 })
  assert.deepEqual(mousePose([0, 1]), { pose: 'front', flip: 1 })
  assert.deepEqual(mousePose([0, -1]), { pose: 'back', flip: 1 })
  assert.deepEqual(mousePose([0.2, 0.9]), { pose: 'front', flip: 1 })
  assert.deepEqual(mousePose([-0.2, -0.9]), { pose: 'back', flip: 1 })
})

test('鼠鼠四向绘制在各步态下平衡栈帧且无异常', () => {
  const directions: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const gaits = ['idle', 'sneak', 'walk', 'sprint'] as const
  for (const facing of directions) {
    for (const gait of gaits) {
      const { ctx, calls } = mockCtx()
      drawMouse(ctx, 0.7, gait, gait === 'idle', facing)
      const saves = calls.filter(entry => entry === 'save').length
      const restores = calls.filter(entry => entry === 'restore').length
      assert.equal(saves, restores, `save/restore mismatch for facing=${facing} gait=${gait}`)
      assert.ok(calls.includes('fill') && calls.includes('stroke'))
    }
  }
})

test('全部 18 种收集品与三张地图所有 3D 摆放物均可正常绘制且栈帧平衡', () => {
  for (const kind of itemIds) {
    const { ctx, calls } = mockCtx()
    itemIcon(ctx, kind, 0, 0, 1.2)
    assert.equal(
      calls.filter(entry => entry === 'save').length,
      calls.filter(entry => entry === 'restore').length,
      `save/restore mismatch for item ${kind}`
    )
    assert.ok(calls.includes('fill') && calls.includes('stroke'), `item ${kind} should draw fill & stroke`)
  }
  for (const mapId of ['home01', 'hotel', 'metro'] as const) {
    const profile = fresh()
    profile.mapId = mapId
    const run = depart(profile, 37)
    const map = levels[mapId]
    const views = (col: number, row: number) => [
      ...[-6, 0, 6].map(offset => new RoomView(run, 960, 540, 0, [col + offset, row + 4])),
      ...Array.from({ length: 8 }, (_, index) => new RoomView(run, 960, 540, 0, [col, row], index * Math.PI / 4,
        [minPitch, defaultPitch, maxPitch][index % 3])),
    ]
    for (const { style, rect } of map.cover) {
      const { rise, headroom } = coverMetrics(style)
      const cx = (rect[0] + rect[2]) / 2
      const cy = (rect[1] + rect[3]) / 2
      for (const view of views(cx, cy)) {
        const box = projectBox(view, rect, rise, headroom)
        const { ctx, calls } = mockCtx()
        drawProp(ctx, style, box)
        assert.equal(
          calls.filter(entry => entry === 'save').length,
          calls.filter(entry => entry === 'restore').length,
          `save/restore mismatch for cover ${mapId}:${style}`
        )
        assert.ok(calls.includes('fill'), `cover ${mapId}:${style} should draw fill`)
      }
    }
    // Test all searchable sites in both closed and opened states.
    for (const site of map.sites) {
      if (!site.solid) {
        for (const open of [false, true]) {
          const { ctx, calls } = mockCtx()
          drawCornerScatter(ctx, 66, 32, open)
          assert.equal(
            calls.filter(entry => entry === 'save').length,
            calls.filter(entry => entry === 'restore').length
          )
          assert.ok(calls.includes('fill'))
        }
        continue
      }
      const { rise, headroom } = siteMetrics(site, map)
      const cx = (site.solid[0] + site.solid[2]) / 2
      const cy = (site.solid[1] + site.solid[3]) / 2
      for (const open of [false, true]) {
        for (const view of views(cx, cy)) {
          const box = projectBox(view, site.solid, rise, headroom)
          const { ctx, calls } = mockCtx()
          const locker = isLockerSite(site)
          if (site.id === 'LG3') receptionPrint(ctx, box, open)
          else if (site.id === 'LG2' || site.id === 'LG4') receptionSide(ctx, box, site.id === 'LG4', open)
          else if (isLuggageSite(site)) luggage(ctx, box, site.id === 'BG2', open)
          else if (locker || (map.id === 'metro' && (site.pool === 'cabinet' || site.id === 'W1'))) {
            serviceDesk(ctx, box, site, open, locker)
          } else if (isRiceBarrelSite(site)) {
            drawRiceBarrel(ctx, box, open)
          } else if (site.pool === 'soft') drawUpholstery(ctx, box, site, open)
          else if (site.pool === 'tray') drawTable(ctx, box, site)
          else if (site.pool === 'basket' || site.pool === 'grain') drawBasket(ctx, box, site.pool === 'grain', open)
          else if (site.pool === 'keepsake' || site.pool === 'treat') drawKeepsakeBox(ctx, box, site.pool === 'treat', open)
          else drawCabinet(ctx, box, site, open)
          assert.equal(
            calls.filter(entry => entry === 'save').length,
            calls.filter(entry => entry === 'restore').length,
            `save/restore mismatch for site ${mapId}:${site.id}`
          )
          assert.ok(calls.includes('fill'), `site ${mapId}:${site.id} should draw fill`)
        }
      }
    }
  }
})
