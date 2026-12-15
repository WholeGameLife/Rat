import {
  config,
  frames,
  hz,
  items,
  map,
  mouse,
  owner,
  poolOf,
  quests,
  rarity,
  rules,
  slots,
  unit,
  type Exit,
  type Item,
  type Site,
  type Vec,
} from './config'
import { axis, center, distance, mouseTerrain, move, passages, same, shelter, steps, within } from './grid'
import { lootGrid } from './lootGrid'
import type { Action, Command, Container, Events, Input, Outcome, PocketCommand, Run, Target } from './model'
import { alertness, updateOwner } from './owner'
import { explore } from './perception'
import { firstFit, fits } from './pocket'
import { jobs } from './profile'

export const remaining = (run: Run) => Math.max(0, rules.limitSec - Math.floor(run.frame / hz))
export const weightFactor = (run: Run) => (slots(run.pocket) >= rules.heavyFromSlots ? rules.heavySpeedFactor : 1)
export const walkSpeed = (run: Run) => mouse.speed.walk * weightFactor(run)
export const travelTime = (run: Run, exit: Exit) =>
  Math.ceil(steps(run.pos, exit.at, run.explored, mouseTerrain(run)) / walkSpeed(run) + exit.holdSec)
export const overload = (run: Run, exit: Exit) => exit.maxSlots == null ? 0 : Math.max(0, slots(run.pocket) - exit.maxSlots)

export function blockedExit(run: Run, exit: Exit) {
  if (!within(run.pos, exit.at)) return '再靠近一点'
  const over = overload(run, exit)
  if (over) return `超重 ${over}，吃一口还是放下点东西？`
  if (!rules.exitAllowedOwnerStates.includes(run.owner.mode)) return '他还在找你'
  if (run.owner.sees || run.owner.exposure > rules.gateOnExposure) return '先躲开他的视线'
  return ''
}

export function nearby(run: Run) {
  const targets: Target[] = []
  for (const e of map.exits) targets.push({ type: 'extract', id: e.id, pos: e.at })
  for (const g of run.ground) targets.push({ type: 'pickup', id: g.item.id, pos: g.pos })
  for (const t of map.timers) {
    if (run.timers.includes(t.id) && !run.usedTimers.includes(t.id))
      targets.push({ type: 'timer', id: t.id, pos: t.at })
  }
  if (!shelter(run.pos)) {
    for (const s of map.sites) if (run.containers[s.id]) targets.push({ type: 'search', id: s.id, pos: s.at })
  }
  const order = rules.interactionPriority
  return targets
    .filter(t => within(run.pos, t.pos, mouseTerrain(run)))
    .sort(
      (a, b) => order.indexOf(a.type) - order.indexOf(b.type) || distance(a.pos, run.pos) - distance(b.pos, run.pos)
    )
}

export function nearPassage(run: Run) {
  const inside = shelter(run.pos)
  for (const p of inside ? [inside] : passages) {
    const first = distance(run.pos, p.a) <= distance(run.pos, p.b)
    const mouth = first ? p.a : p.b
    if (!inside && !within(run.pos, mouth)) continue
    const open = run.breaches.includes(p.id)
    const end = first ? p.b : p.a
    const direction: Vec = [Math.sign(end[0] - mouth[0]), Math.sign(end[1] - mouth[1])]
    return { p, open, mouth, direction, inside: !!inside, canHide: !inside && p.soft && first }
  }
}

// Only complete slots are retained. Loot removed mid-search leaves the unsearched suffix intact.
export function foundLoot(container: Container) {
  if (container.opened) return container.loot
  const scan = container.search
  if (!scan) return []
  return container.loot.slice(0, container.loot.length - (scan.order.length - scan.done))
}

export function searchNoise(site: Site, fast: boolean) {
  return poolOf(site).noise + (fast ? rules.searchFastExtraNoise : 0)
}

