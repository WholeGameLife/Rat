import { has, items, rules, sensors, type Item, type ItemId, type Site, type Start, type Vec } from './core/config'
import { center, mouseTerrain, path, same, within } from './core/grid'
import { levelOf, type MapId } from './core/level'
import { chased, type Command, type Events, type PocketCommand, type Profile, type Run, type Target } from './core/model'
import { canSee } from './core/perception'
import { bagOf, dimensions, firstFit, fits, insideBag, overlaps, type BagId, type Placement } from './core/pocket'
import { buy, buyCard, depart, equipBag, equipSensor, fresh, sell, settle, trial } from './core/profile'
import { sensorNames, type SensorSlot } from './core/sensors'
import { blockedExit, editPocket, foundLoot, nearby, nearPassage, tick } from './core/sim'
import { Store } from './platform/store'
import { RoomCamera } from './view/perspective'
import type { Ripple } from './view/world'

export type Panel = 'home' | 'maps' | 'routes' | 'run' | 'pause' | 'receipt' | 'guide' | 'debug' | 'stash' | 'album' | 'upgrades' | 'shop' | 'gear' | 'bag'
type Prompt = { message: string; ok: string; confirm: () => void }
export type Stick = { id: number; x: number; y: number; dx: number; dy: number }
export type BagDrag = {
  id: number; startTime: number; startX: number; startY: number; x: number; y: number
  grabX: number; grabY: number; moved: boolean
}

