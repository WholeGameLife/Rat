import { map, owner, rules, slots, type Point, type Site, type Vec } from '../core/config'
import { distance, ray, shelter } from '../core/grid'
import type { Run, Sound } from '../core/model'
import { alertness } from '../core/owner'
import { canSee } from '../core/perception'
import { nearPassage, overload } from '../core/sim'
import { drawFog } from './fog'
import { drawCover, drawPassages } from './scenery'
import {
  box,
  finish,
  glow,
  gold,
  gradient,
  ink,
  itemIcon,
  local,
  oval,
  pack,
  paper,
  paw,
  shape,
  spark,
  stroke,
  tau,
  text,
  type Ctx,
} from './paint'

export const tile = 960 / rules.viewSteps[0]
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export type Ripple = Sound & { start: number }
export function camera(pos: Point, w: number, h: number, edge: number): Vec {
  const margin = Math.max(w * 0.33, edge + 205)
  return [
    clamp(w / 2 - pos[0] * tile, w - map.bounds[2] * tile - margin + 4 * tile, margin - 4 * tile),
    clamp(h / 2 - pos[1] * tile, h - map.bounds[3] * tile - h * 0.4 + 6 * tile, h * 0.4 - 6 * tile),
  ]
}

function floor(c: Ctx, id: string, rect: Point, left: number, top: number, right: number, bottom: number) {
  const [a, b, x2, y2] = rect
  const dx = (a - 0.5) * tile
  const dy = (b - 0.5) * tile
  const w = (x2 - a + 1) * tile
  const h = (y2 - b + 1) * tile
  if (dx > right || dy > bottom || dx + w < left || dy + h < top) return
  c.save()
  c.beginPath()
  c.rect(dx, dy, w, h)
  c.clip()
  const wood = id === 'L' || id === 'D'
  const tw = wood ? 213 : 86
  const th = wood ? 57 : 86
  const colors =
    id === 'L'
      ? ['#cb8552', '#d79159', '#d99056', '#e19e64']
      : id === 'D'
        ? ['#aa6850', '#b97351', '#c27a59', '#b16d52']
        : id === 'K'
          ? ['#8abbae', '#99c5b9', '#97bdb2', '#84b4ae']
          : ['#cb8574', '#e9bb78', '#80b0a5', '#87a4b1']
  for (let i = 0; i < h / th; i++) {
    const y = dy + i * th
    if (y > bottom || y + th < top) continue
    for (let j = -1; j < w / tw; j++) {
      const x = dx + j * tw + (wood && i % 2 ? tw / 2 : 0)
      if (x > right || x + tw < left) continue
      const color = colors[(i * 7 + j * 17 + 44 + Math.floor(i / 3)) % 4]
      box(c, x, y, tw, th, wood ? 4 : 7, color, wood ? '#995034' : '#5d7a75', 2)
      stroke(c, '#ffedb942', 2, [x + 4, y + 4], [x + tw - 5, y + 4])
      if (wood) {
        const q = x + 55 + (((i + j + 7) * 51) % 87)
        stroke(c, '#88442d47', 1.6, [q - 45, y + 21], [q - 9, y + 23, q + 20, y + 14, q + 51, y + 19])
        stroke(c, '#f9bb7959', 2, [x + 18, y + 43], [x + 39, y + 39, x + 64, y + 41, x + 74, y + 40])
        if ((j + i) % 3 === 0) oval(c, q + 8, y + 24, 10, 3, '', '#8c492d5e', 1.7)
        oval(c, x + 10, y + 10, 2.6, 2, '#87443996')
      } else if (id === 'R') paw(c, x + 43, y + 43, 1.6, '#fff2c135')
      else
        shape(
          c,
          [
            [x + 7, y + 12],
            [x + 12, y + 7],
            [x + 40, y + 7],
            [x + 7, y + 40],
          ],
          '#eaffee39'
        )
    }
  }
  const rug = id === 'L' ? [13, 11, 15, 9] : id === 'D' ? [53, 16, 16, 10] : id === 'R' ? [10, 48, 15, 11] : null
  if (rug) {
    const x = (rug[0] - rug[2] / 2) * tile
    const y = (rug[1] - rug[3] / 2) * tile
    const rw = rug[2] * tile
    const rh = rug[3] * tile
    box(c, x, y, rw, rh, 37, id === 'L' ? '#59968a' : '#b35948', '#61363a', 4)
    box(c, x + 9, y + 9, rw - 18, rh - 18, 30, '', '#f4c985', 3)
    c.setLineDash?.([8, 6])
    box(c, x + 17, y + 17, rw - 34, rh - 34, 23, '', '#ffd597bb', 2)
    c.setLineDash?.([])
    for (let k = 0; k < 5; k++) paw(c, x + 55 + k * 79, y + 45, 1.05, '#ffdb9b50')
  }
  c.restore()
}

