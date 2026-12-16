import { owner, rules, slots, type Point, type Site, type Vec } from '../core/config'
import { distance, floorFor, ray, shelter } from '../core/grid'
import { levelOf, type Level } from '../core/level'
import { missionPickup } from '../core/missions'
import { watchers, type Owner, type Run, type Sound } from '../core/model'
import { alertness } from '../core/owner'
import { canSee } from '../core/perception'
import { nearPassage } from '../core/sim'
import { drawFog } from './fog'
import { drawCabinet, drawTable, drawUpholstery } from './furnishings'
import { missionInRoom } from './missions'
import { drawCover, drawGates, drawPassages, luggage, serviceDesk } from './scenery'
import { drawScent } from './signals'
import { drawDistricts } from './wayfinding'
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
export function camera(pos: Point, w: number, h: number, edge: number, run: Run): Vec {
  // Ease away from the centre near the walls, keeping the mouse clear of both sets of controls.
  const [x, y] = pos
  const [, , right, bottom] = levelOf(run).bounds
  const fromLeft = edge + 260 + (x - 1) * tile * 0.43
  const fromRight = edge + 345 + (right - x - 1) * tile * 0.43
  const fromTop = 135 + (y - 1) * tile * 0.3
  const fromBottom = 134 + (bottom - y - 1) * tile * 0.3
  const screenX = clamp(w / 2, w - fromRight, fromLeft)
  const screenY = clamp(h / 2, h - fromBottom, fromTop)
  return [screenX - x * tile, screenY - y * tile]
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
  const tw = wood ? 7.5 * tile : 3.25 * tile
  const th = wood ? 2 * tile : 3.25 * tile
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
      box(c, x, y, tw, th, wood ? 6 : 9, color, wood ? '#995034' : '#5d7a75', 2.5)
      stroke(c, '#ffedb960', 3, [x + 6, y + 5], [x + tw - 6, y + 5])
      if (wood) {
        const q = x + 76 + (((i + j + 7) * 71) % 160)
        stroke(c, '#84412a40', 2.2, [q - 66, y + 32], [q - 9, y + 34, q + 27, y + 17, q + 82, y + 29])
        stroke(c, '#ffcf8659', 2, [q - 51, y + 37], [q - 4, y + 37, q + 16, y + 26, q + 24, y + 29])
        stroke(c, '#88442d33', 2.5, [x + 124, y + 73], [x + 172, y + 62, x + 228, y + 79, x + 303, y + 67])
        if ((j + i) % 3 === 0) {
          oval(c, q + 8, y + 39, 18, 6, '', '#8c492d5e', 2)
          oval(c, q + 9, y + 39, 9, 2.5, '#8c492d5e')
        }
        oval(c, x + 14, y + 14, 4, 3, '#87443996')
      } else if (id === 'R') paw(c, x + tw / 2, y + th / 2, 2.8, '#fff2c135')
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
  const rug = id === 'L' ? [16.5, 13, 21, 11] : id === 'D' ? [63, 20, 19, 10] : id === 'R' ? [10.5, 57, 15, 11] : null
  if (rug) {
    const x = (rug[0] - rug[2] / 2) * tile
    const y = (rug[1] - rug[3] / 2) * tile
    const rw = rug[2] * tile
    const rh = rug[3] * tile
    const teal = id === 'L'
    box(c, x - 3, y + 8, rw + 6, rh, 55, '#602d3055')
    for (const edge of [x, x + rw]) {
      const dir = edge === x ? -1 : 1
      for (let i = 52; i < rh - 45; i += 13) {
        const len = i % 2 ? 15 : 21
        stroke(c, '#905039', 9, [edge, y + i], [edge + dir * len, y + i + 2])
        stroke(c, '#ffe19e', 5, [edge, y + i - 1], [edge + dir * len, y + i + 1])
      }
    }
    box(c, x, y, rw, rh, 52, teal ? '#316a67' : '#913d45', '#61363a', 4)
    box(c, x + 9, y + 9, rw - 18, rh - 18, 43, '', '#f4c985', 3)
    box(c, x + 35, y + 35, rw - 70, rh - 70, 25, teal ? '#5ca18a' : '#b75f4d', '#f4c985', 3)
    for (let i = 64; i < rw - 46; i += 36) {
      for (const cy of [y + 22, y + rh - 22]) {
        const cx = x + i
        shape(c, [[cx - 10, cy], [cx, cy - 6], [cx + 10, cy], [cx, cy + 6]], '#fbd394')
      }
    }
    c.setLineDash?.([9, 7])
    box(c, x + 45, y + 45, rw - 90, rh - 90, 21, '', '#ffe6a599', 2)
    c.setLineDash?.([])
    for (let dx = 92; dx < rw - 64; dx += 96) paw(c, x + dx, y + 81, 1.25, '#ffdb9b50')
  }
  c.restore()
}

