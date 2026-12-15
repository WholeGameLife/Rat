import type { Item } from './config'
import { dimensions } from './pocket'

type Cell = { x: number; y: number; w: number; h: number }
export type LootGrid = { cols: number; rows: number; cells: Record<string, Cell> }

function pack(items: readonly Item[], cols: number): LootGrid {
  const cells: Record<string, Cell> = {}
  const placed: Cell[] = []
  let rows = 2
  for (const item of items) {
    const { w, h } = dimensions(item.kind)
    for (let i = 0; ; i++) {
      const x = i % cols
      const y = Math.floor(i / cols)
      if (x + w > cols) continue
      if (placed.some(p => x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y)) continue
      const cell = { x, y, w, h }
      cells[item.id] = cell
      placed.push(cell)
      rows = Math.max(rows, y + h)
      break
    }
  }
  return { cols, rows, cells }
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