function wall(c: Ctx, rect: Point) {
  const [x, y, a, b] = rect
  const w = (a - x + 1) * tile
  const h = (b - y + 1) * tile
  local(c, (x - 0.5) * tile, (y - 0.5) * tile)
  box(c, 0, 8, w, h, 5, '#31182c55')
  box(c, 0, 0, w, h, 5, '#6b3530', '#321d2d', 3)
  box(c, 1, -5, w - 2, h - 5, 5, '#995335', '#4b2530', 3)
  stroke(c, '#e4a055', 3, [4, 0], [w - 5, 0])
  const vertical = h > w
  for (let i = 53; i < (vertical ? h : w) - 15; i += 126) {
    if (vertical) stroke(c, '#522732', 3, [1, i], [w - 1, i])
    else stroke(c, '#522732', 3, [i, -4], [i, h - 1])
    oval(c, vertical ? 9 : i + 8, vertical ? i + 8 : 6, 3, 3, '#e9a352', '#5c322b', 1.5)
  }
  c.restore()
}

function furniture(c: Ctx, site: Site, open: boolean) {
  if (!site.solid) {
    local(c, site.at[0] * tile, site.at[1] * tile)
    for (let i = 0; i < 5; i++) oval(c, i * 11 - 20, (i * 19) % 15, 5, 4, '#9c5837', '#583229')
    c.restore()
    return
  }
  const [x, y, a, b] = site.solid
  const w = (a - x + 1) * tile
  const h = (b - y + 1) * tile
  local(c, (x - 0.5) * tile, (y - 0.5) * tile)
  box(c, -5, 7, w + 11, h + 10, 19, '#321b2c55')
  if (site.pool === 'soft') {
    const couch = site.id === 'L1'
    const main = couch ? '#cf5541' : '#6f72ab'
    const light = couch ? '#ff9960' : '#af94ce'
    box(c, 0, 0, w, h, 22, couch ? '#8d3841' : '#51567a', ink, 4)
    box(c, 0, -9, w, h - 13, 22, main, ink, 3)
    box(c, 5, -14, w - 10, 42, 18, light, ink, 3)
    const n = couch ? 3 : 2
    const size = (w - 60) / n
    for (let i = 0; i < n; i++) {
      box(c, 30 + i * size, 29, size, h - 48, 13, gradient(c, 29, h - 19, light, main), ink, 2.5)
      box(c, 35 + i * size, 34, size - 10, h - 59, 10, '', '#ffdd9485', 2)
      oval(c, 30 + (i + 0.5) * size, h / 2 + 5, 4, 4, '#823c47', '#ffd78899', 2)
    }
    for (const x of [1, w - 36]) box(c, x, 16, 35, h - 29, 14, light, ink, 3)
    for (const side of [1, -1]) {
      local(c, side > 0 ? 70 : w - 70, 35, 1, side * 0.23)
      box(c, -31, -21, 62, 48, 12, '#ffcb72', '#703334', 2.6)
      paw(c, 0, 3, 1.05, '#dd7445')
      c.restore()
    }
    if (open) itemIcon(c, 'lint', 109, 11, 0.9)
  } else if (site.pool === 'tray') {
    box(c, 0, 0, w, h, 24, '#82402d', ink, 4)
    box(c, 0, -12, w, h - 4, 22, gradient(c, -12, h, '#efad60', '#ba633b'), ink, 4)
    box(c, 10, -3, w - 20, h - 22, 15, '', '#ffce79', 2)
    oval(c, w * 0.38, h / 2 - 14, 48, 30, '#fff2c5', ink, 3)
    oval(c, w * 0.38, h / 2 - 14, 40, 24, '', '#56938b', 3)
    itemIcon(c, 'toast', w * 0.38, h / 2 - 14, 1.26)
    oval(c, w * 0.73, h / 2 - 12, 20, 18, '#fff1b9', ink, 3)
    oval(c, w * 0.73, h / 2 - 12, 14, 12, '#71312a')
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
    const main = tin ? '#c64743' : '#774776'
    const light = tin ? '#ff9072' : '#c88cc2'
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
  } else {
    const toy = site.pool === 'toybox'
    const cold = site.pool === 'fresh'
    const tint = toy ? '#409b8b' : cold ? '#609997' : '#974b31'
    const top = toy ? '#65c7ad' : cold ? '#c3ded1' : '#db8c43'
    box(c, 0, 0, w, h, 14, tint, ink, 4)
    box(c, 0, -11, w, h - 26, 13, gradient(c, -11, h, top, tint), ink, 3)
    box(c, 10, 0, w - 20, h - 48, 7, '', '#fff1af99', 2)
    if (toy) {
      itemIcon(c, 'duck', w / 2 - 12, h / 2 - 23, 1.16)
      itemIcon(c, 'block', w / 2 + 20, h / 2 - 24, 0.92)
    } else if (cold) {
      for (let i = 0; i < 3; i++) itemIcon(c, i % 2 ? 'berry' : 'crumb', w * 0.5 + (i - 1) * 41, h / 2 - 21, 0.88)
    } else {
      for (let i = 0; i < 3; i++) box(c, 22 + i * 14, 7, 13, h - 63, 3, ['#4a9e8d', '#fbcb68', '#bf4743'][i], ink, 1.5)
    }
    if (open) box(c, 8, h - 30, w - 16, 32, 7, '#663133', ink, 3)
    box(c, w / 2 - 23, h - (open ? 10 : 26), 46, 12, 5, '#ffd071', ink, 2.5)
  }
  c.restore()
}