function searchPlan(box: Container, fast: boolean) {
  // Keep the original positions and rarity of items removed before a pause or mode switch.
  box.grid ??= lootGrid(box.loot)
  const scan = box.search ??= { order: box.loot.map(item => item.id), done: 0 }
  // Older saves have only the order and done count. Missing items are already complete.
  scan.tiers ??= scan.order.map(id => {
    const item = box.loot.find(i => i.id === id)
    return item ? rarity(item.kind) : 0
  })
  const speed = fast ? rules.searchFastTimeFactor : 1
  let duration = 0
  const revealAt = scan.tiers.map(tier => {
    duration += frames(rules.searchSecondsByRarity[tier] * speed)
    return duration
  })
  return { duration, elapsed: revealAt[scan.done - 1] ?? 0, revealAt }
}

function take(run: Run, cmd: Extract<Command, { type: 'take' }>, events: Events) {
  let item: Item | undefined
  const container = cmd.site ? run.containers[cmd.site] : undefined
  if (cmd.site) {
    const site = map.sites.find(s => s.id === cmd.site)
    if (!site || !container || shelter(run.pos) || !within(run.pos, site.at)) return
    if (!container.opened && (run.action?.type !== 'search' || run.action.id !== site.id || cmd.exchange)) return
    item = foundLoot(container).find(i => i.id === cmd.id)
  } else {
    item = run.ground.find(g => g.item.id === cmd.id && within(run.pos, g.pos, mouseTerrain(run)))?.item
  }
  if (!item) return
  const outgoing = run.pocket.filter(i => cmd.exchange?.includes(i.id))
  if (outgoing.length !== (cmd.exchange?.length ?? 0)) return
  const remaining = run.pocket.filter(i => !outgoing.includes(i))
  const pocket = { bag: run.bag, pocket: remaining, layout: run.layout }
  const at = cmd.at ?? firstFit(pocket, item)
  if (!at || !fits(pocket, item, at)) {
    events.notice = '这里放不下，试试旋转或挪动其他物品'
    return
  }
  if (container) {
    container.loot.splice(container.loot.indexOf(item), 1, ...outgoing)
    if (outgoing.length) delete container.grid
    else if (container.grid) delete container.grid.cells[item.id]
  } else {
    run.ground = run.ground.filter(g => g.item.id !== cmd.id)
    for (const item of outgoing) run.ground.push({ pos: [...run.pos], item })
  }
  for (const old of outgoing) delete run.layout[old.id]
  run.layout[item.id] = { ...at }
  run.pocket = [...remaining, item]
  events.save = true
}

// Inventory edits have no duration. Apply them on release, before a close/pause can cancel the search.
export function editPocket(run: Run, cmd: PocketCommand, events: Events) {
  if (run.owner.mode === 'chase') return
  if (run.action && run.action.type !== 'search') return
  if (cmd.type === 'take') {
    if (run.action && run.action.id !== cmd.site) return
    return take(run, cmd, events)
  }
  const index = run.pocket.findIndex(i => i.id === cmd.id)
  if (index < 0) return
  const item = run.pocket[index]
  if (cmd.type === 'drop') {
    run.pocket.splice(index, 1)
    delete run.layout[item.id]
    run.ground.push({ item, pos: [...run.pos] })
  } else {
    if (!fits(run, item, cmd.at)) {
      events.notice = '这里放不下，试试旋转或挪个位置'
      return
    }
    run.layout[item.id] = { ...cmd.at }
  }
  events.save = true
}

