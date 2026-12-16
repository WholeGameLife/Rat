import type { Session } from '../app'
import {
  canCarry,
  config,
  count,
  has,
  itemIds,
  items,
  kinds,
  map,
  poolOf,
  quests,
  rules,
  scenarios,
  slots,
  upgrades,
  type ItemId,
} from '../core/config'
import { bagOf, bags, cellCount, dimensions, usedCells } from '../core/pocket'
import { missing } from '../core/profile'
import { gearPanel, gearSlots } from './gear'
import {
  box,
  coin,
  gold,
  gradient,
  ink,
  itemIcon,
  local,
  oval,
  pack,
  paper,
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
  box(c, x + 2, y - 16, 108, 32, 16, '#361f2bd9', '#bd7745', 2)
  coin(c, x + 11, y, 18)
  text(c, `${amount}`, x + 64, y, 20, gold)
}

const verbs = ['铺床', '摆早餐', '拼火车']
const hints = ['客厅 · 沙发坐垫', '餐厅 · 餐桌与谷物袋，厨房 · 米桶', '儿童房 · 玩具箱与手工柜']
const gapLimit = map.exits.find(exit => exit.id === 'B')!.maxSlots

function itemSize(kind: ItemId) {
  const { w, h } = dimensions(kind)
  return `${w}×${h} 格  ·  负重 ${items[kind].slots}`
}

