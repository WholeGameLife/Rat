import type { BagDrag, Session } from '../app'
import { items, price, rarity, rules, slots, type Item } from '../core/config'
import { levelOf } from '../core/level'
import { lootGrid } from '../core/lootGrid'
import { bagOf, cellCount, dimensions, insideBag, overlaps, usedCells, type BagId, type Placement } from '../core/pocket'
import { footstepSignal } from '../core/sensors'
import type { Screen } from '../platform/host'
import { hero } from './den'
import { wornGear } from './gear'
import {
  box, coin, dark, fabrics, glow, gold, gradient, hatch, ink, inkBox, itemIcon, local, oval, pack, palette, paper,
  paperBackdrop, paw, spark, stroke, tau, text, type Ctx,
} from './paint'
import { mapButton, soundDial, vitals } from './status'
import type { UI } from './widgets'

const tiers = [
  ['#faf2e2', '#e8d7bc', ink],
  ['#d8eff0', '#8ec7cb', palette.tealDark],
  ['#f0dde6', '#c595ad', '#6c3b55'],
  ['#fbf0c4', '#e5b856', palette.goldDeep],
]

const mint = palette.tealLight
const statusWidth = 244
const packWidth = 338
const sideWidth = 314
const gap = 14
const panelHeight = 446
const pageHeight = panelHeight + 60
const lootWidth = sideWidth - 24
const doubleTapSeconds = 0.35

function lootPage(app: Session, siteId: string) {
  const container = app.run.containers[siteId]
  const loot = app.loot
  // Keep pending items in their original cells until the search finishes.
  const pages = container.search ? 1 : Math.max(1, Math.ceil(loot.length / 3))
  const page = Math.min(app.lootPage, pages - 1)
  const visible = pages > 1 ? loot.slice(page * 3, page * 3 + 3) : loot
  const board = pages > 1 ? lootGrid(visible) : container.grid ?? lootGrid(container.loot)
  const side = Math.max(5, board.cols, board.rows)
  return { siteId, container, pages, page, visible, board, side }
}

type LootPage = ReturnType<typeof lootPage>

function layout(app: Session, screen: Screen) {
  const { mask } = bagOf(app.run.bag)
  const cols = mask[0].length
  const rows = mask.length
  const loot = app.site ? lootPage(app, app.site) : undefined
  const pageWidth = statusWidth + gap + packWidth + (loot ? gap + sideWidth : 0)
  const availableWidth = screen.width - 2 * screen.edge - 24
  const availableHeight = screen.height - screen.menuBottom - 20
  const zoom = Math.min(1, availableWidth / pageWidth, availableHeight / pageHeight)
  const x = (screen.width / zoom - pageWidth) / 2
  const y = ((screen.height + screen.menuBottom) / zoom - pageHeight) / 2
  const packX = x + statusWidth + gap
  const sideX = packX + packWidth + gap
  const panelY = y + 60
  // Both boards and their hit zones use the largest cell that fits both panels.
  const packSize = Math.floor((packWidth - 32) / Math.max(cols, rows))
  const size = loot ? Math.min(packSize, Math.floor(lootWidth / loot.side)) : packSize
  const left = packX + (packWidth - size * cols) / 2
  const centerY = panelY + panelHeight / 2 - 4
  const top = centerY - size * rows / 2
  return { x, y, pageWidth, packX, sideX, panelY, cols, rows, size, left, top, zoom, centerY, loot }
}

type Grid = ReturnType<typeof layout>

function gridPoint(grid: Grid, x: number, y: number) {
  return {
    col: (x / grid.zoom - grid.left) / grid.size,
    row: (y / grid.zoom - grid.top) / grid.size,
  }
}

export function startDrag(app: Session, item: Item, id: number, x: number, y: number, grabX = 0.5, grabY = 0.5) {
  if (app.picked !== item.id) app.selectItem(item)
  app.drag = { id, startTime: app.time, startX: x, startY: y, x, y, grabX, grabY, moved: false }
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
  const lastTap = app.lastItemTap
  app.drag = undefined
  app.lastItemTap = undefined
  if (cancel || !drag || app.panel !== 'bag') return
  dragItem(drag, x, y)
  const item = app.bagSelection
  if (!item) return
  if (!drag.moved) {
    if (app.time - drag.startTime > doubleTapSeconds) return
    if (lastTap?.id !== item.id || app.time - lastTap.time > doubleTapSeconds) {
      app.lastItemTap = { id: item.id, time: app.time }
      return
    }
    if (app.run.layout[item.id]) return app.drop(item, app.site)
    return app.take(item, app.site)
  }
  const at = dropTarget(layout(app, screen), drag, item, app.rotated)
  if (at) app.placeItem(item, at)
}

