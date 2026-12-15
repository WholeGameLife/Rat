import type { BagDrag, Session } from '../app'
import { has, items, map, price, quests, rarity, rules, slots, type Item, type ItemId } from '../core/config'
import { lootGrid, type LootGrid } from '../core/lootGrid'
import { bagOf, cellCount, dimensions, insideBag, overlaps, usedCells, type Placement } from '../core/pocket'
import type { Screen } from '../platform/host'
import { box, coin, dark, gold, gradient, ink, itemIcon, local, oval, pack, paper, paw, spark, stroke, tau, text, type Ctx } from './paint'
import type { UI } from './widgets'

const tiers = [
  ['#fff4ce', '#edc28d', '#ae6941'],
  ['#d5ffde', '#83d6ba', '#378879'],
  ['#efe2ff', '#c0a2e4', '#845994'],
  ['#fff7a8', '#ffb83f', '#c8692e'],
]

const mint = '#9af0cd'
const panelWidth = 666
const panelHeight = 454

function layout(app: Session, screen: Screen) {
  // Leave room for the HUD, joystick and WeChat menu, even on a short landscape screen.
  const availableWidth = screen.width - 2 * screen.edge - 248 - 20
  const availableHeight = screen.height - screen.menuBottom - 18
  const zoom = Math.min(1, availableWidth / panelWidth, availableHeight / panelHeight)
  const x = (screen.width - screen.edge - 20) / zoom - panelWidth
  const y = Math.max((screen.height - panelHeight * zoom) / 2, screen.menuBottom + 2) / zoom
  const { mask } = bagOf(app.run.bag)
  const cols = mask[0].length
  const rows = mask.length
  const size = Math.floor(282 / Math.max(cols, rows))
  const left = x + 498 - size * cols / 2
  const top = y + 210 - size * rows / 2
  return { x, y, cols, rows, size, left, top, mask, zoom }
}

type Grid = ReturnType<typeof layout>

function gridPoint(grid: Grid, x: number, y: number) {
  return {
    col: (x / grid.zoom - grid.left) / grid.size,
    row: (y / grid.zoom - grid.top) / grid.size,
  }
}

function startDrag(app: Session, item: Item, id: number, x: number, y: number, grabX = 0.5, grabY = 0.5) {
  if (app.picked !== item.id) app.selectItem(item)
  app.drag = { id, startX: x, startY: y, x, y, grabX, grabY, moved: false }
}

export function dragItem(drag: BagDrag, x: number, y: number) {
  drag.x = x
  drag.y = y
  if (Math.hypot(x - drag.startX, y - drag.startY) > 7) drag.moved = true
}

function dropTarget(grid: Grid, drag: BagDrag, item: Item, rotated: boolean): Placement | undefined {
  const { w, h } = dimensions(item.kind, rotated)
  const { col, row } = gridPoint(grid, drag.x, drag.y)
  if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return
  // Snap to the closest edge so the first and last row remain easy to reach on a phone.
  const x = Math.max(0, Math.min(grid.cols - w, Math.round(col - drag.grabX * w)))
  const y = Math.max(0, Math.min(grid.rows - h, Math.round(row - drag.grabY * h)))
  return { x, y, rotated }
}

export function endDrag(app: Session, screen: Screen, x: number, y: number, cancel: boolean) {
  const drag = app.drag
  app.drag = undefined
  if (cancel || !drag || app.panel !== 'bag') return
  dragItem(drag, x, y)
  if (!drag.moved) return
  const item = app.bagSelection
  if (!item) return
  const at = dropTarget(layout(app, screen), drag, item, app.rotated)
  if (at) app.placeItem(item, at)
}

const grades = ['普通', '优良', '稀有', '珍藏']
const accents = [paper, mint, '#e1bbff', gold]

function palette(kind: ItemId) {
  return tiers[rarity(kind)]
}

type Tile = { x: number; y: number; w: number; h: number; size: number }

function seams(c: Ctx, tile: Tile, color: string) {
  const { x, y, w, h, size } = tile
  for (let i = 1; i < w; i++) {
    const xx = x + i * size
    stroke(c, color, 1.5, [xx, y + 5], [xx, y + h * size - 5])
  }
  for (let i = 1; i < h; i++) {
    const yy = y + i * size
    stroke(c, color, 1.5, [x + 5, yy], [x + w * size - 5, yy])
  }
}

