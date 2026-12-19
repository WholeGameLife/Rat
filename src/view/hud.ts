import type { Session } from '../app'
import { hz, items, owner, poolOf, rules, slots, unit, type Exit, type Point } from '../core/config'
import { center, distance, mouseTerrain, passagesFor, path, roomAt } from '../core/grid'
import { gateCell, levelOf, swipeSec } from '../core/level'
import { missionPickup } from '../core/missions'
import { watchers, type Run } from '../core/model'
import { alertness } from '../core/owner'
import { canSee, known } from '../core/perception'
import { cellCount, usedCells } from '../core/pocket'
import { footstepSignal } from '../core/sensors'
import { blockedExit, nearPassage, remaining, travelTime } from '../core/sim'
import type { Screen } from '../platform/host'
import {
  box,
  dark,
  gold,
  gradient,
  hatch,
  ink,
  inkBox,
  itemIcon,
  local,
  magnifierIcon,
  oval,
  pack,
  palette,
  paper,
  paw,
  shape,
  stroke,
  tau,
  text,
} from './paint'
import { UI } from './widgets'
import { drawFog } from './fog'
import { guardProgress, missionCard, missionMarkers } from './missions'
import { clock, mapButton, soundDial, vitals } from './status'
import { teeth } from './scenery'
import { drawScent, soundWave } from './signals'
import { drawMapDoors, roomLabel } from './wayfinding'
import { clamp, RoomView, tile } from './perspective'
import { portrait } from './mouse'

const glass = '#34211ef2'
const mint = palette.tealLight
const red = palette.terracottaDark

function returnHint(run: Run, exit: Exit) {
  if (!known(run, exit.at)) return '未发现'
  const seconds = travelTime(run, exit)
  return Number.isFinite(seconds) ? `约${seconds}秒` : '探路中'
}

function status(ui: UI, app: Session, screen: Screen) {
  const { c } = ui
  const { run } = app
  const { width, edge, menuBottom } = screen
  const x = edge + 16
  const sec = remaining(run)
  const map = levelOf(run)
  const room = roomAt(run.pos, map)
  const bag = () => app.toggleBag()
  ui.topBar(0, 0, width, 52)
  portrait(c, x + 20, 26, 40)
  vitals(c, run, x + 45, 17, true)
  ui.zone(x, 1, 224, 51, bag)
  inkBox(c, edge - 4, 63, 209, 29, 4, paper, ink, 2.4)
  text(c, room ? map.name + '  ·  ' + room.name : map.name, edge + 103, 78, 16, ink, 'center', '', 0, 182)
  mapButton(ui, app, width / 2, 26)
  const compassX = edge + 236
  local(c, compassX, 78)
  oval(c, 0, 1, 21, 21, glass, ink, 2)
  oval(c, 0, 0, 18, 18, '', gold, 1.2)
  c.rotate(-app.camera.yaw)
  shape(c, [[-5, 1], [0, -14], [5, 1]], palette.terracottaLight, ink, 1.2)
  shape(c, [[-5, 1], [0, 13], [5, 1]], paper, ink, 1.2)
  oval(c, 0, 0, 2.5, 2.5, gold, ink, 1)
  c.restore()
  text(c, '北', compassX - 14 * Math.sin(app.camera.yaw), 78 - 14 * Math.cos(app.camera.yaw), 10, paper, 'center', ink, 2)
  ui.zone(compassX - 22, 55, 45, 46, () => app.camera.reset())

  // Keep the pocket and pause controls clear of WeChat's native menu capsule.
  const pauseX = width - edge - 38
  const pauseY = Math.max(menuBottom + 22, 26)
  const slotsRight = pauseX - (menuBottom ? 157 : 81)
  const visible = clamp(Math.floor((slotsRight - width / 2 - 98) / 38), 0, 4)
  for (let i = 0; i < visible; i++) {
    const cx = slotsRight - (visible - i - 0.5) * 38
    const item = run.pocket[i]
    inkBox(c, cx - 15, 11, 30, 30, 4, item ? paper : palette.terracottaDark, ink, 2.2)
    if (item) itemIcon(c, item.kind, cx, 26, 0.61)
    else hatch(c, cx - 13, 32, 26, 7, 4)
  }
  ui.zone(slotsRight - 38 * visible, 3, 38 * visible, 46, bag)
  ui.button(pauseX - 61, pauseY - 17, 34, 33, '', bag, 'teal')
  pack(c, pauseX - 44, pauseY, 0.64)
  ui.button(pauseX - 17, pauseY - 17, 34, 33, '', () => app.pause(), 'teal')
  for (const d of [-5, 5]) box(c, pauseX + d - 2.5, pauseY - 9, 5, 18, 1, ink)
  ui.zone(pauseX - 22, pauseY - 23, 47, 48, () => app.pause())
  if (sec <= 60) {
    const times = map.exits.map(e => `${e.id} ${returnHint(run, e)}`)
    box(c, width / 2 - 175, 74, 350, 31, 14, glass)
    text(c, `${times.join('    ')}  ·  未计躲避`, width / 2, 90, 16, gold, 'center', '', 0, 328)
  }
}

