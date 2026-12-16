import type { Session } from '../app'
import { items, type Point } from '../core/config'
import { traceRoute } from '../core/grid'
import { gateCell, levelOf, levels, type Level, type MapId } from '../core/level'
import { bagOf, cellCount } from '../core/pocket'
import { box, coin, dark, gold, gradient, ink, itemIcon, local, oval, pack, paper, paw, shape, stroke, text, type Ctx } from './paint'
import type { UI } from './widgets'
import { roomLabel } from './wayfinding'

const lines = ['#80ffd1', '#ffa16e', '#92dbff']
const colors = {
  home01: ['#47696d', '#84514a', '#655271', '#455775'],
  hotel: ['#725065', '#495c73', '#894b5d', '#625461', '#9b514d', '#804452', '#436869', '#746055', '#4a7369'],
  metro: ['#42576a', '#46646b', '#585270', '#765849', '#3a696e', '#406978', '#326168', '#736055'],
}

// Trace the public and card routes just once, including the comparison at identical loot stops.
function chart(map: Level) {
  const routes = map.routes.map(route => traceRoute(map, route))
  const [, , w, h] = map.bounds
  const scale = Math.min(404 / w, 243 / h)
  const pins = [...map.exits.map(e => e.at), ...map.gates.map(gateCell)]
  const cells = routes.flatMap(r => r.cells)
  const labels = Object.values(map.rooms).map(room => ({ name: room.name, ...roomLabel(room, scale, pins, cells) }))
  return { scale, routes, labels }
}
const charts = new Map<Level, ReturnType<typeof chart>>()

function landmark(c: Ctx, id: MapId, x: number, y: number) {
  local(c, x, y)
  if (id === 'home01') {
    box(c, -16, -7, 32, 24, 3, paper, ink, 2.5)
    box(c, 7, -17, 7, 13, 1, '#eb8862', ink, 2)
    shape(c, [[-22, -3], [0, -20], [22, -3], [18, 2], [0, -11], [-18, 2]], '#ec7150', ink, 2.5)
    box(c, -6, 2, 12, 15, 5, '#79423a', ink, 1.6)
    oval(c, 2, 10, 1.5, 1.5, gold)
  } else if (id === 'hotel') {
    box(c, -20, -7, 40, 24, 3, '#ef945d', ink, 2.5)
    box(c, -10, -18, 20, 35, 2, '#b95356', ink, 2.5)
    box(c, -12, -20, 24, 5, 2, gold, ink, 2)
    for (const dx of [-15, -4, 4, 15]) {
      for (const dy of [0, 8]) box(c, dx - 2.5, dy - (Math.abs(dx) < 10 ? 10 : 2), 5, 6, 1, paper, ink, 1.3)
    }
    box(c, -5, 8, 10, 9, 2, '#59344a', ink, 2)
    box(c, -9, 5, 18, 5, 2, gold, ink, 1.5)
  } else {
    for (const d of [-1, 1]) stroke(c, ink, 3, [d * 10, 10], [d * 16, 19])
    box(c, -17, -19, 34, 34, 9, '#72c7ba', ink, 2.5)
    box(c, -12, -13, 24, 15, 4, '#2b475d', ink, 1.7)
    stroke(c, '#96d5d0', 2, [0, -13], [0, 2])
    for (const d of [-1, 1]) oval(c, 9 * d, 8, 3, 3, gold, ink, 1.4)
  }
  c.restore()
}

function preview(c: Ctx, map: Level, { scale, routes, labels }: ReturnType<typeof chart>, cards: string[]) {
  const [, , w, h] = map.bounds
  const theme = colors[map.id]
  box(c, 72, 154, 432, 269, 16, '#2a2436', ink, 3)
  for (let x = 84; x < 503; x += 14) {
    for (let y = 165; y < 421; y += 14) {
      if (Math.abs(x - 288) > scale * w / 2 || Math.abs(y - 288) > scale * h / 2) {
        c.fillStyle = '#ffe6b32e'
        c.fillRect(x, y, 2, 2)
      }
    }
  }
  local(c, 288 - w * scale / 2, 288 - h * scale / 2, scale)
  function rect([l, t, r, b]: Point, color: string) {
    c.fillStyle = color
    c.fillRect(l - 0.5, t - 0.5, r - l + 1, b - t + 1)
  }
  rect(map.bounds, '#e8bc7c')
  const rooms = Object.values(map.rooms)
  rooms.forEach((room, i) => rect(room.rect, theme[i % theme.length]))
  for (const wall of map.walls) rect(wall, '#281f30')
  for (const cover of map.cover) rect(cover.rect, '#23193352')
  for (const site of map.sites) if (site.solid) rect(site.solid, '#24162972')
  for (const [i, route] of routes.entries()) {
    if (route.shortcut) c.setLineDash?.([5 / scale, 9 / scale])
    stroke(c, '#201827c9', (route.shortcut ? 4.4 : 6) / scale, ...route.cells)
    stroke(c, lines[i], (route.shortcut ? 2.8 : 3.4) / scale, ...route.cells)
    c.setLineDash?.([])
    for (const [x, y] of route.stops) oval(c, x, y, 4 / scale, 4 / scale, lines[i], ink, 1.4 / scale)
  }
  for (const { name, x, y } of labels) {
    text(c, name, x, y, 15 / scale, paper, 'center', '#201c2e', 4 / scale)
  }
  for (const gate of map.gates) {
    const [x, y] = gateCell(gate)
    local(c, x, y, 1 / scale)
    box(c, -15, -10, 30, 20, 5, cards.includes(gate.id) ? '#8edaff' : '#ffb174', ink, 2)
    text(c, gate.id, 0, 0, 14, ink)
    c.restore()
  }
  for (const e of map.exits) {
    const [x, y] = e.at
    oval(c, x, y, 11 / scale, 11 / scale, e.id === 'A' ? gold : paper, dark, 2 / scale)
    text(c, e.id, x, y, 15 / scale, ink)
  }
  c.restore()
}