function covered(c: Ctx, tile: Tile, progress: number, time: number) {
  const { x, y, size, w, h } = tile
  const width = w * size
  const height = h * size
  const cx = x + width / 2
  const cy = y + height / 2
  const active = progress >= 0
  const border = active ? gold : '#a5a1aa'
  box(c, x + 2, y + 2, width - 4, height - 4, 8, gradient(c, y, y + height, '#767680', '#545361'), border, active ? 3 : 1.5)
  box(c, x + 5, y + 5, width - 10, height - 10, 6, '', '#e6edf02b', 1.4)
  seams(c, tile, '#2f314577')
  const label = w + '×' + h
  if (!active) {
    box(c, cx - 18, cy - 11, 36, 22, 7, '#393a49bd')
    text(c, label, cx, cy, 14, '#e5e5ed')
    return
  }

  // Each pass follows the current item, independently of the remaining loot.
  const small = Math.min(width, height) < 64
  const scale = Math.min(1.05, (Math.min(width, height) - 14) / 56)
  const sweep = (1 - Math.cos(time * 0.8)) / 2
  const sy = y + 10 + sweep * (height - 20)
  box(c, x + 6, sy - 5, width - 12, 10, 4, '#fffadb1f')
  stroke(c, '#fff4b770', 1.8, [x + 8, sy], [x + width - 8, sy])
  const mx = cx + (width - 52 * scale) * 0.33 * Math.sin(time)
  const my = cy - 4 + (height - 56 * scale) * 0.28 * Math.cos(time * 1.4)
  local(c, mx, my, scale, 0.16 * Math.cos(time))
  stroke(c, ink, 11, [8, 10], [20, 23])
  stroke(c, '#ea8b40', 6, [8, 10], [20, 23])
  oval(c, -2, -2, 17, 17, '#b5ede2e0', ink, 6)
  oval(c, -2, -2, 17, 17, '', '#ffe58e', 3)
  stroke(c, '#fff9df', 2.5, [-12, -6], [-11, -11, -7, -13])
  paw(c, -1, -1, 0.7, '#593442')
  c.restore()
  if (width >= 96 || height >= 112) {
    box(c, x + 8, y + 8, 39, 21, 6, '#332f3cdd')
    text(c, label, x + 27, y + 19, 14, paper)
  }
  const barH = small ? 4 : 6
  box(c, x + 8, y + height - barH - 7, width - 16, barH, 3, '#2e2533')
  box(c, x + 8, y + height - barH - 7, (width - 16) * progress, barH, 3, gold)
}

function revealed(ui: UI, app: Session, tile: Tile, item: Item) {
  const c = ui.c
  const { x, y, w, h, size } = tile
  const width = w * size
  const height = h * size
  const cx = x + width / 2
  const cy = y + height / 2
  const grade = rarity(item.kind)
  const [top, base, rim] = tiers[grade]
  const picked = app.picked === item.id
  const age = app.lastFind?.id === item.id ? app.time - app.lastFind.time : Infinity
  const u = Math.min(1, age / (0.32 + grade * 0.13))
  const pop = Math.sin(Math.PI * u)
  const showName = height >= 62 && width >= 54
  const showTag = height >= 105 && width >= 60
  const caption = showName ? 18 : 0
  const tag = showTag ? 20 : 0
  const iconScale = Math.min(2.1, (Math.min(width, height - caption - tag) - 9) / 39)
  const iconY = cy + (tag - caption) / 2
  const need = has(quests[app.run.quest]?.need ?? {}, item.kind)
  c.save()
  if (picked && app.drag?.moved) c.globalAlpha = 0.5
  box(c, x + 2, y + 2, width - 4, height - 4, 8, gradient(c, y, y + height, top, base), picked ? gold : rim, picked ? 4 : 2)
  box(c, x + 5, y + 5, width - 10, height - 10, 6, '', picked ? '#713322' : '#fffde5a1', 1.5)
  seams(c, tile, '#87432845')
  if (showTag) {
    box(c, x + 7, y + 7, 39, 20, 6, '#452937da')
    text(c, w + '×' + h, x + 26, y + 17, 14, paper)
  }
  if (need) {
    oval(c, x + width - 10, y + 10, 10, 10, '#9c3932', '#ffe7ae', 1.5)
    text(c, '需', x + width - 10, y + 10, 13, paper)
  }
  itemIcon(c, item.kind, cx, iconY, iconScale * (1 + 0.18 * pop))
  if (showName) text(c, items[item.kind].name, cx, y + height - 15, 15, ink, 'center', '', 0, width - 12)
  if (u < 1) {
    const count = 4 + grade * 3
    const radius = Math.min(width, height) * (0.15 + 0.48 * u)
    c.globalAlpha = pop
    box(c, x + 2, y + 2, width - 4, height - 4, 8, '#fff9e439', accents[grade], 3)
    for (let i = 0; i < count; i++) {
      const angle = i * tau / count + u * 0.45
      spark(c, cx + radius * Math.cos(angle), iconY + radius * Math.sin(angle), (4 + grade * 1.6) * pop, '#fffde4')
    }
  }
  c.restore()
  ui.zone(x, y, width, height, (id, px, py) => startDrag(app, item, id, px, py))
}

