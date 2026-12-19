import {
  config,
  frames,
  has,
  hz,
  items,
  kinds,
  mouse,
  owner,
  poolOf,
  price,
  rules,
  unit,
  upgrades,
  xorshift32,
  type Counts,
  type Item,
  type ItemId,
  type Start,
} from './config'
import { blocked, center, emptyExploration, floorOf, mouseTerrain, restorePosition, same } from './grid'
import { house, isMapId, levelOf, levels, type Level } from './level'
import { migrateHouse } from './legacyHouse'
import { missionSummary, spawnMission } from './missions'
import { watchers, type Container, type Ground, type Outcome, type Owner, type Profile, type Receipt, type Run } from './model'
import { explore, restoreTrail } from './perception'
import { bags, restoreLayout, type BagId } from './pocket'
import { sensorSlots, validTier, type SensorSlot } from './sensors'

export function fresh(): Profile {
  return {
    schema: config.save.schemaVersion, serial: 0, coins: 0, stash: {}, collection: {}, upgrades: [],
    mapId: house.id, cards: [],
    bag: 'cloth', ownedBags: ['cloth'],
    sensors: { scent: 0, sound: 0 }, ownedSensors: { scent: [0], sound: [0] },
  }
}

export function drawLoot(seed: number, id: number, map = house) {
  let random = seed >>> 0 || rules.seedFallback
  const containers: Record<string, Container> = {}
  const ordered = [...map.sites].sort((a, b) => (a.id < b.id ? -1 : 1))
  for (const site of ordered) {
    const { weights, draws } = poolOf(site)
    const keys = kinds(weights).sort()
    const loot: Item[] = []
    for (let i = 0; i < draws; i++) {
      random = xorshift32(random)
      let roll = (random / 2 ** 32) * 100
      const kind = keys.find(k => (roll -= has(weights, k)) < 0)
      if (!kind) throw new Error(`掉落权重有误 ${site.id}`)
      loot.push({ id: `${id}:${site.id}:${i}`, kind })
    }
    containers[site.id] = { opened: false, loot }
  }
  return { random, containers }
}

export function modifiers(profile: Profile) {
  const set = {
    'mouse.satiety.start': mouse.satiety.start,
    'mouse.stamina.regenDelaySec': mouse.stamina.regenDelaySec,
  }
  for (const upgrade of upgrades) if (profile.upgrades.includes(upgrade.id)) Object.assign(set, upgrade.set)
  return set
}

function startPatrol(patrol: number[][]): Owner {
  const waypoint = owner.startPatrolIndex
  return {
    pos: center(patrol[waypoint]),
    facing: center(owner.facingOnStart),
    moving: false,
    mode: 'patrol',
    waypoint,
    target: center(patrol[waypoint]),
    wait: 0,
    path: [],
    arrival: center(owner.facingOnStart),
    sees: false,
    contact: 0,
    exposure: 0,
  }
}

const cardsFor = (profile: Profile, map: Level) => map.gates.filter(g => profile.cards.includes(g.id)).map(g => g.id)
const hotelGeometryRevision = 1

export function depart(profile: Profile, seed: number, carry?: ItemId) {
  if (profile.run) throw new Error('已有一局进行中')
  if (carry && (!items[carry] || !has(profile.stash, carry))) throw new Error('带入物不可用')
  const map = levelOf(profile)
  const id = ++profile.serial
  const set = modifiers(profile)
  const [first, ...guards] = map.patrols.map(startPatrol)
  const loot = drawLoot(seed, id, map)
  const ground: Ground[] = []
  const run: Run = {
    id,
    mapId: map.id,
    cards: cardsFor(profile, map),
    openGates: [],
    start: 'normal',
    version: config.designVersion,
    seed,
    frame: 0,
    ...loot,
    pos: center(map.spawn),
    explored: emptyExploration(floorOf(map)),
    facing: [1, 0],
    gait: 'idle',
    stamina: mouse.stamina.max * unit,
    satiety: set['mouse.satiety.start'] * unit,
    bag: profile.bag,
    sensors: { ...profile.sensors },
    scentTrail: [],
    layout: {},
    regenDelay: frames(set['mouse.stamina.regenDelaySec']),
    sinceSprint: 0,
    sprintLock: false,
    footstep: 0,
    hungryTicks: 0,
    pocket: [],
    breaches: [],
    ground,
    mission: spawnMission(loot.random, id, ground, map),
    usedTimers: [],
    pending: [],
    timers: map.timers.map(t => t.id),
    route: ['A'],
    owner: first,
    guards,
  }
  if (map.id === 'hotel') run.hotelGeometryRevision = hotelGeometryRevision
  if (carry) {
    profile.stash[carry] = has(profile.stash, carry) - 1
    run.pocket.push({ id: `${id}:carry`, kind: carry, carried: true })
    restoreLayout(run)
  }
  explore(run)
  profile.run = run
  delete profile.receipt
  return run
}

