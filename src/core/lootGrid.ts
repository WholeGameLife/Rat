import type { Item } from './config'
import { dimensions } from './pocket'

type Cell = { x: number; y: number; w: number; h: number }
export type LootGrid = { cols: number; rows: number; cells: Record<string, Cell> }

export function addToLootGrid(grid: LootGrid, item: Item) {
  const { w, h } = dimensions(item.kind)
  const placed = Object.values(grid.cells)
  grid.cols = Math.max(grid.cols, w)
  for (let i = 0; ; i++) {
    const x = i % grid.cols
    const y = Math.floor(i / grid.cols)
    if (x + w > grid.cols) continue
    if (placed.some(p => x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y)) continue
    grid.cells[item.id] = { x, y, w, h }
    grid.rows = Math.max(grid.rows, y + h)
    return
  }
}

function pack(items: readonly Item[], cols: number): LootGrid {
  const grid: LootGrid = { cols, rows: 2, cells: {} }
  for (const item of items) addToLootGrid(grid, item)
  return grid
}

export function lootGrid(items: readonly Item[]): LootGrid {
  // Compare the size of a square tile in the 276 × 202 search area, then prefer fewer empty cells.
  const tile = (grid: LootGrid) => Math.min(276 / grid.cols, 202 / grid.rows)
  const minCols = Math.max(3, ...items.map(item => dimensions(item.kind).w))
  let best = pack(items, minCols)
  for (let cols = minCols + 1; cols <= 6; cols++) {
    const next = pack(items, cols)
    if (tile(next) > tile(best) || (tile(next) === tile(best) && next.cols * next.rows < best.cols * best.rows)) {
      best = next
    }
  }
  return best
}
