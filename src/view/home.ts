import type { Session } from '../app'
import {
  config,
  count,
  has,
  itemIds,
  items,
  kinds,
  poolOf,
  rules,
  scenarios,
  slots,
  upgrades,
  type ItemId,
} from '../core/config'
import { levelOf } from '../core/level'
import { bagOf, bags, cellCount, dimensions, usedCells } from '../core/pocket'
import { departureBoard } from './departure'
import { gearPanel, gearSlots } from './gear'
import { portrait } from './mouse'
import {
  box,
  coin,
  fabrics,
  flourish,
  gold,
  gradient,
  hatch,
  ink,
  inkBox,
  itemIcon,
  local,
  oval,
  pack,
  palette,
  paper,
  paperBackdrop,
  paw,
  spark,
  stroke,
  text,
  type Ctx,
} from './paint'
import { UI } from './widgets'

function book(c: Ctx, x: number, y: number) {
  local(c, x, y, 1, -0.14)
  box(c, -16, -18, 32, 37, 5, '#da7047', ink, 2.5)
  box(c, -14, 10, 31, 7, 3, paper, ink, 2)
  box(c, -16, -19, 32, 31, 4, '#df6740', ink, 2.5)
  stroke(c, '#9f402b', 2, [-9, -18], [-9, 10])
  paw(c, 3, -4, 0.65, '#ffe29b')
  c.restore()
}

function upgradeIcon(c: Ctx, x: number, y: number) {
  local(c, x, y, 1, 0.2)
  itemIcon(c, 'thread', -4, 0, 1)
  stroke(c, ink, 5, [4, 18], [16, -19])
  stroke(c, paper, 2, [4, 18], [16, -19])
  spark(c, 14, -8, 6)
  c.restore()
}

export function coins(c: Ctx, amount: number, x: number, y: number) {
  inkBox(c, x, y - 16, 114, 32, 6, palette.cream, ink, 2.3)
  coin(c, x + 19, y, 13)
  text(c, `${amount}`, x + 70, y, 20, ink)
}

const weightHint = `总重量达到 ${rules.heavyFromSlots} 时，移速降低 ${Math.round((1 - rules.heavySpeedFactor) * 100)}%`

function itemSize(kind: ItemId) {
  const { w, h } = dimensions(kind)
  return `${w}×${h} 格  ·  负重 ${items[kind].slots}`
}