function cue(ui: UI, app: Session, screen: Screen, activeView?: RoomView) {
  const { c } = ui
  const { run } = app
  const { width, height, edge } = screen
  const signal = footstepSignal(run)
  const compact = signal && signal.steps < 3 && canSee(run, signal.pos)
  const view = activeView ?? new RoomView(run, width, height, edge, undefined, app.camera.yaw, app.camera.pitch)
  if (signal && compact) soundDial(c, { ...signal, angle: signal.angle - view.yaw }, width / 2 - 128, 29)
  const { footX: x, footY: y } = view
  const exposure = Math.max(...watchers(run).map(o => o.exposure)) / (unit * owner.exposureMax)
  guardProgress(c, run.mission, width / 2, height - 55)
  if (exposure) {
    const eyeY = Math.max(70, y - 116)
    oval(c, x, eyeY, 19, 4 + exposure * 10, paper, ink, 2.5)
    oval(c, x, eyeY, 4 + exposure * 5, 2 + exposure * 8, '#ba3935')
    oval(c, x, eyeY, 3, 2 + exposure * 3, ink)
  }
  if (signal && !compact) {
    const scale = clamp((signal.steps * tile - 60) / 128, 0.65, 1)
    const [sx, sy] = view.project(signal.pos[0], signal.pos[1])
    soundWave(c, x, y - 44, Math.atan2(sy - y, sx - x), signal.strength, signal.beat, scale)
  }
  const action = run.action
  if (action && action.type !== 'search') {
    const label = {
      gnaw: '咔嚓咔嚓', burrow: '钻进去', timer: '拧钟', extract: '钻洞中', unlock: '刷卡中',
    }[action.type]
    const px = clamp(x, edge + 83, width - edge - 83)
    const below = signal ? Math.sin(signal.angle - view.yaw) < 0 : action.type === 'gnaw' ? view.rotateVector(...run.facing)[1] <= 0 : y <= 202
    const py = below || y < 228 ? y + 18 : y - 164
    box(c, px - 77, py, 154, 46, 14, glass)
    text(c, `${label}  ${((action.duration - action.elapsed) / hz).toFixed(1)}秒`, px, py + 15, 16, paper)
    box(c, px - 64, py + 29, 128, 8, 4, '#1c1320')
    box(c, px - 64, py + 29, (128 * action.elapsed) / action.duration, 8, 4, gold)
  }
}