const grades = ['普通', '优良', '稀有', '珍藏']
const accents = [paper, mint, '#d79aa0', gold]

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

function magnifier(c: Ctx, x: number, y: number, scale: number, angle = 0) {
  local(c, x, y, scale, angle)
  // Antique brass & walnut hand-inked magnifying glass.
  stroke(c, ink, 8.2, [4.5, 4.5], [16.5, 16.5])
  stroke(c, '#8c5533', 4.6, [5.5, 5.5], [16, 16])
  stroke(c, '#cf8f5c', 1.5, [7, 6], [14.5, 13.5])
  oval(c, 5.2, 5.2, 3.2, 3.2, gold, ink, 1.5)
  oval(c, -4.5, -4.5, 12, 12, 'rgba(245,235,216,0.22)', ink, 4.8)
  oval(c, -4.5, -4.5, 12, 12, '', gold, 2.4)
  stroke(c, '#fff6df', 2, [-10.5, -6.5], [-8.5, -10.5, -3.5, -11])
  c.restore()
}

function concealed(c: Ctx, tile: Tile, active: boolean) {
  const { x, y, width, height, cx, cy } = tile
  // Vintage cloth-wrapped mystery parcel with hand-inked hatching & twine cross.
  const fill = active ? '#5a3d31' : '#452f27'
  const rim = active ? gold : '#8d6f5d'
  inkBox(c, x + 2, y + 2, width - 4, height - 4, 5, fill, ink, 2.2)
  box(c, x + 4, y + 4, width - 8, height - 8, 3, '', rim, active ? 2 : 1.2)
  hatch(c, x + 5, y + 5, width - 10, height - 10, 8, active ? 'rgba(229,181,75,0.14)' : 'rgba(245,235,216,0.08)', -0.68)
  // Hemp twine cross tying the unrevealed bundle.
  const twine = active ? '#e5c176' : '#8d6e58'
  stroke(c, twine, 1.5, [x + 6, cy], [x + width - 6, cy])
  stroke(c, twine, 1.5, [cx, y + 6], [cx, y + height - 6])
  oval(c, cx, cy, 8, 8, active ? '#704938' : '#3a261f', twine, 1.5)
  text(c, '?', cx, cy + 0.5, 13, active ? '#fbe5a2' : '#c9b39d')
}

