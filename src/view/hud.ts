import type { Session } from '../app'
import {
  has,
  hz,
  items,
  kinds,
  map,
  owner,
  price,
  quests,
  rules,
  slots,
  unit,
  type Exit,
  type Item,
  type Point,
} from '../core/config'
import { center, distance, path, steps, within } from '../core/grid'
import type { Run } from '../core/model'
import { inView, known } from '../core/perception'
import { missing } from '../core/profile'
import { blockedExit, overload, remaining, searchCost, travelTime } from '../core/sim'
import type { Screen } from '../platform/host'
import {
  box,
  dark,
  gold,
  gradient,
  ink,
  itemIcon,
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
import { camera, clamp, tile } from './world'

const glass = '#371d2be8'
const mint = '#8ce4bc'
const red = '#ff8762'

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function returnHint(run: Run, exit: Exit) {
  if (!known(run, exit.at)) return '未发现'
  const over = overload(run, exit)
  if (over) return `超出${over}格`
  const seconds = travelTime(run, exit)
  return Number.isFinite(seconds) ? `约${seconds}秒` : '探路中'
}

function status(ui: UI, app: Session, screen: Screen) {
  const { c } = ui
  const { run } = app
  const { width, edge, menuBottom } = screen
  const x = edge + 18
  const sec = remaining(run)
  box(c, x, 14, 209, 72, 19, glass, '#bb7451', 2.4)
  for (const i of [0, 1]) {
    const n = (i ? run.satiety : run.stamina) / unit
    const y = 35 + i * 30
    const color = i ? (n <= rules.lowFoodFlashAt ? red : gold) : mint
    if (!i)
      shape(
        c,
        [
          [x + 23, y - 11],
          [x + 12, y + 2],
          [x + 21, y + 2],
          [x + 17, y + 11],
          [x + 30, y - 3],
          [x + 22, y - 3],
        ],
        color
      )
    else itemIcon(c, 'cheese', x + 20, y, 0.55)
    box(c, x + 41, y - 7, 118, 14, 7, '#1d101c')
    if (n > 0) box(c, x + 43, y - 5, (114 * n) / 100, 10, 5, color)
    text(c, String(Math.ceil(n)), x + 180, y, 16, paper)
  }
  ui.zone(x, 14, 209, 72, () => app.toggleBag())
  const need = missing(app.profile, run.pocket)
  const q = quests[run.quest]
  if (q) {
    const list = kinds(need)
      .map(k => `${items[k].name}×${need[k]}`)
      .join('  ')
    box(c, x, 92, 209, 32, 13, glass)
    text(c, list || '材料已齐，带回鼠窝', x + 104, 108, 16, list ? paper : mint, 'center', '', 0, 195)
  }
  if (app.panel === 'bag') {
    box(c, x, 133, 121, 43, 19, glass, '#dc995b', 2)
    text(c, clock(sec), x + 61, 155, 24, sec <= 30 ? red : paper)
    return
  }
  box(c, width / 2 - 71, 13, 142, 54, 24, glass, '#dc995b', 2.5)
  oval(c, width / 2 - 42, 40, 13, 13, '', gold, 2.5)
  stroke(c, gold, 2.6, [width / 2 - 42, 33], [width / 2 - 42, 40], [width / 2 - 36, 44])
  const size = sec <= 10 ? 29 + 5 * (1 - (run.frame % hz) / hz) : 28
  text(c, clock(sec), width / 2 + 14, 40, size, sec <= 30 ? red : paper)
  ui.zone(width / 2 - 74, 10, 148, 63, id => {
    app.mapOpen = true
    app.mapTouch = id
  })
  const pauseX = width - edge - 46
  const pauseY = Math.max(menuBottom + 21, 40)
  oval(c, pauseX, pauseY, 22, 22, glass, '#e5a455', 2)
  for (const d of [-5, 5]) box(c, pauseX + d - 2.5, pauseY - 9, 5, 18, 2, paper)
  ui.zone(pauseX - 26, pauseY - 26, 52, 52, () => app.pause())
  if (sec <= 60) {
    const times = map.exits.map(e => `${e.id} ${returnHint(run, e)}`)
    box(c, width / 2 - 127, 74, 254, 31, 14, glass)
    text(c, `${times.join('    ')}  ·  未计躲避`, width / 2, 90, 16, gold)
  }
}

function cue(ui: UI, app: Session, screen: Screen) {
  const { c } = ui
  const { run } = app
  const { width, height, edge } = screen
  if (app.panel === 'bag') return
  const [ox, oy] = camera(run.pos, width, height, edge)
  const x = ox + run.pos[0] * tile
  const y = oy + run.pos[1] * tile
  const exposure = run.owner.exposure / (unit * owner.exposureMax)
  if (exposure) {
    oval(c, x, y - 40, 19, 4 + exposure * 10, paper, ink, 2.5)
    oval(c, x, y - 40, 4 + exposure * 5, 2 + exposure * 8, '#ba3935')
    oval(c, x, y - 40, 3, 2 + exposure * 3, ink)
  }
  if (
    !inView(run.pos, run.owner.pos) &&
    distance(run.pos, run.owner.pos) <= rules.ownerAwarenessCueSteps + 1 &&
    steps(run.pos, run.owner.pos) <= rules.ownerAwarenessCueSteps
  ) {
    const [dx, dy] = [run.owner.pos[0] - run.pos[0], run.owner.pos[1] - run.pos[1]]
    // Footsteps convey a general direction, not an exact bearing through walls.
    const sector = Math.PI / 4
    const a = Math.round(Math.atan2(dy, dx) / sector) * sector
    const r = Math.min((width / 2 - edge - 56) / Math.abs(Math.cos(a)), (height / 2 - 73) / Math.abs(Math.sin(a)))
    local(c, width / 2 + Math.cos(a) * r, height / 2 + Math.sin(a) * r, 1, a)
    shape(
      c,
      [
        [15, -11],
        [31, 0],
        [15, 11],
      ],
      red,
      ink,
      2
    )
    oval(c, 0, 0, 18, 18, glass, red, 2)
    box(c, -12, -6, 24, 12, 6, paper)
    box(c, -2, -6, 13, 12, 5, '#7893a5')
    c.restore()
  }
  if (run.action) {
    const action = run.action
    const label = { search: '翻找中', eat: '吃东西', timer: '拧钟', marble: '放玻璃珠', extract: '钻洞中' }[action.type]
    const px = clamp(x, edge + 83, width - edge - 83)
    const py = y > 202 ? y - 89 : y + 43
    box(c, px - 77, py, 154, 46, 14, glass)
    text(c, `${label}  ${((action.duration - action.elapsed) / hz).toFixed(1)}秒`, px, py + 15, 16, paper)
    box(c, px - 64, py + 29, 128, 8, 4, '#1c1320')
    box(c, px - 64, py + 29, (128 * action.elapsed) / action.duration, 8, 4, gold)
  }
  if (run.quest === 0 && !run.action && run.owner.mode !== 'chase') {
    const done = !kinds(missing(app.profile, run.pocket)).length
    const target = done ? map.exits[0] : map.sites.find(s => s.id === rules.tutorial.firstSearchSite)!
    const opened = run.containers[target.id]?.opened
    const message = done ? '材料齐了，去 A 长按回家' : opened ? '查看坐垫，拿走材料' : '靠近沙发坐垫，轻翻找棉絮'
    const dir = Math.atan2(target.at[1] - run.pos[1], target.at[0] - run.pos[0])
    if (distance(target.at, run.pos) > rules.interactRange) {
      local(c, x + 50 * Math.cos(dir), y + 50 * Math.sin(dir), 1, dir)
      shape(
        c,
        [
          [-6, -10],
          [10, 0],
          [-6, 10],
          [-2, 0],
        ],
        gold,
        ink,
        2
      )
      c.restore()
    }
    box(c, width / 2 - 132, height - 61, 264, 40, 18, glass)
    text(c, message, width / 2, height - 41, 17, gold)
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
  if (app.panel === 'bag') return
  const right = width - edge
  const bx = right - 84
  const by = height - 178
  box(c, bx - 64, by - 25, 128, 50, 22, glass, '#eaa957', 2.6)
  pack(c, bx - 37, by, 0.85)
  const used = slots(run.pocket)
  text(c, `${used} / ${run.capacity}`, bx + 17, by, 21, used >= rules.heavyFromSlots ? gold : paper)
  ui.zone(bx - 65, by - 26, 130, 54, () => app.toggleBag())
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
  const target = app.target
  if (!target) return
  const left = right - 315
  const press = (id: number) => {
    if (target.type === 'extract') app.exitTouch = id
    app.interact()
  }
  if (target.type === 'search') {
    const s = map.sites.find(s => s.id === target.id)!
    if (run.containers[s.id].opened) {
      ui.button(left, cy - 24, 161, 52, '查看物品', press, 'plain')
    } else {
      for (const fast of [true, false]) {
        const cost = searchCost(s, fast)
        const a = cy - (fast ? 111 : 30)
        ui.button(left, a, 161, 66, '', () => app.interact(fast), fast ? 'red' : 'green')
        text(c, `${fast ? '快翻' : '轻翻'}  ${cost.duration / hz}秒`, left + 80, a + 22, 20, ink)
        text(c, `声距 ${cost.noise} 步`, left + 80, a + 46, 15, ink)
      }
    }
  } else if (target.type === 'extract') {
    const exit = map.exits.find(e => e.id === target.id)!
    const reason = blockedExit(run, exit)
    const over = overload(run, exit)
    ui.button(left, cy - 30, 161, 66, '', press, reason ? 'plain' : 'green')
    text(c, over ? '整理口袋' : `长按回家`, left + 80, cy - 8, 21, ink)
    text(c, over ? `${exit.id} 超出 ${over} 格` : `${exit.id}  ·  ${exit.holdSec} 秒`, left + 80, cy + 16, 16, ink)
  } else {
    ui.button(left, cy - 27, 161, 58, target.type === 'pickup' ? '捡回来' : '拧钟  0.6秒', press, 'green')
  }
}

export function hud(ui: UI, app: Session, screen: Screen) {
  status(ui, app, screen)
  cue(ui, app, screen)
  controls(ui, app, screen)
}

function itemRow(
  ui: UI,
  item: Item,
  x: number,
  y: number,
  w: number,
  selected: boolean,
  quest: boolean,
  click: () => void
) {
  const c = ui.c
  const def = items[item.kind]
  box(c, x, y, w, 42, 10, selected ? '#ffc768' : '#f1c889', selected ? '#aa4d29' : '#ca8b52', selected ? 3 : 1.5)
  itemIcon(c, item.kind, x + 24, y + 21, 0.8)
  text(c, def.name, x + 46, y + 21, 17, ink, 'left')
  if (quest) text(c, '需', x + 129, y + 22, 15, '#a22a26')
  text(c, `${def.slots}格`, x + w - 94, y + 22, 15, ink)
  text(c, `${def.price} 米币`, x + w - 39, y + 22, 15, '#8a442b')
  ui.zone(x, y, w, 42, click)
}

export function bag(ui: UI, app: Session, screen: Screen) {
  const c = ui.c
  const { run } = app
  const site = map.sites.find(s => s.id === app.site)
  const loot = site ? run.containers[site.id].loot : run.ground.filter(g => within(run.pos, g.pos)).map(g => g.item)
  const two = !!site || !!loot.length
  const x = screen.width - screen.edge - 344
  const left = x - 319
  const y = (screen.height - 463) / 2
  const used = slots(run.pocket)
  const need = quests[run.quest]?.need ?? {}
  const selected = run.pocket.find(i => i.id === app.picked)
  const taking = loot.find(i => i.id === app.incoming)
  ui.clear()
  const start = two ? left : x
  const w = two ? 637 : 318
  ui.zone(start, y, w, 463, () => {})
  ui.sheet(start, y, w, 463, '')
  if (screen.menuBottom > y - 10) ui.close(start + 29, y + 29, () => app.closeBag())
  else ui.close(x + 286, y + 11, () => app.closeBag())
  text(c, `口袋   ${used}/${run.capacity} 格`, x + 145, y + 35, 22, ink)
  if (!run.pocket.length) text(c, '口袋空空', x + 157, y + 192, 19, '#94623c')
  run.pocket.forEach((item, i) =>
    itemRow(
      ui,
      item,
      x + 13,
      y + 61 + i * 47,
      282,
      taking ? app.exchange.includes(item.id) : app.picked === item.id,
      !!has(need, item.kind),
      () => {
        if (!taking) app.picked = item.id
        else if (app.exchange.includes(item.id)) app.exchange = app.exchange.filter(id => id !== item.id)
        else app.exchange.push(item.id)
      }
    )
  )
  if (two) {
    stroke(c, '#c6834a', 2, [x - 4, y + 21], [x - 4, y + 440])
    text(c, site?.name ?? '脚边的物品', left + 156, y + 35, 22, ink)
    if (!loot.length) text(c, '已经搜空了', left + 156, y + 160, 18, '#95542c')
    const perPage = 4
    const pages = Math.ceil(loot.length / perPage)
    const page = Math.min(app.lootPage, Math.max(0, pages - 1))
    const offset = page * perPage
    loot
      .slice(offset, offset + perPage)
      .forEach((item, i) =>
        itemRow(ui, item, left + 20, y + 61 + i * 47, 282, item.id === taking?.id, !!has(need, item.kind), () =>
          app.take(item, site?.id)
        )
      )
    if (pages > 1) {
      text(c, `${page + 1} / ${pages}`, left + 156, y + 264, 16, ink)
      ui.button(
        left + 30,
        y + 247,
        78,
        32,
        '上一页',
        () => {
          app.lootPage = page - 1
        },
        page > 0 ? 'plain' : 'off',
        15
      )
      ui.button(
        left + 207,
        y + 247,
        78,
        32,
        '下一页',
        () => {
          app.lootPage = page + 1
        },
        page + 1 < pages ? 'plain' : 'off',
        15
      )
    }
    if (taking) {
      const removing = run.pocket.filter(i => app.exchange.includes(i.id))
      const next = used - slots(removing) + items[taking.kind].slots
      const delta = items[taking.kind].price - price(removing)
      text(c, '选择右侧物品换出', left + 158, y + 305, 19, ink)
      text(
        c,
        `换后 ${next}/${run.capacity} 格   估价 ${delta >= 0 ? '+' : ''}${delta}`,
        left + 158,
        y + 350,
        18,
        '#844526'
      )
      ui.button(
        left + 31,
        y + 390,
        117,
        46,
        '取消',
        () => {
          app.incoming = undefined
        },
        'plain'
      )
      ui.button(
        left + 162,
        y + 390,
        117,
        46,
        '交换',
        () => app.swap(taking, removing),
        next <= run.capacity ? 'green' : 'off'
      )
    } else if (loot.length) {
      const risk = used < rules.heavyFromSlots && loot.some(i => used + items[i.kind].slots >= rules.heavyFromSlots)
      const hint = risk ? '装到第五格就钻不过窄缝' : '点物品装进口袋'
      text(c, hint, left + 155, y + 367, 18, ink)
      text(c, '翻包时，主人仍在走动', left + 155, y + 413, 16, '#905638')
    }
  }
  if (!taking && selected) {
    const def = items[selected.kind]
    const use = def.satiety ? `吃掉 +${def.satiety}` : selected.kind === 'marble' ? '放玻璃珠' : ''
    ui.button(x + 19, y + 390, use ? 126 : 276, 46, '放下', () => app.use('drop', selected), 'plain')
    if (use) ui.button(x + 153, y + 390, 139, 46, use, () => app.use(def.satiety ? 'eat' : 'marble', selected), 'green')
  }
}

export function fullMap(ui: UI, app: Session) {
  const c = ui.c
  const run = app.run
  ui.clear()
  const room = Object.values(map.rooms).find(({ rect: [x, y, r, b] }) =>
    run.pos[0] >= x && run.pos[0] <= r && run.pos[1] >= y && run.pos[1] <= b
  )
  ui.sheet(93, 35, 774, 465, room ? `探索地图 · ${room.name}` : map.name)
  local(c, 134, 85, 6.7)
  const rect = ([x, y, r, b]: Point, fill: string) => {
    c.fillStyle = fill
    c.fillRect(x - 0.5, y - 0.5, r - x + 1, b - y + 1)
  }
  rect(map.bounds, '#714337')
  for (const [i, area] of Object.values(map.rooms).entries()) {
    rect(area.rect, ['#d69456', '#be7149', '#b88767', '#6fa79b'][i])
  }
  for (const [x, y, w, h] of map.walls) rect([x, y, w, h], dark)
  for (const s of map.sites) if (s.solid) rect(s.solid, '#663f36')
  drawFog(c, run, 1)
  for (let y = 3; y < map.bounds[3]; y += 5) {
    for (let x = 3; x < map.bounds[2]; x += 5) {
      if (!known(run, [x, y])) oval(c, x, y, 0.18, 0.18, '#ffffff30')
    }
  }
  for (const e of map.exits) {
    if (!known(run, e.at)) continue
    const color = overload(run, e) ? '#775c58' : e.id === 'A' ? '#fff5c0' : '#92ffbd'
    const route = path(run.pos, e.at, run.explored)
    if (route.length) stroke(c, color, 0.42, [...center(run.pos)], ...route)
    oval(c, e.at[0], e.at[1], 2, 2, color, ink, 0.3)
    text(c, e.id, e.at[0], e.at[1], 2.8, ink)
  }
  for (const s of map.sites) {
    const container = run.containers[s.id]
    if (!container?.loot.length || !known(run, s.at)) continue
    text(c, s.id, s.at[0], s.at[1], 2.25, gold, 'center', ink, 0.55)
  }
  for (const timer of map.timers) {
    if (known(run, timer.at) && run.timers.includes(timer.id) && !run.usedTimers.includes(timer.id))
      text(c, timer.id, timer.at[0], timer.at[1], 2.2, paper, 'center', ink, 0.5)
  }
  if (inView(run.pos, run.owner.pos)) oval(c, run.owner.pos[0], run.owner.pos[1], 1.45, 1.45, '#fb5538', ink, 0.4)
  if (map.exits.some(e => distance(e.at, run.pos) < 1.5)) {
    oval(c, run.pos[0], run.pos[1], 2.4, 2.4, '', '#48e8d1', 0.48)
  } else oval(c, run.pos[0], run.pos[1], 1.3, 1.3, '#48e8d1', ink, 0.4)
  c.restore()
  text(c, clock(remaining(run)), 738, 106, 26, ink)
  for (const [i, e] of map.exits.entries()) {
    const found = known(run, e.at)
    text(c, `${e.id}  ${found ? e.name : '未知出口'}`, 740, 164 + i * 103, 20, ink)
    const capacity = found ? `${e.maxSlots ?? run.capacity} 格  ·  ` : ''
    text(c, capacity + returnHint(run, e), 740, 205 + i * 103, 19, '#9d4827')
  }
  text(c, '沿已探索的路步行估时', 740, 366, 16, '#77402e')
  oval(c, 681, 421, 7, 7, '#48e8d1', ink, 2)
  text(c, '你', 705, 421, 17, ink)
  oval(c, 751, 421, 7, 7, '#fb5538', ink, 2)
  text(c, '主人', 790, 421, 17, ink)
}