function lootBoard(ui: UI, app: Session, board: LootGrid, visible: Item[], cx: number, cy: number) {
  const { rows, cols, cells } = board
  const c = ui.c
  const size = Math.floor(Math.min(276 / cols, 202 / rows))
  const left = cx - size * cols / 2
  const top = cy - size * rows / 2
  box(c, left - 5, top - 5, cols * size + 10, rows * size + 10, 12, '#281923', '#945849', 2)
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      box(c, left + col * size + 2, top + row * size + 2, size - 4, size - 4, 6, '#432b37', '#64404b', 1.2)
    }
  }
  const action = app.run.action
  const scan = app.site ? app.run.containers[app.site].search : undefined
  const current = scan?.order[scan.done]
  const start = action?.revealAt?.[(scan?.done ?? 0) - 1] ?? 0
  const end = action?.revealAt?.[scan?.done ?? 0]
  for (const [id, cell] of Object.entries(cells)) {
    const tile = { ...cell, x: left + cell.x * size, y: top + cell.y * size, size }
    const item = visible.find(i => i.id === id)
    if (item) revealed(ui, app, tile, item)
    else if (scan) {
      const progress = action && id === current && end ? (action.elapsed - start) / (end - start) : -1
      covered(c, tile, progress, app.time * (action?.fast ? 7 : 4.8))
    }
  }
}

function finds(ui: UI, app: Session, grid: Grid) {
  const c = ui.c
  const { run, loot } = app
  const site = map.sites.find(s => s.id === app.site)
  const container = site && run.containers[site.id]
  const scan = container?.search
  const x = grid.x + 159
  const y = grid.y
  box(c, x - 159, y + 7, 318, panelHeight, 22, '#21101dbd')
  box(c, x - 159, y, 318, panelHeight, 22, gradient(c, y, y + panelHeight, '#653737', '#382032'), '#e7a662', 3)
  c.setLineDash?.([5, 5])
  box(c, x - 152, y + 7, 304, panelHeight - 14, 16, '', '#b67250', 1.4)
  c.setLineDash?.([])
  text(c, site?.name ?? '脚边的物品', x - 135, y + 32, 22, paper, 'left', '', 0, 155)
  if (scan) {
    const mode = run.action?.fast ? '快翻' : '轻翻'
    text(c, mode + '  ' + scan.done + ' / ' + scan.order.length, x + 135, y + 32, 17, gold, 'right')
  } else {
    text(c, site ? '搜索完成' : '共 ' + loot.length + ' 件', x + 135, y + 32, 17, mint, 'right')
  }
  const pages = Math.ceil(loot.length / 3)
  const page = Math.min(app.lootPage, Math.max(0, pages - 1))
  const visible = loot.slice(page * 3, page * 3 + 3)
  if (scan || visible.length) {
    const board = container?.grid ?? lootGrid(visible)
    lootBoard(ui, app, board, visible, x, y + 162)
  } else {
    paw(c, x, y + 137, 2.1, '#ad6c50')
    text(c, site ? '这里已经搜空了' : '脚边没有物品', x, y + 192, 18, '#ebbe93')
  }
  if (pages > 1) {
    const changePage = (next: number) => {
      app.lootPage = next
      if (app.picked && !run.layout[app.picked]) app.selectItem()
    }
    ui.button(x - 130, y + 277, 80, 32, '上一页', () => changePage(page - 1), page ? 'plain' : 'off', 15)
    text(c, (page + 1) + ' / ' + pages, x, y + 295, 16, paper)
    ui.button(x + 50, y + 277, 80, 32, '下一页', () => changePage(page + 1), page + 1 < pages ? 'plain' : 'off', 15)
  } else if (scan) {
    text(c, '正在翻第 ' + (scan.done + 1) + ' 件', x - 128, y + 295, 17, paper, 'left')
    ui.button(x + 44, y + 276, 88, 33, '停手', () => app.closeBag(), 'plain', 16)
  } else if (loot.length) {
    text(c, loot.length + ' 件物品  ·  估价 ' + price(loot) + ' 米币', x, y + 295, 17, paper)
  }
  stroke(c, '#a3654b', 1.5, [x - 135, y + 320], [x + 135, y + 320])
  details(ui, app, x, y + 320, loot)
}

