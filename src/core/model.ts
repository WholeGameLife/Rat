import type { Counts, Item, Point, Start, Vec } from './config'
import type { LootGrid } from './lootGrid'
import type { MapId } from './level'
import type { Mission, MissionSummary } from './missions'
import type { BagId, Placement } from './pocket'
import type { SensorSlot, SensorLoadout, ScentMark } from './sensors'

export type Gait = 'idle' | 'sneak' | 'walk' | 'sprint'
export type OwnerMode = 'patrol' | 'investigate' | 'chase' | 'trace'
export type Sound = {
  type: 'timer' | 'search' | 'gnaw' | 'hunger' | 'footsteps'
  id: string
  pos: Vec
  radius: number
}

export interface Owner {
  pos: Vec
  facing: Vec
  moving: boolean
  mode: OwnerMode
  waypoint: number
  target: Vec
  path: Vec[]
  wait: number
  arrival: Vec
  sees: boolean
  exposure: number
  contact: number
}

export type PocketCommand =
  | { type: 'take'; id: string; site?: string; at?: Placement; exchange?: string[] }
  | { type: 'moveItem'; id: string; at: Placement }
  | { type: 'drop'; id: string; site?: string }

export type Command =
  | PocketCommand
  | { type: Action['type']; id: string }
  | { type: 'cancel' }
  | { type: 'abandon' }

export type Action = {
  type: 'search' | 'extract' | 'timer' | 'gnaw' | 'burrow' | 'unlock'
  id: string
  duration: number
  elapsed: number
  revealAt?: number[]
}
export type Input = { x?: number; y?: number; manual?: boolean; sprint?: boolean; command?: Command }
export type Container = {
  opened: boolean
  loot: Item[]
  grid?: LootGrid
  search?: { order: string[]; done: number; tiers?: number[] }
}
export type Ground = { pos: Vec; item: Item }
export type Target = { type: 'extract' | 'timer' | 'pickup' | 'search' | 'unlock'; id: string; pos: Point }
export type Outcome = 'caught' | 'timeout' | 'extracted' | 'abandoned'

export interface Run {
  id: number
  mapId: MapId
  hotelGeometryRevision?: number
  cards: string[]
  openGates: string[]
  version: string
  start: Start
  seed: number
  random: number
  frame: number
  pos: Vec
  explored: number[]
  facing: Vec
  gait: Gait
  stamina: number
  satiety: number
  sprintLock: boolean
  sinceSprint: number
  footstep: number
  hungryTicks: number
  bag: BagId
  sensors: SensorLoadout
  scentTrail: ScentMark[]
  layout: Record<string, Placement>
  regenDelay: number
  pocket: Item[]
  containers: Record<string, Container>
  breaches: string[]
  ground: Ground[]
  mission: Mission
  usedTimers: string[]
  timers: string[]
  owner: Owner
  guards: Owner[]
  pending: (Sound & { due: number })[]
  action?: Action
  route: string[]
}

export const watchers = (run: Run) => [run.owner, ...run.guards]
export const chased = (run: Run) => watchers(run).some(o => o.mode === 'chase')

export type Receipt = {
  id: number
  mapId: MapId
  outcome: Outcome
  exit?: string
  route: string[]
  items: Item[]
  value: number
  elapsed: number
  mission?: MissionSummary
}

export interface Profile {
  schema: number
  serial: number
  mapId: MapId
  cards: string[]
  coins: number
  stash: Counts
  collection: Counts
  upgrades: string[]
  bag: BagId
  ownedBags: BagId[]
  sensors: SensorLoadout
  ownedSensors: Record<SensorSlot, number[]>
  best?: Receipt
  run?: Run
  receipt?: Receipt
}

export interface Events {
  sounds: Sound[]
  save?: boolean
  close?: boolean
  open?: string
  revealed?: string
  notice?: string
  outcome?: Outcome
  exit?: string
}
