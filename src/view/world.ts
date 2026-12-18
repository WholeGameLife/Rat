import { owner, rules, type Point, type Site, type Vec } from '../core/config'
import { distance, floorFor, ray, shelter } from '../core/grid'
import { levelOf, type Level } from '../core/level'
import { missionPickup } from '../core/missions'
import { watchers, type Owner, type Run, type Sound } from '../core/model'
import { alertness } from '../core/owner'
import { canSee, known } from '../core/perception'
import { nearPassage } from '../core/sim'
import { drawBackdrop } from './backdrop'
import { drawFloor } from './floor'
import { exploredWallRuns, fogState, paintWithFog, rectFog, type FogState } from './fog'
import { drawCabinet, drawTable, drawUpholstery } from './furnishings'
import { missionInRoom } from './missions'
import { drawMouse } from './mouse'
import {
  box, finish, glow, gold, gradient, hatch, ink, inkBox, itemIcon, local, magnifierIcon,
  oval, palette, paper, shape, spark, stroke, text, type Ctx,
} from './paint'
import { drawPatrol } from './patrol'
import { clamp, RoomView, tile, worldScale } from './perspective'
import { receptionPrint, receptionSide } from './prints'
import { drawGates, drawPassages, drawProp, luggage, serviceDesk } from './scenery'
import { drawScent } from './signals'
import { drawDirections } from './wayfinding'

export type Ripple = Sound & { start: number }

type Sprite = { x: number; y: number; w: number; h: number }
type Layer = { depth: number; paint: () => void }
export type SiteHit = Sprite & { id: string }

const mouseScale = 0.64

function shadow(c: Ctx, x: number, y: number, w: number, h: number) {
  // Directional ground shadow + tight contact occlusion anchor standees to the floor.
  oval(c, x + w * 0.06, y + h * 0.36, w * 0.52, h * 1.15, '#2b14124d')
  hatch(c, x - w * 0.42, y + h * 0.1, w * 0.92, h * 0.9, 5, '#2a161775', 0.55)
  oval(c, x, y, w * 0.48, h * 0.68, '#23100e78')
}

