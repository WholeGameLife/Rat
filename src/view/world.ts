import { owner, rules, type Point, type Site, type Vec } from '../core/config'
import { distance, floorFor, ray, shelter } from '../core/grid'
import { gateCell, levelOf, type Level } from '../core/level'
import { missionPickup } from '../core/missions'
import { watchers, type Owner, type Run, type Sound } from '../core/model'
import { alertness } from '../core/owner'
import { canSee, known } from '../core/perception'
import { nearPassage } from '../core/sim'
import { drawBackdrop } from './backdrop'
import {
  coverMetrics,
  drawBoxShadow,
  drawPrism,
  MOUSE_HEIGHT_PX,
  isFrontFacing,
  isLockerSite,
  isLuggageSite,
  isRiceBarrelSite,
  siteMetrics,
  withFaceTransform,
  WALL_HEIGHT_PX,
} from './box3d'
import { drawFloor } from './floor'
import { exploredWallRuns, fogState, paintWithFog, rectFog, type FogState } from './fog'
import {
  drawBasket,
  drawCabinet,
  drawCornerScatter,
  drawKeepsakeBox,
  drawRiceBarrel,
  drawTable,
  drawUpholstery,
} from './furnishings'
import { missionInRoom } from './missions'
import { drawMouse } from './mouse'
import {
  box, finish, glow, gold, gradient, hatch, ink, inkBox, itemIcon, local, magnifierIcon,
  oval, palette, paper, shape, spark, stroke, text, type Ctx,
} from './paint'
import { drawPatrol } from './patrol'
import { backQuad, clamp, frontQuad, projectBox, pt3, RoomView, sideQuad, tile, type Box3D } from './perspective'
import { receptionPrint, receptionSide } from './prints'
import { drawGates, drawPassages, drawProp, drawThresholds, luggage, serviceDesk } from './scenery'
import { drawScent } from './signals'
import { drawDirections } from './wayfinding'

export type Ripple = Sound & { start: number }

type Sprite = { x: number; y: number; w: number; h: number }
type Layer = { rect: Point; depth: number; paint: (foreground: boolean) => void }
export type SiteHit = Sprite & { id: string; faces?: Vec[][] }

function insideFace(face: Vec[], screenX: number, screenY: number) {
  return face.every((point, index) => {
    const next = face[(index + 1) % face.length]
    return (next[0] - point[0]) * (screenY - point[1]) >= (next[1] - point[1]) * (screenX - point[0])
  })
}

export function pickSite(hits: SiteHit[], screenX: number, screenY: number) {
  for (let index = hits.length - 1; index >= 0; index--) {
    const hit = hits[index]
    if (screenX < hit.x || screenX > hit.x + hit.w || screenY < hit.y || screenY > hit.y + hit.h) continue
    if (!hit.faces || hit.faces.some(face => insideFace(face, screenX - hit.x, screenY - hit.y))) return hit.id
  }
}

function visibleFaces(model: Box3D) {
  const faces = [[model.tbl, model.tbr, model.tfr, model.tfl]]
  if (model.visNorth) faces.push([model.tbr, model.tbl, model.bl, model.br])
  if (model.visSouth) faces.push([model.tfl, model.tfr, model.fr, model.fl])
  if (model.visEast) faces.push([model.tfr, model.tbr, model.br, model.fr])
  if (model.visWest) faces.push([model.tbl, model.tfl, model.fl, model.bl])
  return faces
}

function layer(view: RoomView, rect: Point, paint: Layer['paint']): Layer {
  const [left, top, right = left, bottom = top] = rect
  return { rect, depth: view.cameraDepth((left + right) / 2, (top + bottom) / 2), paint }
}