export function home(ui: UI, app: Session, edge: number, top: number) {
  const { c } = ui
  const p = app.profile
  const preview = __DEBUG__ && app.start !== 'normal'
  portrait(c, edge + 20, 32, 38)
  coins(c, p.coins, edge + 48, 32)
  const right = 960 - edge
  ui.button(
    right - 42,
    top,
    42,
    42,
    '?',
    () => {
      app.panel = 'guide'
    },
    'teal',
    26
  )
  if (__DEBUG__) {
    ui.button(
      right - 166,
      top + 2,
      111,
      38,
      preview ? '退出试玩' : config.slice.name,
      () => {
        if (preview) app.leaveTrial()
        else app.panel = 'debug'
      },
      'teal',
      17
    )
  }
  const label = preview ? '重玩本局' : '出 洞'
  const x = 245
  const y = 303 + Math.sin(app.time * 2.8) * 1.5
  const w = 245
  box(c, x - w / 2 + 3, y - 27, w, 68, 12, 'rgba(31,23,21,0.34)')
  box(c, x - w / 2, y - 28, w, 68, 12, palette.terracottaDark, ink, 3.4)
  inkBox(
    c,
    x - w / 2,
    y - 33,
    w,
    66,
    12,
    gradient(c, y - 33, y + 33, palette.terracottaLight, palette.terracotta),
    ink,
    3.4
  )
  hatch(c, x - w / 2 + 6, y + 18, w - 12, 12, 6, 'rgba(31,23,21,0.16)', -0.5)
  box(c, x - w / 2 + 5, y - 28, w - 10, 56, 8, '', 'rgba(245,235,216,0.52)', 1.8)
  paw(c, x - (preview ? 78 : 67), y, 1.04, palette.cream)
  text(c, label, x + 2, y, 32, palette.cream, 'center', ink, 4, 120)
  stroke(c, palette.cream, 4.2, [x + 69, y - 8], [x + 78, y], [x + 69, y + 8])
  spark(c, x + w / 2 - 12, y - 22, 7, palette.gold)
  const choose = () => {
    if (preview) return app.launch(app.start, app.carry)
    app.toast = ''
    app.panel = 'maps'
  }
  ui.zone(x - w / 2, y - 33, w, 71, choose)
  if (app.carry)
    text(c, `带入${items[app.carry].name}  ·  ${itemSize(app.carry)}`, x, 420, 16, palette.cream, 'center', ink, 4)
  if (!preview) {
    inkBox(c, x - 125, 357, 250, 40, 7, palette.cream, ink, 2.6)
    text(c, levelOf(p).name, x - 52, 377, 18, ink)
    stroke(c, 'rgba(31,23,21,0.35)', 1.5, [x + 7, 366], [x + 7, 388])
    text(c, '选图与购卡', x + 65, 377, 17, palette.terracottaDark)
    ui.zone(x - 126, 350, 252, 55, choose)
    gearSlots(ui, app, right, top)
    for (const [i, name] of ['仓库', '图鉴', '升级'].entries()) {
      const a = 118 + i * 127
      box(c, a - 52, 468, 108, 44, 8, 'rgba(31,23,21,0.32)')
      inkBox(c, a - 54, 464, 108, 44, 8, palette.cream, ink, 2.6)
      const icon = [crate, book, upgradeIcon][i]
      icon(c, a - 25, 483)
      text(c, name, a + 16, 486, 19, ink)
      ui.zone(a - 55, 453, 110, 60, () => {
        app.panel = (['stash', 'album', 'upgrades'] as const)[i]
        app.selected = app.carry
      })
    }
    ui.button(504, 459, 234, 49, '', () => {
      app.panel = 'shop'
    }, 'teal')
    pack(c, 535, 482, 1.06)
    text(c, '口袋', 585, 483, 22, ink)
    inkBox(c, 617, 468, 107, 30, 5, palette.cream, ink, 1.8)
    text(c, `${bagOf(p.bag).name} ${cellCount(p.bag)}格`, 670, 483, 15, ink, 'center', '', 0, 98)
  } else if (__DEBUG__) text(c, `${config.slice.name} · 临时鼠窝`, 245, 481, 18, paper, 'center', ink, 4)
}

function crate(c: Ctx, x: number, y: number) {
  local(c, x, y, 1, -0.1)
  box(c, -17, -12, 34, 29, 4, '#c8773f', ink, 2.5)
  for (const i of [-9, 0, 9]) stroke(c, '#8b4629', 1.6, [i, -5], [i, 15])
  box(c, -20, -16, 40, 11, 3, '#f5b451', ink, 2.5)
  box(c, -7, -7, 14, 10, 2, gold, ink, 2)
  oval(c, 0, -2, 2, 2, ink)
  c.restore()
}

