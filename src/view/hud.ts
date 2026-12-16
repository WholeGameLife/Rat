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
  ink,
  local,
  oval,
  pack,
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
import { camera, clamp, tile } from './world'

const glass = '#371d2be8'
const mint = '#8ce4bc'
const red = '#ff8762'

function returnHint(run: Run, exit: Exit) {
  if (!known(run, exit.at)) return '未发现'
  const seconds = travelTime(run, exit)
  return Number.isFinite(seconds) ? `约${seconds}秒` : '探路中'
}

function status(ui: UI, app: Session, screen: Screen) {
  const { c } = ui
  const { run } = app
  const { width, edge, menuBottom } = screen
  const x = edge + 18
  const sec = remaining(run)
  box(c, x, 14, 224, 72, 19, glass, '#bb7451', 2.4)
  vitals(c, run, x + 12, 35)
  ui.zone(x, 14, 224, 72, () => app.toggleBag())
  const map = levelOf(run)
  const room = roomAt(run.pos, map)
  box(c, x, 93, 224, 29, 12, glass)
  text(c, room ? `${map.name} · ${room.name}` : map.name, x + 112, 108, 16, paper)
  mapButton(ui, app, width / 2, 40)
  const pauseX = width - edge - 46
  const pauseY = Math.max(menuBottom + 21, 40)
  oval(c, pauseX, pauseY, 22, 22, glass, '#e5a455', 2)
  for (const d of [-5, 5]) box(c, pauseX + d - 2.5, pauseY - 9, 5, 18, 2, paper)
  ui.zone(pauseX - 26, pauseY - 26, 52, 52, () => app.pause())
  if (sec <= 60) {
    const times = map.exits.map(e => `${e.id} ${returnHint(run, e)}`)
    box(c, width / 2 - 175, 74, 350, 31, 14, glass)
    text(c, `${times.join('    ')}  ·  未计躲避`, width / 2, 90, 16, gold, 'center', '', 0, 328)
  }
}