export class Session {
  readonly camera = new RoomCamera()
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
  lastItemTap?: { id: string; time: number }
  focus?: string
  private approach?: { site: Site; cells: Vec[] }
  private showingMap = false
  get mapOpen() { return this.showingMap }
  set mapOpen(value: boolean) {
    if (value) {
      this.cancelApproach()
      this.camera.cancelDrag()
      this.cameraStick = undefined
    }
    this.showingMap = value
  }
  mapTouch?: { id: number; start: number }
  sprintTouch?: number
  exitTouch?: number
  stick?: Stick
  cameraStick?: Stick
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
    if (this.approach) return
    const list = nearby(this.run)
    return list.find(target => target.id === this.focus) ?? list[0]
  }
  get loot() {
    return this.site ? foundLoot(this.run.containers[this.site]) : []
  }
  get bagSelection() {
    if (!this.picked) return
    const run = this.run
    const packed = run.pocket.find(i => i.id === this.picked)
    if (packed) return packed
    if (this.site) return this.loot.find(i => i.id === this.picked)
    // A full-bag pickup selects just the item the player tried to take.
    return run.ground.find(g => g.item.id === this.picked && within(run.pos, g.pos, mouseTerrain(run)))?.item
  }

  notify(message: string) {
    this.toast = message
    this.toastUntil = this.time + 2.2
  }

  ask(message: string, ok: string, confirm: () => void) {
    this.camera.cancelDrag()
    this.cameraStick = undefined
    this.cancelApproach()
    this.prompt = { message, ok, confirm }
  }

  launch(start: Start = 'normal', carry?: ItemId) {
    this.release()
    this.camera.reset()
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
    if (__DEBUG__) console.info('出洞', this.run.version, this.run.mapId, this.run.id, this.run.seed, start)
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

  buy(id: string) {
    if (!buy(this.profile, id)) return this.notify('米币或材料还不够')
    this.carry = undefined
    this.notify('升级完成，下次出洞生效')
    this.save()
  }

  selectMap(id: MapId) {
    if (this.profile.run || id === this.profile.mapId) return
    this.profile.mapId = id
    this.toast = ''
    this.save()
  }

  buyCard(id: string) {
    const p = this.profile
    const card = levelOf(p).gates.find(g => g.id === id)
    if (!card || p.run || p.cards.includes(id)) return
    const short = card.price - p.coins
    if (short > 0) return this.notify(`还差 ${short} 米币，可在仓库出售物品`)
    this.ask(`花 ${card.price} 米币永久购买${card.name}？`, '确认购买', () => {
      if (!buyCard(p, id)) return
      this.notify(`${card.name}已装入卡包`)
      this.save()
    })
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
    this.ask(single ? `卖掉一份${items[single].name}？` : '卖掉仓库里的全部物品（含升级材料）？', '确认出售', () => {
      const value = sell(this.profile, single)
      if (this.carry && !has(this.profile.stash, this.carry)) this.carry = undefined
      this.notify(value ? `米币 +${value}` : '仓库里没有可出售的物品')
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
    this.camera.cancelDrag()
    if (this.panel === 'bag') this.closeBag()
    this.stick = undefined
    this.cameraStick = undefined
    this.sprintTouch = this.mapTouch = this.exitTouch = undefined
    this.keys.clear()
    this.sprint = this.mapOpen = false
    this.commands = []
    this.approach = undefined
    this.focus = undefined
    this.prompt = undefined
    if (this.profile.run) delete this.run.action
  }

  toggleBag(site?: string) {
    if (!this.active || chased(this.run)) return
    if (this.panel === 'bag' && !site) return this.closeBag()
    if (this.run.action && this.run.action.type !== 'search') return
    // Finishing the last search slot must not reset an in-progress drag or rotation.
    if (this.panel === 'bag' && this.site === site) return
    this.camera.cancelDrag()
    this.cameraStick = undefined
    this.cancelApproach()
    this.panel = 'bag'
    this.site = site
    this.lootPage = 0
    this.selectItem()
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
    this.lastItemTap = undefined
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

  private cancelApproach() {
    if (!this.approach) return
    this.approach = undefined
    this.focus = undefined
  }

  pointToSite(id: string) {
    if (!this.active || this.panel !== 'run' || this.prompt || this.mapOpen || this.run.action || chased(this.run)) return
    const run = this.run
    const site = levelOf(run).sites.find(s => s.id === id)
    if (!site || !run.containers[id] || !canSee(run, site.at)) return
    this.cancelApproach()
    if (nearby(run).some(t => t.type === 'search' && t.id === id)) {
      this.focus = id
      return this.interact()
    }
    const cells = path(run.pos, site.at, run.explored, mouseTerrain(run))
    if (!cells.length) return this.notify('这里走不过去')
    this.focus = id
    this.approach = { site, cells }
  }

  interact() {
    if (this.panel !== 'run' || this.mapOpen || this.run.action) return
    const target = this.target
    this.cancelApproach()
    if (!target) return this.notify('请靠近搜点、标记物、时钟、门卡或洞口')
    const { id, type } = target
    if (type === 'pickup') {
      const item = this.run.ground.find(g => g.item.id === id)!.item
      this.take(item)
      return
    }
    if (type === 'extract') {
      const exit = levelOf(this.run).exits.find(e => e.id === id)!
      const reason = blockedExit(this.run, exit)
      if (reason) return this.notify(reason)
    }
    this.commands.push({ type, id })
  }

  tunnel(type: 'gnaw' | 'burrow') {
    if (this.panel !== 'run' || this.run.action || this.mapOpen) return
    this.cancelApproach()
    const near = nearPassage(this.run)
    if (!near || (type === 'burrow' ? !near.canHide : near.open)) return
    if (type === 'gnaw' && chased(this.run)) return this.notify('先甩掉追兵再咬！')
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
      return this.notify(site ? '空位不够，挪动或换出物品吧' : '空位不够，拖动左侧物品图标交换')
    }
    if (!insideBag(run.bag, item.kind, at)) return this.notify('物品要完整放在口袋内')
    const outgoing = overlaps(run, item, at)
    const exchange = outgoing.length ? outgoing.map(i => i.id) : undefined
    const confirm = () => {
      if (this.commitPocket({ type: 'take', site, id: item.id, at, exchange })) this.selectItem()
    }
    if (exchange) {
      if (run.action?.type === 'search') return this.notify('先放在空格，搜完可以交换')
      const label = outgoing.length === 1 ? items[outgoing[0].kind].name : '重叠的所有物品'
      this.ask(`用${label}换入${items[item.kind].name}？`, '确认交换', confirm)
    } else confirm()
  }

  drop(item: Item, site?: string) {
    if (!this.commitPocket({ type: 'drop', id: item.id, site })) return
    this.selectItem()
    if (site) this.lootPage = 0
    this.notify(site ? `${items[item.kind].name}已放回容器` : `${items[item.kind].name}已放在脚边`)
  }

  step() {
    if (!this.active) return
    const down = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    const factor = down('ControlLeft', 'ControlRight') ? 0.3 : 1
    const horizontal = this.stick?.dx ?? (down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA')) * factor
    const vertical = this.stick?.dy ?? (down('ArrowDown', 'KeyS') - down('ArrowUp', 'KeyW')) * factor
    let [x, y] = this.camera.worldDirection(horizontal, vertical)
    const sprint = this.sprint || !!down('ShiftLeft', 'ShiftRight')
    const command = this.commands.shift()
    const run = this.run
    if (this.approach) {
      const { site, cells } = this.approach
      const here = center(run.pos)
      // move() spends the first part of a turn aligning with the nearest grid centre.
      if (same(here, cells[0])) cells.shift()
      if (this.stick || x || y || sprint || command || this.panel !== 'run' || this.prompt || this.mapOpen ||
          run.action || chased(run) || !cells.length || !run.containers[site.id] || !canSee(run, site.at)) {
        this.cancelApproach()
      } else {
        x = cells[0][0] - here[0]
        y = cells[0][1] - here[1]
      }
    }
    if (__DEBUG__ && command) console.info('动作', run.version, run.id, run.seed, run.frame + 1, command)
    const events = tick(run, { x, y, manual: !this.approach, sprint, command })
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
      if (!this.approach) this.focus = undefined
      if (chased(run)) this.mapOpen = false
    } else if (events.open) {
      this.toggleBag(events.open)
    }
    if (this.approach) {
      const { site } = this.approach
      if (run.gait === 'idle' || chased(run) || !canSee(run, site.at)) this.cancelApproach()
      else if (nearby(run).some(t => t.type === 'search' && t.id === site.id)) this.approach = undefined
    }
    if (events.revealed) this.lastFind = { id: events.revealed, time: this.time }
    if (events.notice) this.notify(events.notice)
    if (events.save) this.save()
    this.ripples = this.ripples.filter(r => this.time - r.start < 0.8)
    for (const s of events.sounds) this.ripples.push({ ...s, start: this.time })
  }
}