export function home(ui: UI, app: Session, edge: number, top: number) {
  const { c } = ui
  const p = app.profile
  const q = quests[p.quest]
  const ready = q && !kinds(missing(p)).length
  const preview = __DEBUG__ && app.start !== 'normal'
  coins(c, p.coins, edge, 34)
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
    'plain',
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
      'green',
      17
    )
  }
  local(c, 245, 279, 1, 0.012)
  box(c, -161, -52, 322, 115, 18, '#3118299e')
  box(c, -161, -56, 322, 111, 18, '#d5823e', ink, 4)
  box(c, -161, -59, 322, 109, 18, gradient(c, -59, 50, '#fff1c1', '#ffdb98'), ink, 3)
  c.setLineDash?.([5, 4])
  box(c, -154, -52, 308, 95, 12, '', '#d58f53', 1.5)
  c.setLineDash?.([])
  for (const x of [-133, 133]) oval(c, x, -42, 4, 4, '#bd652f', '#804021', 1.5)
  box(c, -83, -70, 166, 33, 11, '#a44331', ink, 2.4)
  text(c, q ? '栗子的心愿' : '栗子的收藏架', 0, -53, 18, paper)
  text(c, q?.name ?? `收集进度  ${kinds(p.collection).length} / ${itemIds.length}`, 0, -13, 24, ink)
  if (q && !ready) {
    const need = kinds(q.need)
    need.forEach((kind, i) => {
      const x = -65 + i * 133
      itemIcon(c, kind, x - 39, 21, 0.78)
      text(
        c,
        `${items[kind].name} ${has(p.stash, kind)}/${has(q.need, kind)}`,
        x - 19,
        22,
        16,
        '#743527',
        'left',
        '',
        0,
        94
      )
    })
  } else if (ready) {
    text(c, `材料齐了  ·  ${verbs[p.quest]}获得 ${q.coins} 米币`, 0, 23, 16, '#854928')
  } else text(c, `单趟最高收获   ${p.best?.value ?? 0} 米币`, 0, 23, 17, '#71392b')
  c.restore()
  if (ready) ui.zone(84, 217, 322, 117, () => app.deliver())
  else if (q) ui.zone(84, 217, 322, 117, () => app.notify(hints[p.quest]))
  const label = ready ? verbs[p.quest] : preview ? '重玩本局' : '出 洞'
  const x = 245
  const y = 392 + Math.sin(app.time * 2.8) * 1.5
  const w = ready ? 222 : 245
  box(c, x - w / 2 - 3, y - 33, w + 6, 78, 36, '#4b2026a3')
  box(c, x - w / 2, y - 31, w, 71, 34, '#cb5316', ink, 4)
  box(c, x - w / 2, y - 33, w, 66, 33, gradient(c, y - 34, y + 32, '#ffeb79', '#ffc934', '#ff9f1d'), ink, 4)
  box(c, x - w / 2 + 5, y - 28, w - 10, 55, 29, '', '#fff7a0', 2.5)
  stroke(c, '#fff9c3', 4, [x - w / 2 + 19, y - 14], [x - w / 2 + 22, y - 20, x - w / 2 + 30, y - 21])
  paw(c, x - (preview && !ready ? 78 : 67), y, 1.06, '#9f451c')
  text(c, label, x + 1, y, 32, '#6f2919', 'center', '#ffed92', 3, 120)
  stroke(c, '#923619', 5, [x + 70, y - 8], [x + 79, y], [x + 70, y + 8])
  spark(c, x + w / 2 - 7, y - 24, 9)
  ui.zone(x - w / 2, y - 33, w, 71, () => (ready ? app.deliver() : app.launch(app.start, app.carry)))
  if (ready && !preview) {
    ui.button(372, 371, 75, 41, '出洞', () => app.launch('normal', app.carry), 'plain', 18)
  }
  if (app.carry)
    text(c, `带入${items[app.carry].name}  ·  ${itemSize(app.carry)}`, 245, 348, 16, paper, 'center', ink, 4)
  if (!preview) {
    gearSlots(ui, app, right, top)
    for (const [i, name] of ['仓库', '图鉴', '升级'].entries()) {
      const a = 118 + i * 127
      box(c, a - 54, 464, 108, 44, 20, '#49252ce6', '#cd824a', 2.5)
      const icon = [crate, book, upgradeIcon][i]
      icon(c, a - 25, 483)
      text(c, name, a + 16, 486, 19, paper)
      ui.zone(a - 55, 453, 110, 60, () => {
        app.panel = (['stash', 'album', 'upgrades'] as const)[i]
        app.selected = app.carry
      })
    }
    ui.button(504, 459, 234, 49, '', () => {
      app.panel = 'shop'
    }, 'green')
    pack(c, 535, 482, 1.12)
    text(c, '口袋', 585, 483, 22, '#19393c')
    box(c, 617, 468, 107, 30, 14, '#245451')
    text(c, `${bagOf(p.bag).name} ${cellCount(p.bag)}格`, 670, 483, 15, paper, 'center', '', 0, 98)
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

const fabrics = {
  cloth: ['#338479', '#88d6ac', '#dbffcd'],
  patch: ['#ae4d37', '#f49763', '#ffe8a8'],
  saddle: ['#435e82', '#79afd0', '#d2f4ec'],
  travel: ['#814465', '#d88896', '#ffe1b5'],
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
    box(c, x - 91, 101, 182, 316, 16, '#b77041')
    box(c, x - 91, 97, 182, 316, 16, wearing ? '#e1efbd' : '#ffdfa1', wearing ? '#277b62' : '#c6864e', wearing ? 3 : 2)
    text(c, bag.name, x, 120, 21, ink)
    if (wearing) {
      spark(c, x - 61, 120, 7, '#df8927')
      spark(c, x + 61, 120, 7, '#df8927')
    }
    previewBag(c, bag, x)
    const shape = `${bag.mask[0].length}×${bag.mask.length}`
    text(c, `${shape}  ·  ${cellCount(bag.id)} 格`, x, 303, 20, ink)
    if (wearing) {
      box(c, x - 76, 349, 152, 47, 18, '#276b5a', ink, 2.5)
      paw(c, x - 41, 373, 0.78, gold)
      text(c, '已装备', x + 13, 373, 19, paper)
      return
    }
    if (craft) {
      text(c, `${cost.coins} 米币 + 棉絮 ×${has(cost.items, 'lint')}`, x, 330, 16, '#8c442b')
      ui.button(x - 76, 350, 152, 43, '去升级', () => {
        app.panel = 'upgrades'
      }, 'plain')
      return
    }
    if (short) text(c, `还差 ${bag.price - p.coins} 米币`, x, 330, 16, '#9c3028')
    const label = owned ? '换上' : `${bag.price} 米币购买`
    ui.button(x - 76, 350, 152, 43, label, () => app.equipBag(bag.id), owned ? 'green' : short ? 'off' : 'gold')
  })
  text(c, `物品按尺寸占格  ·  负重达到 ${rules.heavyFromSlots} 会减速  ·  厨房窄缝限重 ${gapLimit}`, 480, 449, 18, '#80402b')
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
    box(c, x, y, 111, 77, 12, active ? '#ffca69' : '#eabe80', active ? '#b35027' : '#c1844f', active ? 3 : 1.5)
    c.globalAlpha = unlocked ? 1 : 0.42
    itemIcon(c, kind, x + 55, y + 27, 1.15)
    text(c, items[kind].name, x + 55, y + 59, 16, ink)
    const { w, h } = dimensions(kind)
    for (let j = 0; j < h; j++) {
      for (let k = 0; k < w; k++) {
        box(c, x + 8 + 7 * k, y + 8 + 7 * j, 6, 6, 1.4, '#fff2bf', '#80412f', 1.2)
      }
    }
    c.globalAlpha = 1
    if (n && !album) text(c, `${n}`, x + 95, y + 17, 16, ink)
    if (app.carry === kind && !album) text(c, '带', x + 95, y + 37, 15, '#177358')
    ui.zone(x, y, 111, 77, () => {
      app.selected = kind
    })
  })
  const kind = app.selected
  if (album) {
    const sources = kind ? map.sites.filter(s => kind in poolOf(s).weights).map(s => s.name) : []
    text(c, kind ? `${items[kind].name}  ·  ${itemSize(kind)}` : '点一点，看看它们藏在哪里', 480, 383, 20, ink)
    text(
      c,
      sources.length ? `藏在：${sources.join('、')}` : `单趟纪录   ${p.best?.value ?? 0} 米币`,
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
  const satiety = kind && items[kind].satiety
  text(
    c,
    kind
      ? `${items[kind].name}  ·  ${itemSize(kind)}  ·  ${items[kind].price} 米币${satiety ? `  ·  饱食 +${satiety}` : ''}`
      : `${bagOf(p.bag).name} ${cellCount(p.bag)} 格  ·  出洞可带一件食物或玻璃珠`,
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
    owned && canCarry(kind) ? 'green' : 'off'
  )
  ui.button(374, 418, 212, 46, '卖掉一件', () => app.sell(kind), owned ? 'gold' : 'off')
  ui.button(621, 418, 212, 46, '出售委托外物品', () => app.sell(), 'plain')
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
  const effects = [`解锁 ${cellCount('patch')} 格，窄缝限重 ${gapLimit}`, '出发时的饱食度提高至 95', '冲刺后等待 1 秒就能恢复体力']
  upgrades.forEach((upgrade, i) => {
    const y = 138 + i * 104
    const bought = app.profile.upgrades.includes(upgrade.id)
    box(c, 139, y, 682, 90, 16, '#edc185', '#ba7945', 2)
    const kind = kinds(upgrade.cost.items)[0]
    if (!i) pack(c, 186, y + 44, 1.45)
    else itemIcon(c, kind, 186, y + 44, 1.37)
    text(c, upgrade.name, 228, y + 27, 23, ink, 'left')
    text(c, effects[i], 228, y + 61, 17, '#864732', 'left')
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
      '左手轻推蹑行，按住冲刺加速。',
      '绿色脚印显示主人走过的路线，音纹指向他的脚步声。',
      '灰格标出物品大小。越稀有，翻找越久，揭晓后就能拿。',
      `物品按尺寸占格。负重达到 ${rules.heavyFromSlots} 会减速，换大口袋能多装。`,
      '钻进沙发或枕垫躲藏。靠近门牙标记能咬出双向鼠道。',
      '咬得越多，主人看得越远、听得越清、跑得越快。',
      `咬通 ${rules.jobs.breach.goal} 处或在 ${rules.jobs.rooms.goal} 个房间搜完家具，回窝领米币。`,
      `按住时钟看地图。长按回家，A 不限重，B 窄缝限重 ${gapLimit}。`,
    ]
    list.forEach((s, i) => {
      paw(c, 185, 121 + 39 * i, 0.8, '#a34a29')
      text(c, s, 213, 121 + 39 * i, 19, ink, 'left', '', 0, 580)
    })
    if (__WEB__) text(c, 'WASD 移动   Shift 冲刺   E 互动   F 快翻   Q 钻入   R 咬   B 口袋   M 地图', 480, 438, 16, '#964a29')
    else text(c, '在鼠窝点选心愿，查看材料的常见位置。', 480, 438, 17, '#91432b')
  }
  if (__DEBUG__ && app.panel === 'debug') {
    ui.sheet(108, 91, 744, 352, config.slice.name, close)
    text(c, '使用临时仓库，每次重玩都会重置。', 480, 166, 19, ink)
    const labels = ['墙洞出发', '点心柜', '厨房窄缝', '宝贝匣', '沙发坐垫', '红装试玩']
    scenarios.forEach((start, i) => {
      const x = 133 + 117 * i
      const color = start === 'sensors' ? 'red' : start === 'treasure' || start === 'sofa' ? 'gold' : 'green'
      ui.button(x, 205, 108, 58, labels[i], () => app.launch(start), color, 20)
      const data = config.slice[start]
      const load = data.slots.reduce((n, kind) => n + items[kind as ItemId].slots, 0)
      text(c, `${rules.limitSec - data.elapsedSec} 秒 · 负重 ${load}`, x + 54, 295, 15, ink, 'center', '', 0, 106)
    })
    text(c, '宝贝匣可逐件翻找，沙发坐垫可钻入藏身、咬通穿行。', 480, 349, 17, '#924c32')
    text(c, `厨房窄缝限重 ${gapLimit}，负重 ${rules.heavyFromSlots} 起会减速。`, 480, 388, 17, '#924c32')
  }
}

export function receipt(ui: UI, app: Session) {
  const c = ui.c
  const r = app.profile.receipt!
  const ok = r.outcome === 'extracted'
  const titles = { extracted: '平安回窝', caught: '被主人捉住了', timeout: '时间到了', abandoned: '放弃了本局' }
  const groups = [...new Set(r.items.map(item => item.kind))]
  const compact = groups.length > 7
  const width = compact ? 774 : 650
  ui.sheet(480 - width / 2, 72, width, 398, titles[r.outcome])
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
  if (r.jobs) {
    const bonus = ok ? `任务奖励 +${r.jobs.coins} 米币` : '未能带回奖励'
    text(c, `咬通 ${r.jobs.breaches} 处   ·   搜过 ${r.jobs.rooms} 间   ·   ${bonus}`, 480, 340, 18, ok ? '#247863' : '#a14431')
  }
  ui.button(209, 369, 246, 57, '回鼠窝', () => app.home(), 'plain', 22)
  const ready = quests[app.profile.quest] && !kinds(missing(app.profile)).length
  ui.button(
    505,
    369,
    246,
    57,
    ready ? '回窝交付' : '再跑一趟',
    () => {
      if (ready) {
        app.home()
        if (!app.error) app.deliver()
      } else app.launch(app.start)
    },
    'gold',
    22
  )
}