const wallColors = {
  home01: ['#6b3530', '#995335', '#4b2530', '#e4a055', '#522732', '#e9a352'],
  hotel: ['#59263d', '#863a46', '#361f35', '#ffd188', '#542135', '#ffd775'],
  metro: ['#26394c', '#465b6a', '#1a293e', '#8cdfcf', '#253a51', '#d8e3b6'],
}

function wall(c: Ctx, rect: Point, id: Level['id']) {
  const [x, y, a, b] = rect
  const w = (a - x + 1) * tile
  const h = (b - y + 1) * tile
  const [shade, base, trim, light, seam, bolt] = wallColors[id]
  local(c, (x - 0.5) * tile, (y - 0.5) * tile)
  box(c, 0, 8, w, h, 5, '#31182c55')
  box(c, 0, 0, w, h, 5, shade, '#321d2d', 3)
  box(c, 1, -5, w - 2, h - 5, 5, base, trim, 3)
  stroke(c, light, 3, [4, 0], [w - 5, 0])
  const vertical = h > w
  if (id !== 'home01') {
    const stripe = id === 'metro' ? '#edac44' : '#e4a064'
    if (vertical) stroke(c, stripe, 6, [w - 10, 4], [w - 10, h - 15])
    else stroke(c, stripe, 6, [4, h - 20], [w - 5, h - 20])
  }
  for (let i = 53; i < (vertical ? h : w) - 15; i += 126) {
    if (vertical) stroke(c, seam, 3, [1, i], [w - 1, i])
    else stroke(c, seam, 3, [i, -4], [i, h - 1])
    oval(c, vertical ? 9 : i + 8, vertical ? i + 8 : 6, 3, 3, bolt, id === 'home01' ? '#5c322b' : trim, 1.5)
  }
  c.restore()
}

function furniture(c: Ctx, site: Site, open: boolean, map: Level) {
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
  const soft = site.pool === 'soft'
  const radius = soft ? 46 : 20
  box(c, -10, 3, w + 20, h + 18, radius, '#321b2c30')
  box(c, -4, 7, w + 8, h + 5, radius, '#321b2c55')
  const locker = ['U3', 'U4', 'U5'].includes(site.id)
  if (site.id === 'BG2' || site.id === 'U2' || site.id === 'H7') {
    luggage(c, w, h, site.id === 'BG2', open)
  } else if (locker || site.id === 'LG3' || (map.id === 'metro' && (site.pool === 'cabinet' || site.id === 'W1'))) {
    serviceDesk(c, w, h, site, open, locker)
  } else if (soft) {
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
  } else drawCabinet(c, w, h, site, open)
  c.restore()
}

