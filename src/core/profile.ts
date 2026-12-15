import {
  canCarry,
  config,
  count,
  frames,
  has,
  hz,
  items,
  kinds,
  map,
  mouse,
  owner,
  poolOf,
  price,
  quests,
  rules,
  unit,
  upgrades,
  type Counts,
  type Item,
  type ItemId,
  type Start,
  type Vec,
} from './config'
import { blocked, center, emptyExploration, roomAt, same } from './grid'
import type { Container, Outcome, Profile, Receipt, Run } from './model'
import { explore, restoreTrail } from './perception'

export function fresh(): Profile {
  return { schema: config.save.schemaVersion, serial: 0, coins: 0, stash: {}, collection: {}, quest: 0, upgrades: [] }
}

export function drawLoot(seed: number, id: number) {
  let random = seed >>> 0 || rules.seedFallback
  const containers: Record<string, Container> = {}
  const ordered = [...map.sites].sort((a, b) => (a.id < b.id ? -1 : 1))
  for (const site of ordered) {
    const { weights, draws } = poolOf(site)
    const keys = kinds(weights).sort()
    const loot: Item[] = []
    for (let i = 0; i < draws; i++) {
      random ^= random << 13
      random ^= random >>> 17
      random = (random ^ (random << 5)) >>> 0
      let roll = (random / 2 ** 32) * 100
      const kind = keys.find(k => (roll -= has(weights, k)) < 0)
      if (!kind) throw new Error(`掉落权重有误 ${site.id}`)
      loot.push({ id: `${id}:${site.id}:${i}`, kind })
    }
    containers[site.id] = { opened: false, loot }
  }
  return { random, containers }
}

export function missing(profile: Profile, pocket: Item[] = []): Counts {
  const need: Counts = quests[profile.quest]?.need ?? {}
  const result: Counts = {}
  for (const kind of kinds(need)) {
    const shortage = has(need, kind) - has(profile.stash, kind) - count(pocket, kind)
    if (shortage > 0) result[kind] = shortage
  }
  return result
}

function guarantee(profile: Profile, run: Run) {
  const quest = quests[profile.quest]
  if (!quest) return
  const shortage = missing(profile, run.pocket)
  const positions: Record<string, string[] | undefined> = quest.fixedFirst
  for (const site of quest.siteOrder) {
    positions[site]?.forEach((key, i) => {
      const kind = key as ItemId
      const left = has(shortage, kind)
      if (!left) return
      run.containers[site].loot[i].kind = kind
      shortage[kind] = left - 1
    })
  }
}

export function modifiers(profile: Profile) {
  const set = {
    'run.pocketSlots': rules.pocketSlots,
    'mouse.satiety.start': mouse.satiety.start,
    'mouse.stamina.regenDelaySec': mouse.stamina.regenDelaySec,
  }
  for (const upgrade of upgrades) if (profile.upgrades.includes(upgrade.id)) Object.assign(set, upgrade.set)
  return set
}

export function depart(profile: Profile, seed: number, carry?: ItemId): Run {
  if (profile.run) throw new Error('已有一局进行中')
  if (carry && (!canCarry(carry) || !has(profile.stash, carry))) throw new Error('带入物不可用')
  const id = ++profile.serial
  const set = modifiers(profile)
  const start = owner.startPatrolIndex
  const run: Run = {
    id,
    start: 'normal',
    version: config.designVersion,
    seed,
    frame: 0,
    ...drawLoot(seed, id),
    pos: center(map.spawn),
    explored: emptyExploration(),
    facing: [1, 0],
    gait: 'idle',
    stamina: mouse.stamina.max * unit,
    satiety: set['mouse.satiety.start'] * unit,
    capacity: set['run.pocketSlots'],
    regenDelay: frames(set['mouse.stamina.regenDelaySec']),
    sinceSprint: 0,
    sprintLock: false,
    footstep: 0,
    hungryTicks: 0,
    pocket: [],
    breaches: [],
    ground: [],
    usedTimers: [],
    pending: [],
    timers: map.timers.map(t => t.id),
    quest: profile.quest,
    route: ['A'],
    owner: {
      pos: center(owner.patrol[start]),
      facing: center(owner.facingOnStart),
      mode: 'patrol',
      waypoint: start,
      target: center(owner.patrol[start]),
      wait: 0,
      path: [],
      arrival: center(owner.facingOnStart),
      sees: false,
      contact: 0,
      exposure: 0,
    },
  }
  if (carry) {
    profile.stash[carry] = has(profile.stash, carry) - 1
    run.pocket.push({ id: `${id}:carry`, kind: carry, carried: true })
  }
  guarantee(profile, run)
  explore(run)
  profile.run = run
  delete profile.receipt
  return run
}

// v0.2 had fewer obstacles. Move any displaced actors/items to the nearest clear floor.
function clearFloor(pos: Vec): Vec {
  const [x, y] = pos
  if (!blocked(Math.floor(x), Math.floor(y)) && !blocked(Math.ceil(x), Math.ceil(y))) return pos
  const [left, top, right, bottom] = map.bounds
  let nearest = center(map.spawn)
  let best = Infinity
  for (let row = top + 1; row < bottom; row++) {
    for (let col = left + 1; col < right; col++) {
      const d = (row - y) ** 2 + (col - x) ** 2
      if (d >= best || blocked(col, row)) continue
      best = d
      nearest = [col, row]
    }
  }
  return nearest
}