// Cutaway architectural partitions follow the tile edges with taller
// room-scale height so the mouse reads as small against the building.
function partition(c: Ctx, run: Run, view: RoomView, rect: Point, station: boolean, fog: FogState) {
  const info = rectFog(fog, rect)
  if (!info.explored) return
  const [l, t, r, b] = rect
  const back = Math.max(view.top - 1, t - 0.5)
  const front = Math.min(view.near + 1, b + 0.5)
  const a = view.project(l - 0.5, back)
  const d = view.project(l - 0.5, front)
  const e = view.project(r + 0.5, back)
  const f = view.project(r + 0.5, front)
  const vertical = t < b
  const rise = vertical ? 56 : 88
  const scaleBack = view.scaleAt(back)
  const scaleFront = view.scaleAt(front)
  const [base, sideShade, topLit, topDark, trim] = station
    ? ['#2b4143', '#1e3032', '#64928e', '#466a69', '#f2ac4c']
    : ['#552f25', '#3d1f19', '#aa6441', '#85492e', '#e2aa68']
  const lift = (p: Vec, scale: number): Vec => [p[0], p[1] - rise * scale]
  const ua = lift(a, scaleBack)
  const ue = lift(e, scaleBack)
  const ud = lift(d, scaleFront)
  const uf = lift(f, scaleFront)
  const minX = Math.min(a[0], d[0], ua[0], ud[0])
  const maxX = Math.max(e[0], f[0], ue[0], uf[0])
  const minY = Math.min(ua[1], ue[1], ud[1], uf[1])
  const maxY = Math.max(a[1], e[1], d[1], f[1])
  let opacity = 1
  if (!vertical && b > run.pos[1] && maxY > view.footY && minY < view.footY - 6 && minX < view.footX + 34 && maxX > view.footX - 36) {
    opacity = 0.52
  }
  const drawWall = (target: Ctx) => {
    const shadowAlpha = (255 - info.minAlpha) / 255
    if (shadowAlpha > 0.04) {
      target.save()
      target.globalAlpha *= shadowAlpha
      shape(target, [a, e, [f[0] + 10 * scaleFront, f[1] + 11 * scaleFront], [d[0] - 4 * scaleFront, d[1] + 11 * scaleFront]], '#23131072')
      target.restore()
    }
    shape(target, [ua, ue, e, f, d, a], gradient(target, ud[1], d[1], base, sideShade), ink, 2.6)
    // Shade whichever vertical cheek faces the camera center for 3D block volume.
    if (e[0] < view.width / 2) shape(target, [ue, uf, f, e], sideShade, ink, 2)
    else if (a[0] > view.width / 2) shape(target, [ua, ud, d, a], sideShade, ink, 2)
    shape(target, [ua, ue, uf, ud], gradient(target, ua[1], ud[1], topDark, topLit), ink, 2.4)
    stroke(target, trim, 2.1, ud, uf)
    stroke(target, '#21110f99', 2, d, f)
    if (vertical) {
      stroke(target, trim, 2.6, ua, ud)
      for (let y = Math.ceil(back / 3) * 3; y < front; y += 3) {
        const sy = view.scaleAt(y)
        const p = lift(view.project(l - 0.5, y), sy)
        const q = lift(view.project(r + 0.5, y), sy)
        stroke(target, ink, 1.6, p, q)
        oval(target, q[0] - 10 * sy, q[1] + 5 * sy, 3.1 * sy, 2.5 * sy, gold, ink, 1.4)
      }
    } else {
      stroke(target, '#ffda918a', 2, ua, ue)
      box(target, d[0], d[1] - 14 * scaleFront, f[0] - d[0], 10 * scaleFront, 1, topDark, ink, 1.5)
      for (let x = Math.max(l, Math.ceil(view.left / 2) * 2); x <= Math.min(r, view.right); x += 2) {
        const [px, py] = view.project(x, front)
        const topX = lift(view.project(x, back), scaleBack)
        stroke(target, ink, 1.5, topX, [px, py - 14 * scaleFront])
        oval(target, px + 8 * scaleFront, py - 46 * scaleFront, 2.8 * scaleFront, 2.8 * scaleFront, gold, ink, 1.2)
      }
    }
  }
  if (info.fullyLit) {
    c.save()
    c.globalAlpha *= opacity
    drawWall(c)
    c.restore()
    return
  }
  paintWithFog(
    c,
    { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) },
    fog,
    rect,
    vertical ? 'vertical' : 'horizontal',
    opacity,
    drawWall,
  )
}

function furniture(c: Ctx, site: Site, open: boolean, map: Level, w: number, h: number) {
  if (!site.solid) {
    for (let i = 0; i < 5; i++) oval(c, w / 2 + i * 11 - 20, h - (i * 19) % 15, 5, 4, '#9c5837', '#583229')
    return
  }
  if (site.id === 'LG3') {
    receptionPrint(c, 0, h, w, h, open)
    return
  }
  if (site.id === 'LG2' || site.id === 'LG4') {
    receptionSide(c, w / 2, h, w / 180, site.id === 'LG4', open)
    return
  }
  const locker = ['U3', 'U4', 'U5'].includes(site.id)
  if (site.id === 'BG2' || site.id === 'U2' || site.id === 'H7') {
    luggage(c, w, h, site.id === 'BG2', open)
  } else if (locker || (map.id === 'metro' && (site.pool === 'cabinet' || site.id === 'W1'))) {
    serviceDesk(c, w, h, site, open, locker)
  } else if (site.pool === 'soft') {
    drawUpholstery(c, w, h, site.id === 'L1', open)
  } else if (site.pool === 'tray') {
    drawTable(c, w, h, site.id === 'D1' || site.id === 'BN1')
  } else if (site.pool === 'basket' || site.pool === 'grain') {
    const grain = site.pool === 'grain'
    box(c, 0, 0, w, h, 25, '#c08449', ink, 4)
    for (let i = 7; i < w - 8; i += 17) stroke(c, '#925630', 3, [i, h - 21], [i, 22])
    box(c, -3, -6, w + 6, h * 0.7, 28, '#f3ba6b', ink, 3)
    box(c, 6, 2, w - 12, h * 0.7 - 15, 22, '#875235', ink, 2)
    for (let i = 0; i < Math.floor(w / 34); i++)
      itemIcon(c, grain ? 'oat' : i % 2 ? 'ribbon' : 'lint', 22 + i * 34, h * 0.32, 1.02)
  } else if (site.pool === 'keepsake' || site.pool === 'treat') {
    const tin = site.pool === 'treat'
    const main = tin ? palette.terracottaDark : '#365959'
    const light = tin ? '#de7960' : '#6c9e90'
    box(c, 0, 0, w, h, 17, main, ink, 4)
    box(c, 0, -9, w, h - 8, 17, gradient(c, 0, h, light, main), ink, 3)
    box(c, 7, -2, w - 14, h - 23, 13, '', gold, 2)
    if (open) box(c, 10, 1, w - 20, h - 29, 12, '#4f2333', ink, 3)
    else {
      itemIcon(c, tin ? 'berry' : 'stamp', w / 2, h / 2 - 13, 1.2)
      for (const sign of [-1, 1]) spark(c, w / 2 + sign * 43, h / 2 - 13, 9)
    }
    box(c, w / 2 - 14, h - 28, 28, 22, 7, gold, ink, 2.5)
    oval(c, w / 2, h - 17, 4, 4, ink)
  } else drawCabinet(c, w, h, site, open)
}