function mouseSprite(c: Ctx, run: Run, t: number) {
  const action = run.action
  const digging = action?.type === 'search'
  const biting = action?.type === 'gnaw'
  const idle = run.gait === 'idle' ? 2.6 : run.gait === 'sprint' ? 25 : 15
  const cycle = t * (biting ? 29 : digging ? 15 : idle)
  const bounce = Math.sin(cycle)
  const burrow = action?.type === 'burrow'
  const busy = action && action.type !== 'extract'
  const hole = shelter(run.pos, run)
  const near = burrow || biting ? nearPassage(run) : undefined
  const end = near && !hole ? (burrow ? near.p.tunnel[0] : near.mouth) : run.pos
  const blend = burrow ? action.elapsed / action.duration : biting ? Math.min(1, action.elapsed / 9) : 0
  const x = run.pos[0] + (end[0] - run.pos[0]) * blend
  const y = run.pos[1] + (end[1] - run.pos[1]) * blend
  const size = hole ? 0.69 : burrow ? 1 - blend * 0.31 : 1
  local(c, x * tile, y * tile, size * 0.87)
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

function slippers(c: Ctx, run: Run, o: Owner, t: number) {
  const map = levelOf(run)
  const terrain = floorFor(run)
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
    const d = ray(o.pos, dx, dy, vision, terrain) * tile
    c.lineTo(x + d * dx, y + d * dy)
  }
  c.closePath()
  finish(c, light, danger ? '#df3428' : '#ffda67cc', 2)
  local(c, x, y, 1.28, angle)
  oval(c, -7, 0, 56, 45, '#34183066')
  for (const side of [-1, 1]) {
    local(c, o.wait ? 0 : side * 14 * Math.sin(t * 7 * (1 + speedPercent / 100)), side * 19)
    if (map.id === 'home01') {
      box(c, -40, -15, 79, 31, 15, '#eed2a5', ink, 3.5)
      box(c, -5, -15, 44, 31, 12, speedPercent ? '#a13f39' : '#516071', ink, 3)
      for (const a of [3, 12, 21]) stroke(c, speedPercent ? '#f1844b' : '#7d98a7', 4, [a, -12], [a + 3, 11])
      oval(c, -17, 0, 19, 15, '#49505c', ink, 3)
    } else {
      const boot = map.id === 'metro'
      box(c, -41, -16, 82, 33, 15, boot ? '#efa749' : '#a2634a', '#211b29', 3.5)
      box(c, -39, -14, 78, 29, 14, danger ? '#a13f39' : boot ? '#2e475c' : '#452737', '#211b29', 2)
      oval(c, -20, 0, 16, 13, boot ? '#597b8d' : '#92615b', '#211b29', 2.5)
      stroke(c, boot ? '#ffc268' : '#ecad62', 4, [8, -11], [8, 11])
      box(c, 3, -4, 10, 8, 2, gold, '#643135', 1.8)
      stroke(c, '#ffffff9c', 3, [22, -9], [31, -9, 33, -3])
    }
    c.restore()
  }
  c.restore()
  if (o.mode !== 'patrol') text(c, danger ? '!' : '?', x, y - 71, 38, danger ? '#ff573e' : gold, 'center', ink, 6)
}

export function drawWorld(c: Ctx, run: Run, width: number, height: number, edge: number, t: number, ripples: Ripple[]) {
  const map = levelOf(run)
  const [ox, oy] = camera(run.pos, width, height, edge, run)
  box(c, 0, 0, width, height, 0, '#19192e')
  local(c, ox, oy)
  const right = width - ox
  const bottom = height - oy
  const [, , w, h] = map.bounds
  c.save()
  c.beginPath()
  c.rect(-tile / 2, -tile / 2, (w + 1) * tile, (h + 1) * tile)
  c.clip()
  const view = [-ox, -oy, right, bottom]
  if (map.id === 'home01') {
    box(c, 0, 0, w * tile, h * tile, 0, '#a5724e')
    for (const [key, room] of Object.entries(map.rooms)) floor(c, key, room.rect, -ox, -oy, right, bottom)
  } else drawDistricts(c, run, tile, view)
  for (const rect of [[0, 0, w, 0], [0, h, w, h], [0, 0, 0, h], [w, 0, w, h], ...map.walls]) {
    const [x, y, a, b] = rect
    if (x * tile > right + tile || y * tile > bottom + tile || a * tile < -ox - tile || b * tile < -oy - tile) continue
    wall(c, rect, map.id)
  }
  drawCover(c, map, tile, view)
  for (const s of map.sites) {
    // A long sofa can fill the viewport even when the search marker is off screen.
    const [x, y, a = x, b = y] = s.solid ?? s.at
    if (x * tile > right + tile || y * tile > bottom + tile || a * tile < -ox - tile || b * tile < -oy - tile) continue
    furniture(c, s, run.containers[s.id]?.opened, map)
  }
  drawPassages(c, run, tile, t, view)
  drawScent(c, run, tile)
  for (const exit of map.exits) {
    if (!canSee(run, exit.at)) continue
    local(c, exit.at[0] * tile, exit.at[1] * tile)
    glow(c, 0, -4, 72 + 5 * Math.sin(t * 3), 'rgba(255,241,77,0.85)')
    box(c, -27, -32, 54, 48, 22, '#e6933f', ink, 3)
    box(c, -20, -25, 40, 39, 18, gradient(c, -24, 14, ink, '#150d1c'), ink, 2)
    box(c, -31, 10, 62, 8, 4, gold, ink, 2)
    text(c, `${exit.id}  回家 ${exit.holdSec} 秒`, 0, -50, 18, gold, 'center', ink, 5)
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
  }
  missionInRoom(c, run, tile, t)
  for (const ground of run.ground) {
    if (missionPickup(run.mission, ground.item.id)) continue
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
  for (const o of watchers(run)) if (canSee(run, o.pos)) slippers(c, run, o, t)
  drawFog(c, run, tile)
  drawGates(c, run, tile)
  c.restore()
  mouseSprite(c, run, t)
  c.restore()
}