function paintLayers(view: RoomView, layers: Layer[], mouse: Layer) {
  let foreground = false
  layers.sort((first, second) => first.depth - second.depth)
  const painted = new Set<Layer>()
  function visit(current: Layer) {
    if (painted.has(current)) return
    painted.add(current)
    const [left, top, right = left, bottom = top] = current.rect
    for (const other of layers) {
      if (painted.has(other)) continue
      const [west, north, east = west, south = north] = other.rect
      const leftOf = east <= left && west < right
      const rightOf = west >= right && east > left
      const above = south <= top && north < bottom
      const below = north >= bottom && south > top
      const beyondX = (leftOf && view.camX > left) || (rightOf && view.camX < right)
      const beyondY = (above && view.camY > top) || (below && view.camY < bottom)
      if (!beyondX && !beyondY) continue
      const blockedX = (leftOf || rightOf) && !beyondX
      const blockedY = (above || below) && !beyondY
      if (!blockedX && !blockedY) visit(other)
    }
    current.paint(foreground)
    if (current === mouse) foreground = true
  }
  for (const current of layers) visit(current)
}

const mouseScale = 0.64

function shadow(c: Ctx, x: number, y: number, w: number, h: number) {
  // Directional ground shadow + tight contact occlusion anchor standees to the floor.
  oval(c, x + w * 0.06, y + h * 0.36, w * 0.52, h * 1.15, '#2b14124d')
  hatch(c, x - w * 0.42, y + h * 0.1, w * 0.92, h * 0.9, 5, '#2a161775', 0.55)
  oval(c, x, y, w * 0.48, h * 0.68, '#23100e78')
}

const wallThemes = {
  home01: ['#e7c18f', '#c38c64', '#874630', '#5c2d20', '#ba7746', '#422019', '#7b4530', '#f5d494'],
  hotel: ['#d5a189', '#aa6c59', '#7a3c2d', '#51251e', '#b57143', '#3b1c17', '#753f30', '#f1c984'],
  metro: ['#608d86', '#36585d', '#2b474b', '#1c3135', '#c88d42', '#142428', '#4b6c6e', '#f3cb74'],
}

function partition(context: Ctx, map: Level, model: Box3D, vertical: boolean, first: boolean, last: boolean) {
  const [wall, shade, panel, panelShade, rail, base, cap, brass] = wallThemes[map.id]
  const width = (vertical ? model.rows : model.cols) * tile
  const height = WALL_HEIGHT_PX
  const drawFace = (face: Vec[], span: number) => {
    if (!isFrontFacing(face)) return
    shape(context, face, shade, ink, 1.8)
    withFaceTransform(context, face, span, height, target => {
      box(target, -1, -1, span + 2, height + 8, 0, gradient(target, 0, height, shade, wall, shade))
      box(target, -1, 135, span + 2, 44, 0, gradient(target, 135, 178, panel, panelShade))
      for (const offset of [0, 127]) {
        box(target, -1, offset, span + 2, 9, 0, rail, ink, 1.4)
        stroke(target, brass, 1.4, [0, offset + 2], [span, offset + 2])
      }
      box(target, -1, 175, span + 2, 18, 0, base, ink, 1.5)
      box(target, 7, 141, span - 14, 28, 2, '', rail, 1.2)
      if (map.id === 'metro') {
        for (const offset of [24, 67, 110]) oval(target, 8, offset, 2, 2, '#9ba589', ink, 1)
      } else {
        for (let center = 24; center < span; center += 48) {
          for (const offset of [38, 94]) {
            shape(target, [[center, offset - 25], [center + 22, offset], [center, offset + 25], [center - 22, offset]], '', '#783d382c', 1.2)
            shape(target, [[center, offset - 8], [center + 4, offset], [center, offset + 6], [center - 4, offset]], '#783d3842')
          }
        }
      }
    })
  }
  if (!vertical || last) drawFace(frontQuad(model, 0, 1, 0, 1), vertical ? tile : width)
  if (!vertical || first) drawFace(backQuad(model, 0, 1, 0, 1), vertical ? tile : width)
  if (vertical || last) drawFace(sideQuad(model, 1, 0, 1, 0, 1), vertical ? width : tile)
  if (vertical || first) drawFace(sideQuad(model, -1, 0, 1, 0, 1), vertical ? width : tile)
  const rim = [model.tbl, model.tbr, model.tfr, model.tfl]
  shape(context, rim, cap, cap, 1.2)
  const edges = vertical ? [first, true, last, true] : [true, last, true, first]
  for (const [index, visible] of edges.entries()) {
    if (!visible) continue
    stroke(context, ink, 3, rim[index], rim[(index + 1) % 4])
    stroke(context, brass, 1.2, rim[index], rim[(index + 1) % 4])
  }
}