// A tall object keeps its base on the floor. The height of its face is
// independent of the foreshortened footprint in the simulation.
function placed(view: RoomView, rect: Point, height: number): Sprite {
  const [l, t, r, b] = rect
  const base = b + 0.32
  const scale = view.scaleAt(base)
  const [x, y] = view.project(l - 0.5, base)
  const w = (r - l + 1) * tile * scale
  const h = Math.max(height * scale, view.depth(base) - view.depth(t - 0.5) + 24 * scale)
  return { x, y: y - h, w, h }
}

function siteFrame(site: Site, view: RoomView): Sprite {
  if (!site.solid) {
    const [x, y] = view.project(site.at[0], site.at[1])
    return { x: x - 33, y: y - 32, w: 66, h: 32 }
  }
  if (site.id === 'LG3') {
    const [x, y] = view.project(site.at[0], site.solid[3] + 0.32)
    const w = 472 * worldScale * view.scaleAt(site.solid[3])
    const h = w * 182 / 458
    return { x: x - w / 2, y: y - h, w, h }
  }
  if (site.id === 'LG2' || site.id === 'LG4') {
    const [l, , r, b] = site.solid
    const [x, y] = view.project((l + r) / 2, b + 0.32)
    const scale = view.scaleAt(b) * 1.18
    return { x: x - 90 * scale, y: y - 250 * scale, w: 180 * scale, h: 250 * scale }
  }
  const heights: Record<string, number> = {
    soft: 210, cabinet: 188, fresh: 205, tray: 148, keepsake: 128, treat: 130, toybox: 152,
  }
  return placed(view, site.solid, site.id === 'K2' ? 252 : heights[site.pool] ?? 134)
}

// Only the lower part of the side prints is interactive. The plants reach
// over the desk, but tapping the register should still select its drawers.
function siteHit(site: Site, frame: Sprite): SiteHit {
  const { x, y, w, h } = frame
  if (site.id === 'LG2' || site.id === 'LG4') {
    return { id: site.id, x: x + (site.id === 'LG2' ? w * 0.32 : 0), y: y + h / 2, w: w * 0.68, h: h / 2 }
  }
  return { ...frame, id: site.id }
}

function paintSprite(
  c: Ctx,
  view: RoomView,
  frame: Sprite,
  back: number,
  fog: FogState,
  rect: Point,
  extra: Point | undefined,
  paint: (target: Ctx) => void,
) {
  const info = rectFog(fog, rect, extra)
  if (!info.explored) return
  const { x, y, w, h } = frame
  // Fade tall foreground pieces as the last visible floor tile leaves the
  // screen. A table beyond the bottom edge must not mask the playable aisle.
  const fade = clamp((view.height - view.screenY(back - 0.5)) / 64, 0, 1)
  if (!fade) return
  let alpha = fade
  if (y + h > view.footY && y < view.footY - 6 && x < view.footX + 34 && x + w > view.footX - 36) {
    alpha *= 0.46
  }
  const scale = view.scaleAt(back)
  const shadowAlpha = alpha * ((255 - info.minAlpha) / 255)
  if (shadowAlpha > 0.04) {
    local(c, x, y)
    c.globalAlpha = shadowAlpha
    shadow(c, w / 2, h, w * 1.04, 13 * scale)
    c.restore()
  }
  if (info.fullyLit) {
    local(c, x, y)
    c.globalAlpha = alpha
    paint(c)
    c.restore()
    return
  }
  paintWithFog(c, frame, fog, rect, 'horizontal', alpha, target => {
    local(target, x, y)
    paint(target)
    target.restore()
  })
}

