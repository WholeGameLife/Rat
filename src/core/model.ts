import type { Counts, Item, Point, Start, Vec } from './config'
import type { LootGrid } from './lootGrid'
import type { BagId, Placement } from './pocket'
import type { SensorSlot, SensorLoadout, ScentMark } from './sensors'

export type Gait = 'idle' | 'sneak' | 'walk' | 'sprint'
export type OwnerMode = 'patrol' | 'investigate' | 'chase' | 'trace'
export type Sound = {
  type: 'timer' | 'marble' | 'search' | 'gnaw' | 'hunger' | 'footsteps'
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
  | { type: 'drop'; id: string }

export type Command =
  | PocketCommand
  | { type: 'extract' | 'timer' | 'eat' | 'marble' | 'gnaw' | 'burrow'; id: string }
  | { type: 'search'; id: string; fast?: boolean }
  | { type: 'cancel' }
  | { type: 'abandon' }

export type Action = {
  type: 'search' | 'extract' | 'eat' | 'timer' | 'marble' | 'gnaw' | 'burrow'
  id: string
  duration: number
  elapsed: number
  fast?: boolean
  revealAt?: number[]
}
export type Input = { x?: number; y?: number; sprint?: boolean; command?: Command }
export type Container = {
  opened: boolean
  loot: Item[]
  grid?: LootGrid
  search?: { order: string[]; done: number; tiers?: number[] }
}
export type Ground = { pos: Vec; item: Item }
export type Target = { type: 'extract' | 'timer' | 'pickup' | 'search'; id: string; pos: Point }
export type Outcome = 'caught' | 'timeout' | 'extracted' | 'abandoned'

export interface Run {
  id: number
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
  usedTimers: string[]
  timers: string[]
  owner: Owner
  pending: (Sound & { due: number })[]
  action?: Action
  quest: number
  route: string[]
}

export type Receipt = {
  id: number
  outcome: Outcome
  exit?: string
  route: string[]
  items: Item[]
  value: number
  elapsed: number
  jobs?: { breaches: number; rooms: number; coins: number }
}

export interface Profile {
  schema: number
  serial: number
  coins: number
  stash: Counts
  collection: Counts
  quest: number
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
