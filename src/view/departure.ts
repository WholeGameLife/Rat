import type { Session } from '../app'
import { items, type Point } from '../core/config'
import { traceRoute } from '../core/grid'
import { gateCell, levelOf, levels, type Level } from '../core/level'
import { bagOf, cellCount } from '../core/pocket'
import {
  box, coin, dark, flourish, gold, hatch, ink, inkBox, itemIcon, local, mapIcon,
  ornamentDivider, oval, pack, palette, paper, paperBackdrop, paw, ribbon, stroke, text, type Ctx,
} from './paint'
import { landmarkPrint } from './prints'
import type { UI } from './widgets'
import { roomLabel } from './wayfinding'

const lines = ['#a6e1d8', '#ffc477', '#a8d9ff']
const colors = {
  home01: ['#60746c', '#855243', '#966755', '#586962'],
  hotel: ['#78544c', '#4e6360', '#8a5048', '#7c645a', '#9e5044', '#803f35', '#45675e', '#916951', '#52786e'],
  metro: ['#546764', '#4e706d', '#655b56', '#765849', '#3c6d67', '#4f6a67', '#42635d', '#736055'],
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

function mapCard(ui: UI, app: Session, map: Level, cx: number) {
  const { c } = ui
  const selected = map.id === app.profile.mapId
  const y = selected ? 139 : 152
  const w = 212
  const h = 255
  const x = cx - w / 2
  box(c, x + 2, y + 4, w, h, 5, ink)
  if (selected) inkBox(c, x - 5, y - 5, w + 10, h + 10, 6, palette.teal, ink, 2)
  paperBackdrop(c, x, y, w, h, 'terracotta')
  inkBox(c, x, y, w, h, 5, '', ink, 3.2)
  inkBox(c, x + 5, y + 5, w - 10, h - 10, 4, '', palette.burgundy, 1.2)
  hatch(c, x + 7, y + h - 12, w - 14, 8, 4)
  landmarkPrint(c, map.id, cx - 79, y + 19, 158, 97)
  ornamentDivider(c, cx, y + 136, 1.1)
  text(c, map.name, cx, y + 165, 23, ink)
  text(c, `${map.danger} · ${map.limitSec / 60} 分钟`, cx, y + 194, 17, ink)
  text(c, `${map.sites.length} 个搜点   ${map.patrols.length} 人巡逻`, cx, y + 219, 15, ink)
  flourish(c, x + w - 19, y + h - 4, 1.1)
  if (selected) {
    oval(c, x + w - 29, y + 23, 16, 16, palette.teal, ink, 2.6)
    paw(c, x + w - 29, y + 23, 0.86, ink)
  }
  ui.zone(x, y, w, h, () => app.selectMap(map.id))
}

function preview(c: Ctx, map: Level, { scale, routes, labels }: ReturnType<typeof chart>, cards: string[]) {
  const [, , w, h] = map.bounds
  const theme = colors[map.id]
  inkBox(c, 72, 154, 432, 269, 5, palette.cream, ink, 3)
  for (let x = 84; x < 503; x += 14) {
    for (let y = 165; y < 421; y += 14) {
      if (Math.abs(x - 288) > scale * w / 2 || Math.abs(y - 288) > scale * h / 2) {
        c.fillStyle = '#7d4d313d'
        c.fillRect(x, y, 2, 2)
      }
    }
  }
  local(c, 288 - w * scale / 2, 288 - h * scale / 2, scale)
  function rect([l, t, r, b]: Point, color: string) {
    c.fillStyle = color
    c.fillRect(l - 0.5, t - 0.5, r - l + 1, b - t + 1)
  }
  rect(map.bounds, palette.creamWarm)
  const rooms = Object.values(map.rooms)
  rooms.forEach((room, i) => rect(room.rect, theme[i % theme.length]))
  for (const wall of map.walls) rect(wall, ink)
  for (const cover of map.cover) rect(cover.rect, '#23191152')
  for (const site of map.sites) if (site.solid) rect(site.solid, '#24161472')
  for (const [i, route] of routes.entries()) {
    if (route.shortcut) c.setLineDash?.([5 / scale, 9 / scale])
    stroke(c, ink, (route.shortcut ? 4.4 : 6) / scale, ...route.cells)
    stroke(c, lines[i], (route.shortcut ? 2.8 : 3.4) / scale, ...route.cells)
    c.setLineDash?.([])
    for (const [x, y] of route.stops) oval(c, x, y, 4 / scale, 4 / scale, lines[i], ink, 1.4 / scale)
  }
  for (const { name, x, y } of labels) {
    text(c, name, x, y, 15 / scale, paper, 'center', ink, 4 / scale)
  }
  for (const gate of map.gates) {
    const [x, y] = gateCell(gate)
    local(c, x, y, 1 / scale)
    box(c, -15, -10, 30, 20, 5, cards.includes(gate.id) ? palette.tealLight : gold, ink, 2)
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
    const tint = owned ? palette.tealLight : gold
    inkBox(c, 520, y - 26, 366, 55, 5, owned ? '#d1e6d7' : paper, palette.inkSoft, 1.8)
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
  if (app.panel === 'maps') {
    ribbon(c, 480, 73, 214, 42, '选择地图')
    Object.values(levels).forEach((option, i) => mapCard(ui, app, option, 238 + i * 242))
    ui.button(408, 443, 144, 41, '', () => { app.panel = 'routes' }, 'teal')
    mapIcon(c, 433, 464, 0.82)
    text(c, '查看路线', 495, 464, 19, ink)
    text(c, map.brief, 480, 512, 15, ink)
    return
  }
  ribbon(c, 480, 76, 288, 43, map.name + ' · 路线')
  if (!charts.has(map)) charts.set(map, chart(map))
  const plan = charts.get(map)!
  preview(c, map, plan, profile.cards)
  const [, , w, h] = map.bounds
  const metrics = `${w}×${h} 步  ·  ${map.sites.length} 搜点  ·  ${map.patrols.length} 人巡逻  ·  ${map.limitSec / 60} 分钟`
  text(c, metrics, 703, 165, 17, ink, 'center', '', 0, 364)
  const withCards = map.gates.length > 0
  inkBox(c, 520, withCards ? 180 : 184, 366, withCards ? 74 : 60, 5, palette.inkSoft, ink, 2)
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
    text(c, '点沙发坐垫走近，再点一次搜索。', 573, 334, 17, ink, 'left')
    itemIcon(c, 'crumb', 545, 367, 0.85)
    text(c, '双击物品装袋，在出口长按回家。', 573, 368, 17, ink, 'left')
    coin(c, 545, 402, 12)
    text(c, '在仓库卖掉物品，就能为新地图购卡。', 573, 403, 17, ink, 'left')
  }
  pack(c, 100, 459, 0.96)
  const loadout = `${bagOf(profile.bag).name} ${cellCount(profile.bag)} 格${carry ? '  ·  带入' + items[carry].name : ''}`
  text(c, loadout, 127, 460, 17, ink, 'left', '', 0, 260)
  text(c, '从 A 出发，所有出口均可直接回家', 639, 460, 16, '#80442a', 'right', '', 0, 245)
  ui.button(665, 438, 220, 47, '出 发', () => app.launch('normal', app.carry), 'teal', 23)
}