export function restoreRun(run: Run) {
  delete run.action
  if ('quest' in run) delete run.quest
  run.mapId ??= house.id
  const map = levelOf(run)
  run.cards ??= []
  run.openGates ??= []
  run.guards ??= []
  run.breaches ??= []
  run.ground ??= []
  run.sensors ??= { scent: 0, sound: 0 }
  run.owner.moving ??= false
  run.scentTrail ??= []
  // Only room timers can still ring after loading an older run.
  run.pending = (run.pending ?? []).filter(sound => sound.type === 'timer')
  if (map.id === 'hotel' && (run.hotelGeometryRevision ?? 0) < hotelGeometryRevision) {
    repairHotelGeometry(run, map)
    run.hotelGeometryRevision = hotelGeometryRevision
  } else if (run.version !== config.designVersion && (run.version === '0.2' || run.version === '0.3')) {
    const draws = drawLoot(run.seed, run.id)
    for (const site of map.sites) run.containers[site.id] ??= draws.containers[site.id]
    if (run.version === '0.2') run.random = draws.random
    run.route ??= ['A']
    migrateHouse(run)
  }
  run.version = config.designVersion
  if (!run.explored) restoreTrail(run)
  restoreLayout(run)
  run.mission ??= spawnMission(run.random, run.id, run.ground, map)
}

function repairHotelGeometry(run: Run, map: Level) {
  const terrain = mouseTerrain(run)
  run.pos = restorePosition(run.pos, map.spawn, terrain)
  for (const item of run.ground) item.pos = restorePosition(item.pos, map.spawn, terrain)
  // The hotel's stride is unchanged, so retain the explored trail and add
  // the view through any partitions that have since been removed.
  if (run.explored) explore(run)

  const floor = floorOf(map)
  for (const o of watchers(run)) {
    const pos = restorePosition(o.pos, map.spawn, floor)
    const target = restorePosition(o.target, map.spawn, floor)
    if (same(o.pos, pos) && same(o.target, target) && !o.path.some(cell => blocked(...cell, floor))) continue
    o.pos = pos
    o.target = target
    // As with an interrupted walk, finish the current step before replanning.
    o.path = same(pos, center(pos)) ? [] : [center(pos)]
  }
}

const allCards = Object.values(levels).flatMap(map => map.gates)

export function restoreProfile(profile: Profile) {
  if ('quest' in profile) delete profile.quest
  if (!isMapId(profile.mapId)) profile.mapId = house.id
  for (const result of [profile.receipt, profile.best]) {
    if (result && !isMapId(result.mapId)) result.mapId = house.id
  }
  const cards = new Set(Array.isArray(profile.cards) ? profile.cards : [])
  profile.cards = allCards.filter(g => cards.has(g.id)).map(g => g.id)
  const patched = profile.upgrades.includes('U1')
  const owned = new Set<BagId>(['cloth'])
  if (patched) owned.add('patch')
  if (Array.isArray(profile.ownedBags)) {
    for (const id of profile.ownedBags) if (bags.some(b => b.id === id)) owned.add(id)
  }
  profile.ownedBags = [...owned]
  if (!owned.has(profile.bag)) profile.bag = patched ? 'patch' : 'cloth'
  profile.sensors ??= { scent: 0, sound: 0 }
  profile.ownedSensors ??= { scent: [0], sound: [0] }
  for (const slot of sensorSlots) {
    const saved = profile.ownedSensors[slot]
    const unlocked = new Set([0, ...(Array.isArray(saved) ? saved.filter(validTier) : [])])
    profile.ownedSensors[slot] = [...unlocked]
    if (!unlocked.has(profile.sensors[slot])) profile.sensors[slot] = 0
    const active = profile.run?.sensors
    if (active && !unlocked.has(active[slot])) active[slot] = profile.sensors[slot]
  }
  if (profile.run) {
    const run = profile.run
    profile.mapId = run.mapId ?? house.id
    run.cards = cardsFor(profile, levelOf(profile))
    run.openGates = run.cards.filter(id => run.openGates?.includes(id))
    const current = profile.run.bag
    // The temporary travel bag lent to an oversized legacy pocket survives a second load.
    if (!owned.has(current) && current !== 'travel') profile.run.bag = profile.bag
    restoreRun(profile.run)
  }
}