function wallLayers(context: Ctx, run: Run, view: RoomView, fog: FogState, layers: Layer[]) {
  const map = levelOf(run)
  const doors = map.gates.map(gate => ({ cell: gateCell(gate), open: run.openGates.includes(gate.id) }))
  for (const wall of map.walls) {
    if (!view.contains(wall)) continue
    const vertical = wall[1] !== wall[3]
    const axis = vertical ? 1 : 0
    for (const run of exploredWallRuns(fog, wall, view.left - 2, view.right + 2, view.top - 2, view.near + 2)) {
      const end = run[axis + 2]
      const door = doors.find(({ cell }) => cell[1 - axis] === run[1 - axis] && cell[axis] >= run[axis] && cell[axis] <= end)
      const threshold = door?.cell[axis]
      for (let start = run[axis]; start <= end;) {
        const atDoor = start === threshold
        if (atDoor && door?.open) {
          start++
          continue
        }
        const limit = threshold !== undefined && start < threshold ? threshold - 1 : end
        const stop = atDoor ? start : Math.min(limit, start + 3 - start % 4)
        const segment = [...run]
        segment[axis] = start
        segment[axis + 2] = stop
        const model = projectBox(view, segment, WALL_HEIGHT_PX, 0, 0)
        const first = start === run[axis] || (threshold !== undefined && start === threshold + 1)
        const last = stop === limit
        layers.push(layer(view, model.bounds, foreground => {
          paintSprite(context, view, model, fog, segment, undefined, model, target => {
            if (atDoor) {
              drawPrism(target, model, { front: '#875034', side: '#71432e', back: '#875034', top: '#d9ae65', hatchFront: true })
            } else partition(target, map, model, vertical, first, last)
          }, foreground, true)
        }))
        start = stop + 1
      }
    }
  }
}

function furniture(c: Ctx, site: Site, open: boolean, map: Level, frame: Sprite, box3d?: Box3D) {
  if (!site.solid) {
    drawCornerScatter(c, frame.w, frame.h, open)
    return
  }
  if (!box3d) return
  if (site.id === 'LG3') return receptionPrint(c, box3d, open)
  if (site.id === 'LG2' || site.id === 'LG4') return receptionSide(c, box3d, site.id === 'LG4', open)
  const locker = isLockerSite(site)
  if (isLuggageSite(site)) {
    luggage(c, box3d, site.id === 'BG2', open)
  } else if (locker || (map.id === 'metro' && (site.pool === 'cabinet' || site.id === 'W1'))) {
    serviceDesk(c, box3d, site, open, locker)
  } else if (isRiceBarrelSite(site)) {
    drawRiceBarrel(c, box3d, open)
  } else if (site.pool === 'soft') {
    drawUpholstery(c, box3d, site, open)
  } else if (site.pool === 'tray') {
    drawTable(c, box3d, site)
  } else if (site.pool === 'basket' || site.pool === 'grain') {
    drawBasket(c, box3d, site.pool === 'grain', open)
  } else if (site.pool === 'keepsake' || site.pool === 'treat') {
    drawKeepsakeBox(c, box3d, site.pool === 'treat', open)
  } else drawCabinet(c, box3d, site, open)
}

function siteLayout(site: Site, view: RoomView, map: Level): { frame: Sprite; box3d?: Box3D } {
  if (!site.solid) {
    const [x, y] = view.project(site.at[0], site.at[1])
    const scale = view.scaleAtPoint(site.at[0], site.at[1])
    const width = 66 * scale
    const height = 32 * scale
    return { frame: { x: x - width / 2, y: y - height, w: width, h: height } }
  }
  const { rise, headroom } = siteMetrics(site, map)
  const box3d = projectBox(view, site.solid, rise, headroom)
  return { frame: { x: box3d.x, y: box3d.y, w: box3d.w, h: box3d.h }, box3d }
}

