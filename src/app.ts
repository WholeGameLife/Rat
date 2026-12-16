import { has, items, map, quests, rules, sensors, slots, type Item, type ItemId, type Start } from './core/config'
import { mouseTerrain, within } from './core/grid'
import type { Command, Events, PocketCommand, Profile, Run, Target } from './core/model'
import { bagOf, dimensions, firstFit, fits, insideBag, overlaps, type BagId, type Placement } from './core/pocket'
import { buy, deliver, depart, equipBag, equipSensor, fresh, missing, sell, settle, trial } from './core/profile'
import { sensorNames, type SensorSlot } from './core/sensors'
import { blockedExit, editPocket, foundLoot, nearby, nearPassage, overload, tick } from './core/sim'
import { Store } from './platform/store'
import type { Ripple } from './view/world'

export type Panel = 'home' | 'run' | 'pause' | 'receipt' | 'guide' | 'debug' | 'stash' | 'album' | 'upgrades' | 'shop' | 'gear' | 'bag'
type Prompt = { message: string; ok: string; confirm: () => void }
export type Stick = { id: number; x: number; y: number; dx: number; dy: number }
export type BagDrag = {
  id: number; startX: number; startY: number; x: number; y: number
  grabX: number; grabY: number; moved: boolean
}

export class Session {
  profile = fresh()
  panel: Panel = 'home'
  error?: 'read' | 'save' | 'corrupt'
  prompt?: Prompt
  start: Start = 'normal'
  carry?: ItemId
  selected?: ItemId
  sensorSlot: SensorSlot = 'scent'
  site?: string
  lastFind?: { id: string; time: number }
  lootPage = 0
  picked?: string
  rotated = false
  drag?: BagDrag
  focus?: string
  mapOpen = false
  mapTouch?: number
  sprintTouch?: number
  exitTouch?: number
  stick?: Stick
  sprint = false
  keys = new Set<string>()
  commands: Command[] = []
  ripples: Ripple[] = []
  time = 0
  toast = ''
  toastUntil = 0
  resetClock = true
  private normal?: Profile

  constructor(private store: Store) {
    this.load()
  }

  private load() {
    try {
      const { profile, corrupt, recovered } = this.store.load()
      this.profile = profile
      this.error = corrupt ? 'corrupt' : undefined
      this.panel = profile.run ? 'pause' : profile.receipt ? 'receipt' : 'home'
      if (recovered) this.notify(`已恢复 ${new Date(recovered).toLocaleTimeString()} 的存档`)
    } catch {
      this.error = 'read'
    }
  }

  save() {
    if (this.start !== 'normal') return
    if (this.store.save(this.profile)) this.error = undefined
    else {
      this.error = 'save'
      this.release()
      if (this.profile.run) this.panel = 'pause'
    }
  }

  retry() {
    if (this.error === 'read') this.load()
    else if (this.error === 'corrupt') {
      this.ask('两份存档都无法读取，确认从头开始？', '重新开始', () => {
        this.profile = fresh()
        this.save()
      })
    } else this.save()
  }

  get active() {
    return !this.error && (this.panel === 'run' || this.panel === 'bag')
  }
  get run(): Run {
    return this.profile.run!
  }
  get target(): Target | undefined {
    const list = nearby(this.run)
    return list.find(target => target.id === this.focus) ?? list[0]
  }
  get loot() {
    const run = this.run
    if (this.site) return foundLoot(run.containers[this.site])
    const terrain = mouseTerrain(run)
    return run.ground.filter(g => within(run.pos, g.pos, terrain)).map(g => g.item)
  }
  get bagSelection() {
    if (!this.picked) return
    return this.run.pocket.find(i => i.id === this.picked) ?? this.loot.find(i => i.id === this.picked)
  }

  notify(message: string) {
    this.toast = message
    this.toastUntil = this.time + 2.2
  }

  ask(message: string, ok: string, confirm: () => void) {
    this.prompt = { message, ok, confirm }
  }

  launch(start: Start = 'normal', carry?: ItemId) {
    this.release()
    this.start = start
    if (__DEBUG__ && start !== 'normal') {
      this.normal ??= this.profile
      this.profile = trial(start)
    } else {
      const seed = (Math.random() * 2 ** 32) >>> 0 || rules.seedFallback
      depart(this.profile, seed, carry)
    }
    this.panel = 'run'
    this.toast = ''
    this.carry = undefined
    this.ripples = []
    this.resetClock = true
    this.save()
    if (__DEBUG__) console.info('出洞', this.run.version, this.run.id, this.run.seed, start)
  }

  home() {
    this.release()
    delete this.profile.receipt
    this.panel = 'home'
    this.save()
  }

  leaveTrial() {
    if (!this.normal) return
    this.release()
    this.profile = this.normal
    this.normal = undefined
    this.start = 'normal'
    this.toast = ''
    this.ripples = []
    this.panel = this.profile.run ? 'pause' : 'debug'
  }