function tunnelControls(ui: UI, app: Session, right: number, bottom: number) {
  const { c } = ui
  const near = nearPassage(app.run)
  if (!near) return
  const { p, canHide, inside, open } = near
  const x = right - 153
  const y = bottom - 283
  if (open) {
    const direction = app.camera.yaw
    const angle = Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]) - direction
    const axis = (Math.round(angle / (Math.PI / 4)) + 8) % 4
    box(c, x, y, 140, 62, 18, glass, mint, 2)
    text(c, inside ? '已藏好' : '鼠道已通', x + 70, y + 19, 18, mint)
    text(c, ['左右穿行', '左上 ↔ 右下', '上下穿行', '左下 ↔ 右上'][axis], x + 70, y + 43, 15, paper)
  } else {
    const { anger, hearing } = alertness(app.run)
    const added = Math.min(owner.anger.perBreach, owner.anger.max - anger)
    ui.button(x, y, 140, 65, '', () => app.tunnel('gnaw'), 'gold')
    teeth(c, x + 20, y + 20, 0.8)
    text(c, `${__WEB__ ? 'R ' : ''}咬${p.name}`, x + 83, y + 21, 17, ink, 'center', '', 0, 99)
    text(c, `${p.seconds}秒  ·  怒气+${added}`, x + 70, y + 46, 14, ink)
    box(c, x + 6, y - 29, 128, 26, 12, glass)
    text(c, `${inside ? '已藏好 · ' : ''}声距 ${p.noise + hearing} 步`, x + 70, y - 16, 14, paper)
  }
  if (canHide) {
    const label = `${__WEB__ ? 'Q ' : ''}钻进${p.name}`
    ui.button(x, y - (open ? 62 : 93), 140, 50, label, () => app.tunnel('burrow'), 'green', 18)
  }
}