function furnitureLayers(c: Ctx, run: Run, view: RoomView, fog: FogState, layers: Layer[], hits: SiteHit[]) {
  const map = levelOf(run)
  for (const { style, rect } of map.cover) {
    if (!view.contains(rect)) continue
    if (!rectFog(fog, rect).explored) continue
    const frame = placed(view, rect, style === 'plant' ? 215 : style === 'books' ? 175 : 135)
    layers.push({ depth: rect[3], paint: () => {
      paintSprite(c, view, frame, rect[1], fog, rect, undefined, target => drawProp(target, style, frame.w, frame.h))
    } })
  }
  for (const site of map.sites) {
    if (!view.contains(site.solid ?? site.at) && !view.contains(site.at)) continue
    const footprint = site.solid ?? site.at
    if (!rectFog(fog, footprint, site.at).explored) continue
    const frame = siteFrame(site, view)
    const state = run.containers[site.id]
    layers.push({ depth: site.solid?.[3] ?? site.at[1], paint: () => {
      paintSprite(c, view, frame, site.solid?.[1] ?? site.at[1], fog, footprint, site.at, target => {
        furniture(target, site, state?.opened, map, frame.w, frame.h)
      })
      if (state && known(run, site.at) && canSee(run, site.at)) hits.push(siteHit(site, frame))
    } })
  }
}

function mousePosition(run: Run) {
  const action = run.action
  const burrow = action?.type === 'burrow'
  const biting = action?.type === 'gnaw'
  const hole = shelter(run.pos, run)
  const near = burrow || biting ? nearPassage(run) : undefined
  const end = near && !hole ? (burrow ? near.p.tunnel[0] : near.mouth) : run.pos
  const blend = burrow ? action.elapsed / action.duration : biting ? Math.min(1, action.elapsed / 9) : 0
  const x = run.pos[0] + (end[0] - run.pos[0]) * blend
  const y = run.pos[1] + (end[1] - run.pos[1]) * blend
  const baseSize = hole ? 0.64 : burrow ? 1 - blend * 0.36 : action?.type === 'extract' ? 1 - 0.65 * action.elapsed / action.duration : 1
  return { x, y, hole, biting, action, baseSize }
}

function mouseSprite(c: Ctx, run: Run, t: number, view: RoomView) {
  const { x, y, hole, biting, action, baseSize } = mousePosition(run)
  const size = baseSize * mouseScale * view.scaleAt(y)
  local(c, ...view.project(x, y), size)
  oval(c, 0, -1, 54, 10, '#35171678')
  if (hole) oval(c, 0, -1, 50, 19, '#291d19', palette.tealLight, 3)
  if (run.facing[0] < 0) c.scale(-1, 1)
  if (biting) c.rotate(0.17 + Math.sin(t * 28) * 0.05)
  drawMouse(c, t, run.gait, biting || action?.type === 'search')
  c.restore()
}

function sightCone(c: Ctx, run: Run, o: Owner, view: RoomView) {
  const angle = Math.atan2(o.facing[1], o.facing[0])
  const spread = owner.visionAngleDeg * Math.PI / 360
  const { vision } = alertness(run)
  const terrain = floorFor(run)
  const [x, y] = view.project(...o.pos)
  const danger = o.mode === 'chase'
  const light = c.createRadialGradient(x, y, 10, x, y, vision * tile)
  light.addColorStop(0, danger ? '#c92d22a6' : '#ffa04284')
  light.addColorStop(1, danger ? '#d51c353d' : '#ffdd492b')
  c.beginPath()
  c.moveTo(x, y)
  for (let i = 0; i <= 90; i++) {
    const a = angle - spread + spread * 2 * i / 90
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    const d = ray(o.pos, dx, dy, vision, terrain)
    c.lineTo(...view.project(o.pos[0] + d * dx, o.pos[1] + d * dy))
  }
  c.closePath()
  finish(c, light, danger ? '#c32b1e' : '#ffdb7f', 2.4)
}

