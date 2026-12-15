import type { Session } from '../app'
import { has, hz, items, map, quests, rules, slots, type Item, type ItemId } from '../core/config'
import { foundLoot } from '../core/sim'
import { box, gold, gradient, ink, itemIcon, local, oval, paper, paw, spark, stroke, tau, text, type Ctx } from './paint'
import type { UI } from './widgets'

const tiers = [
  ['#fff4ce', '#edc28d', '#ae6941'],
  ['#d5ffde', '#83d6ba', '#378879'],
  ['#efe2ff', '#c0a2e4', '#845994'],
  ['#fff7a8', '#ffb83f', '#c8692e'],
]

export function lootCard(
  ui: UI, x: number, y: number, item: Item, quest: boolean, picked: boolean, age: number, take: () => void
) {
  const c = ui.c
  const def = items[item.kind]
  const tier = rules.rarityPriceFloors.filter(price => def.price >= price).length - 1
  const [top, base, rim] = tiers[tier]
  const u = Math.min(1, age / 0.36)
  const pop = Math.sin(Math.PI * u)
  local(c, x, y + 58, 1 + 0.04 * pop)
  box(c, -43, -58, 86, 116, 13, gradient(c, -58, 58, top, base), picked ? '#d62d26' : rim, picked ? 4 : 2.5)
  box(c, -39, -54, 78, 108, 10, '', '#fff8dbad', 1.5)
  box(c, -37, -52, 31, 19, 7, '#41263acf')
  text(c, `${def.slots}格`, -21, -42, 13, paper)
  if (quest) text(c, '需', 25, -42, 15, '#a1332b')
  itemIcon(c, item.kind, 0, -10 - 6 * pop, 1.05 + 0.32 * pop)
  text(c, def.name, 0, 20, 16, ink, 'center', '', 0, 77)
  text(c, `${def.price} 米币`, 0, 41, 14, '#793e2c')
  if (u < 1) {
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7
      const r = 13 + 35 * u
      spark(c, Math.cos(a) * r, -9 + Math.sin(a) * r, 8 * pop, '#fffde5')
    }
  }
  c.restore()
  ui.zone(x - 43, y, 86, 116, take)
}

function covered(c: Ctx, x: number, y: number, progress: number, t: number, debris: ItemId) {
  const active = progress >= 0
  local(c, x, y)
  box(c, -43, 0, 86, 116, 13, active ? '#794733' : '#3d2331', active ? gold : '#99644d', 2)
  c.setLineDash?.([4, 5])
  box(c, -37, 6, 74, 104, 9, '', active ? '#ffc75a88' : '#efc79b55', 1.5)
  c.setLineDash?.([])
  if (!active) {
    text(c, '?', 0, 58, 39, '#d9a77599')
    c.restore()
    return
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    const r = 15 + progress * 15
    itemIcon(c, debris, Math.cos(a) * r, 54 + Math.sin(a) * r, 0.68 - 0.36 * progress)
  }
  // The paw follows the arc of the magnifying glass as the mouse digs through this slot.
  local(c, 13 * Math.sin(t), 48 + 10 * Math.cos(t * 1.6), 1, 0.2 * Math.cos(t))
  stroke(c, ink, 12, [11, 13], [25, 30])
  stroke(c, '#da7c42', 7, [11, 13], [25, 30])
  oval(c, 0, 0, 19, 19, '#b5ede2cc', ink, 6)
  oval(c, 0, 0, 19, 19, '', '#ffdd80', 3)
  stroke(c, '#fff9df', 3, [-12, -4], [-10, -10, -4, -12])
  paw(c, 2, 2, 0.75, '#6b3a3e')
  c.restore()
  box(c, -31, 97, 62, 6, 3, '#301c28')
  box(c, -31, 97, 62 * progress, 6, 3, gold)
  c.restore()
}

export function searchPanel(ui: UI, app: Session, right: number, mid: number) {
  const { run } = app
  const action = run.action!
  const site = map.sites.find(s => s.id === action.id)!
  const container = run.containers[site.id]
  const { order, done } = container.search!
  const loot = foundLoot(container)
  const need = quests[run.quest]?.need ?? {}
  const progress = action.elapsed / action.duration
  const seconds = (action.duration - action.elapsed) / hz
  const c = ui.c
  const x = right - 171
  const y = mid - 117
  box(c, x - 156, y + 5, 312, 244, 22, '#21101d99')
  box(c, x - 156, y, 312, 244, 22, '#492736f7', '#e7a662', 3)
  c.setLineDash?.([5, 5])
  box(c, x - 149, y + 7, 298, 230, 16, '', '#b67250', 1.4)
  c.setLineDash?.([])
  text(c, `${action.fast ? '快翻' : '轻翻'} · ${site.name}`, x - 132, y + 31, 18, paper, 'left', '', 0, 195)
  text(c, `${seconds.toFixed(1)} 秒`, x + 132, y + 31, 17, gold, 'right')
  ui.zone(x - 156, y, 312, 244, () => {})
  order.forEach((id, i) => {
    const cx = x + (i - (order.length - 1) / 2) * 95
    const top = y + 52
    const item = loot.find(a => a.id === id)
    if (item) {
      const age = (action.elapsed - (action.duration * (i + 1)) / order.length) / hz
      lootCard(ui, cx, top, item, !!has(need, item.kind), false, age, () => app.take(item, site.id))
    } else if (i < done) {
      box(c, cx - 43, top, 86, 116, 13, '#33202b', '#78b898', 2)
      paw(c, cx, top + 41, 1.2, '#94e8bc')
      text(c, '已装袋', cx, top + 78, 16, '#94e8bc')
    } else {
      const debris = site.pool === 'soft' || site.pool === 'basket' ? 'lint' : 'crumb'
      covered(c, cx, top, progress * order.length - i, app.time * (action.fast ? 12 : 7), debris)
    }
  })
  box(c, x - 134, y + 181, 268, 7, 4, '#281824')
  box(c, x - 134, y + 181, 268 * progress, 7, 4, gold)
  text(c, `口袋 ${slots(run.pocket)}/${run.capacity}`, x - 131, y + 212, 16, paper, 'left')
  text(c, loot.length ? '点物品先装袋' : '移动可中断', x + 132, y + 212, 16, gold, 'right')
}