// The preview scenarios always own a fresh in-memory profile, including the settlement screen.
export function trial(start: Exclude<Start, 'normal'>): Profile {
  const input = config.slice[start]
  const profile = fresh()
  if (start === 'hotelGate' || start === 'hotelLobby' || start === 'metroGate') {
    profile.mapId = start === 'metroGate' ? 'metro' : 'hotel'
    profile.cards = levelOf(profile).gates.map(gate => gate.id)
  }
  if (start === 'sensors') {
    const red = config.sensors.tiers.length - 1
    for (const slot of sensorSlots) {
      profile.ownedSensors[slot].push(red)
      profile.sensors[slot] = red
    }
  }
  const run = depart(profile, input.seed)
  run.start = start
  run.pos = center(input.at)
  run.frame = frames(input.elapsedSec)
  if (start === 'sensors') {
    run.owner.waypoint = (run.owner.waypoint + 1) % owner.patrol.length
    run.owner.target = center(owner.patrol[run.owner.waypoint])
    explore(run)
    return profile
  }
  if (start === 'metroGate') {
    // Start the lost property attendant on the platform leg of the same patrol loop.
    const guard = run.guards[1]
    guard.waypoint = config.slice.metroGate.lostPropertyWaypoint
    guard.pos = center(levelOf(run).patrols[2][guard.waypoint])
    guard.target = [...guard.pos]
  }
  if (start === 'sofa' || start === 'kitchen' || profile.mapId !== house.id) {
    restoreTrail(run)
    return profile
  }
  run.timers = start === 'treasure' ? [] : [...config.slice.timers]
  run.containers = {}
  const fixedLoot = 'fixedLoot' in input ? input.fixedLoot : config.slice.fixedLoot
  for (const [site, kinds] of Object.entries(fixedLoot)) {
    const opened = 'spentSites' in input && input.spentSites.includes(site)
    const loot = kinds.map((kind, i) => ({ id: `${run.id}:${site}:${i}`, kind: kind as ItemId }))
    run.containers[site] = { opened, loot: opened ? [] : loot }
    if (opened) {
      run.pocket.push(...loot)
      run.route.push(site)
    }
  }
  restoreLayout(run)
  if ('ownerAt' in input) {
    run.stamina = input.stamina * unit
    run.satiety = input.satiety * unit
    run.sinceSprint = frames(input.sinceLastSprintSec)
    run.owner.pos = center(input.ownerAt)
    run.owner.facing = center(input.ownerFacing)
    run.owner.waypoint = input.nextPatrolIndex
    run.owner.target = center(owner.patrol[input.nextPatrolIndex])
  }
  if (start !== 'entry') restoreTrail(run)
  return profile
}

export function settle(profile: Profile, id: number, outcome: Outcome, exit?: string): Receipt {
  if (profile.receipt?.id === id) return profile.receipt
  const run = profile.run
  if (!run || run.id !== id) throw new Error('局号不匹配')
  const ok = outcome === 'extracted'
  const mission = missionSummary(run.mission)
  const receipt: Receipt = {
    id,
    mapId: run.mapId,
    outcome,
    exit,
    route: exit ? [...run.route, exit] : run.route,
    items: run.pocket,
    value: ok ? price(run.pocket.filter(i => !i.carried)) : 0,
    elapsed: Math.ceil(run.frame / hz),
    mission: { ...mission, coins: ok ? mission.coins : 0 },
  }
  if (ok) {
    profile.coins += mission.coins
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

export function buy(profile: Profile, id: string) {
  const upgrade = upgrades.find(u => u.id === id)
  if (!upgrade || profile.upgrades.includes(id)) return false
  if (!spend(profile, upgrade.cost.items, upgrade.cost.coins)) return false
  profile.upgrades.push(id)
  if (id === 'U1') {
    profile.ownedBags.push('patch')
    if (profile.bag === 'cloth') profile.bag = 'patch'
  }
  return true
}

export function buyCard(profile: Profile, id: string) {
  const gate = allCards.find(g => g.id === id)
  if (!gate || profile.cards.includes(id) || !spend(profile, {}, gate.price)) return false
  profile.cards.push(id)
  return true
}

export function equipBag(profile: Profile, id: BagId) {
  const bag = bags.find(b => b.id === id)
  if (profile.run || !bag) return false
  if (!profile.ownedBags.includes(id)) {
    if (id === 'patch' || !spend(profile, {}, bag.price)) return false
    profile.ownedBags.push(id)
  }
  profile.bag = id
  return true
}

export function equipSensor(profile: Profile, slot: SensorSlot, tier: number) {
  if (profile.run || !sensorSlots.includes(slot) || !validTier(tier)) return false
  const owned = profile.ownedSensors[slot]
  if (!owned.includes(tier)) {
    if (!spend(profile, {}, config.sensors.tiers[tier].price)) return false
    owned.push(tier)
  }
  profile.sensors[slot] = tier
  return true
}

export function sell(profile: Profile, single?: ItemId) {
  if (profile.run) return 0
  let earned = 0
  for (const k of single ? [single] : kinds(profile.stash)) {
    const all = has(profile.stash, k)
    const amount = single ? Math.min(1, all) : all
    profile.stash[k] = all - amount
    earned += amount * items[k].price
  }
  profile.coins += earned
  return earned
}