function mouseSprite(c: Ctx, run: Run, t: number) {
  const action = run.action
  const digging = action?.type === 'search'
  const biting = action?.type === 'gnaw'
  const idle = run.gait === 'idle' ? 2.6 : run.gait === 'sprint' ? 25 : 15
  const cycle = t * (biting ? 29 : digging ? (action.fast ? 26 : 15) : idle)
  const bounce = Math.sin(cycle)
  const burrow = action?.type === 'burrow'
  const busy = action && action.type !== 'extract'
  const hole = shelter(run.pos)
  const near = burrow || biting ? nearPassage(run) : undefined
  const end = near && !hole ? (burrow ? near.p.tunnel[0] : near.mouth) : run.pos
  const blend = burrow ? action.elapsed / action.duration : biting ? Math.min(1, action.elapsed / 9) : 0
  const x = run.pos[0] + (end[0] - run.pos[0]) * blend
  const y = run.pos[1] + (end[1] - run.pos[1]) * blend
  const size = hole ? 0.69 : burrow ? 1 - blend * 0.31 : 1
  local(c, x * tile, y * tile, size)
  oval(c, 0, 9, 23, 11, '#35182766')
  if (hole) oval(c, 0, 0, 27, 26, '#291c37bb', '#86eac2', 3)
  if (action?.type === 'extract')
    c.scale(
      1 - (0.56 * action.elapsed) / action.duration,
      1 - (0.56 * action.elapsed) / action.duration
    )
  c.rotate(Math.atan2(run.facing[1], run.facing[0]) + (busy ? 0.15 * bounce : 0))
  if (biting || digging) c.translate((biting ? 4 : 2.5) * bounce, 0)
  const tail = [
    [-14, 0],
    [-33, 4, -29, -18, -43, -9 + 4 * bounce],
  ]
  stroke(c, ink, 5, ...tail)
  stroke(c, '#ff9e87', 2.5, ...tail)
  for (const side of [-1, 1]) oval(c, side * bounce * 6, side * 12, 7, 4, '#ffc786', ink, 2)
  oval(c, -5, 0, 16, 14, '#cc743c', ink, 2.4)
  box(c, 1, -15, 6, 30, 3, '#ed4732', ink, 1.5)
  if (slots(run.pocket)) {
    local(c, -10, 0, slots(run.pocket) >= rules.heavyFromSlots ? 0.78 : 0.55, tau * 0.25)
    pack(c, 0, 0)
    c.restore()
  }
  oval(c, 11, 0, 14, 14, '#ffbd6d', ink, 2.4)
  for (const side of [-1, 1]) {
    oval(c, 4, side * 12, 8, 8, '#ffb970', ink, 2.2)
    oval(c, 4, side * 12, 5.2, 5.2, '#ed7a64')
    oval(c, 17, side * 6, 2.7, 2.7, ink)
    oval(c, 16, side * 6 - 1, 1, 1, paper)
  }
  oval(c, 22, 0, 5, 6, '#fff1cc')
  if (digging || biting) {
    for (const side of [-1, 1]) {
      if (digging) oval(c, 23 + side * 6 * bounce, side * 11, 7, 5, '#ffcd97', ink, 2)
      else box(c, 24, side * 4 - 2.5, 9 + 2 * bounce, 5, 1.5, paper, ink, 1.4)
    }
    for (let i = 0; i < 6; i++) {
      const u = (cycle / (tau * 1.7) + i / 6) % 1
      const side = i % 2 ? -1 : 1
      local(c, 29 - u * 24, side * (9 + u * 33), 1 - u, side * u * 6)
      if (biting) box(c, -4, -3, 9, 6, 2, i % 3 ? paper : gold, ink, 1.5)
      else spark(c, 0, 0, 6, i % 3 ? paper : gold)
      c.restore()
    }
  }
  oval(c, 26 + bounce, 0, 3.5, 3.5, '#c9413d', ink, 1.5)
  c.restore()
}