function scanning(c: Ctx, tile: Tile, time: number) {
  const { width, height, cx, cy, size } = tile
  const phase = time * 7
  const shortSide = Math.min(width, height)
  const travel = Math.min(1, shortSide / (2 * size))
  const mx = cx + 13 * travel * Math.sin(phase)
  const my = cy + 10 * travel * Math.cos(phase * 1.6)
  magnifier(c, mx, my, Math.min(1.4, shortSide / 62), 0.18 * Math.cos(phase))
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
  const grade = rarity(item.kind)
  const [top, base, rim] = tiers[grade]
  inkBox(c, x + 2, y + 2, width - 4, height - 4, 5, gradient(c, y, y + height, top, base), picked ? gold : rim, picked ? 3 : 1.8)
  hatch(c, x + 4, y + height - 16, width - 8, 12, 6, 'rgba(31,23,21,0.08)', -0.5)
  gridLines(c, tile, '#8743282c')
  if (grade >= 2) {
    for (const [dx, dy] of [
      [x + 8, y + 8],
      [x + width - 8, y + 8],
    ]) {
      oval(c, dx, dy, 2.2, 2.2, grade === 3 ? gold : '#9c627e', ink, 1)
    }
  }

  // Reserve caption space symmetrically so the artwork shares the search marker's center.
  const showName = height >= 96 && width >= 54
  const iconSize = Math.min(width - 12, height - (showName ? 48 : 12), 88)
  const iconScale = (iconSize / 43) * (1 + 0.12 * pop)
  oval(c, cx, cy + iconSize * 0.28, iconSize * 0.34, iconSize * 0.11, 'rgba(31,23,21,0.16)')
  local(c, cx, cy, iconScale, rotated ? tau / 4 : 0)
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
  c.save()
  if (picked && app.drag?.moved) c.globalAlpha = 0.5
  itemCard(c, tile, item, picked, false, pop)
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

function header(ui: UI, app: Session, grid: Grid) {
  const { c } = ui
  const { x, y, pageWidth } = grid
  const cy = y + 24
  const right = x + pageWidth
  const signal = footstepSignal(app.run)
  if (signal) soundDial(c, signal, x + 23, cy)
  else paw(c, x + 23, cy, 1.12, gold)
  text(c, '状态与背包', x + 57, cy, 26, paper, 'left')
  mapButton(ui, app, x + pageWidth / 2, cy)
  const harvest = price(app.run.pocket.filter(item => !item.carried))
  if (app.site) text(c, '本局收获', right - 166, cy, 18, paper, 'right')
  coin(c, right - 142, cy, 14)
  text(c, String(harvest), right - 119, cy, 23, gold, 'left', '', 0, 64)
  ui.close(right - 23, cy - 2, () => app.closeBag())
}

function character(ui: UI, app: Session, grid: Grid, item?: Item) {
  const { c } = ui
  const { x, panelY: y } = grid
  const mid = x + statusWidth / 2
  inkBox(c, x, y, statusWidth, panelHeight, 10, gradient(c, y, y + 225, '#7e4835', '#4c2c22', '#35201b'), ink, 2.8)
  if (item) {
    details(ui, app, grid, item)
  } else {
    glow(c, mid, y + 112, 115, '#ffc95d99')
    for (const [dx, dy, size] of [[-89, 48, 6], [78, 82, 8], [-78, 164, 4], [61, 28, 4]]) {
      spark(c, mid + dx, y + dy, size)
    }
    local(c, mid - 13, y + 83, 0.65)
    hero(c, app.time)
    c.restore()
  }
  vitals(c, app.run, x + 22, y + 237)
  stroke(c, '#966047', 1.5, [x + 18, y + 295], [x + statusWidth - 18, y + 295])
  wornGear(c, app.run.sensors, x + 18, y + 305)
}

function drawGrid(c: Ctx, left: number, top: number, cols: number, rows: number, size: number, bag?: BagId) {
  const board = tileRect(left, top, cols, rows, size)
  const fill = bag ? gradient(c, top, top + board.height, palette.walnutDark, palette.walnut) : palette.walnutDark
  inkBox(c, left, top, board.width, board.height, 6, fill, ink, bag ? 3 : 2)
  gridLines(c, board, 'rgba(245,235,216,0.22)')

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

function lootBoard(ui: UI, app: Session, grid: Grid, loot: LootPage) {
  const { container, visible, board, side } = loot
  const { size, sideX, centerY } = grid
  const left = sideX + (sideWidth - side * size) / 2
  const top = centerY - side * size / 2
  drawGrid(ui.c, left, top, side, side, size)
  const tileAt = (id: string): Tile => {
    const cell = board.cells[id]
    return tileRect(left + cell.x * size, top + cell.y * size, cell.w, cell.h, size)
  }
  for (const item of visible) revealed(ui, app, tileAt(item.id), item)

  const scan = container.search
  if (!scan) return
  // Completed items may already have left the container. Pending IDs keep their original cells.
  for (let i = scan.done; i < scan.order.length; i++) {
    concealed(ui.c, tileAt(scan.order[i]), i === scan.done)
  }
  if (!app.run.action?.revealAt) return
  scanning(ui.c, tileAt(scan.order[scan.done]), app.time)
}

function finds(ui: UI, app: Session, grid: Grid) {
  if (!grid.loot) return
  const c = ui.c
  const { siteId, container, pages, page } = grid.loot
  const site = levelOf(app.run).sites.find(s => s.id === siteId)!
  const { search, loot: contents } = container
  const { sideX: x, panelY: y } = grid
  const cy = y + 32
  const right = x + sideWidth
  const header = search
    ? gradient(c, y, y + 56, palette.terracotta, palette.terracottaDark)
    : gradient(c, y, y + 56, palette.teal, palette.tealDark)
  inkBox(c, x, y, sideWidth, panelHeight, 10, '#4c352c', ink, 2.8)
  inkBox(c, x + 7, y + 7, sideWidth - 14, 50, 6, header, ink, 2.2)
  magnifier(c, x + 34, cy, 0.67)
  text(c, search ? '正在搜索物资' : '搜索完成', x + 57, cy, 20, search ? paper : ink, 'left')
  const countLabel = search?.order.length === contents.length ? '共' : '剩余'
  text(c, `${countLabel} ${contents.length} 件`, right - 21, cy, 17, search ? paper : ink, 'right')

  lootBoard(ui, app, grid, grid.loot)
  const footer = y + panelHeight - 40
  text(c, site.name, x + 18, footer, 18, paper, 'left')
  if (search) {
    text(c, `已搜 ${search.done} / ${search.order.length} 件`, right - 18, footer, 17, '#c4ecf2', 'right')
  } else if (pages > 1) {
    text(c, `${page + 1}/${pages}`, right - 71, footer, 16, paper)
    for (const dir of [-1, 1]) {
      const cx = right - 71 + dir * 43
      const next = page + dir
      const enabled = next >= 0 && next < pages
      oval(c, cx, footer, 17, 17, enabled ? paper : '#486674', ink, 2)
      stroke(c, ink, 3, [cx - 4 * dir, footer - 7], [cx + 4 * dir, footer], [cx - 4 * dir, footer + 7])
      if (enabled) ui.zone(cx - 24, footer - 24, 48, 48, () => {
        app.lootPage = next
        if (app.picked && !app.run.layout[app.picked]) app.selectItem()
      })
    }
  } else if (!contents.length) {
    text(c, '已搜空', right - 18, footer, 17, '#c4ecf2', 'right')
  }
}

function details(ui: UI, app: Session, grid: Grid, item: Item) {
  const c = ui.c
  const { x, panelY: y } = grid
  const right = x + statusWidth
  const packed = app.run.layout[item.id]
  const { w, h } = dimensions(item.kind, app.rotated)
  const grade = rarity(item.kind)
  const info = items[item.kind]
  inkBox(c, x, y, statusWidth, 207, 8, '#3b2621', accents[grade], 2.2)
  itemIcon(c, item.kind, x + 48, y + 52, 1.45)
  if (!packed) ui.zone(x + 8, y + 12, 80, 80, (id, px, py) => startDrag(app, item, id, px, py))
  text(c, info.name, x + 90, y + 35, 20, accents[grade], 'left')
  coin(c, x + 100, y + 70, 10)
  text(c, `${info.price} 米币`, x + 119, y + 70, 16, gold, 'left')
  text(c, `${grades[grade]}  ·  ${w}×${h} 格  ·  负重 ${info.slots}`, x + statusWidth / 2, y + 111, 17, paper)
  ui.close(right - 28, y + 27, () => app.selectItem())
  const buttonY = y + 142
  if (w !== h) ui.button(x + 16, buttonY, 92, 44, __WEB__ ? '旋转 R' : '旋转', () => app.rotateItem(), 'plain', 18)
  const left = w === h ? x + 16 : x + 120
  const width = right - left - 16
  if (packed) ui.button(left, buttonY, width, 44, '放下', () => app.drop(item), 'plain', 18)
  else ui.button(left, buttonY, width, 44, '快捷装袋', () => app.take(item, app.site), 'gold', 18)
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
  const { left, top, rows, cols, size, packX: x, panelY: y } = grid
  const [cloth, trim] = fabrics[run.bag]
  const right = x + packWidth
  const load = slots(run.pocket)
  const heavy = load >= rules.heavyFromSlots
  const penalty = Math.round((1 - rules.heavySpeedFactor) * 100)
  inkBox(c, x, y, packWidth, panelHeight, 10, gradient(c, y, y + 168, cloth, '#3a2b26'), ink, 2.8)
  stitches(c, x + 7, y + 7, packWidth - 14, panelHeight - 14, 11, trim + '80')
  pack(c, x + 36, y + 34, 0.92)
  text(c, bagOf(run.bag).name, x + 68, y + 34, 21, paper, 'left')
  text(c, `${usedCells(run.pocket)} / ${cellCount(run.bag)} 格`, right - 24, y + 34, 18, paper, 'right')
  const footer = y + panelHeight - 38
  if (app.toast && app.time < app.toastUntil) {
    text(c, app.toast, x + packWidth / 2, footer, 17, gold, 'center', '', 0, packWidth - 34)
  } else {
    text(c, `负重 ${load}`, x + 23, footer, 18, paper, 'left')
    const speed = heavy ? `移速降低 ${penalty}%` : `负重达到 ${rules.heavyFromSlots} 时减速`
    text(c, speed, right - 23, footer, 16, heavy ? '#ff9876' : mint, 'right')
  }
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
  paperBackdrop(ui.c, 0, 0, screen.width, screen.height, 'blush')
  box(ui.c, 0, 0, screen.width, screen.height, 0, 'rgba(34,20,18,0.68)')
  ui.zone(0, 0, screen.width, screen.height, () => app.selectItem())
  ui.scaled(grid.zoom, () => {
    const item = app.bagSelection
    header(ui, app, grid)
    character(ui, app, grid, item)
    pocket(ui, app, grid)
    finds(ui, app, grid)
    if (item && app.drag?.moved) preview(ui.c, app, grid, app.drag, item)
  })
}
