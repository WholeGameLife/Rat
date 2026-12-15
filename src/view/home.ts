import type { Session } from '../app'
import {
  canCarry,
  config,
  has,
  itemIds,
  items,
  kinds,
  map,
  poolOf,
  quests,
  rules,
  slots,
  upgrades,
} from '../core/config'
import { missing, modifiers } from '../core/profile'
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

export function home(ui: UI, app: Session, edge: number, top: number) {
  const { c } = ui
  const p = app.profile
  const q = quests[p.quest]
  const ready = q && !kinds(missing(p)).length
  const preview = app.start !== 'normal'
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
      preview ? '退出试玩' : '五格试玩',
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
    text(c, `带入${items[app.carry].name} · 占 ${items[app.carry].slots} 格`, 245, 348, 16, paper, 'center', ink, 4)
  if (!preview) {
    for (const [i, name] of ['仓库', '图鉴', '升级'].entries()) {
      const a = 118 + i * 127
      box(c, a - 54, 464, 108, 44, 20, '#49252ce6', '#cd824a', 2.5)
      const icon = [pack, book, upgradeIcon][i]
      icon(c, a - 25, 483)
      text(c, name, a + 16, 486, 19, paper)
      ui.zone(a - 55, 453, 110, 60, () => {
        app.panel = (['stash', 'album', 'upgrades'] as const)[i]
        app.selected = app.carry
      })
    }
  } else text(c, '五格回家 · 临时鼠窝', 245, 481, 18, paper, 'center', ink, 4)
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
    c.globalAlpha = 1
    if (n && !album) text(c, `${n}`, x + 95, y + 17, 16, ink)
    if (app.carry === kind && !album) text(c, '带', x + 15, y + 16, 15, '#177358')
    ui.zone(x, y, 111, 77, () => {
      app.selected = kind
    })
  })
  const kind = app.selected
  if (album) {
    const sources = kind ? map.sites.filter(s => kind in poolOf(s).weights).map(s => s.name) : []
    text(c, kind ? `${items[kind].name}可能藏在` : '点一点，看看它们藏在哪里', 480, 383, 20, ink)
    text(
      c,
      sources.join('、') || `单趟纪录   ${p.best?.value ?? 0} 米币`,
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
  const selected = kind ? items[kind] : undefined
  text(
    c,
    selected
      ? `${selected.name}  ·  ${selected.slots} 格  ·  ${selected.price} 米币${selected.satiety ? `  ·  饱食 +${selected.satiety}` : ''}`
      : `出洞可带一件食物或玻璃珠，口袋共 ${modifiers(p)['run.pocketSlots']} 格`,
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
  const effects = ['口袋变为 7 格，窄缝仍限 4 格', '出发时的饱食度提高至 95', '冲刺后等待 1 秒就能恢复体力']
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
  if (app.panel === 'guide') {
    ui.sheet(134, 72, 692, 391, '出洞指南', close)
    const list = [
      '左手轻推蹑行，按住冲刺加速。小心拖鞋靠近。',
      '轻翻更安静。物品逐格出现，点一下先拿，跑开能续搜。',
      '钻进沙发或枕垫躲藏。靠近门牙标记能咬出双向鼠道。',
      '咬得越多，主人看得越远、听得越清、跑得越快。',
      `咬通 ${rules.jobs.breach.goal} 处或在 ${rules.jobs.rooms.goal} 个房间搜完家具，回窝领米币。`,
      '按住时钟看地图。长按回家，A 收整兜，B 限 4 格。',
    ]
    list.forEach((s, i) => {
      paw(c, 185, 144 + 43 * i, 0.8, '#a34a29')
      text(c, s, 213, 144 + 43 * i, 19, ink, 'left', '', 0, 580)
    })
    if (__WEB__) text(c, 'WASD 移动   Shift 冲刺   E 互动   F 快翻   Q 钻入   R 咬   B 口袋   M 地图', 480, 411, 16, '#964a29')
    else text(c, '在鼠窝点选心愿，查看材料的常见位置。', 480, 410, 17, '#91432b')
  }
  if (__DEBUG__ && app.panel === 'debug') {
    ui.sheet(163, 91, 634, 352, config.slice.name, close)
    text(c, '仅开放玩具箱、手工柜、点心柜与厨房蛋钟', 480, 173, 19, ink)
    const starts = ['entry', 'searchCheckpoint', 'checkpoint'] as const
    const labels = ['墙洞出发', '点心柜', '厨房窄缝']
    starts.forEach((start, i) => {
      const x = 199 + 192 * i
      ui.button(x, 221, 179, 58, labels[i], () => app.launch(start), i === 2 ? 'gold' : 'green', 22)
      const data = config.slice[start]
      text(c, `${rules.limitSec - data.elapsedSec} 秒  ·  ${i === 0 ? 0 : i === 1 ? 4 : 5} 格`, x + 89, 313, 18, ink)
    })
    text(c, '使用临时仓库，每次重玩都会重置。', 480, 388, 17, '#924c32')
  }
}

export function receipt(ui: UI, app: Session) {
  const c = ui.c
  const r = app.profile.receipt!
  const ok = r.outcome === 'extracted'
  const titles = { extracted: '平安回窝', caught: '被主人捉住了', timeout: '时间到了', abandoned: '放弃了本局' }
  ui.sheet(155, 72, 650, 398, titles[r.outcome])
  const label = ok
    ? `从 ${r.exit} 回家   ·   带回 ${slots(r.items)} 格   ·   新收获 ${r.value} 米币`
    : `丢失 ${r.items.length} 件物品`
  text(c, label, 480, 158, 21, ink)
  r.items.forEach((item, i) => {
    const x = 480 + (i - (r.items.length - 1) / 2) * 83
    itemIcon(c, item.kind, x, 226, 1.35)
    text(c, items[item.kind].name, x, 272, 16, ink)
  })
  if (!r.items.length) text(c, '空空的口袋', 480, 237, 21, '#a55f38')
  text(c, `${r.elapsed} 秒    ${r.route.join(' → ')}`, 480, 307, 17, '#86402a', 'center', '', 0, 567)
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