function begin(run: Run, cmd: Command, events: Events) {
  if (cmd.type === 'cancel') {
    if (run.action?.type === 'search') events.close = true
    delete run.action
    return
  }
  if (cmd.type === 'take' || cmd.type === 'moveItem' || cmd.type === 'drop') return editPocket(run, cmd, events)
  if (run.action || (run.owner.mode === 'chase' && cmd.type !== 'burrow') || cmd.type === 'abandon') return
  const id = cmd.id
  const start = (type: Action['type'], duration: number) => {
    const action: Action = { type, id, duration, elapsed: 0 }
    run.action = action
    return action
  }
  switch (cmd.type) {
    case 'burrow':
    case 'gnaw': {
      const near = nearPassage(run)
      if (!near || near.p.id !== id) return
      const { p } = near
      if (cmd.type === 'burrow') {
        if (!near.canHide) return
        start('burrow', frames(0.4))
      } else {
        if (near.open) return
        start('gnaw', frames(p.seconds))
        events.sounds.push({ type: 'gnaw', id, pos: [...run.pos], radius: p.noise })
      }
      run.facing = near.direction
      return
    }
    case 'search': {
      const site = map.sites.find(s => s.id === id)
      const box = run.containers[id]
      if (!site || !box || shelter(run.pos) || !within(run.pos, site.at)) return
      if (box.opened) {
        events.open = id
        return
      }
      const { duration, elapsed, revealAt } = searchPlan(box, !!cmd.fast)
      events.sounds.push({ type: 'search', id, pos: [...run.pos], radius: searchNoise(site, !!cmd.fast) })
      const action = start('search', duration)
      action.elapsed = elapsed
      action.revealAt = revealAt
      action.fast = cmd.fast
      events.open = id
      const [x, y, r, b] = site.solid ?? [...site.at, ...site.at]
      const dx = Math.max(x, Math.min(r, run.pos[0])) - run.pos[0]
      const dy = Math.max(y, Math.min(b, run.pos[1])) - run.pos[1]
      if (dx || dy) run.facing = axis(dx, dy, run.facing)
      return
    }
    case 'extract': {
      const exit = map.exits.find(e => e.id === id)
      if (!exit) return
      const reason = blockedExit(run, exit)
      if (reason) events.notice = reason
      else start('extract', frames(exit.holdSec))
      return
    }
    case 'timer': {
      const timer = map.timers.find(t => t.id === id)
      if (!timer || !within(run.pos, timer.at) || run.usedTimers.includes(id) || !run.timers.includes(id)) return
      start('timer', frames(config.distractions.timer.windSec))
      return
    }
    default: {
      const item = run.pocket.find(i => i.id === id)
      if (!item) return
      if (cmd.type === 'eat' && items[item.kind].satiety) start('eat', frames(rules.eatSec))
      else if (cmd.type === 'marble' && item.kind === 'marble')
        start('marble', frames(config.distractions.marble.armSec))
    }
  }
}

function complete(run: Run, action: Action, events: Events) {
  const { type, id } = action
  if (type === 'burrow' || type === 'gnaw') {
    const near = nearPassage(run)!
    if (type === 'burrow') {
      run.pos = [...near.p.tunnel[0]]
      run.owner.sees = false
      run.owner.contact = 0
      events.notice = `藏进${near.p.name}了，反向移动可钻出`
    } else {
      const before = alertness(run).anger
      run.breaches.push(id)
      run.pos = center(near.inside ? run.pos : near.mouth)
      const delta = alertness(run).anger - before
      const job = rules.jobs.breach
      events.notice = run.breaches.length === job.goal
        ? `开路任务完成！回窝领 ${job.coins} 米币`
        : `${near.p.name}咬通啦！${delta ? `主人怒气 +${delta}` : '主人怒气已满'}`
    }
    explore(run)
  }
  if (type === 'search') {
    const before = jobs(run).rooms
    run.containers[id].opened = true
    delete run.containers[id].search
    run.route.push(id)
    events.open = id
    for (const hint of rules.routeHints) {
      const { site, item } = hint.ifSiteContains
      if (
        hint.questId === quests[run.quest]?.id &&
        id === hint.afterOpen &&
        run.containers[site]?.loot.some(i => i.kind === item)
      ) {
        events.notice = hint.hint
      }
    }
    const job = rules.jobs.rooms
    if (before < job.goal && jobs(run).rooms >= job.goal) events.notice = `探屋任务完成！回窝领 ${job.coins} 米币`
  }
  if (type === 'eat' || type === 'marble') {
    const i = run.pocket.findIndex(item => item.id === id)
    if (i < 0) return
    const [item] = run.pocket.splice(i, 1)
    delete run.layout[id]
    if (type === 'eat') {
      run.satiety = Math.min(mouse.satiety.max * unit, run.satiety + items[item.kind].satiety * unit)
      run.hungryTicks = 0
      events.notice = `饱食度 +${items[item.kind].satiety}`
    }
  }
  if (type === 'timer' || type === 'marble') {
    const sound = config.distractions[type]
    const origin = type === 'timer' ? map.timers.find(t => t.id === id)!.at : run.pos
    if (type === 'timer') run.usedTimers.push(id)
    run.pending.push({
      type,
      id,
      radius: sound.noise,
      pos: [origin[0], origin[1]],
      due: run.frame + frames(sound.delaySec),
    })
    events.notice = `${sound.delaySec} 秒后响，快躲开！`
  }
  events.save = true
  delete run.action
}