function keyRack(ui: UI, app: Session, map: Level, routes: ReturnType<typeof traceRoute>[]) {
  const { c } = ui
  text(c, '钥匙卡', 526, 288, 20, ink, 'left')
  text(c, '永久持有，自动带入', 883, 288, 16, '#894427', 'right')
  for (const [i, gate] of map.gates.entries()) {
    const y = 330 + i * 63
    const owned = app.profile.cards.includes(gate.id)
    const tint = owned ? '#8edaff' : '#ffb174'
    box(c, 520, y - 26, 366, 55, 12, owned ? '#d1e6d7' : '#edc184', '#bf804e', 1.5)
    local(c, 551, y, 1, -0.12)
    box(c, -21, -15, 42, 32, 5, tint, ink, 2)
    box(c, -21, -10, 42, 6, 0, ink)
    text(c, gate.id, 0, 6, 14, ink)
    c.restore()
    text(c, gate.name, 583, y - 9, 18, ink, 'left')
    const shortcut = routes.find(r => r.shortcut?.id === gate.id)?.shortcut
    if (shortcut) {
      box(c, 692, y - 20, 74, 21, 8, '#c1e7ef')
      text(c, `省 ${shortcut.saved} 步`, 729, y - 9, 15, '#24566c')
    }
    text(c, gate.hint, 583, y + 13, 15, '#78432f', 'left', '', 0, 185)
    if (owned) {
      text(c, '已带上', 824, y + 1, 18, '#216155')
    } else {
      ui.button(778, y - 20, 99, 40, '', () => app.buyCard(gate.id), 'gold')
      coin(c, 797, y, 11)
      text(c, `${gate.price} 购`, 838, y, 17, ink)
    }
  }
}

export function departureBoard(ui: UI, app: Session) {
  const { c } = ui
  const { profile, carry } = app
  const map = levelOf(profile)
  for (const [i, option] of Object.values(levels).entries()) {
    const active = option === map
    const x = 73 + i * 274
    const base = active ? '#368372' : '#f3c485'
    box(c, x, 89, 264, 50, 14, active ? '#18474b' : '#b97445')
    box(c, x, 85, 264, 50, 14, gradient(c, 85, 135, active ? '#439885' : '#ffe7b3', base), active ? '#194944' : '#bf8051', 2.5)
    landmark(c, option.id, x + 34, 110)
    text(c, option.name, x + 67, 111, 21, active ? paper : ink, 'left')
    box(c, x + 194, 97, 58, 27, 12, ['#266754', '#924531', '#892f46'][i])
    text(c, option.danger, x + 223, 111, 16, paper)
    if (active) shape(c, [[x + 121, 136], [x + 132, 146], [x + 143, 136]], '#18474b')
    ui.zone(x, 83, 264, 58, () => app.selectMap(option.id))
  }
  if (!charts.has(map)) charts.set(map, chart(map))
  const plan = charts.get(map)!
  preview(c, map, plan, profile.cards)
  const [, , w, h] = map.bounds
  const metrics = `${w}×${h} 步  ·  ${map.sites.length} 搜点  ·  ${map.patrols.length} 人巡逻  ·  ${map.limitSec / 60} 分钟`
  text(c, metrics, 703, 165, 17, ink, 'center', '', 0, 364)
  const withCards = map.gates.length > 0
  box(c, 520, withCards ? 180 : 184, 366, withCards ? 74 : 60, 11, '#382837')
  for (const [i, route] of plan.routes.entries()) {
    const y = withCards ? 193 + 24 * i : 201 + 26 * i
    text(c, route.shortcut?.id ?? (i ? '探宝' : '稳妥'), 535, y, 16, lines[i], 'left')
    text(c, route.name, 581, y, 16, paper, 'left', '', 0, 222)
    text(c, `${route.cells.length - 1} 步`, 873, y, 16, lines[i], 'right')
  }
  text(c, map.brief, 703, withCards ? 268 : 261, 16, '#803b28', 'center', '', 0, 359)
  if (withCards) keyRack(ui, app, map, plan.routes)
  else {
    text(c, '第一次出洞', 526, 295, 20, ink, 'left')
    stroke(c, '#c78e59', 1.5, [643, 295], [880, 295])
    paw(c, 545, 333, 0.94, '#995335')
    text(c, '从 A 向右 5 步，再向下 3 步搜沙发。', 573, 334, 17, ink, 'left')
    itemIcon(c, 'crumb', 545, 367, 0.85)
    text(c, '双击物品装袋，在出口长按回家。', 573, 368, 17, ink, 'left')
    coin(c, 545, 402, 12)
    text(c, '在仓库卖掉物品，就能为新地图购卡。', 573, 403, 17, ink, 'left')
  }
  pack(c, 100, 459, 0.96)
  const loadout = `${bagOf(profile.bag).name} ${cellCount(profile.bag)} 格${carry ? '  ·  带入' + items[carry].name : ''}`
  text(c, loadout, 127, 460, 17, ink, 'left', '', 0, 260)
  text(c, '从 A 出发，所有出口均可直接回家', 639, 460, 16, '#80442a', 'right', '', 0, 245)
  ui.button(665, 434, 220, 47, '出 发', () => app.launch('normal', app.carry), 'gold', 23)
}