function controls(ui: UI, app: Session, screen: Screen) {
  const { c } = ui
  const { run } = app
  const { width, height, edge } = screen
  const stick = app.stick
  const x = stick?.x ?? edge + 96
  const y = stick?.y ?? height - 93
  ui.zone(x - 65, y - 65, 130, 130, (id, px, py) => {
    if (!app.stick) app.stick = { id, x: px, y: py, dx: 0, dy: 0 }
  })
  oval(c, x, y + 3, 63, 63, '#251c17ad')
  oval(c, x, y, 62, 62, '#ead5b8bd', ink, 2.8)
  oval(c, x, y, 58, 58, '', palette.inkSoft, 1.2)
  c.setLineDash?.([2, 4])
  oval(c, x, y, 40, 40, '', palette.inkSoft, 1.3)
  c.setLineDash?.([])
  for (let i = 0; i < 4; i++) {
    local(c, x, y, 1, (i * tau) / 4)
    shape(c, [[44, -6], [53, 0], [44, 6], [46, 0]], ink)
    c.restore()
  }
  const dx = stick?.dx ?? 0
  const dy = stick?.dy ?? 0
  const sx = x + dx * 54
  const sy = y + dy * 54
  oval(c, sx, sy + 2, 27, 27, ink)
  oval(c, sx, sy, 26, 26, palette.teal, ink, 2.5)
  paw(c, sx, sy, 1.28, ink)
  const cameraStick = app.cameraStick
  // Keep the camera control above the lower-right action stack so the
  // tunnel, search, bag and sprint buttons remain independently tappable.
  const cameraX = cameraStick?.x ?? width - edge - 240
  const cameraY = cameraStick?.y ?? Math.max(145, height * 0.24)
  ui.zone(cameraX - 65, cameraY - 65, 130, 130, (id, px, py) => {
    if (!app.cameraStick) app.cameraStick = { id, x: px, y: py, dx: 0, dy: 0 }
  })
  text(c, '转镜', cameraX, cameraY - 76, 15, paper, 'center', ink, 2)
  oval(c, cameraX, cameraY + 3, 63, 63, '#251c17ad')
  oval(c, cameraX, cameraY, 62, 62, '#d6c4d5bd', ink, 2.8)
  oval(c, cameraX, cameraY, 58, 58, '', palette.burgundy, 1.2)
  c.setLineDash?.([2, 4])
  oval(c, cameraX, cameraY, 40, 40, '', palette.burgundy, 1.3)
  c.setLineDash?.([])
  for (let i = 0; i < 4; i++) {
    local(c, cameraX, cameraY, 1, (i * tau) / 4)
    shape(c, [[44, -6], [53, 0], [44, 6], [46, 0]], ink)
    c.restore()
  }
  const cameraDx = cameraStick?.dx ?? 0
  const cameraDy = cameraStick?.dy ?? 0
  const cameraSx = cameraX + cameraDx * 54
  const cameraSy = cameraY + cameraDy * 54
  oval(c, cameraSx, cameraSy + 2, 27, 27, ink)
  oval(c, cameraSx, cameraSy, 26, 26, palette.terracottaLight, ink, 2.5)
  text(c, '⟳', cameraSx, cameraSy + 1, 22, paper, 'center', '', 0)
  const right = width - edge
  const bx = right - 84
  const by = height - 164
  const heavy = slots(run.pocket) >= rules.heavyFromSlots
  inkBox(c, bx - 53, by - 18, 106, 37, 5, paper, ink, 2.6)
  pack(c, bx - 31, by, 0.62)
  text(c, usedCells(run.pocket) + ' / ' + cellCount(run.bag), bx + 15, by + 1, 17, heavy ? red : ink)
  if (heavy) {
    inkBox(c, bx - 40, by - 42, 80, 23, 3, red, ink, 2)
    text(c, '负重减速', bx, by - 30, 14, paper)
  }
  ui.zone(bx - 65, by - 26, 134, 52, () => app.toggleBag())
  const cy = height - 78
  oval(c, bx, cy + 4, 51, 51, palette.terracottaDark, ink, 3)
  const fill = app.sprint ? palette.burgundy : gradient(c, cy - 50, cy + 50, palette.terracottaLight, palette.terracotta)
  oval(c, bx, cy, 51, 51, fill, ink, 3)
  oval(c, bx, cy, 46, 46, '', ink, 1.4)
  paw(c, bx, cy - 15, 1.24, paper)
  text(c, '冲刺', bx, cy + 17, 20, paper)
  ui.zone(bx - 55, cy - 54, 110, 110, id => {
    app.sprint = true
    app.sprintTouch = id
  })
  if (run.action) {
    if (run.action.type === 'search' || run.action.type === 'gnaw' || run.action.type === 'unlock') {
      ui.button(right - 310, cy - 28, 154, 52, '停手', () => app.commands.push({ type: 'cancel' }), 'plain')
    }
    return
  }
  tunnelControls(ui, app, right, height)
  const target = app.target
  if (!target) return
  const map = levelOf(run)
  const left = right - 315
  const press = (id: number) => {
    if (target.type === 'extract') app.exitTouch = id
    app.interact()
  }
  if (target.type === 'search') {
    const s = map.sites.find(s => s.id === target.id)!
    const boxState = run.containers[s.id]
    if (boxState.opened) {
      ui.button(left, cy - 24, 161, 52, '查看物品', press, 'plain')
    } else {
      const noise = poolOf(s).noise + alertness(run).hearing
      ui.button(left, cy - 28, 161, 58, '', press, 'teal')
      magnifierIcon(c, left + 31, cy, 1.06)
      text(c, boxState.search?.done ? '继续搜索' : '搜索', left + 97, cy - 9, 21, ink)
      text(c, `声距 ${noise} 步`, left + 97, cy + 13, 15, ink)
    }
  } else if (target.type === 'unlock') {
    const gate = map.gates.find(g => g.id === target.id)!
    const owned = run.cards.includes(gate.id)
    ui.button(left, cy - 30, 161, 66, '', press, owned ? 'green' : 'plain')
    text(c, owned ? `刷卡 · ${swipeSec} 秒` : '需回窝购卡', left + 80, cy - 8, 20, ink)
    text(c, `${gate.id}  ${gate.name}`, left + 80, cy + 16, 15, ink)
  } else if (target.type === 'extract') {
    const exit = map.exits.find(e => e.id === target.id)!
    const reason = blockedExit(run, exit)
    ui.button(left, cy - 30, 161, 66, '', press, reason ? 'plain' : 'green')
    text(c, '长按回家', left + 80, cy - 8, 21, ink)
    text(c, reason || `出口 ${exit.id} · ${exit.holdSec} 秒`, left + 80, cy + 16, 16, ink, 'center', '', 0, 143)
  } else {
    const marked = missionPickup(run.mission, target.id)
    const pickup = marked ? '拾取' + items[marked.kind].name : '捡回来'
    ui.button(left, cy - 27, 161, 58, target.type === 'pickup' ? pickup : '拧钟  0.6秒', press, 'green')
  }
}

