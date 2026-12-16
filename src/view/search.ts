import type { BagDrag, Session } from '../app'
import { has, items, map, quests, rarity, rules, slots, type Item } from '../core/config'
import { lootGrid, type LootGrid } from '../core/lootGrid'
import { bagOf, dimensions, insideBag, overlaps, type BagId, type Placement } from '../core/pocket'
import type { Screen } from '../platform/host'
import { box, dark, fabrics, gold, gradient, ink, itemIcon, local, oval, pack, paper, spark, stroke, tau, text, type Ctx } from './paint'
import type { UI } from './widgets'

const tiers = [
  ['#fff4ce', '#edc28d', '#ae6941'],
  ['#d5ffde', '#83d6ba', '#378879'],
  ['#efe2ff', '#c0a2e4', '#845994'],
  ['#fff7a8', '#ffb83f', '#c8692e'],
]

const mint = '#9af0cd'
const inset = 12
const headerHeight = 48
const boardOffset = inset + headerHeight + 10
const cellSize = 64
const lootCols = 6
const lootRows = 4
const lootWidth = lootCols * cellSize
const lootHeight = lootRows * cellSize
const detailHeight = 72

function layout(app: Session, screen: Screen) {
  const { mask } = bagOf(app.run.bag)
  const cols = mask[0].length
  const rows = mask.length
  const panelWidth = lootWidth + cols * cellSize + 5 * inset
  const panelHeight = boardOffset + Math.max(lootRows, rows) * cellSize + inset
  // Reserve space for item actions so selecting an item never moves the drop targets.
  const fullHeight = Math.max(panelHeight, boardOffset + lootHeight + 2 * inset + detailHeight)
  // Leave room for the HUD, joystick and WeChat menu, even on a short landscape screen.
  const availableWidth = screen.width - 2 * screen.edge - 248 - 20
  const availableHeight = screen.height - screen.menuBottom - 18
  const zoom = Math.min(1, availableWidth / panelWidth, availableHeight / fullHeight)
  const x = (screen.width - screen.edge - 20) / zoom - panelWidth
  const centered = (screen.height - panelHeight * zoom) / 2
  const y = Math.max(screen.menuBottom + 2, Math.min(centered, screen.height - fullHeight * zoom - 16)) / zoom
  const left = x + lootWidth + 4 * inset
  const top = y + boardOffset
  return { x, y, cols, rows, size: cellSize, left, top, zoom }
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

function tileRect(x: number, y: number, w: number, h: number, size: number) {
  const width = w * size
  const height = h * size
  return { x, y, width, height, size, cx: x + width / 2, cy: y + height / 2 }
}

type Tile = ReturnType<typeof tileRect>

function stitches(c: Ctx, x: number, y: number, width: number, height: number, r: number, color: string) {
  c.save()
  c.setLineDash?.([5, 5])
  box(c, x, y, width, height, r, '', color, 1.6)
  c.restore()
}

function scanning(c: Ctx, tile: Tile, time: number, progress: number) {
  const { x, y, width, height, cx, cy } = tile
  const highlight = gradient(c, y, y + height, '#ffb54157', '#ff933221')
  box(c, x + 1, y + 1, width - 2, height - 2, 4, highlight, gold, 2)

  // Keep the original search arc near the item's center and shorten it on narrow tiles.
  const phase = time * 7
  const shortSide = Math.min(width, height)
  const travel = Math.min(1, shortSide / (2 * cellSize))
  const mx = cx + 13 * travel * Math.sin(phase)
  const my = cy + 10 * travel * Math.cos(phase * 1.6)
  local(c, mx, my, Math.min(1.4, shortSide / 80), 0.2 * Math.cos(phase))
  stroke(c, ink, 11, [11, 11], [22, 22])
  stroke(c, '#df8041', 6, [11, 11], [22, 22])
  stroke(c, '#ffce80', 2, [15, 13], [22, 20])
  oval(c, 0, 0, 17, 17, '#ffca61', ink, 2.6)
  oval(c, 0, 0, 13, 13, gradient(c, -13, 13, '#68bfc0', '#c9f5df'), '#82402a', 1.8)
  c.clip()
  const shine = 38 * progress - 19
  stroke(c, '#ffffff91', 5, [shine + 7, -14], [shine - 7, 14])
  stroke(c, '#fffef2', 2.6, [-9, -2], [-8, -8, -3, -9])
  c.restore()
}

function gridLines(c: Ctx, tile: Tile, color: string) {
  const { x, y, width, height, size } = tile
  c.beginPath()
  for (let dx = size; dx < width; dx += size) {
    c.moveTo(x + dx, y)
    c.lineTo(x + dx, y + height)
  }
  for (let dy = size; dy < height; dy += size) {
    c.moveTo(x, y + dy)
    c.lineTo(x + width, y + dy)
  }
  c.strokeStyle = color
  c.lineWidth = 1
  c.stroke()
}

function itemCard(c: Ctx, tile: Tile, item: Item, picked: boolean, rotated: boolean, pop = 0) {
  const { x, y, width, height, cx, cy } = tile
  const [top, base, rim] = tiers[rarity(item.kind)]
  box(c, x + 1, y + 1, width - 2, height - 2, 4, gradient(c, y, y + height, top, base), picked ? gold : rim, picked ? 3 : 1.5)
  gridLines(c, tile, '#87432838')

  // Reserve caption space symmetrically so the artwork shares the search marker's center.
  const showName = height >= 96 && width >= 54
  const iconSize = Math.min(width - 12, height - (showName ? 48 : 12), 88)
  local(c, cx, cy, iconSize / 43 * (1 + 0.12 * pop), rotated ? tau / 4 : 0)
  itemIcon(c, item.kind, 0, 0)
  c.restore()
  if (showName) text(c, items[item.kind].name, cx, y + height - 15, 15, ink, 'center', '', 0, width - 12)
}

function revealed(ui: UI, app: Session, tile: Tile, item: Item) {
  const c = ui.c
  const { x, y, width, height, cx, cy } = tile
  const grade = rarity(item.kind)
  const picked = app.picked === item.id
  const age = app.lastFind?.id === item.id ? app.time - app.lastFind.time : Infinity
  const u = Math.min(1, age / (0.32 + grade * 0.13))
  const pop = Math.sin(Math.PI * u)
  const need = has(quests[app.run.quest]?.need ?? {}, item.kind)
  c.save()
  if (picked && app.drag?.moved) c.globalAlpha = 0.5
  itemCard(c, tile, item, picked, false, pop)
  if (need) {
    oval(c, x + width - 10, y + 10, 10, 10, '#9c3932', '#ffe7ae', 1.5)
    text(c, '需', x + width - 10, y + 10, 13, paper)
  }
  if (u < 1) {
    const count = 4 + grade * 3
    const radius = Math.min(width, height) * (0.15 + 0.48 * u)
    c.globalAlpha *= pop
    box(c, x + 1, y + 1, width - 2, height - 2, 4, '#fff9e439', accents[grade], 2)
    for (let i = 0; i < count; i++) {
      const angle = i * tau / count + u * 0.45
      spark(c, cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), (4 + grade * 1.6) * pop, '#fffde4')
    }
  }
  c.restore()
  ui.zone(x, y, width, height, (id, px, py) => startDrag(app, item, id, px, py))
}