function slippers(c: Ctx, run: Run, t: number) {
  const o = run.owner
  const danger = o.mode === 'chase'
  const x = o.pos[0] * tile
  const y = o.pos[1] * tile
  const angle = Math.atan2(o.facing[1], o.facing[0])
  const spread = (owner.visionAngleDeg * Math.PI) / 360
  const { vision, speedPercent } = alertness(run)
  const light = c.createRadialGradient(x, y, 10, x, y, vision * tile)
  light.addColorStop(0, danger ? '#e63127ab' : '#ff9c3899')
  light.addColorStop(1, danger ? '#d51c353d' : '#ffdd492b')
  c.beginPath()
  c.moveTo(x, y)
  for (let i = 0; i <= 100; i++) {
    const a = angle - spread + (spread * 2 * i) / 100
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    const d = ray(o.pos, dx, dy, vision) * tile
    c.lineTo(x + d * dx, y + d * dy)
  }
  c.closePath()
  finish(c, light, danger ? '#df3428' : '#ffda67cc', 2)
  local(c, x, y, 1, angle)
  oval(c, -7, 0, 56, 45, '#34183066')
  for (const side of [-1, 1]) {
    local(c, o.wait ? 0 : side * 14 * Math.sin(t * 7 * (1 + speedPercent / 100)), side * 19)
    box(c, -40, -15, 79, 31, 15, '#eed2a5', ink, 3.5)
    box(c, -5, -15, 44, 31, 12, speedPercent ? '#a13f39' : '#516071', ink, 3)
    for (const a of [3, 12, 21]) stroke(c, speedPercent ? '#f1844b' : '#7d98a7', 4, [a, -12], [a + 3, 11])
    oval(c, -17, 0, 19, 15, '#49505c', ink, 3)
    c.restore()
  }
  c.restore()
  if (o.mode !== 'patrol') text(c, danger ? '!' : '?', x, y - 58, 38, danger ? '#ff573e' : gold, 'center', ink, 6)
}