function details(ui: UI, app: Session, x: number, y: number, loot: Item[]) {
  const c = ui.c
  const item = app.bagSelection
  if (!item) {
    const last = loot.find(i => i.id === app.lastFind?.id)
    if (last) {
      const grade = rarity(last.kind)
      text(c, grades[grade] + ' · ' + items[last.kind].name, x, y + 36, 20, accents[grade])
    } else {
      const message = app.run.action ? '灰格显示物品大小' : loot.length ? '选取物品' : '整理口袋'
      text(c, message, x, y + 36, 19, gold)
    }
    const hint = loot.length ? '拖入口袋，或点选后放入空格' : app.run.action ? '翻出来就能拖入口袋' : '按住物品拖动，点选可查看详情'
    text(c, hint, x, y + 79, 16, paper)
    return
  }
  const def = items[item.kind]
  const packed = app.run.layout[item.id]
  const { w, h } = dimensions(item.kind, app.rotated)
  const canTurn = w !== h
  const canUse = packed && !app.run.action && (def.satiety || item.kind === 'marble')
  const grade = rarity(item.kind)
  text(c, grades[grade] + ' · ' + def.name, x - 132, y + 22, 18, accents[grade], 'left')
  coin(c, x + 77, y + 22, 10)
  text(c, String(def.price), x + 95, y + 22, 17, gold, 'left')
  text(c, w + '×' + h + ' 格   ·   负重 ' + def.slots, x - 132, y + 48, 16, paper, 'left')
  text(c, packed ? '点空格移动' : '点空格放置', x + 132, y + 48, 15, '#f0c9a2', 'right')
  const count = 1 + Number(canTurn) + Number(!!canUse)
  const width = (268 - (count - 1) * 9) / count
  let left = x - 134
  if (canTurn) {
    ui.button(left, y + 68, width, 42, __WEB__ ? '旋转 R' : '旋转', () => app.rotateItem(), 'plain', 17)
    left += width + 9
  }
  if (packed) {
    ui.button(left, y + 68, width, 42, '放下', () => app.use('drop', item), 'plain', 18)
    if (canUse) {
      const label = def.satiety ? '吃 +' + def.satiety : '引响'
      ui.button(left + width + 9, y + 68, width, 42, label, () => app.use(def.satiety ? 'eat' : 'marble', item), 'green', 17)
    }
  } else ui.button(left, y + 68, width, 42, '快捷装袋', () => app.take(item, app.site), 'gold', 18)
}

function placedItem(ui: UI, app: Session, grid: Grid, item: Item) {
  const c = ui.c
  const pos = app.run.layout[item.id]
  const { w, h } = dimensions(item.kind, pos.rotated)
  const x = grid.left + pos.x * grid.size
  const y = grid.top + pos.y * grid.size
  const width = w * grid.size
  const height = h * grid.size
  const selected = app.picked === item.id
  const [top, base, rim] = palette(item.kind)
  const showName = width >= 85 && height >= 80
  c.save()
  if (selected && app.drag?.moved) c.globalAlpha = 0.35
  box(c, x + 2, y + 2, width - 4, height - 4, 9, gradient(c, y, y + height, top, base), selected ? gold : rim, selected ? 4 : 2)
  box(c, x + 5, y + 5, width - 10, height - 10, 6, '', selected ? '#9f5224' : '#fff8dea8', 1.4)
  seams(c, { x, y, w, h, size: grid.size }, '#87432848')
  const scale = Math.min(1.95, (Math.min(width, height - (showName ? 22 : 0)) - 10) / 39)
  local(c, x + width / 2, y + height / 2 - (showName ? 10 : 0), scale, pos.rotated ? tau / 4 : 0)
  itemIcon(c, item.kind, 0, 0)
  c.restore()
  if (showName) text(c, items[item.kind].name, x + width / 2, y + height - 19, 16, ink)
  if (selected) spark(c, x + width - 8, y + 8, 8)
  c.restore()
  ui.zone(x, y, width, height, (id, px, py) => {
    const { col, row } = gridPoint(grid, px, py)
    startDrag(app, item, id, px, py, (col - pos.x) / w, (row - pos.y) / h)
  })
}