export function restoreRun(run: Run) {
  delete run.action
  if (run.version === '0.2') {
    const draws = drawLoot(run.seed, run.id)
    for (const site of map.sites) run.containers[site.id] ??= draws.containers[site.id]
    run.random = draws.random
    run.version = config.designVersion
    run.breaches = []
    run.pos = clearFloor(run.pos)
    for (const obj of [...run.ground, ...run.pending]) obj.pos = clearFloor(obj.pos)
    const o = run.owner
    o.pos = clearFloor(o.pos)
    o.target = clearFloor(o.target)
    o.path = same(o.pos, center(o.pos)) ? [] : [center(o.pos)]
    if (run.explored) explore(run)
  }
  if (!run.explored) restoreTrail(run)
}

export function jobs(run: Run) {
  const { breach, rooms } = rules.jobs
  const searched = new Set(map.sites.filter(s => run.containers[s.id]?.opened).map(s => roomAt(s.at)))
  const breaches = run.breaches.length
  const coins = (breaches >= breach.goal ? breach.coins : 0) + (searched.size >= rooms.goal ? rooms.coins : 0)
  return { breaches, rooms: searched.size, coins }
}

// The preview scenarios always own a fresh in-memory profile, including the settlement screen.
export function trial(start: Exclude<Start, 'normal'>): Profile {
  const input = config.slice[start]
  const profile = fresh()
  profile.quest = quests.findIndex(q => q.id === input.activeQuestId)
  const run = depart(profile, input.seed)
  run.start = start
  run.pos = center(input.at)
  run.frame = frames(input.elapsedSec)
  run.timers = [...config.slice.timers]
  run.containers = {}
  for (const [site, kinds] of Object.entries(config.slice.fixedLoot)) {
    const opened = 'spentSites' in input && input.spentSites.includes(site)
    const loot = kinds.map((kind, i) => ({ id: `${run.id}:${site}:${i}`, kind: kind as ItemId }))
    run.containers[site] = { opened, loot: opened ? [] : loot }
    if (opened) {
      run.pocket.push(...loot)
      run.route.push(site)
    }
  }
  if ('ownerAt' in input) {
    run.stamina = input.stamina * unit
    run.satiety = input.satiety * unit
    run.sinceSprint = frames(input.sinceLastSprintSec)
    run.owner.pos = center(input.ownerAt)
    run.owner.facing = center(input.ownerFacing)
    run.owner.waypoint = input.nextPatrolIndex
    run.owner.target = center(owner.patrol[input.nextPatrolIndex])
    restoreTrail(run)
  }
  return profile
}

export function settle(profile: Profile, id: number, outcome: Outcome, exit?: string): Receipt {
  if (profile.receipt?.id === id) return profile.receipt
  const run = profile.run
  if (!run || run.id !== id) throw new Error('局号不匹配')
  const ok = outcome === 'extracted'
  const tasks = jobs(run)
  const receipt: Receipt = {
    id,
    outcome,
    exit,
    route: exit ? [...run.route, exit] : run.route,
    items: run.pocket,
    value: ok ? price(run.pocket.filter(i => !i.carried)) : 0,
    elapsed: Math.ceil(run.frame / hz),
    jobs: { ...tasks, coins: ok ? tasks.coins : 0 },
  }
  if (ok) {
    profile.coins += tasks.coins
    for (const { kind } of run.pocket) {
      profile.stash[kind] = has(profile.stash, kind) + 1
      profile.collection[kind] = 1
    }
    if (!profile.best || receipt.value > profile.best.value) profile.best = receipt
  }
  delete profile.run
  profile.receipt = receipt
  return receipt
}

function spend(profile: Profile, need: Counts, cost: number) {
  if (profile.run || profile.coins < cost) return false
  if (kinds(need).some(k => has(profile.stash, k) < has(need, k))) return false
  for (const k of kinds(need)) profile.stash[k] = has(profile.stash, k) - has(need, k)
  profile.coins -= cost
  return true
}

export function deliver(profile: Profile, id: string) {
  const quest = quests[profile.quest]
  if (quest?.id !== id || !spend(profile, quest.need, 0)) return false
  profile.coins += quest.coins
  profile.quest++
  return true
}

export function buy(profile: Profile, id: string) {
  const upgrade = upgrades.find(u => u.id === id)
  if (!upgrade || profile.upgrades.includes(id)) return false
  if (!spend(profile, upgrade.cost.items, upgrade.cost.coins)) return false
  profile.upgrades.push(id)
  return true
}

export function sell(profile: Profile, single?: ItemId) {
  if (profile.run) return 0
  const need = quests[profile.quest]?.need ?? {}
  let earned = 0
  for (const k of single ? [single] : kinds(profile.stash)) {
    const all = has(profile.stash, k)
    const amount = single ? Math.min(1, all) : Math.max(0, all - has(need, k))
    profile.stash[k] = all - amount
    earned += amount * items[k].price
  }
  profile.coins += earned
  return earned
}