function markers(c: Ctx, run: Run, view: RoomView, t: number, focus: string | undefined, hits: SiteHit[]) {
  const map = levelOf(run)
  const labels: SiteHit[] = []
  for (const site of map.sites) {
    const state = run.containers[site.id]
    if (!state || !view.contains(site.at) || !known(run, site.at) || !canSee(run, site.at)) continue
    if (run.action?.type === 'search' && run.action.id === site.id) continue
    if (run.action?.type === 'gnaw' && distance(run.pos, site.at) < 3) continue
    const [x, y] = view.project(site.at[0], site.at[1])
    if (x < -20 || x > view.width + 20 || y > view.height + 18) continue
    const empty = !state.loot.length
    const selected = focus === site.id
    const close = distance(run.pos, site.at) <= rules.interactRange
    // Make the nearby drawer label the focal point. Distant flanking
    // cabinets are signalled by a glint on the glass or lock itself.
    if (!close && !selected && !empty && (site.id === 'LG2' || site.id === 'LG4')) {
      const hit = siteHit(site, siteFrame(site, view))
      const sx = hit.x + hit.w * 0.73
      const sy = hit.y + hit.h * 0.24
      const r = 9 + 1.5 * Math.sin(t * 4)
      spark(c, sx, sy, r + 3, ink)
      spark(c, sx, sy, r)
      continue
    }
    const label = empty ? '已搜空' : site.name + (state.search?.done ? ' · 续' : '')
    const w = label.length * 17 + 51
    const cx = clamp(x, w / 2 + 10, view.width - w / 2 - 10)
    let cy = Math.min(view.height - 53, y - 53)
    if (Math.abs(cx - view.footX) < w / 2 + 48 && cy > view.footY - 94 && cy < view.footY + 22) {
      cy = view.footY - (site.id === 'LG3' ? 96 : 102)
    }
    if (cx > view.width - 320 && cy > view.height - 129) cy = view.height - 139
    if (cx < 185 && cy > view.height - 179) cy = view.height - 179
    for (const prior of labels) {
      if (Math.abs(prior.y + 22 - cy) < 44 && Math.abs(prior.x + prior.w / 2 - cx) < (prior.w + w) / 2) {
        cy = prior.y - 24
      }
    }
    const fill = selected ? palette.tealLight : empty ? palette.creamEdge : paper
    const left = cx - w / 2
    const tip = clamp(x, left + 14, left + w - 14)
    if (!close) {
      oval(c, x, y, 16, 7, '#f3c97360', '#f6d080', 1.8)
      if (!empty) spark(c, x + 15, y - 8, 6 + Math.sin(t * 4), gold)
    }
    box(c, left + 2, cy - 13, w, 32, 6, '#2e191999')
    inkBox(c, left, cy - 16, w, 32, 5, fill, ink, 2.6)
    shape(c, [[tip - 8, cy + 15], [tip, cy + 24], [tip + 8, cy + 15]], fill, ink, 2)
    stroke(c, fill, 3, [tip - 6, cy + 15], [tip + 6, cy + 15])
    magnifierIcon(c, left + 20, cy, 0.75)
    text(c, label, cx + 12, cy + 1, 17, ink)
    hits.push({ id: site.id, x: x - 23, y: y - 21, w: 46, h: 42 })
    labels.push({ id: site.id, x: left - 3, y: cy - 22, w: w + 6, h: 47 })
  }
  hits.push(...labels)
}