function preview(c: Ctx, app: Session, grid: Grid, drag: BagDrag, item: Item) {
  const at = dropTarget(grid, drag, item, app.rotated)
  if (!at) {
    const x = drag.x / grid.zoom
    const y = drag.y / grid.zoom
    oval(c, x, y, 26, 26, dark, gold, 2)
    itemIcon(c, item.kind, x, y, 1.1)
    return
  }
  const clash = overlaps(app.run, item, at).length > 0
  const swap = clash && !app.run.layout[item.id] && !app.run.action
  const valid = insideBag(app.run.bag, item.kind, at) && (!clash || swap)
  const color = !valid ? '#ff7c68' : swap ? gold : mint
  const label = !valid ? '放不下' : swap ? '交换' : '放置'
  const { w, h } = dimensions(item.kind, app.rotated)
  const x = grid.left + at.x * grid.size
  const y = grid.top + at.y * grid.size
  const width = w * grid.size
  const height = h * grid.size
  box(c, x + 2, y + 2, width - 4, height - 4, 9, `${color}99`, color, 3)
  itemIcon(c, item.kind, x + width / 2, y + height / 2, 1)
  box(c, x + width / 2 - 36, y - 31, 72, 27, 11, dark, color, 1.5)
  text(c, label, x + width / 2, y - 17, 16, color)
}

function pocket(ui: UI, app: Session, grid: Grid) {
  const c = ui.c
  const run = app.run
  const { left, top, mask, rows, cols, size, y } = grid
  const x = grid.x + 498
  ui.sheet(x - 168, y, 336, panelHeight, '')
  pack(c, x - 128, y + 36, 0.87)
  text(c, bagOf(run.bag).name, x - 102, y + 36, 21, ink, 'left')
  text(c, `${usedCells(run.pocket)} / ${cellCount(run.bag)} 格`, x + 76, y + 36, 18, '#8b462f')
  ui.close(x + 149, y + 21, () => app.closeBag())
  box(c, left - 7, top - 7, cols * size + 14, rows * size + 14, 14, '#462536', '#ae6339', 2)
  mask.forEach((row, j) => {
    for (let i = 0; i < cols; i++) {
      const xx = left + i * size
      const yy = top + j * size
      if (row[i] !== '1') {
        paw(c, xx + size / 2, yy + size / 2, 0.84, '#704052')
        continue
      }
      box(c, xx + 2, yy + 2, size - 4, size - 4, 7, '#74464a', '#ab715e', 1.5)
      box(c, xx + 5, yy + 5, size - 10, size - 10, 5, '#673d43')
    }
  })
  ui.zone(left, top, cols * size, rows * size, (_, px, py) => {
    const item = app.bagSelection
    if (!item) return
    const { col, row } = gridPoint(grid, px, py)
    app.placeItem(item, { x: Math.floor(col), y: Math.floor(row), rotated: app.rotated })
  })
  for (const item of run.pocket) placedItem(ui, app, grid, item)
  const mass = slots(run.pocket)
  const heavy = mass >= rules.heavyFromSlots
  text(c, `负重 ${mass}${heavy ? ' · 减速' : ''}`, x - 145, y + 383, 18, heavy ? '#b13727' : ink, 'left')
  text(c, `估价 ${price(run.pocket)} 米币`, x + 145, y + 383, 17, ink, 'right')
  const gapLimit = map.exits.find(e => e.id === 'B')!.maxSlots!
  const message = mass > gapLimit ? '窄缝超重，请从 A 回家' : `厨房窄缝限重 ${gapLimit}  ·  墙洞不限重`
  text(c, message, x, y + 416, 16, mass > gapLimit ? '#b13727' : '#8e4f36')
}

export function bag(ui: UI, app: Session, screen: Screen) {
  const grid = layout(app, screen)
  ui.clear()
  ui.scaled(grid.zoom, () => {
    ui.zone(grid.x, grid.y, panelWidth, panelHeight, () => {})
    finds(ui, app, grid)
    pocket(ui, app, grid)
    const item = app.bagSelection
    if (app.drag?.moved && item) preview(ui.c, app, grid, app.drag, item)
  })
}
