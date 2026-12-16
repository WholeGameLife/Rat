import { map, owner, rules, type Vec } from './config'
import { hotel } from './hotel'
import { metro } from './metro'

export type MapId = 'home01' | 'hotel' | 'metro'
export interface Gate {
  id: string
  name: string
  price: number
  kind: 'shortcut' | 'vault'
  a: number[]
  b: number[]
  hint: string
}

export interface Level extends Omit<typeof map, 'id' | 'rooms' | 'walkableRule'> {
  id: MapId
  rooms: Record<string, { name: string; rect: number[] }>
  brief: string
  routes: { name: string; stops: string[] }[]
  danger: string
  limitSec: number
  keeper: string
  patrols: number[][][]
  gates: Gate[]
}

export const house: Level = {
  ...map,
  id: 'home01',
  danger: '入门',
  brief: '沿沙发左侧走，绕开餐厅的主人。',
  routes: [
    { name: '沙发坐垫 → 墙角 → A', stops: ['A', 'L1', 'L2', 'A'] },
    { name: '儿童房 → 厨房 → B', stops: ['A', 'R1', 'R2', 'Z3', 'K3', 'B'] },
  ],
  limitSec: rules.limitSec,
  keeper: '主人',
  patrols: [owner.patrol],
  gates: [],
}

export const levels: Record<MapId, Level> = { home01: house, hotel, metro }
export const isMapId = (id: unknown): id is MapId => typeof id === 'string' && Object.prototype.hasOwnProperty.call(levels, id)
export const levelOf = (run: { mapId: MapId }) => levels[run.mapId]
export const gateCell = ({ a, b }: Gate): Vec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
export const swipeSec = 1