function cue(ui: UI, app: Session, screen: Screen) {
  const { c } = ui
  const { run } = app
  const { width, height, edge } = screen
  const signal = footstepSignal(run)
  const compact = signal && signal.steps < 3 && canSee(run, signal.pos)
  if (signal && compact) soundDial(c, signal, width / 2 - 137, 40)
  const [ox, oy] = camera(run.pos, width, height, edge, run)
  const x = ox + run.pos[0] * tile
  const y = oy + run.pos[1] * tile
  const exposure = Math.max(...watchers(run).map(o => o.exposure)) / (unit * owner.exposureMax)
  guardProgress(c, run.mission, width / 2, height - 55)
  if (exposure) {
    oval(c, x, y - 40, 19, 4 + exposure * 10, paper, ink, 2.5)
    oval(c, x, y - 40, 4 + exposure * 5, 2 + exposure * 8, '#ba3935')
    oval(c, x, y - 40, 3, 2 + exposure * 3, ink)
  }
  if (signal && !compact) {
    const scale = clamp((signal.steps * tile - 60) / 128, 0.65, 1)
    soundWave(c, x, y, signal.angle, signal.strength, signal.beat, scale)
  }
  const action = run.action
  if (action && action.type !== 'search') {
    const label = {
      gnaw: '咔嚓咔嚓', burrow: '钻进去', timer: '拧钟', extract: '钻洞中', unlock: '刷卡中',
    }[action.type]
    const px = clamp(x, edge + 83, width - edge - 83)
    const below = signal ? Math.sin(signal.angle) < 0 : action.type === 'gnaw' ? run.facing[1] <= 0 : y <= 202
    const py = below ? y + 53 : y - 105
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
    const vertical = p.a[0] === p.b[0]
    box(c, x, y, 140, 62, 18, glass, mint, 2)
    text(c, inside ? '已藏好' : '鼠道已通', x + 70, y + 19, 18, mint)
    text(c, vertical ? '上下穿行' : '左右穿行', x + 70, y + 43, 15, paper)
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
  const x = stick?.x ?? edge + 112
  const y = stick?.y ?? height - 111
  oval(c, x, y, 72, 72, '#30182a57', '#fff3bcaa', 3)
  oval(c, x, y, 37, 37, '#3a263141', '#ffdaa875', 2)
  for (let i = 0; i < 4; i++) {
    local(c, x, y, 1, (i * tau) / 4)
    shape(
      c,
      [
        [50, -8],
        [61, 0],
        [50, 8],
      ],
      '#fff1bec9'
    )
    c.restore()
  }
  const dx = stick?.dx ?? 0
  const dy = stick?.dy ?? 0
  const sx = x + dx * 54
  const sy = y + dy * 54
  oval(c, sx, sy, 27, 27, '#fff0c7e3', '#633333', 2.5)
  paw(c, sx, sy, 1.23, '#9f4e35')
  const right = width - edge
  const bx = right - 84
  const by = height - 179
  const heavy = slots(run.pocket) >= rules.heavyFromSlots
  box(c, bx - 65, by - 26, 134, 52, 19, glass, heavy ? red : '#eaa957', 2.6)
  pack(c, bx - 43, by, 0.85)
  text(c, '背包', bx + 19, by - 9, 18, paper)
  text(c, `${usedCells(run.pocket)}/${cellCount(run.bag)} 格${heavy ? ' · 减速' : ''}`, bx + 19, by + 12, 15, heavy ? red : mint)
  ui.zone(bx - 65, by - 26, 134, 52, () => app.toggleBag())
  const cy = height - 87
  oval(c, bx, cy + 4, 53, 53, '#863831', ink, 3.5)
  oval(c, bx, cy, 53, 53, gradient(c, cy - 53, cy + 53, app.sprint ? '#feb66a' : '#ffdd61', '#ee7a2c'), ink, 3)
  oval(c, bx, cy, 47, 47, '', '#fff3ad', 2)
  paw(c, bx, cy - 13, 1.1, '#77321c')
  text(c, '冲刺', bx, cy + 17, 20, ink)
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
      ui.button(left, cy - 30, 161, 66, '', press, 'green')
      text(c, boxState.search?.done ? '继续搜索' : '搜索', left + 80, cy - 8, 21, ink)
      text(c, `声距 ${noise} 步`, left + 80, cy + 16, 15, ink)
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

export function hud(ui: UI, app: Session, screen: Screen) {
  status(ui, app, screen)
  cue(ui, app, screen)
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
  rect(map.bounds, '#714337')
  const colors = map.id === 'metro' ? ['#597e8a', '#458779', '#726780', '#977b65'] : ['#d69456', '#be7149', '#b88767', '#6fa79b']
  for (const [i, area] of Object.values(map.rooms).entries()) rect(area.rect, colors[i % colors.length])
  for (const [x, y, w, h] of map.walls) rect([x, y, w, h], dark)
  for (const cover of map.cover) rect(cover.rect, '#512e33')
  for (const s of map.sites) if (s.solid) rect(s.solid, '#663f36')
  drawFog(c, run, 1)
  drawScent(c, run, 1)
  c.setLineDash?.([1, 1])
  for (const area of Object.values(map.rooms)) {
    const [l, t, r, b] = area.rect
    const current = room === area
    box(c, l, t, r - l, b - t, 1, '', current ? '#90e9c3' : '#ffe2a666', 1 / scale)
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
    const color = known(run, e.at) ? '#92ffbd' : '#d6c9b4'
    oval(c, e.at[0], e.at[1], 10 / scale, 10 / scale, color, ink, 1.5 / scale)
    text(c, e.id, e.at[0], e.at[1], 15 / scale, ink)
  }
  for (const gate of map.gates) {
    const [x, y] = gateCell(gate)
    const tint = run.openGates.includes(gate.id) ? mint : run.cards.includes(gate.id) ? '#8edaff' : '#ffb174'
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
  text(c, '米白短条为门洞，按已探路线估时', 738, 353, 15, '#77402e')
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