function previewBag(c: Ctx, bag: (typeof bags)[number], x: number) {
  const [cloth, trim, lining] = fabrics[bag.id]
  const size = 19
  const width = size * bag.mask[0].length
  const height = size * bag.mask.length
  const wings = bag.id === 'saddle'
  const body = wings ? width - 2 * size : width
  local(c, x, 218 - height / 2)
  oval(c, 0, height + 9, width / 2 + 8, 7, '#833e2b38')
  box(c, -18, -21, 36, 23, 11, '#c37339', ink, 2.6)
  box(c, -11, -15, 22, 15, 6, paper, ink, 2)
  if (wings) box(c, -width / 2 - 7, size - 6, width + 14, height - 2 * size + 13, 9, cloth, ink, 3)
  box(c, -body / 2 - 7, -7, body + 14, height + 15, 10, cloth, ink, 3)
  c.setLineDash?.([3, 4])
  box(c, -body / 2 - 3, -3, body + 6, height + 7, 6, '', trim, 1.5)
  c.setLineDash?.([])
  box(c, -body / 2 - 7, -10, body + 14, 10, 5, trim, ink, 2.5)
  box(c, -8, -12, 16, 10, 3, gold, ink, 2)
  bag.mask.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '1') continue
      const left = i * size - width / 2 + 1
      const top = j * size + 1
      const patch = bag.id === 'patch' && (i + j) % 2 === 0
      box(c, left, top, size - 2, size - 2, 3, patch ? '#ffc180' : lining, ink, 1.4)
      stroke(c, '#fff9dc', 1.5, [left + 3, top + 5], [left + 3, top + 3, left + 7, top + 3])
    }
  })
  c.restore()
}

function shop(ui: UI, app: Session, close: () => void) {
  const { c } = ui
  const p = app.profile
  ui.sheet(71, 41, 818, 448, '口袋商店', close)
  coins(c, p.coins, 101, 68)
  const cost = upgrades.find(u => u.id === 'U1')!.cost
  bags.forEach((bag, i) => {
    const x = 189 + 194 * i
    const owned = p.ownedBags.includes(bag.id)
    const wearing = p.bag === bag.id
    const craft = bag.id === 'patch' && !owned
    const short = !owned && !craft && p.coins < bag.price
    box(c, x - 88, 102, 182, 316, 8, 'rgba(31,23,21,0.22)')
    inkBox(c, x - 91, 97, 182, 316, 8, wearing ? '#dfecea' : palette.cream, wearing ? palette.tealDark : ink, wearing ? 3.4 : 2.5)
    text(c, bag.name, x, 120, 21, ink)
    if (wearing) {
      spark(c, x - 61, 120, 7, palette.tealDark)
      spark(c, x + 61, 120, 7, palette.tealDark)
    }
    previewBag(c, bag, x)
    const shape = `${bag.mask[0].length}×${bag.mask.length}`
    text(c, `${shape}  ·  ${cellCount(bag.id)} 格`, x, 303, 20, ink)
    if (wearing) {
      inkBox(c, x - 76, 349, 152, 47, 7, palette.teal, ink, 2.6)
      paw(c, x - 41, 373, 0.78, ink)
      text(c, '已装备', x + 13, 373, 19, ink)
      return
    }
    if (craft) {
      text(c, `${cost.coins} 米币 + 棉絮 ×${has(cost.items, 'lint')}`, x, 330, 16, palette.terracottaDark)
      ui.button(x - 76, 350, 152, 43, '去升级', () => {
        app.panel = 'upgrades'
      }, 'plain')
      return
    }
    if (short) text(c, `还差 ${bag.price - p.coins} 米币`, x, 330, 16, palette.terracottaDark)
    const label = owned ? '换上' : `${bag.price} 米币购买`
    ui.button(x - 76, 350, 152, 43, label, () => app.equipBag(bag.id), owned ? 'teal' : short ? 'off' : 'gold')
  })
  text(c, `口袋越大，能装的格数越多。${weightHint}。`, 480, 449, 18, palette.inkSoft)
}