function updateMouse(run: Run, input: Input, events: Events) {
  const { stamina, satiety, noise } = mouse
  const { x = 0, y = 0, sprint = false } = input
  const dir = axis(x, y, run.facing)
  const moving = !!(dir[0] || dir[1])
  if (input.command) begin(run, input.command, events)
  if (moving) {
    events.close = true
    delete run.action
    run.facing = dir
  }
  if (!sprint) run.sprintLock = false
  const canSprint = !run.sprintLock && (run.gait === 'sprint' || run.stamina >= stamina.minToStartSprint * unit)
  run.gait = !moving
    ? 'idle'
    : sprint && canSprint
      ? 'sprint'
      : Math.max(Math.abs(x), Math.abs(y)) <= rules.sneakThreshold[1]
        ? 'sneak'
        : 'walk'
  if (run.gait !== 'idle') {
    const before = [...run.pos]
    move(run.pos, dir, (mouse.speed[run.gait] * weightFactor(run)) / hz, mouseTerrain(run))
    if (same(before, run.pos)) run.gait = 'idle'
    else explore(run)
  }
  run.satiety = Math.max(0, run.satiety - (satiety.costPerSec * unit) / hz)
  if (!run.satiety && run.hungryTicks++ % frames(satiety.emptyNoisePeriodSec) === 0) {
    events.sounds.push({ type: 'hunger', id: 'mouse', pos: [...run.pos], radius: satiety.emptyNoiseRadius })
    events.notice = '咕噜噜……肚子叫了'
  }
  if (run.gait === 'sprint') {
    run.sinceSprint = 0
    run.stamina = Math.max(0, run.stamina - (stamina.sprintCostPerSec * unit) / hz)
    if (!run.stamina) run.sprintLock = true
  } else if (++run.sinceSprint > run.regenDelay) {
    const rate = !run.satiety
      ? stamina.emptyRegenPerSec
      : run.satiety < satiety.lowBelow * unit
        ? stamina.lowRegenPerSec
        : stamina.regenPerSec
    run.stamina = Math.min(stamina.max * unit, run.stamina + (rate * unit) / hz)
  }
  if (run.gait === 'idle') run.footstep = 0
  else if (++run.footstep >= frames(noise.repeatSec)) {
    run.footstep = 0
    const radius = noise[run.gait]
    if (radius) events.sounds.push({ type: 'footsteps', id: 'mouse', pos: [...run.pos], radius })
  }
}

export function terminal(caught: boolean, timeout: boolean, extracted: boolean): Outcome | undefined {
  if (caught) return 'caught'
  if (timeout) return 'timeout'
  if (extracted) return 'extracted'
}

export function tick(run: Run, input: Input = {}): Events {
  const events: Events = { sounds: [] }
  if (input.command?.type === 'abandon') return { ...events, outcome: 'abandoned' }
  run.frame++
  updateMouse(run, input, events)
  if (run.pending.length) {
    for (const sound of run.pending) if (sound.due <= run.frame) events.sounds.push(sound)
    run.pending = run.pending.filter(s => s.due > run.frame)
  }
  updateOwner(run, events)
  if (run.action?.type === 'extract') {
    const exit = map.exits.find(e => e.id === run.action!.id)!
    const reason = blockedExit(run, exit)
    if (reason) {
      delete run.action
      events.notice = reason
    }
  }
  const action = run.action
  const finished = action && ++action.elapsed === action.duration
  events.outcome = terminal(
    run.owner.contact >= frames(owner.contactSec),
    run.frame >= frames(rules.limitSec),
    !!finished && action?.type === 'extract'
  )
  if (events.outcome === 'extracted') events.exit = action?.id
  if (!events.outcome && action) {
    if (action.type === 'search') {
      const scan = run.containers[action.id].search!
      if (action.elapsed === action.revealAt![scan.done]) {
        events.revealed = scan.order[scan.done]
        scan.done++
        events.save = true
      }
    }
    if (finished) complete(run, action, events)
  }
  if (run.frame % frames(rules.checkpointSec) === 0) events.save = true
  return events
}
