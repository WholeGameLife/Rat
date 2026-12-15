import { upgrades, type Item, type ItemId } from './config'
import type { Run } from './model'

export const bags = [
  { id: 'cloth', name: '棉布口袋', price: 0, mask: ['1111', '1111', '1111', '1111'] },
  {
    id: 'patch', name: '拼布口袋', price: upgrades.find(u => u.id === 'U1')!.cost.coins,
    mask: ['11111', '11111', '11111', '11111'],
  },
  { id: 'saddle', name: '双翼挎包', price: 25, mask: ['011110', '111111', '111111', '111111', '011110'] },
  { id: 'travel', name: '远行背包', price: 60, mask: ['111111', '111111', '111111', '111111', '111111', '111111'] },
] as const

export type BagId = (typeof bags)[number]['id']
export type Placement = { x: number; y: number; rotated: boolean }
type Pocket = Pick<Run, 'bag' | 'pocket' | 'layout'>
export const bagOf = (id: BagId) => bags.find(bag => bag.id === id)!
export const cellCount = (id: BagId) => bagOf(id).mask.join('').match(/1/g)?.length ?? 0

// Dimensions are in cells, independent of the item's weight for walking and narrow exits.
const sizes: Record<ItemId, [number, number]> = {
  crumb: [1, 1], oat: [1, 1], peanut: [2, 1], toast: [3, 1], cheese: [2, 1], berry: [1, 2],
  marble: [1, 1], block: [2, 2], wheel: [2, 2], duck: [3, 2], top: [2, 2], train: [2, 3],
  lint: [2, 2], cap: [1, 1], thread: [1, 3], ribbon: [1, 3], bell: [2, 2], stamp: [1, 1],
}

export function dimensions(kind: ItemId, rotated = false) {
  const [w, h] = sizes[kind]
  return rotated ? { w: h, h: w } : { w, h }
}

export function usedCells(list: Item[]) {
  return list.reduce((sum, { kind }) => sum + sizes[kind][0] * sizes[kind][1], 0)
}

export function insideBag(bag: BagId, kind: ItemId, at: Placement) {
  if (!at) return false
  const { x, y, rotated } = at
  if (!Number.isInteger(x) || !Number.isInteger(y) || typeof rotated !== 'boolean') return false
  const { mask } = bagOf(bag)
  const { w, h } = dimensions(kind, rotated)
  if (x < 0 || y < 0 || x + w > mask[0].length || y + h > mask.length) return false
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) if (mask[row][col] !== '1') return false
  }
  return true
}

export function overlaps(run: Pocket, item: Item, at: Placement) {
  const { w, h } = dimensions(item.kind, at.rotated)
  return run.pocket.filter(other => {
    if (other.id === item.id) return false
    const pos = run.layout[other.id]
    const size = dimensions(other.kind, pos.rotated)
    return at.x < pos.x + size.w && pos.x < at.x + w && at.y < pos.y + size.h && pos.y < at.y + h
  })
}

export function fits(run: Pocket, item: Item, at: Placement) {
  return insideBag(run.bag, item.kind, at) && !overlaps(run, item, at).length
}

export function firstFit(run: Pocket, item: Item, preferred = false): Placement | undefined {
  const { mask } = bagOf(run.bag)
  for (const rotated of [preferred, !preferred]) {
    const { w, h } = dimensions(item.kind, rotated)
    for (let y = 0; y <= mask.length - h; y++) {
      for (let x = 0; x <= mask[0].length - w; x++) {
        const at = { x, y, rotated }
        if (fits(run, item, at)) return at
      }
    }
    if (w === h) break
  }
}

// Old saves contain only item IDs. Preserve every valid placement when resuming a grid save.
export function restoreLayout(run: Run) {
  const packed: Pocket = { bag: run.bag, layout: {}, pocket: [] }
  const loose: Item[] = []
  for (const item of run.pocket) {
    const at = run.layout?.[item.id]
    if (at && fits(packed, item, at)) {
      packed.layout[item.id] = at
      packed.pocket.push(item)
    } else loose.push(item)
  }
  for (const item of loose) {
    let at = firstFit(packed, item)
    // A full pre-grid pocket can be larger than the starter bag. Lend space for this run only.
    if (!at && packed.bag !== 'travel') {
      packed.bag = 'travel'
      at = firstFit(packed, item)
    }
    if (!at) {
      run.ground.push({ item, pos: [...run.pos] })
      continue
    }
    packed.layout[item.id] = at
    packed.pocket.push(item)
  }
  run.bag = packed.bag
  run.layout = packed.layout
  run.pocket = packed.pocket
}