function paintSprite(
  context: Ctx,
  view: RoomView,
  frame: Sprite,
  fog: FogState,
  rect: Point,
  extra: Point | undefined,
  model: Box3D | undefined,
  paint: (target: Ctx) => void,
  foreground: boolean,
  wall = false,
) {
  const { x: left, y: top, w: width, h: height } = frame
  if (left + width < -20 || left > view.width + 20 || top + height < -20 || top > view.height + 20) return
  const info = rectFog(fog, rect, extra)
  if (!info.explored) return
  let opacity = 1
  if (model && foreground) {
    const faces = visibleFaces(model)
    const coversMouse = faces.some(face => [-22, 0, 22].some(offset =>
      [4, 32, MOUSE_HEIGHT_PX].some(rise => insideFace(face, view.footX + offset - left, view.footY - rise - top))))
    if (coversMouse) opacity = wall ? 0.24 : 0.38
  }
  const shadowAlpha = opacity * (1 - info.minAlpha / 255)
  if (shadowAlpha > 0.04) {
    local(context, left, top)
    context.globalAlpha *= shadowAlpha
    if (model) drawBoxShadow(context, model)
    else shadow(context, width / 2, height, width, 10)
    context.restore()
  }
  const draw = (target: Ctx) => {
    local(target, left, top)
    paint(target)
    target.restore()
  }
  if (info.fullyLit && opacity === 1) draw(context)
  else paintWithFog(context, view, frame, fog, rect, opacity, draw)
}

function furnitureLayers(context: Ctx, run: Run, view: RoomView, fog: FogState, layers: Layer[], hits: SiteHit[]) {
  const map = levelOf(run)
  for (const { style, rect } of map.cover) {
    if (!view.contains(rect) || !rectFog(fog, rect).explored) continue
    const { rise, headroom } = coverMetrics(style)
    const model = projectBox(view, rect, rise, headroom)
    layers.push(layer(view, model.bounds, foreground => {
      paintSprite(context, view, model, fog, rect, undefined, model, target => drawProp(target, style, model), foreground)
    }))
  }
  for (const site of map.sites) {
    const footprint = site.solid ?? site.at
    if (!view.contains(footprint) && !view.contains(site.at)) continue
    if (!rectFog(fog, footprint, site.at).explored) continue
    const { frame, box3d } = siteLayout(site, view, map)
    const state = run.containers[site.id]
    layers.push(layer(view, box3d?.bounds ?? footprint, foreground => {
      paintSprite(context, view, frame, fog, footprint, site.at, box3d, target => {
        furniture(target, site, state?.opened, map, frame, box3d)
      }, foreground)
      if (!state || !known(run, site.at) || !canSee(run, site.at)) return
      const faces = box3d && visibleFaces(box3d)
      if (box3d && site.id === 'LG3') faces?.push(...visibleFacesForRack(box3d))
      hits.push({ ...frame, id: site.id, faces })
    }))
  }
}