export function drawWorld(c: Ctx, run: Run, width: number, height: number, edge: number, t: number, ripples: Ripple[]) {
  const [ox, oy] = camera(run.pos, width, height, edge)
  box(c, 0, 0, width, height, 0, '#19192e')
  local(c, ox, oy)
  const right = width - ox
  const bottom = height - oy
  const [, , w, h] = map.bounds
  c.save()
  c.beginPath()
  c.rect(-tile / 2, -tile / 2, (w + 1) * tile, (h + 1) * tile)
  c.clip()
  box(c, 0, 0, w * tile, h * tile, 0, '#a5724e')
  for (const [key, room] of Object.entries(map.rooms)) floor(c, key, room.rect, -ox, -oy, right, bottom)
  for (const rect of [[0, 0, w, 0], [0, h, w, h], [0, 0, 0, h], [w, 0, w, h], ...map.walls]) {
    const [x, y, a, b] = rect
    if (x * tile > right + tile || y * tile > bottom + tile || a * tile < -ox - tile || b * tile < -oy - tile) continue
    wall(c, rect)
  }
  drawCover(c, tile, -ox, -oy, right, bottom)
  for (const s of map.sites) {
    const x = s.at[0] * tile
    const y = s.at[1] * tile
    if (x < -ox - 400 || x > right + 400 || y < -oy - 240 || y > bottom + 240) continue
    furniture(c, s, run.containers[s.id]?.opened)
  }
  drawPassages(c, run, tile, t)
  for (const exit of map.exits) {
    if (!canSee(run, exit.at)) continue
    const blocked = overload(run, exit) > 0
    local(c, exit.at[0] * tile, exit.at[1] * tile)
    if (!blocked) glow(c, 0, -4, 72 + 5 * Math.sin(t * 3), 'rgba(255,241,77,0.85)')
    box(c, -27, -32, 54, 48, 22, blocked ? '#967e76' : '#e6933f', ink, 3)
    box(c, -20, -25, 40, 39, 18, gradient(c, -24, 14, ink, '#150d1c'), ink, 2)
    box(c, -31, 10, 62, 8, 4, blocked ? '#7b6662' : gold, ink, 2)
    text(c, `${exit.id}  ${exit.maxSlots ?? run.capacity}格`, 0, -50, 18, blocked ? '#cdb7ac' : gold, 'center', ink, 5)
    c.restore()
  }
  for (const timer of map.timers)
    if (run.timers.includes(timer.id) && canSee(run, timer.at)) {
      local(c, timer.at[0] * tile, timer.at[1] * tile)
      oval(c, 0, 4, 20, 19, run.usedTimers.includes(timer.id) ? '#77616a' : '#e95041', ink, 3)
      box(c, -7, -20, 14, 8, 4, '#ffb85a', ink)
      oval(c, 0, 4, 14, 14, paper, ink)
      stroke(c, ink, 2.5, [0, -4], [0, 4], [7, 5])
      text(c, timer.name, 0, -34, 16, paper, 'center', ink, 4)
      c.restore()
    }
  for (const s of map.sites) {
    const boxState = run.containers[s.id]
    if (!boxState || !canSee(run, s.at)) continue
    if (run.action?.type === 'search' && s.id === run.action.id) continue
    if (run.action?.type === 'gnaw' && distance(run.pos, s.at) < 3) continue
    const x = s.at[0] * tile
    const y = s.at[1] * tile
    if (x < -ox - 100 || x > right + 100 || y < -oy - 70 || y > bottom + 70) continue
    const empty = !boxState.loot.length
    const dy = empty ? 0 : 4 * Math.sin(t * 2.9)
    const resume = boxState.search?.done
    const label = `${s.id}  ${empty ? '已搜空' : s.name}${resume ? ' · 续' : ''}`
    const size = label.length * 15 + 8
    oval(c, x, y, 20, 10, '#ffeb9836', empty ? '#8d695b' : '#ffe58c', 2.5)
    box(c, x - size / 2, y - 67 + dy, size, 29, 13, '#43242be6', empty ? '#ab8573' : '#ffcc69', 2)
    text(c, label, x, y - 53 + dy, 16, empty ? '#cbb39c' : paper)
    if (!empty) {
      shape(
        c,
        [
          [x - 8, y - 32 + dy],
          [x + 8, y - 32 + dy],
          [x, y - 21 + dy],
        ],
        gold,
        ink,
        2
      )
      spark(c, x + 22, y - 9, 6)
    }
    if (s.id === rules.tutorial.firstSearchSite && run.quest === 0 && !boxState.opened)
      itemIcon(c, 'lint', x + 33, y + 18, 0.78)
  }
  for (const ground of run.ground) {
    if (canSee(run, ground.pos)) itemIcon(c, ground.item.kind, ground.pos[0] * tile + 19, ground.pos[1] * tile + 8, 0.76)
  }
  for (const ripple of ripples) {
    const u = (t - ripple.start) / 0.8
    if (u >= 1 || u < 0) continue
    c.globalAlpha = 1 - u
    const r = tile * (ripple.radius + alertness(run).hearing) * u
    oval(c, ripple.pos[0] * tile, ripple.pos[1] * tile, r, r, '', '#fff4ab', 3)
    c.globalAlpha = 1
  }
  if (canSee(run, run.owner.pos)) slippers(c, run, t)
  drawFog(c, run, tile)
  c.restore()
  mouseSprite(c, run, t)
  c.restore()
}
