import { has, items, map, quests, rules, slots, type Item, type ItemId, type Start } from './core/config'
import { type Command, type Profile, type Run, type Target } from './core/model'
import { buy, deliver, depart, fresh, missing, sell, settle, trial } from './core/profile'
import { blockedExit, nearby, nearPassage, overload, tick } from './core/sim'
import { Store } from './platform/store'
import type { Ripple } from './view/world'

export type Panel = 'home' | 'run' | 'pause' | 'receipt' | 'guide' | 'debug' | 'stash' | 'album' | 'upgrades' | 'bag'
type Prompt = { message: string; ok: string; confirm: () => void }
export type Stick = { id: number; x: number; y: number; dx: number; dy: number }

export class Session {
  profile = fresh()
  panel: Panel = 'home'
  error?: 'read' | 'save' | 'corrupt'
  prompt?: Prompt
  start: Start = 'normal'
  carry?: ItemId
  selected?: ItemId
  site?: string
  lastFind?: { id: string; time: number }
  lootPage = 0
  picked?: string
  incoming?: string
  exchange: string[] = []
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
    this.panel = 'debug'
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
    if (!this.active || this.run.action || this.run.owner.mode === 'chase') return
    if (this.panel === 'bag' && !site) return this.closeBag()
    this.panel = 'bag'
    this.site = site
    this.lootPage = 0
    const food = this.run.pocket.find(i => items[i.kind].satiety)
    this.picked = (food ?? this.run.pocket[0])?.id
    this.incoming = undefined
    this.exchange = []
    this.mapOpen = false
  }

  closeBag() {
    this.panel = 'run'
    this.lastFind = undefined
    this.prompt = undefined
    this.site = this.incoming = this.picked = undefined
    this.exchange = []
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

  take(item: Item, site?: string) {
    const previous = slots(this.run.pocket)
    const after = previous + items[item.kind].slots
    if (after > this.run.capacity) {
      if (this.run.action?.type === 'search') return this.notify('口袋装不下，翻完可以交换')
      if (this.panel !== 'bag') this.toggleBag()
      this.incoming = item.id
      this.exchange = []
      return
    }
    const confirm = () => {
      this.commands.push({ type: 'take', site, id: item.id })
    }
    if (previous < rules.heavyFromSlots && after >= rules.heavyFromSlots) {
      this.ask('拿了就钻不过厨房窄缝，确定装进口袋？', '仍然拿取', confirm)
    } else confirm()
  }

  private protect(removing: Item[], callback: () => void) {
    const before = missing(this.profile, this.run.pocket)
    const after = missing(
      this.profile,
      this.run.pocket.filter(i => !removing.includes(i))
    )
    if (removing.some(i => has(after, i.kind) > has(before, i.kind))) {
      this.ask('栗子的委托还需要这件材料，确定取出？', '确认取出', callback)
    } else callback()
  }

  swap(item: Item, removing: Item[]) {
    this.protect(removing, () => {
      this.commands.push({ type: 'take', site: this.site, id: item.id, exchange: this.exchange })
      this.incoming = undefined
      this.exchange = []
    })
  }

  use(type: 'eat' | 'marble' | 'drop', item: Item) {
    this.protect([item], () => {
      this.commands.push({ type, id: item.id })
      this.closeBag()
    })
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
    const searching = run.action?.type === 'search'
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
      const loot = run.containers[events.open].loot
      if (searching && loot.length) this.lastFind = { id: loot[loot.length - 1].id, time: this.time }
    }
    if (events.notice) this.notify(events.notice)
    if (events.save) this.save()
    this.ripples = this.ripples.filter(r => this.time - r.start < 0.8)
    for (const s of events.sounds) this.ripples.push({ ...s, start: this.time })
  }
}