function visibleFacesForRack(model: Box3D) {
  const faces = [frontQuad(model, 0.12, 0.88, 1, 2.2, 0.32), backQuad(model, 0.12, 0.88, 1, 2.2, 0.08)]
  return faces.filter(face => isFrontFacing(face))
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
  const scale = view.scaleAtPoint(x, y)
  const foot = view.project(x, y)
  const facing = view.rotateVector(...run.facing)
  local(c, ...foot, baseSize * mouseScale * scale)
  oval(c, 0, -1, 54, 10, '#35171678')
  if (hole) oval(c, 0, -1, 50, 19, '#291d19', palette.tealLight, 3)
  const head = view.project3D(x, y, MOUSE_HEIGHT_PX)
  const height = MOUSE_HEIGHT_PX * scale
  c.transform(1, 0, (foot[0] - head[0]) / height, (foot[1] - head[1]) / height, 0, 0)
  if (biting) c.rotate(facing[0] * 0.17 + Math.sin(t * 28) * 0.05)
  drawMouse(c, t, run.gait, biting || action?.type === 'search', facing)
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
    if (x < -20 || x > view.width + 20 || y < 75 || y > view.height + 18) continue
    const empty = !state.loot.length
    const selected = focus === site.id
    const close = distance(run.pos, site.at) <= rules.interactRange
    // Make the nearby drawer label the focal point. Distant flanking
    // cabinets are signalled by a glint on the glass or lock itself.
    if (!close && !selected && !empty && (site.id === 'LG2' || site.id === 'LG4')) {
      const { box3d } = siteLayout(site, view, map)
      if (!box3d) continue
      const [offsetX, offsetY] = pt3(box3d, 0.5, 0.56, 1.2)
      const sx = box3d.x + offsetX
      const sy = box3d.y + offsetY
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

function fixtures(c: Ctx, run: Run, view: RoomView) {
  const map = levelOf(run)
  for (const exit of map.exits) {
    if (!canSee(run, exit.at)) continue
    const [x, y] = view.project(exit.at[0], exit.at[1])
    const scale = view.scaleAtPoint(exit.at[0], exit.at[1])
    const close = Math.abs(view.footX - x) < 108 && Math.abs(view.footY - y) < 85
    local(c, x, y, scale)
    const cy = close ? 45 : -44
    inkBox(c, -64, cy - 15, 128, 30, 5, paper, ink, 2.3)
    text(c, exit.id + '  回家 ' + exit.holdSec + ' 秒', 0, cy, 17, ink)
    c.restore()
  }
  for (const timer of map.timers) {
    if (!run.timers.includes(timer.id) || !canSee(run, timer.at)) continue
    const scale = view.scaleAtPoint(timer.at[0], timer.at[1])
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
    const scale = view.scaleAtPoint(ground.pos[0], ground.pos[1])
    const ix = x + 19 * scale
    const iy = y + 8 * scale
    oval(c, ix, iy + 10 * scale, 15 * scale, 5.5 * scale, 'rgba(31,23,21,0.34)')
    oval(c, ix, iy + 9 * scale, 12 * scale, 4.2 * scale, 'rgba(245,235,216,0.28)', 'rgba(229,181,75,0.65)', 1.2 * scale)
    itemIcon(c, ground.item.kind, ix, iy, 0.82 * scale)
  }
}

export function drawWorld(c: Ctx, run: Run, view: RoomView, t: number, ripples: Ripple[], focus?: string) {
  const map = levelOf(run)
  const fog = fogState(run)
  drawFloor(c, run, view)
  drawBackdrop(c, map, view, fog)
  drawThresholds(c, run, view)
  for (const exit of map.exits) {
    if (!canSee(run, exit.at)) continue
    local(c, ...view.project(exit.at[0], exit.at[1]), view.scaleAtPoint(exit.at[0], exit.at[1]))
    glow(c, 0, 0, 71 + 6 * Math.sin(t * 3), '#ffcf668a')
    oval(c, 0, 0, 44, 36 * view.ellipseRatio, palette.walnut, ink, 3)
    oval(c, 0, -1, 39, 29 * view.ellipseRatio, gradient(c, -16, 10, ink, '#53312a'), gold, 2)
    c.restore()
  }
  const layers: Layer[] = []
  const hits: SiteHit[] = []
  wallLayers(c, run, view, fog, layers)
  c.save()
  for (const patrol of watchers(run)) {
    if (!canSee(run, patrol.pos)) continue
    sightCone(c, run, patrol, view)
    layers.push(layer(view, patrol.pos, () => drawPatrol(c, run, patrol, t, view)))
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
  const mouse = mousePosition(run)
  const player = layer(view, [mouse.x, mouse.y], () => mouseSprite(c, run, t, view))
  layers.push(player)
  paintLayers(view, layers, player)
  drawDirections(c, run, view)
  drawPassages(c, run, view, t)
  drawGates(c, run, view)
  fixtures(c, run, view)
  missionInRoom(c, run, view, t)
  const shade = c.createRadialGradient(view.width / 2, view.originY, 138, view.width / 2, view.height / 2, view.width * 0.6)
  shade.addColorStop(0, '#3d211900')
  shade.addColorStop(1, '#35141657')
  box(c, 0, 0, view.width, view.height, 0, shade)
  markers(c, run, view, t, focus, hits)
  return hits
}
