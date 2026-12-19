import data from '../../docs/rat-balance-v0.2.json'

export const config = data
export const { run: rules, mouse, map, owner, items, upgrades, sensors } = config
export const hz = rules.tickHz
export const unit = rules.numericUnitsPerPoint
export const frames = (seconds: number) => Math.ceil(seconds * hz)
export type ItemId = keyof typeof items
export type Counts = Partial<Record<ItemId, number>>
export type Item = { id: string; kind: ItemId; carried?: boolean }
export type Site = (typeof map.sites)[number]
export type Exit = (typeof map.exits)[number]
export type Point = readonly number[]
export type Vec = [number, number]
export const scenarios = ['entry', 'searchCheckpoint', 'checkpoint', 'treasure', 'sofa', 'sensors', 'kitchen', 'hotelGate', 'hotelLobby', 'metroGate'] as const
export type Start = 'normal' | (typeof scenarios)[number]
export const poolOf = (site: Site) => config.pools[site.pool as keyof typeof config.pools]
export const itemIds = Object.keys(items) as ItemId[]
export const rarity = (kind: ItemId) => rules.rarityPriceFloors.filter(floor => items[kind].price >= floor).length - 1
export const kinds = (counts: Counts) => Object.keys(counts) as ItemId[]
// Legacy balance tables use slots for weight. Physical occupancy is measured by usedCells in pocket.ts.
export const slots = (list: Item[]) => list.reduce((n, item) => n + items[item.kind].slots, 0)
export const price = (list: Item[]) => list.reduce((n, item) => n + items[item.kind].price, 0)
export const has = (counts: Counts, kind: ItemId) => counts[kind] ?? 0
export const count = (list: Item[], kind: ItemId) => list.filter(i => i.kind === kind).length

export function xorshift32(state: number) {
  state ^= state << 13
  state ^= state >>> 17
  return (state ^ (state << 5)) >>> 0
}