function fixtures(c: Ctx, run: Run, view: RoomView, t: number) {
  const map = levelOf(run)
  for (const exit of map.exits) {
    if (!canSee(run, exit.at)) continue
    const [x, y] = view.project(exit.at[0], exit.at[1])
    const scale = view.scaleAt(exit.at[1])
    const close = Math.abs(view.footX - x) < 108 && Math.abs(view.footY - y) < 85
    local(c, x, y, scale)
    glow(c, 0, 0, 71 + 6 * Math.sin(t * 3), '#ffcf668a')
    oval(c, 0, 0, 44, 20, palette.walnut, ink, 3)
    oval(c, 0, -1, 39, 15, gradient(c, -16, 10, ink, '#53312a'), gold, 2)
    const cy = close ? 45 : -44
    inkBox(c, -64, cy - 15, 128, 30, 5, paper, ink, 2.3)
    text(c, exit.id + '  回家 ' + exit.holdSec + ' 秒', 0, cy, 17, ink)
    c.restore()
  }
  for (const timer of map.timers) {
    if (!run.timers.includes(timer.id) || !canSee(run, timer.at)) continue
    const scale = view.scaleAt(timer.at[1])
    local(c, ...view.project(timer.at[0], timer.at[1]), scale)
    oval(c, 0, 4, 20, 19, run.usedTimers.includes(timer.id) ? '#77615a' : palette.terracotta, ink, 3)
    box(c, -7, -20, 14, 8, 4, gold, ink)
    oval(c, 0, 4, 14, 14, paper, ink)
    stroke(c, ink, 2.5, [0, -4], [0, 4], [7, 5])
    text(c, timer.name, 0, distance(run.pos, timer.at) < 2.5 ? 49 : -34, 16, paper, 'center', ink, 4)
    c.restore()
  }
  for (const ground of run.ground) {
    if (missionPickup(run.mission, ground.item.id) || !canSee(run, ground.pos)) continue
    const [x, y] = view.project(...ground.pos)
    const scale = view.scaleAt(ground.pos[1])
    itemIcon(c, ground.item.kind, x + 19 * scale, y + 8 * scale, 0.76 * scale)
  }
}

export function drawWorld(c: Ctx, run: Run, view: RoomView, t: number, ripples: Ripple[], focus?: string) {
  const map = levelOf(run)
  const [, , w, h] = map.bounds
  const { horizon } = view
  const floorTop = Math.max(0, horizon)
  const fog = fogState(run)
  drawFloor(c, run, view)
  drawBackdrop(c, run, map, view)
  const layers: Layer[] = []
  const hits: SiteHit[] = []
  c.save()
  c.beginPath()
  c.rect(0, floorTop, view.width, view.height - floorTop)
  c.clip()
  for (const rect of [[0, h, w, h], [0, 0, 0, h], [w, 0, w, h], ...map.walls]) {
    if (!view.contains(rect)) continue
    for (const seg of exploredWallRuns(fog, rect, view.left - 1, view.right + 1, view.top - 1, view.near + 1)) {
      if (seg[1] === seg[3]) {
        layers.push({ depth: seg[3] - 0.1, paint: () => partition(c, run, view, seg, map.id === 'metro', fog) })
      } else {
        partition(c, run, view, seg, map.id === 'metro', fog)
      }
    }
  }
  for (const o of watchers(run)) {
    if (!canSee(run, o.pos)) continue
    sightCone(c, run, o, view)
    layers.push({ depth: o.pos[1], paint: () => drawPatrol(c, run, o, t, view) })
  }
  drawScent(c, run, view)
  for (const ripple of ripples) {
    if (!known(run, ripple.pos)) continue
    const u = (t - ripple.start) / 0.8
    if (u >= 1 || u < 0) continue
    c.globalAlpha = (1 - u) * (canSee(run, ripple.pos) ? 1 : 0.25)
    const radius = (ripple.radius + alertness(run).hearing) * u
    stroke(c, '#fff4ab', 3, ...view.ring(ripple.pos, radius))
    c.globalAlpha = 1
  }
  c.restore()
  furnitureLayers(c, run, view, fog, layers, hits)
  layers.push({ depth: mousePosition(run).y, paint: () => mouseSprite(c, run, t, view) })
  layers.sort((a, b) => a.depth - b.depth)
  for (const layer of layers) layer.paint()
  drawDirections(c, run, view)
  drawPassages(c, run, view, t)
  drawGates(c, run, view)
  fixtures(c, run, view, t)
  missionInRoom(c, run, view, t)
  const shade = c.createRadialGradient(view.width / 2, view.originY, 138, view.width / 2, view.height / 2, view.width * 0.6)
  shade.addColorStop(0, '#3d211900')
  shade.addColorStop(1, '#35141657')
  box(c, 0, 0, view.width, view.height, 0, shade)
  markers(c, run, view, t, focus, hits)
  return hits
}