export function hud(ui: UI, app: Session, screen: Screen, view?: RoomView) {
  status(ui, app, screen)
  cue(ui, app, screen, view)
  controls(ui, app, screen)
}

export function fullMap(ui: UI, app: Session) {
  const c = ui.c
  const run = app.run
  ui.clear()
  const map = levelOf(run)
  const room = roomAt(run.pos, map)
  const close = () => { app.mapOpen = false }
  ui.zone(-480, -270, 1920, 1080, close)
  ui.sheet(62, 35, 836, 465, room ? `${map.name} · ${room.name}` : map.name, close)
  const [, , right, bottom] = map.bounds
  const large = map.gates.length > 0
  const scale = Math.min(496 / (right + 1), (large ? 340 : 383) / (bottom + 1))
  local(c, 337 - right * scale / 2, (large ? 260 : 273) - bottom * scale / 2, scale)
  const rect = ([x, y, r, b]: Point, fill: string) => {
    c.fillStyle = fill
    c.fillRect(x - 0.5, y - 0.5, r - x + 1, b - y + 1)
  }
  rect(map.bounds, palette.walnutDark)
  const colors = map.id === 'metro'
    ? [palette.tealDark, '#52766f', '#73625a', '#927057']
    : [palette.terracottaLight, '#b9674d', '#b48164', '#6d9885']
  for (const [i, area] of Object.values(map.rooms).entries()) rect(area.rect, colors[i % colors.length])
  for (const [x, y, w, h] of map.walls) rect([x, y, w, h], dark)
  for (const cover of map.cover) rect(cover.rect, palette.walnutDark)
  for (const s of map.sites) if (s.solid) rect(s.solid, palette.walnut)
  drawFog(c, run)
  drawScent(c, run)
  c.setLineDash?.([1, 1])
  for (const area of Object.values(map.rooms)) {
    const [l, t, r, b] = area.rect
    const current = room === area
    box(c, l, t, r - l, b - t, 1, '', current ? palette.tealLight : '#f1d7b766', 1 / scale)
  }
  c.setLineDash?.([])
  drawMapDoors(c, map, scale)
  for (const e of map.exits) {
    if (!known(run, e.at)) continue
    const route = path(run.pos, e.at, run.explored, mouseTerrain(run))
    if (route.length) stroke(c, e.id === 'A' ? '#ffe09f' : mint, 1.8 / scale, center(run.pos), ...route)
  }
  const details: Point[] = []
  for (const p of passagesFor(run)) {
    if (run.breaches.includes(p.id)) {
      stroke(c, mint, 1.25, p.a, p.b)
      for (const [x, y] of [p.a, p.b]) oval(c, x, y, 0.8, 0.8, mint, ink, 0.18)
    } else if (known(run, p.a) || known(run, p.b)) {
      const point = known(run, p.a) ? p.tunnel[0] : p.tunnel[p.tunnel.length - 1]
      teeth(c, point[0], point[1], 0.76 / scale)
      details.push(point)
    }
  }
  for (const s of map.sites) {
    const container = run.containers[s.id]
    if (!container?.loot.length || !known(run, s.at)) continue
    details.push(s.at)
    if (large) oval(c, s.at[0], s.at[1], 3 / scale, 3 / scale, gold, ink, 1 / scale)
    else text(c, s.id, s.at[0], s.at[1], 15 / scale, gold, 'center', ink, 0.55)
  }
  for (const timer of map.timers) {
    if (known(run, timer.at) && run.timers.includes(timer.id) && !run.usedTimers.includes(timer.id)) {
      details.push(timer.at)
      text(c, timer.id, timer.at[0], timer.at[1], 15 / scale, paper, 'center', ink, 0.5)
    }
  }
  // Use the offset objective icons, not the points hidden under them.
  const pins = [...map.exits.map(e => e.at), ...map.gates.map(gateCell), ...missionMarkers(c, run, scale), run.pos]
  for (const area of Object.values(map.rooms)) {
    const { x, y } = roomLabel(area, scale, pins, details)
    text(c, area.name, x, y, 14 / scale, room === area ? mint : '#ffe3bc', 'center', '#19192e', 4 / scale)
  }
  for (const e of map.exits) {
    const color = known(run, e.at) ? palette.tealLight : palette.creamWarm
    oval(c, e.at[0], e.at[1], 10 / scale, 10 / scale, color, ink, 1.5 / scale)
    text(c, e.id, e.at[0], e.at[1], 15 / scale, ink)
  }
  for (const gate of map.gates) {
    const [x, y] = gateCell(gate)
    const tint = run.openGates.includes(gate.id) ? mint : run.cards.includes(gate.id) ? palette.tealLight : gold
    local(c, x, y, 1 / scale)
    box(c, -15, -10, 30, 20, 5, tint, ink, 1.6)
    text(c, gate.id, 0, 0, 14, ink)
    c.restore()
  }
  for (const o of watchers(run)) {
    if (canSee(run, o.pos)) oval(c, o.pos[0], o.pos[1], 7 / scale, 7 / scale, '#fb5538', ink, 1.6 / scale)
  }
  const atGate = map.gates.map(gateCell).find(p => distance(p, run.pos) * scale < 19)
  if (atGate) {
    local(c, atGate[0], atGate[1], 1 / scale)
    box(c, -18, -13, 36, 26, 7, '', '#48e8d1', 3)
    c.restore()
  } else if (map.exits.some(e => distance(e.at, run.pos) < 1.5)) {
    oval(c, run.pos[0], run.pos[1], 13 / scale, 13 / scale, '', '#48e8d1', 3 / scale)
  } else oval(c, run.pos[0], run.pos[1], 7 / scale, 7 / scale, '#48e8d1', ink, 1.6 / scale)
  c.restore()
  text(c, clock(remaining(run)), 139, 62, 23, ink)
  for (const [i, gate] of map.gates.entries()) {
    const open = run.openGates.includes(gate.id)
    const owned = run.cards.includes(gate.id)
    const status = open ? '已开通' : owned ? '可刷卡' : '未购买'
    const x = 89 + i * 252
    box(c, x, 442, 244, 32, 10, glass)
    text(c, `${gate.id}  ${gate.name}`, x + 12, 458, 15, paper, 'left')
    text(c, status, x + 231, 458, 15, open ? mint : owned ? '#8edaff' : '#ffb174', 'right')
  }
  missionCard(c, run.mission, 602, 86, 272, map)
  for (const [i, e] of map.exits.entries()) {
    const y = 278 + i * 25
    text(c, `${e.id}  ${e.name}`, 610, y, 17, ink, 'left')
    text(c, returnHint(run, e), 864, y, 17, '#9d4827', 'right')
  }
  text(c, '米白短条为门洞，按已探路线估时', 738, 353, 15, palette.inkSoft)
  stroke(c, '#ca8756', 1.5, [609, 369], [868, 369])
  oval(c, 618, 390, 7, 7, '#48e8d1', ink, 2)
  text(c, '你', 641, 390, 16, ink)
  oval(c, 667, 390, 7, 7, '#fb5538', ink, 2)
  text(c, '巡逻', 698, 390, 16, ink)
  teeth(c, 744, 390, 0.95)
  text(c, '可咬', 775, 390, 16, ink)
  stroke(c, '#33977a', 6, [808, 390], [822, 390])
  text(c, '鼠道', 849, 390, 16, ink)
  const { anger, vision, hearing, speedPercent } = alertness(run)
  text(c, `${map.keeper}怒气 ${anger}  ·  移速 +${speedPercent}%`, 738, 426, 16, '#922e21')
  text(c, `视距 ${vision} 步  ·  听距 +${hearing} 步`, 738, 453, 16, '#922e21')
}