  deliver() {
    const quest = quests[this.profile.quest]
    if (!quest || !deliver(this.profile, quest.id)) return
    this.notify(`${quest.prop}做好啦！米币 +${quest.coins}`)
    this.carry = undefined
    this.save()
  }

  buy(id: string) {
    if (!buy(this.profile, id)) return this.notify('米币或材料还不够')
    this.carry = undefined
    this.notify('升级完成，下次出洞生效')
    this.save()
  }

  equipBag(id: BagId) {
    const bag = bagOf(id)
    const change = () => {
      if (!equipBag(this.profile, id)) return this.notify('米币或材料还不够')
      this.notify(`已装备${bag.name}`)
      this.save()
    }
    if (this.profile.ownedBags.includes(id)) return change()
    this.ask(`花 ${bag.price} 米币购买并装备${bag.name}？`, '购买并装备', change)
  }

  equipSensor(tier: number) {
    const slot = this.sensorSlot
    const item = sensors.tiers[tier]
    if (!item || this.profile.run || this.profile.sensors[slot] === tier) return
    const name = item.name + sensorNames[slot]
    const change = () => {
      if (!equipSensor(this.profile, slot, tier)) return this.notify('米币还不够')
      this.notify(`已装备${name}`)
      this.save()
    }
    if (this.profile.ownedSensors[slot].includes(tier)) return change()
    const short = item.price - this.profile.coins
    if (short > 0) return this.notify(`解锁${name}还差 ${short} 米币`)
    this.ask(`花 ${item.price} 米币购买并装备${name}？`, '购买并装备', change)
  }

  sell(single?: ItemId) {
    this.ask(single ? `卖掉一份${items[single].name}？` : '卖掉委托所需材料以外的全部物品？', '确认出售', () => {
      const value = sell(this.profile, single)
      if (this.carry && !has(this.profile.stash, this.carry)) this.carry = undefined
      this.notify(value ? `米币 +${value}` : '没有多余的物品')
      if (value) this.save()
    })
  }

  pause() {
    if (!this.active) return
    this.release()
    this.panel = 'pause'
    this.save()
  }

  resume() {
    this.release()
    this.resetClock = true
    this.panel = 'run'
  }

  release() {
    if (this.panel === 'bag') this.closeBag()
    this.stick = undefined
    this.sprintTouch = this.mapTouch = this.exitTouch = undefined
    this.keys.clear()
    this.sprint = this.mapOpen = false
    this.commands = []
    this.focus = undefined
    this.prompt = undefined
    if (this.profile.run) delete this.run.action
  }

  toggleBag(site?: string) {
    if (!this.active || this.run.owner.mode === 'chase') return
    if (this.panel === 'bag' && !site) return this.closeBag()
    if (this.run.action && this.run.action.type !== 'search') return
    // Finishing the last search slot must not reset an in-progress drag or rotation.
    if (this.panel === 'bag' && this.site === site) return
    this.panel = 'bag'
    this.site = site
    this.lootPage = 0
    const food = this.run.pocket.find(i => items[i.kind].satiety)
    this.selectItem(site ? undefined : food ?? this.run.pocket[0])
    this.mapOpen = false
  }

  closeBag() {
    if (this.run.action?.type === 'search') delete this.run.action
    this.panel = 'run'
    this.lastFind = undefined
    this.prompt = undefined
    this.site = undefined
    this.selectItem()
  }

  selectItem(item?: Item) {
    this.drag = undefined
    this.picked = item?.id
    this.rotated = item ? this.run.layout[item.id]?.rotated ?? false : false
  }

  rotateItem() {
    const item = this.bagSelection
    if (!item) return
    const { w, h } = dimensions(item.kind)
    if (w === h) return
    this.rotated = !this.rotated
    const current = this.run.layout[item.id]
    if (!current || this.drag?.moved) return
    const at = { ...current, rotated: this.rotated }
    if (fits(this.run, item, at)) this.placeItem(item, at)
    else this.notify('转向后请另选空格')
  }

  placeItem(item: Item, at: Placement) {
    if (!this.run.layout[item.id]) return this.take(item, this.site, at)
    this.commitPocket({ type: 'moveItem', id: item.id, at })
  }

  private commitPocket(command: PocketCommand) {
    const run = this.run
    const events: Events = { sounds: [] }
    if (__DEBUG__) console.info('口袋', run.version, run.id, run.seed, run.frame, command)
    editPocket(run, command, events)
    if (events.notice) this.notify(events.notice)
    if (!events.save) return false
    this.save()
    return true
  }

