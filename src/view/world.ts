import { owner, rules, type Point, type Site, type Vec } from '../core/config'
import { distance, floorFor, ray, shelter } from '../core/grid'
import { levelOf, type Level } from '../core/level'
import { missionPickup } from '../core/missions'
import { watchers, type Owner, type Run, type Sound } from '../core/model'
import { alertness } from '../core/owner'
import { canSee, known } from '../core/perception'
import { nearPassage } from '../core/sim'
import { drawBackdrop } from './backdrop'
import {
  coverMetrics,
  drawBoxShadow,
  isLockerSite,
  isLuggageSite,
  isRiceBarrelSite,
  siteMetrics,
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
import { clamp, projectBox, RoomView, tile, worldScale, type Box3D } from './perspective'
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
  const rise = WALL_HEIGHT_PX
  const scaleBack = view.scaleAt(back)
  const scaleFront = view.scaleAt(front)
  const wallStyle = station
    ? {
        upperLit: '#608d86', upperDark: '#36585d',
        sideUpperLit: '#426668', sideUpperDark: '#274247',
        dadoLit: '#2b474b', dadoDark: '#1c3135',
        sideDado: '#192b2f',
        rail: '#c88d42', railHi: '#f3cb74',
        skirting: '#142428',
        capLit: '#4b6c6e', capDark: '#293e41',
        trim: '#e7b15a',
      }
    : run.mapId === 'hotel'
      ? {
          upperLit: '#d5a189', upperDark: '#aa6c59',
          sideUpperLit: '#a8705e', sideUpperDark: '#7c4c40',
          dadoLit: '#7a3c2d', dadoDark: '#51251e',
          sideDado: '#451f19',
          rail: '#b57143', railHi: '#f1c984',
          skirting: '#3b1c17',
          capLit: '#753f30', capDark: '#4d271f',
          trim: '#e2aa68',
        }
      : {
          upperLit: '#e7c18f', upperDark: '#c38c64',
          sideUpperLit: '#bc8861', sideUpperDark: '#926346',
          dadoLit: '#874630', dadoDark: '#5c2d20',
          sideDado: '#4d251b',
          rail: '#ba7746', railHi: '#f5d494',
          skirting: '#422019',
          capLit: '#7b4530', capDark: '#532c1f',
          trim: '#e6b272',
        }
  const liftAt = (p: Vec, scale: number, z: number): Vec => [p[0], p[1] - rise * z * scale]
  const lift = (p: Vec, scale: number): Vec => liftAt(p, scale, 1)
  const ua = lift(a, scaleBack)
  const ue = lift(e, scaleBack)
  const ud = lift(d, scaleFront)
  const uf = lift(f, scaleFront)
  const minX = Math.min(a[0], d[0], ua[0], ud[0])
  const maxX = Math.max(e[0], f[0], ue[0], uf[0])
  const minY = Math.min(ua[1], ue[1], ud[1], uf[1])
  const maxY = Math.max(a[1], e[1], d[1], f[1])
  let opacity = 1
  if (!vertical && b > run.pos[1] && maxY > view.footY && minY < view.footY + 6 && minX < view.footX + 54 && maxX > view.footX - 54) {
    opacity = 0.38
  }
  const drawWall = (target: Ctx) => {
    const shadowAlpha = (255 - info.minAlpha) / 255
    if (shadowAlpha > 0.04) {
      target.save()
      target.globalAlpha *= shadowAlpha
      shape(target, [a, e, [f[0] + 14 * scaleFront, f[1] + 13 * scaleFront], [d[0] - 5 * scaleFront, d[1] + 13 * scaleFront]], '#23131078')
      target.restore()
    }

    // Outer silhouette base fill.
    shape(target, [ua, ue, e, f, d, a], wallStyle.sideDado, ink, 2.6)

    // Visible vertical cheek facing camera center, painted with full architectural wall layers.
    const drawSideFace = (backPt: Vec, frontPt: Vec) => {
      const topB = liftAt(backPt, scaleBack, 1)
      const topF = liftAt(frontPt, scaleFront, 1)
      const railTopB = liftAt(backPt, scaleBack, 0.31)
      const railTopF = liftAt(frontPt, scaleFront, 0.31)
      const railBotB = liftAt(backPt, scaleBack, 0.27)
      const railBotF = liftAt(frontPt, scaleFront, 0.27)
      const skirtB = liftAt(backPt, scaleBack, 0.07)
      const skirtF = liftAt(frontPt, scaleFront, 0.07)
      shape(target, [topB, topF, railTopF, railTopB], gradient(target, topF[1], railTopF[1], wallStyle.sideUpperLit, wallStyle.sideUpperDark), ink, 1.8)
      shape(target, [railBotB, railBotF, skirtF, skirtB], wallStyle.sideDado, ink, 1.6)
      shape(target, [railTopB, railTopF, railBotF, railBotB], wallStyle.rail, ink, 1.4)
      shape(target, [skirtB, skirtF, frontPt, backPt], wallStyle.skirting, ink, 1.5)
      // Subtle architectural bay seams on long vertical wall faces (every 5 tiles).
      for (let y = Math.ceil(back / 5) * 5; y < front; y += 5) {
        const sy = view.scaleAt(y)
        const baseP = view.project(backPt === e ? r + 0.5 : l - 0.5, y)
        stroke(target, 'rgba(30,18,16,0.28)', 1.2 * sy, liftAt(baseP, sy, 0.96), liftAt(baseP, sy, 0.32))
      }
    }
    if (e[0] < view.width / 2) drawSideFace(e, f)
    else if (a[0] > view.width / 2) drawSideFace(a, d)

    // Front south-facing interior elevation (full wallpaper + chair rail + wainscot + baseboard).
    const frontW = f[0] - d[0]
    if (frontW > 2) {
      const crownY = ud[1] + rise * 0.06 * scaleFront
      const railTopY = d[1] - rise * 0.31 * scaleFront
      const railBotY = d[1] - rise * 0.27 * scaleFront
      const skirtY = d[1] - rise * 0.07 * scaleFront
      shape(
        target,
        [ud, uf, [f[0], railTopY], [d[0], railTopY]],
        gradient(target, ud[1], railTopY, wallStyle.upperDark, wallStyle.upperLit, wallStyle.upperDark),
        ink,
        2.1,
      )
      // Delicate crown moulding right beneath the cutaway wall cap.
      box(target, d[0], ud[1], frontW, Math.max(3, crownY - ud[1]), 0, wallStyle.rail, ink, 1.4)
      // Lower wainscot panel zone.
      box(
        target,
        d[0],
        railBotY,
        frontW,
        Math.max(4, skirtY - railBotY),
        0,
        gradient(target, railBotY, skirtY, wallStyle.dadoLit, wallStyle.dadoDark),
        ink,
        1.8,
      )
      // Chair rail & skirting board.
      box(target, d[0], railTopY, frontW, Math.max(3, railBotY - railTopY), 0, wallStyle.rail, ink, 1.5)
      stroke(target, wallStyle.railHi, Math.max(1, 1.4 * scaleFront), [d[0] + 1, railTopY + 1.5 * scaleFront], [f[0] - 1, railTopY + 1.5 * scaleFront])
      box(target, d[0], skirtY, frontW, Math.max(3, d[1] - skirtY), 0, wallStyle.skirting, ink, 1.6)
      // Architectural wallpaper pilasters & framed wainscot panels (spaced cleanly, never fence-like).
      if (!vertical) {
        const bayStep = 4
        const xStart = Math.max(l, Math.ceil(view.left / bayStep) * bayStep)
        const xEnd = Math.min(r, view.right)
        for (let x = xStart; x <= xEnd; x += bayStep) {
          const [px] = view.project(x, front)
          if (px <= d[0] + 6 || px >= f[0] - 6) continue
          stroke(target, station ? 'rgba(20,38,40,0.34)' : 'rgba(92,46,36,0.22)', 1.2 * scaleFront, [px, crownY + 2], [px, railTopY - 2])
          if (station) {
            for (const rz of [0.82, 0.62, 0.42]) {
              oval(target, px + 5 * scaleFront, d[1] - rise * rz * scaleFront, 1.7 * scaleFront, 1.7 * scaleFront, '#9ba589', ink, 0.8)
            }
          }
          // Inset wainscot frame between bays.
          const nextX = Math.min(r + 0.5, x + bayStep)
          const [nx] = view.project(nextX, front)
          const panelW = Math.min(nx, f[0]) - px - 12 * scaleFront
          const panelH = skirtY - railBotY - 10 * scaleFront
          if (panelW > 18 && panelH > 10) {
            box(target, px + 6 * scaleFront, railBotY + 5 * scaleFront, panelW, panelH, 2, '', station ? '#3f6466' : '#a96745', 1.3)
          }
        }
      }
    }

    // Clean solid architectural cutaway top cap (no skew fence lines across the cap).
    shape(target, [ua, ue, uf, ud], gradient(target, ua[1], ud[1], wallStyle.capDark, wallStyle.capLit), ink, 2.4)
    stroke(target, wallStyle.trim, 2.0, ud, uf)
    stroke(target, '#ffda9166', 1.5, ua, ue)
    if (vertical) stroke(target, wallStyle.trim, 2.2, ua, ud)
    stroke(target, '#21110f99', 2, d, f)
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

function furniture(c: Ctx, site: Site, open: boolean, map: Level, frame: Sprite, box3d?: Box3D) {
  if (!site.solid) {
    drawCornerScatter(c, frame.w, frame.h, open)
    return
  }
  if (site.id === 'LG3') {
    receptionPrint(c, 0, frame.h, frame.w, frame.h, open)
    return
  }
  if (site.id === 'LG2' || site.id === 'LG4') {
    receptionSide(c, frame.w / 2, frame.h, frame.w / 180, site.id === 'LG4', open)
    return
  }
  if (!box3d) return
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
    const scale = view.scaleAt(site.at[1])
    const w = 66 * scale
    const h = 32 * scale
    return { frame: { x: x - w / 2, y: y - h, w, h } }
  }
  if (site.id === 'LG3') {
    const front = site.solid[3] + 0.32
    const [x, y] = view.project(site.at[0], front)
    const w = 472 * worldScale * view.scaleAt(front)
    const h = w * 182 / 458
    return { frame: { x: x - w / 2, y: y - h, w, h } }
  }
  if (site.id === 'LG2' || site.id === 'LG4') {
    const [l, , r, b] = site.solid
    const front = b + 0.32
    const [x, y] = view.project((l + r) / 2, front)
    const scale = view.scaleAt(front) * 1.18
    return { frame: { x: x - 90 * scale, y: y - 250 * scale, w: 180 * scale, h: 250 * scale } }
  }
  const { rise, headroom } = siteMetrics(site, map)
  const box3d = projectBox(view, site.solid, rise, headroom)
  return { frame: { x: box3d.x, y: box3d.y, w: box3d.w, h: box3d.h }, box3d }
}

// Only the lower part of the side prints is interactive. The plants reach
// over the desk, but tapping the register should still select its drawers.
function siteHit(site: Site, frame: Sprite, box3d?: Box3D): SiteHit {
  const { x, y, w, h } = frame
  if (site.id === 'LG2' || site.id === 'LG4') {
    return { id: site.id, x: x + (site.id === 'LG2' ? w * 0.32 : 0), y: y + h / 2, w: w * 0.68, h: h / 2 }
  }
  if (box3d) {
    const top = Math.min(box3d.tbl[1], box3d.tfl[1])
    const bottom = Math.max(box3d.fl[1], box3d.fr[1])
    const left = Math.min(box3d.bl[0], box3d.fl[0])
    const right = Math.max(box3d.br[0], box3d.fr[0])
    return { id: site.id, x: x + left, y: y + top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) }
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
  box3d: Box3D | undefined,
  paint: (target: Ctx) => void,
) {
  const info = rectFog(fog, rect, extra)
  if (!info.explored) return
  const { x, y, w, h } = frame
  if (x + w < -60 || x > view.width + 60 || y + h < -60 || y > view.height + 60) return
  // Fade tall foreground pieces as the last visible floor tile leaves the
  // screen. A table beyond the bottom edge must not mask the playable aisle.
  const fade = clamp((view.height - view.screenY(back - 0.5)) / 64, 0, 1)
  if (!fade) return
  let alpha = fade
  const occBottom = box3d ? y + Math.max(box3d.fl[1], box3d.fr[1]) : y + h
  const occTop = box3d ? y + Math.min(box3d.tbl[1], box3d.tfl[1]) : y
  const occLeft = box3d ? x + Math.min(box3d.bl[0], box3d.fl[0]) : x
  const occRight = box3d ? x + Math.max(box3d.br[0], box3d.fr[0]) : x + w
  if (occBottom > view.footY && occTop < view.footY - 8 && occLeft < view.footX + 34 && occRight > view.footX - 36) {
    alpha *= 0.46
  }
  const scale = view.scaleAt(back)
  const shadowAlpha = alpha * ((255 - info.minAlpha) / 255)
  if (shadowAlpha > 0.04) {
    local(c, x, y)
    c.globalAlpha = shadowAlpha
    if (box3d) drawBoxShadow(c, box3d)
    else shadow(c, w / 2, h, w * 1.04, 13 * scale)
    c.restore()
  }
  if (info.fullyLit) {
    local(c, x, y)
    c.globalAlpha = alpha
    paint(c)
    c.restore()
    return
  }
  const axis = rect.length >= 4 && rect[3] - rect[1] > rect[2] - rect[0] ? 'vertical' : 'horizontal'
  paintWithFog(c, frame, fog, rect, axis, alpha, target => {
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
    const { rise, headroom } = coverMetrics(style)
    const box3d = projectBox(view, rect, rise, headroom)
    const frame = { x: box3d.x, y: box3d.y, w: box3d.w, h: box3d.h }
    layers.push({ depth: rect[3], paint: () => {
      paintSprite(c, view, frame, rect[1], fog, rect, undefined, box3d, target => drawProp(target, style, box3d))
    } })
  }
  for (const site of map.sites) {
    if (!view.contains(site.solid ?? site.at) && !view.contains(site.at)) continue
    const footprint = site.solid ?? site.at
    if (!rectFog(fog, footprint, site.at).explored) continue
    const { frame, box3d } = siteLayout(site, view, map)
    const state = run.containers[site.id]
    layers.push({ depth: site.solid?.[3] ?? site.at[1], paint: () => {
      paintSprite(c, view, frame, site.solid?.[1] ?? site.at[1], fog, footprint, site.at, box3d, target => {
        furniture(target, site, state?.opened, map, frame, box3d)
      })
      if (state && known(run, site.at) && canSee(run, site.at)) hits.push(siteHit(site, frame, box3d))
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
  if (biting) {
    const tilt = run.facing[0] ? Math.sign(run.facing[0]) * 0.17 : 0
    c.rotate(tilt + Math.sin(t * 28) * 0.05)
  }
  drawMouse(c, t, run.gait, biting || action?.type === 'search', run.facing)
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
      const { frame, box3d } = siteLayout(site, view, map)
      const hit = siteHit(site, frame, box3d)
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
    const ix = x + 19 * scale
    const iy = y + 8 * scale
    oval(c, ix, iy + 10 * scale, 15 * scale, 5.5 * scale, 'rgba(31,23,21,0.34)')
    oval(c, ix, iy + 9 * scale, 12 * scale, 4.2 * scale, 'rgba(245,235,216,0.28)', 'rgba(229,181,75,0.65)', 1.2 * scale)
    itemIcon(c, ground.item.kind, ix, iy, 0.82 * scale)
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
  c.save()
  c.beginPath()
  c.rect(0, floorTop, view.width, view.height - floorTop)
  c.clip()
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