function inventory(ui: UI, app: Session) {
  const c = ui.c
  const p = app.profile
  const album = app.panel === 'album'
  const total = kinds(p.collection).length
  ui.sheet(92, 41, 776, 454, album ? `图鉴   ${total} / ${itemIds.length}` : '鼠窝仓库', () => {
    app.panel = 'home'
  })
  coins(c, p.coins, 118, 67)
  itemIds.forEach((kind, i) => {
    const x = 121 + (i % 6) * 121
    const y = 98 + Math.floor(i / 6) * 86
    const n = has(p.stash, kind)
    const unlocked = album ? has(p.collection, kind) > 0 : n > 0
    const active = app.selected === kind
    inkBox(c, x, y, 111, 77, 6, active ? '#d6ecee' : palette.cream, active ? palette.tealDark : ink, active ? 3 : 1.8)
    c.globalAlpha = unlocked ? 1 : 0.42
    itemIcon(c, kind, x + 55, y + 27, 1.15)
    text(c, items[kind].name, x + 55, y + 59, 16, ink)
    const { w, h } = dimensions(kind)
    for (let j = 0; j < h; j++) {
      for (let k = 0; k < w; k++) {
        box(c, x + 8 + 7 * k, y + 8 + 7 * j, 6, 6, 1.2, palette.creamWarm, ink, 1.2)
      }
    }
    c.globalAlpha = 1
    if (n && !album) text(c, `${n}`, x + 95, y + 17, 16, ink)
    if (app.carry === kind && !album) text(c, '带', x + 95, y + 37, 15, palette.tealDark)
    ui.zone(x, y, 111, 77, () => {
      app.selected = kind
    })
  })
  const kind = app.selected
  if (album) {
    const map = levelOf(p)
    const sources = kind ? map.sites.filter(s => kind in poolOf(s).weights).map(s => s.name) : []
    text(c, kind ? `${items[kind].name}  ·  ${itemSize(kind)}` : '点一点，看看它们藏在哪里', 480, 383, 20, ink)
    text(
      c,
      sources.length ? `${map.name}  ·  ${sources.slice(0, 5).join('、')}${sources.length > 5 ? '等' : ''}` : `单趟纪录   ${p.best?.value ?? 0} 米币`,
      480,
      431,
      19,
      '#8a4129',
      'center',
      '',
      0,
      687
    )
    return
  }
  const owned = kind && has(p.stash, kind) > 0
  text(
    c,
    kind
      ? `${items[kind].name}  ·  ${itemSize(kind)}  ·  ${items[kind].price} 米币`
      : `${bagOf(p.bag).name} ${cellCount(p.bag)} 格  ·  出洞可带一件收藏品`,
    480,
    381,
    19,
    ink
  )
  ui.button(
    127,
    418,
    212,
    46,
    kind && app.carry === kind ? '取消带入' : '下次带入',
    () => {
      app.carry = app.carry === kind ? undefined : kind
    },
    owned ? 'green' : 'off'
  )
  ui.button(374, 418, 212, 46, '卖掉一件', () => app.sell(kind), owned ? 'gold' : 'off')
  ui.button(621, 418, 212, 46, '全部出售', () => app.sell(), 'plain')
}

function workshop(ui: UI, app: Session) {
  const c = ui.c
  ui.sheet(111, 66, 738, 412, '鼠窝升级', () => {
    app.panel = 'home'
  })
  coins(c, app.profile.coins, 134, 94)
  ui.button(672, 79, 114, 35, '口袋商店', () => {
    app.panel = 'shop'
  }, 'green', 17)
  const effects = [`解锁 ${cellCount('patch')} 格拼布口袋`, '出发时的饱食度提高至 95', '冲刺后等待 1 秒就能恢复体力']
  upgrades.forEach((upgrade, i) => {
    const y = 138 + i * 104
    const bought = app.profile.upgrades.includes(upgrade.id)
    inkBox(c, 139, y, 682, 90, 8, palette.cream, ink, 2.4)
    const kind = kinds(upgrade.cost.items)[0]
    if (!i) pack(c, 186, y + 44, 1.45)
    else itemIcon(c, kind, 186, y + 44, 1.37)
    text(c, upgrade.name, 228, y + 27, 23, ink, 'left')
    text(c, effects[i], 228, y + 61, 17, palette.inkSoft, 'left')
    text(
      c,
      `${items[kind].name} ${has(app.profile.stash, kind)}/${has(upgrade.cost.items, kind)}`,
      546,
      y + 44,
      17,
      ink
    )
    ui.button(
      635,
      y + 20,
      161,
      46,
      bought ? '已升级' : `${upgrade.cost.coins} 米币升级`,
      () => app.buy(upgrade.id),
      bought ? 'off' : 'gold',
      18
    )
  })
}

