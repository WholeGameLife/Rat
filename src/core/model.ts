import type { Counts, Item, Point, Start, Vec } from './config'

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

export type Command =
  | { type: 'extract' | 'timer' | 'eat' | 'marble' | 'drop' | 'gnaw' | 'burrow'; id: string }
  | { type: 'search'; id: string; fast?: boolean }
  | { type: 'take'; id: string; site?: string; exchange?: string[] }
  | { type: 'cancel' }
  | { type: 'abandon' }

export type Action = {
  type: 'search' | 'extract' | 'eat' | 'timer' | 'marble' | 'gnaw' | 'burrow'
  id: string
  duration: number
  elapsed: number
  fast?: boolean
}
export type Input = { x?: number; y?: number; sprint?: boolean; command?: Command }
export type Container = { opened: boolean; loot: Item[]; search?: { order: string[]; done: number } }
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
  capacity: number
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
  best?: Receipt
  run?: Run
  receipt?: Receipt
}

export interface Events {
  sounds: Sound[]
  save?: boolean
  close?: boolean
  open?: string
  notice?: string
  outcome?: Outcome
  exit?: string
}