function boardPanel(ui: UI, left: number, top: number, width: number, height: number, bag?: BagId) {
  const c = ui.c
  const x = left - inset
  const y = top - boardOffset
  const fullWidth = width + inset * 2
  const fullHeight = boardOffset + height + inset
  box(c, x, y + 6, fullWidth, fullHeight, 21, bag ? dark : '#854128', dark, 4)
  if (bag) {
    const [cloth, trim] = fabrics[bag]
    box(c, x, y, fullWidth, fullHeight, 21, gradient(c, y, y + 29, trim, cloth), ink, 3.5)
    stitches(c, x + 6, y + 6, fullWidth - 12, fullHeight - 12, 15, trim)
  } else {
    const wood = gradient(c, y, top, '#ffe598', '#f2ab58', '#ce713a')
    box(c, x, y, fullWidth, fullHeight, 21, wood, ink, 3.5)
    stroke(c, '#fff1b4', 3, [x + 9, y + 16], [x + 13, y + 7, x + 25, y + 7], [x + fullWidth - 25, y + 7])
    for (const side of [-1, 1]) {
      const end = side < 0 ? left : left + width
      local(c, end, y + 36)
      c.scale(-side, 1)
      stroke(c, '#b05d2b73', 2, [2, -7], [26, -6, 31, -17, 61, -10], [89, -4, 124, -6])
      stroke(c, '#b05d2b73', 2, [14, 15], [48, 16, 63, 7, 108, 12])
      oval(c, 40, 0, 12, 3.5, '', '#b05d2b73', 1.7, -0.06)
      c.restore()
    }
  }
  ui.zone(x, y, fullWidth, fullHeight, () => {})
}