export function homePanel(ui: UI, app: Session) {
  const c = ui.c
  const close = () => {
    app.panel = 'home' as const
  }
  if (app.panel === 'album' || app.panel === 'stash') return inventory(ui, app)
  if (app.panel === 'maps' || app.panel === 'routes') {
    const p = app.profile
    paperBackdrop(c, -480, -270, 1920, 1080, 'blush')
    ui.topBar(-480, 0, 1920, 52)
    flourish(c, 944, 65, 0.72, true, true)
    portrait(c, 36, 26, 38)
    text(c, config.title, 66, 27, 22, ink, 'left')
    coin(c, 182, 26, 13)
    text(c, `${p.coins}`, 204, 27, 21, ink, 'left')
    const backX = ui.menuBottom > 8 ? 806 : 916
    pack(c, backX - 178, 26, 0.72)
    text(c, `${bagOf(p.bag).name} ${cellCount(p.bag)} 格`, backX - 154, 27, 17, ink, 'left')
    ui.backButton(backX, 26, () => {
      app.panel = app.panel === 'routes' ? 'maps' : 'home'
    })
    return departureBoard(ui, app)
  }
  if (app.panel === 'upgrades') return workshop(ui, app)
  if (app.panel === 'shop') return shop(ui, app, close)
  if (app.panel === 'gear') {
    ui.sheet(71, 41, 818, 448, '外带装备', close)
    coins(c, app.profile.coins, 101, 68)
    return gearPanel(ui, app)
  }
  if (app.panel === 'guide') {
    ui.sheet(134, 53, 692, 430, '出洞指南', close)
    const list = [
      '移动右侧「转镜」摇杆环绕镜头，上下调俯角；拖动画面也可转动，点指南针回正。',
      '轻推摇杆蹑行，按住冲刺加速。点搜点走近，再点搜索。',
      '绿色脚印标出巡逻轨迹，音纹指向最近的脚步声。',
      '点「背包」看状态和装备，搜到的物品可拖入中间的空格。',
      `物品按尺寸占格。${weightHint}。`,
      '能钻进软垫躲藏。咬开鼠道会激怒巡逻的人。',
      '在路线页买钥匙卡，靠近同号门刷卡能开捷径或珍藏室。',
      `地图每局刷新任务，找齐标记物或在任一圈内连续驻守 ${rules.mission.guardSec} 秒。`,
      `在出口长按回家。完成本局任务并回窝可得 ${rules.mission.coins} 米币。`,
    ]
    list.forEach((s, i) => {
      paw(c, 185, 115 + 35 * i, 0.8, '#a34a29')
      text(c, s, 213, 115 + 35 * i, 19, ink, 'left', '', 0, 580)
    })
    if (__WEB__) text(c, 'WASD 移动   IJKL 转镜头   C 回正   Shift 冲刺   E 互动   Q 钻入   R 咬   B 背包   M 地图', 480, 438, 16, '#964a29')
    else text(c, '搜索时，双击物品可装入背包或放回当前容器。', 480, 438, 17, '#91432b')
  }
  if (__DEBUG__ && app.panel === 'debug') {
    ui.sheet(108, 72, 744, 396, config.slice.name, close)
    text(c, '使用临时仓库，每次重玩都会重置。', 480, 143, 19, ink)
    const labels = ['墙洞出发', '点心柜', '厨房窄缝', '宝贝匣', '沙发坐垫', '红装试玩']
    scenarios.forEach((start, i) => {
      if (start === 'kitchen' || start === 'hotelGate' || start === 'metroGate' || start === 'hotelLobby') {
        const names = { kitchen: '家 · 厨房米桶', hotelGate: '酒店 · H1 传菜口', hotelLobby: '酒店 · 大堂前台', metroGate: '地铁 · M2 失物库' }
        const left = 133 + (i - labels.length) * 176
        ui.button(left, 301, 165, 58, names[start], () => app.launch(start), start === 'hotelLobby' ? 'red' : 'teal', 18)
        return
      }
      const x = 133 + 117 * i
      const color = start === 'sensors' ? 'red' : start === 'treasure' || start === 'sofa' ? 'gold' : 'green'
      ui.button(x, 174, 108, 58, labels[i], () => app.launch(start), color, 20)
      const data = config.slice[start]
      const load = data.slots.reduce((n, kind) => n + items[kind as ItemId].slots, 0)
      text(c, `${rules.limitSec - data.elapsedSec} 秒 · 负重 ${load}`, x + 54, 259, 15, ink, 'center', '', 0, 106)
    })
    text(c, '酒店和地铁试玩已配齐钥匙卡，可探索整张地图。', 480, 397, 18, ink)
    text(c, '到大堂点「前台抽屉」搜索，或在读卡器旁刷卡通行。', 480, 429, 17, '#924c32')
  }
}