  interact(fast = false) {
    if (this.panel !== 'run' || this.run.action) return
    const target = this.target
    if (!target) return this.notify('靠近带标记的家具、时钟或洞口')
    const { id, type } = target
    if (type === 'pickup') {
      const item = this.run.ground.find(g => g.item.id === id)!.item
      this.take(item)
      return
    }
    if (type === 'extract') {
      const exit = map.exits.find(e => e.id === id)!
      const reason = blockedExit(this.run, exit)
      if (reason) {
        if (overload(this.run, exit)) this.toggleBag()
        return this.notify(reason)
      }
    }
    this.commands.push(type === 'search' ? { type, id, fast } : { type, id })
  }

  tunnel(type: 'gnaw' | 'burrow') {
    if (this.panel !== 'run' || this.run.action || this.mapOpen) return
    const near = nearPassage(this.run)
    if (!near || (type === 'burrow' ? !near.canHide : near.open)) return
    if (type === 'gnaw' && this.run.owner.mode === 'chase') return this.notify('先甩掉主人再咬！')
    this.commands.push({ type, id: near.p.id })
  }

  stopExtract() {
    this.commands = this.commands.filter(cmd => cmd.type !== 'extract')
    if (this.run?.action?.type === 'extract') delete this.run.action
  }

  take(item: Item, site?: string, position?: Placement) {
    const run = this.run
    const at = position ?? firstFit(run, item, this.picked === item.id && this.rotated)
    if (!at) {
      if (this.panel !== 'bag') this.toggleBag()
      this.selectItem(item)
      return this.notify('空位不够，挪动或换出物品吧')
    }
    if (!insideBag(run.bag, item.kind, at)) return this.notify('物品要完整放在口袋内')
    const outgoing = overlaps(run, item, at)
    const exchange = outgoing.length ? outgoing.map(i => i.id) : undefined
    const confirm = () => {
      if (this.commitPocket({ type: 'take', site, id: item.id, at, exchange })) this.selectItem()
    }
    const before = slots(run.pocket)
    const heavy = before < rules.heavyFromSlots && before + items[item.kind].slots - slots(outgoing) >= rules.heavyFromSlots
    if (exchange) {
      if (run.action?.type === 'search') return this.notify('先放在空格，搜完可以交换')
      const label = outgoing.length === 1 ? items[outgoing[0].kind].name : `${outgoing.length} 件物品`
      const hint = this.questNeeds(outgoing) ? '含心愿材料。' : ''
      const warning = heavy ? '换后无法过窄缝。' : ''
      this.ask(`${hint}${warning}用${label}换入${items[item.kind].name}？`, '确认交换', confirm)
    } else if (heavy) this.ask('装入后会减速，无法通过厨房窄缝。', '仍然装入', confirm)
    else confirm()
  }

  private questNeeds(removing: Item[]) {
    const before = missing(this.profile, this.run.pocket)
    const after = missing(
      this.profile,
      this.run.pocket.filter(i => !removing.includes(i))
    )
    return removing.some(i => has(after, i.kind) > has(before, i.kind))
  }

  use(type: 'eat' | 'marble' | 'drop', item: Item) {
    const confirm = () => {
      if (type === 'drop') {
        if (!this.commitPocket({ type, id: item.id })) return
        this.selectItem()
        this.notify(`${items[item.kind].name}已放在脚边`)
      } else {
        this.commands.push({ type, id: item.id })
        this.closeBag()
      }
    }
    if (this.questNeeds([item])) this.ask('栗子的委托还需要这件材料，确定取出？', '确认取出', confirm)
    else confirm()
  }

  step() {
    if (!this.active) return
    const down = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    const factor = down('ControlLeft', 'ControlRight') ? 0.3 : 1
    const x = this.stick?.dx ?? (down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA')) * factor
    const y = this.stick?.dy ?? (down('ArrowDown', 'KeyS') - down('ArrowUp', 'KeyW')) * factor
    const sprint = this.sprint || !!down('ShiftLeft', 'ShiftRight')
    const command = this.commands.shift()
    const run = this.run
    if (__DEBUG__ && command) console.info('动作', run.version, run.id, run.seed, run.frame + 1, command)
    const events = tick(run, { x, y, sprint, command })
    if (events.outcome) {
      this.release()
      this.toast = ''
      settle(this.profile, run.id, events.outcome, events.exit)
      this.panel = 'receipt'
      this.save()
      return
    }
    if (events.close) {
      if (this.panel === 'bag') this.closeBag()
      this.prompt = undefined
      this.focus = undefined
      if (run.owner.mode === 'chase') this.mapOpen = false
    } else if (events.open) {
      this.toggleBag(events.open)
    }
    if (events.revealed) this.lastFind = { id: events.revealed, time: this.time }
    if (events.notice) this.notify(events.notice)
    if (events.save) this.save()
    this.ripples = this.ripples.filter(r => this.time - r.start < 0.8)
    for (const s of events.sounds) this.ripples.push({ ...s, start: this.time })
  }
}