function drawerLabel(c: Ctx, x: number, y: number, label: string) {
  const half = Math.max(91, label.length * 10 + 33)
  box(c, x - half, y - 22, half * 2, 46, 14, '#8f4629', ink, 3)
  box(c, x - half + 2, y - 21, half * 2 - 4, 41, 12, '#773735', '#ffcf73', 2.5)
  for (const side of [-1, 1]) {
    const pin = x + side * (half - 15)
    oval(c, pin, y, 4.5, 4.5, '#ffb843', ink, 1.5)
    oval(c, pin - 1, y - 1, 1.8, 1.8, paper)
  }
  text(c, label, x, y, 21, paper, 'center', '', 0, 2 * half - 48)
}

function drawGrid(c: Ctx, left: number, top: number, cols: number, rows: number, size: number, bag?: BagId) {
  const board = tileRect(left, top, cols, rows, size)
  const [base, light] = bag ? fabrics[bag] : ['#743e34', '#915340']
  const fill = gradient(c, top, top + board.height, base, light)
  box(c, left, top, board.width, board.height, 9, fill, ink, 3)
  if (bag) box(c, left, top, board.width, board.height, 9, '#291d3399')
  gridLines(c, board, bag ? '#e2ffe02e' : '#ffe0b837')

  if (!bag) return
  const mask = bagOf(bag).mask
  for (let row = 0; row < rows; row++) {
    const y = top + row * size
    for (let col = 0; col < cols; col++) {
      if (mask[row][col] === '1') continue
      const x = left + col * size
      box(c, x, y, size, size, 8, dark)
      stitches(c, x + 5, y + 5, size - 10, size - 10, 6, '#ffffff33')
    }
  }
}

function lootBoard(ui: UI, app: Session, board: LootGrid, visible: Item[], x: number, top: number) {
  // Keep saved positions, including taller layouts from mixed piles of dropped items.
  const cols = Math.max(lootCols, board.cols)
  const rows = Math.max(lootRows, board.rows)
  const size = Math.min(lootWidth / cols, lootHeight / rows)
  const left = x + (lootWidth - size * cols) / 2
  drawGrid(ui.c, left, top, cols, rows, size)
  ui.zone(left, top, cols * size, rows * size, () => app.selectItem())
  const tileAt = (id: string): Tile => {
    const cell = board.cells[id]
    return tileRect(left + cell.x * size, top + cell.y * size, cell.w, cell.h, size)
  }
  for (const item of visible) revealed(ui, app, tileAt(item.id), item)

  const scan = app.site ? app.run.containers[app.site].search : undefined
  const action = app.run.action
  if (!scan || !action?.revealAt) return
  const start = action.revealAt[scan.done - 1] ?? 0
  const end = action.revealAt[scan.done]
  scanning(ui.c, tileAt(scan.order[scan.done]), app.time, (action.elapsed - start) / (end - start))
}

function finds(ui: UI, app: Session, grid: Grid) {
  const c = ui.c
  const { run, loot } = app
  const site = map.sites.find(s => s.id === app.site)
  const container = site && run.containers[site.id]
  const x = grid.x + inset
  const y = grid.y + inset + headerHeight / 2
  boardPanel(ui, x, grid.top, lootWidth, lootHeight)
  const pages = Math.ceil(loot.length / 3)
  const page = Math.min(app.lootPage, Math.max(0, pages - 1))
  const visible = loot.slice(page * 3, page * 3 + 3)
  let label = site?.name ?? '脚边的物品'
  if (container?.search) label = '正在翻找…'
  else if (!loot.length) label = site ? `${site.name} · 已搜空` : '脚边没有物品'
  drawerLabel(c, x + lootWidth / 2 - (pages > 1 ? headerHeight : 0), y, label)
  lootBoard(ui, app, container?.grid ?? lootGrid(visible), visible, x, grid.top)
  if (pages > 1) {
    for (const dir of [-1, 1]) {
      const cx = x + lootWidth - headerHeight + dir * headerHeight / 2
      const next = page + dir
      const enabled = next >= 0 && next < pages
      oval(c, cx, y, 18, 18, enabled ? paper : '#d58850', ink, 2.5)
      stroke(c, enabled ? ink : '#935032', 3, [cx - 4 * dir, y - 8], [cx + 4 * dir, y], [cx - 4 * dir, y + 8])
      if (enabled) ui.zone(cx - 24, y - 24, 48, 48, () => {
        app.lootPage = next
        if (app.picked && !run.layout[app.picked]) app.selectItem()
      })
    }
  }
}