export function receipt(ui: UI, app: Session) {
  const c = ui.c
  const r = app.profile.receipt!
  const ok = r.outcome === 'extracted'
  const map = levelOf(r)
  const titles = { extracted: '平安回窝', caught: `被${map.keeper}捉住了`, timeout: '时间到了', abandoned: '放弃了本局' }
  const groups = [...new Set(r.items.map(item => item.kind))]
  const compact = groups.length > 7
  const width = compact ? 774 : 650
  ui.sheet(480 - width / 2, 72, width, 398, `${map.name} · ${titles[r.outcome]}`)
  const result = ok ? `从 ${r.exit} 带回` : '丢失'
  const label = `${result} ${r.items.length} 件  ·  占 ${usedCells(r.items)} 格  ·  负重 ${slots(r.items)}`
  text(c, ok ? `${label}  ·  新收获 ${r.value} 米币` : label, 480, 151, 21, ink)
  const columns = compact ? Math.ceil(groups.length / 2) : groups.length
  groups.forEach((kind, i) => {
    const row = Math.floor(i / columns)
    const length = Math.min(columns, groups.length - row * columns)
    const x = 480 + (i % columns - (length - 1) / 2) * (compact ? 79 : 83)
    const y = compact ? 194 + row * 66 : 223
    const n = count(r.items, kind)
    itemIcon(c, kind, x, y, compact ? 0.95 : 1.35)
    if (n > 1) text(c, `×${n}`, x + 19, y + 10, 16, ink, 'center', paper, 4)
    text(c, items[kind].name, x, y + (compact ? 29 : 45), 16, ink)
  })
  if (!r.items.length) text(c, '空空的口袋', 480, 237, 21, '#a55f38')
  text(c, `${r.elapsed} 秒    ${r.route.join(' → ')}`, 480, 315, 17, '#86402a', 'center', '', 0, width - 74)
  if (r.mission) {
    const { type, progress, goal, coins } = r.mission
    const label = type === 'find' ? `寻物 ${progress}/${goal} 件` : `驻守 ${progress}/${goal} 秒`
    const bonus = progress < goal ? '任务未完成' : ok ? `任务奖励 +${coins} 米币` : '未能带回奖励'
    text(c, `${label}   ·   ${bonus}`, 480, 340, 18, coins ? '#247863' : '#a14431')
  }
  ui.button(209, 369, 246, 57, '回鼠窝', () => app.home(), 'plain', 22)
  ui.button(505, 369, 246, 57, '再跑一趟', () => app.launch(app.start), 'gold', 22)
}