function details(ui: UI, app: Session, grid: Grid, item: Item) {
  const c = ui.c
  const x = grid.x
  const y = grid.top + lootHeight + inset * 2
  const right = x + lootWidth + inset
  box(c, x, y, lootWidth + inset * 2, detailHeight, 18, '#512a34', dark, 3)
  stitches(c, x + 6, y + 6, lootWidth + inset * 2 - 12, detailHeight - 12, 13, '#dd9765')
  ui.zone(x, y, lootWidth + inset * 2, detailHeight, () => app.selectItem())
  const packed = app.run.layout[item.id]
  const { w, h } = dimensions(item.kind, app.rotated)
  const grade = rarity(item.kind)
  text(c, `${grades[grade]} · ${items[item.kind].name}`, x + 18, y + detailHeight / 2, 18, accents[grade], 'left')
  if (w !== h) ui.button(right - 206, y + 13, 88, 42, __WEB__ ? '旋转 R' : '旋转', () => app.rotateItem(), 'plain', 17)
  if (packed) ui.button(right - 108, y + 13, 108, 42, '放下', () => app.drop(item), 'plain', 18)
  else ui.button(right - 108, y + 13, 108, 42, '快捷装袋', () => app.take(item, app.site), 'gold', 18)
}

function placedItem(ui: UI, app: Session, grid: Grid, item: Item) {
  const c = ui.c
  const pos = app.run.layout[item.id]
  const { w, h } = dimensions(item.kind, pos.rotated)
  const tile = tileRect(grid.left + pos.x * grid.size, grid.top + pos.y * grid.size, w, h, grid.size)
  const { x, y, width, height } = tile
  const selected = app.picked === item.id
  c.save()
  if (selected && app.drag?.moved) c.globalAlpha = 0.35
  itemCard(c, tile, item, selected, pos.rotated)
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
  box(c, x + 1, y + 1, width - 2, height - 2, 4, `${color}99`, color, 2)
  itemIcon(c, item.kind, x + width / 2, y + height / 2, 1)
  box(c, x + width / 2 - 36, y - 31, 72, 27, 11, dark, color, 1.5)
  text(c, label, x + width / 2, y - 17, 16, color)
}

function pocket(ui: UI, app: Session, grid: Grid) {
  const c = ui.c
  const run = app.run
  const { left, top, rows, cols, size } = grid
  const y = grid.y + inset + headerHeight / 2
  const closeX = left + cols * size - headerHeight / 2
  boardPanel(ui, left, top, cols * size, rows * size, run.bag)
  pack(c, left + 26, y, 0.95)
  text(c, bagOf(run.bag).name, left + 54, y, 21, paper, 'left', ink, 3)
  if (slots(run.pocket) >= rules.heavyFromSlots) text(c, '超重', closeX - 32, y, 16, gold, 'right', ink, 3)
  oval(c, closeX, y + 2, 19, 19, '#a83a30', ink, 3)
  oval(c, closeX, y - 1, 17, 17, '#ed7250', '#ffce84', 2)
  for (const sign of [-1, 1]) stroke(c, paper, 4, [closeX - 6, y - 1 + sign * 6], [closeX + 6, y - 1 - sign * 6])
  ui.zone(closeX - 24, y - 24, 48, 48, () => app.closeBag())
  drawGrid(c, left, top, cols, rows, size, run.bag)
  ui.zone(left, top, cols * size, rows * size, (_, px, py) => {
    const item = app.bagSelection
    if (!item) return
    const { col, row } = gridPoint(grid, px, py)
    app.placeItem(item, { x: Math.floor(col), y: Math.floor(row), rotated: app.rotated })
  })
  for (const item of run.pocket) placedItem(ui, app, grid, item)
}

export function bag(ui: UI, app: Session, screen: Screen) {
  const grid = layout(app, screen)
  ui.clear()
  ui.scaled(grid.zoom, () => {
    finds(ui, app, grid)
    pocket(ui, app, grid)
    const item = app.bagSelection
    if (!item) return
    if (app.drag?.moved) preview(ui.c, app, grid, app.drag, item)
    else details(ui, app, grid, item)
  })
}
