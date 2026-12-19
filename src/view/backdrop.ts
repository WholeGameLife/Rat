import type { Level } from '../core/level'
import type { Point, Vec } from '../core/config'
import { roomAt } from '../core/grid'
import { offscreenCanvas } from '../platform/host'
import { cellFogAlpha, fogColor, type FogState } from './fog'
import { isFrontFacing, withFaceTransform } from './box3d'
import { box, glow, gold, gradient, hatch, ink, inkBox, local, oval, shape, stroke, type Ctx } from './paint'
import { tile, worldScale, type RoomView } from './perspective'

// Each bay is centred on a window. Its lower edge follows the floor. Moving
// north reveals the top of the same wall, keeping the mouldings in proportion.
const wallHeight = 352
const themes = {
  lobby: { width: 768, paper: '#d5a189', shade: '#a76554', fabric: '#8b3229', fold: '#521f21' },
  guest: { width: 576, paper: '#e1b58b', shade: '#ad705b', fabric: '#75343b', fold: '#401d26' },
  home: { width: 576, paper: '#efca97', shade: '#bf8863', fabric: '#b95437', fold: '#773128' },
  galley: { width: 480, paper: '#cfcea5', shade: '#8a9d83', fabric: '#447973', fold: '#264a4c' },
  station: { width: 480, paper: '#66958d', shade: '#34585d', fabric: '', fold: '' },
  works: { width: 576, paper: '#5c7b7a', shade: '#284752', fabric: '', fold: '' },
}
type Theme = typeof themes.lobby

function themeFor(level: Level, room: Level['rooms'][string]) {
  const rooms = level.rooms
  if (level.id === 'metro') {
    return room === rooms.P || room === rooms.O || room === rooms.S ? themes.works : themes.station
  }
  if (level.id === 'home01') return room === rooms.K ? themes.galley : themes.home
  if (room === rooms.Kitchen || room === rooms.Laundry || room === rooms.Prep) return themes.galley
  if (room === rooms.Guest || room === rooms.Suite || room === rooms.Gallery) return themes.guest
  return themes.lobby
}

function wallpaper(c: Ctx, theme: Theme) {
  const { width, paper, shade } = theme
  c.fillStyle = gradient(c, -wallHeight, -20, shade, paper, paper, shade)
  c.fillRect(0, -wallHeight, width, wallHeight)
  // The motif and the wainscot both wrap on the 96-unit panel grid.
  for (let x = 0; x <= width; x += 48) {
    for (let y = -313; y < -28; y += 50) {
      stroke(c, '#70333045', 1.1, [x, y - 25], [x + 24, y], [x, y + 25])
      stroke(c, '#70333045', 1.1, [x, y - 25], [x - 24, y], [x, y + 25])
      shape(c, [[x, y - 12], [x + 4, y - 5], [x, y + 3], [x - 4, y - 5]], '#783d3840')
      for (const side of [-1, 1]) {
        const p = x + side * 9
        shape(c, [[x, y + 6], [p, y - 12, p + side * 5, y + 4, p, y + 2], [p, y, x + side * 4, y + 2, x, y + 6]], '#71383543')
      }
      oval(c, x, y + 9, 1.6, 2, '#783d384f')
    }
  }
  box(c, 0, -42, width, 42, 0, '#552d25')
  for (let x = 0; x < width; x += 96) {
    inkBox(c, x + 4, -37, 88, 26, 2, '#904732', '#331c19', 2)
    stroke(c, '#cd8355', 1.2, [x + 8, -16], [x + 87, -16], [x + 87, -33])
    stroke(c, '#632e25', 1.8, [x + 10, -20], [x + 10, -33], [x + 84, -33])
    stroke(c, '#44252082', 1, [x + 15, -23], [x + 41, -30, x + 53, -20, x + 76, -25])
  }
  for (const y of [-43, -9]) {
    box(c, -1, y, width + 2, 8, 0, '#854632', ink, 2)
    stroke(c, '#d89259', 1.6, [0, y + 2], [width, y + 2])
  }
  hatch(c, 0, -7, width, 6, 5, '#34191b7d')
}

function tallWindow(c: Ctx, theme: Theme) {
  const home = theme === themes.home || theme === themes.galley
  const trim = '#432320'
  inkBox(c, -80, -291, 160, 268, 8, '#83442e', ink, 3)
  inkBox(c, -72, -283, 144, 250, 4, gradient(c, -283, -33, '#3c5056', '#749596', '#516e70'), trim, 3)
  for (const x of [-65, -23, 31]) {
    shape(c, [[x, -40], [x + 29, -122], [x + 39, -122], [x + 10, -40]], '#b9d8cb38')
  }
  stroke(c, trim, 5, [0, -281], [0, -33])
  for (const y of [-222, -149, -73]) stroke(c, trim, 4, [-72, y], [72, y])
  if (!home) {
    for (const s of [-1, 1]) {
      stroke(c, trim, 3, [s * 43, -148], [0, -104], [s * 32, -73])
      stroke(c, trim, 3, [s * 43, -222], [0, -181], [s * 32, -149])
    }
  }
  inkBox(c, -91, -31, 182, 10, 2, '#ac6144', ink, 2.2)
  stroke(c, '#d88b55', 1.5, [-86, -29], [86, -29])
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    // Gathered velvet. The outer fold falls over the sill and brass tie.
    shape(c, [[10, -285], [87, -285], [86, -26], [50, -25], [53, -59, 62, -80], [30, -131, 21, -217, 10, -285]], theme.fabric, ink, 2.6)
    shape(c, [[24, -283], [52, -282], [47, -193, 58, -131, 68, -80], [39, -154, 30, -225, 24, -283]], theme.fold)
    stroke(c, '#ffd39466', 2, [56, -278], [54, -198, 61, -133, 71, -87])
    stroke(c, theme.fold, 4, [78, -278], [68, -191, 75, -124, 76, -83])
    stroke(c, theme.fold, 5, [73, -78], [64, -56, 66, -30])
    stroke(c, '#f5af744e', 2, [70, -75], [62, -59, 60, -31])
    shape(c, [[61, -84], [86, -88], [86, -81], [62, -77]], gold, ink, 1.7)
    stroke(c, gold, 1.8, [64, -79], [61, -67, 56, -64])
    oval(c, 56, -63, 2.5, 3.6, gold, ink, 1)
    c.restore()
  }
  stroke(c, ink, 7, [-94, -287], [94, -287])
  stroke(c, gold, 3, [-94, -288], [94, -288])
  for (const x of [-94, 94]) oval(c, x, -287, 6, 6, gold, ink, 2)
}

function stationWall(c: Ctx, theme: Theme) {
  const { width, paper, shade } = theme
  c.fillStyle = gradient(c, -wallHeight, 0, shade, paper, shade)
  c.fillRect(0, -wallHeight, width, wallHeight)
  for (let x = 0; x < width; x += 96) {
    stroke(c, '#23383a', 2, [x + 4, -wallHeight], [x + 4, -19])
    stroke(c, '#c7d3b647', 1.5, [x + 6, -wallHeight], [x + 6, -19])
    for (let y = -333; y < -24; y += 39) oval(c, x + 11, y, 2.1, 2.3, '#9ba589', '#16292a', 1.2)
  }
  box(c, 0, -53, width, 9, 0, '#bd8441')
  box(c, 0, -19, width, 19, 0, '#1b3539')
  stroke(c, '#8caaa2', 2, [0, -17], [width, -17])
  local(c, width / 2, 0)
  inkBox(c, -128, -239, 256, 204, 27, '#577878', ink, 3)
  box(c, -117, -229, 234, 184, 21, gradient(c, -225, -45, '#366071', '#122f3d'), ink, 4)
  for (const x of [-99, -64, -12, 40, 82]) {
    stroke(c, '#0f2329', 5, [x, -217], [x, -48])
    box(c, x - 9, -91, 18, 4, 2, '#f5bb60')
    glow(c, x, -89, 19, '#ffc75e70')
    shape(c, [[x - 12, -57], [x + 16, -154], [x + 25, -154], [x - 3, -57]], '#b2cbc523')
  }
  stroke(c, ink, 6, [0, -228], [0, -45])
  stroke(c, '#122727', 8, [-114, -114], [114, -114])
  for (const side of [-1, 1]) {
    for (const y of [-207, -139, -68]) oval(c, side * 123, y, 2.4, 2.4, '#c0b477', ink, 1.2)
  }
  c.restore()
}

function wallLamp(c: Ctx, station: boolean) {
  glow(c, 0, -6, 81, '#ffbb5575')
  glow(c, 0, -6, 43, '#ffdf839c')
  if (station) {
    inkBox(c, -14, -25, 28, 52, 9, '#294847', ink, 2.5)
    box(c, -10, -21, 20, 42, 8, gradient(c, -20, 20, '#f7a744', '#fff5a8', '#e49c3b'), ink, 1.6)
    for (const y of [-12, 0, 12]) stroke(c, ink, 2, [-10, y], [10, y])
    stroke(c, ink, 1.5, [0, -21], [0, 21])
    return
  }
  oval(c, 0, 12, 8, 15, '#8f542a', ink, 2)
  oval(c, 0, 12, 4, 10, gold, ink, 1)
  stroke(c, ink, 6, [0, 13], [-13, 12, -13, 26, 0, 25], [11, 24, 10, 11, 0, 0])
  stroke(c, gold, 2.6, [0, 13], [-13, 12, -13, 26, 0, 25], [11, 24, 10, 11, 0, 0])
  oval(c, 0, -26, 4, 6, gold, ink, 1.8)
  shape(c, [[-11, -24], [11, -24], [19, 0], [0, 6, -19, 0]], gradient(c, -24, 3, '#de893a', '#ffce65', '#fff2a7'), ink, 2)
  for (const x of [-8, -3, 3, 8]) stroke(c, '#815025', 1, [x, -23], [x * 1.6, 0])
  stroke(c, '#fff5bc', 1.5, [-15, -2], [0, 2, 15, -2])
}

function paintBay(c: Ctx, theme: Theme) {
  const station = !theme.fabric
  c.save()
  c.translate(0, wallHeight)
  if (station) stationWall(c, theme)
  else {
    wallpaper(c, theme)
    local(c, theme.width / 2, 0)
    tallWindow(c, theme)
    c.restore()
  }
  const offset = station ? 175 : 147
  for (const side of [-1, 1]) {
    local(c, theme.width / 2 + offset * side, -82)
    wallLamp(c, station)
    c.restore()
  }
  c.restore()
}

// Adjacent rooms can share the screen. Reuse both prints across the seam.
const bays = new Map<Theme, HTMLCanvasElement | undefined>()
let cachedLevel: Level | undefined
function bay(theme: Theme) {
  if (bays.has(theme)) return bays.get(theme)
  bays.set(theme, undefined)
  try {
    const canvas = offscreenCanvas(theme.width * 2, wallHeight * 2)
    const c = canvas.getContext('2d')
    if (!c) return
    c.scale(2, 2)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    paintBay(c, theme)
    bays.set(theme, canvas)
    return canvas
  } catch {
    return undefined
  }
}

export function drawBackdrop(context: Ctx, map: Level, view: RoomView, fog: FogState) {
  if (cachedLevel !== map) {
    cachedLevel = map
    bays.clear()
  }
  const [, , east, south] = map.bounds
  const elevation = wallHeight * worldScale
  const drawEdge = (start: Point, across: number, down: number, count: number) => {
    const inwardX = -down
    const inwardY = across
    const project = (offset: number, height: number) => view.project3D(
      start[0] + offset * across + inwardX * 0.5,
      start[1] + offset * down + inwardY * 0.5,
      height,
    )
    for (let index = 0; index <= count; index++) {
      const col = start[0] + index * across
      const row = start[1] + index * down
      if (!view.contains([col, row])) continue
      const opacity = cellFogAlpha(fog, col, row) / 255
      if (opacity === 1) continue
      const left = Math.max(0.5, index - 0.5)
      const right = Math.min(count - 0.5, index + 0.5)
      if (left >= right) continue
      const quad: Vec[] = [project(left, elevation), project(right, elevation), project(right, 0), project(left, 0)]
      if (!isFrontFacing(quad) || quad.every(point => point[1] < 0)) continue
      const room = roomAt([col + inwardX, row + inwardY], map)
      const theme = room ? themeFor(map, room) : map.id === 'metro' ? themes.station : themes.home
      const print = bay(theme)
      const panelWidth = tile / worldScale
      const anchor = map.id === 'hotel' ? 76 : 0
      const offset = ((left - anchor) * panelWidth % theme.width + theme.width) % theme.width
      shape(context, quad, theme.shade, theme.shade, 1)
      withFaceTransform(context, quad, panelWidth, wallHeight, target => {
        for (let position = -offset; position < panelWidth; position += theme.width) {
          if (print) target.drawImage(print, position, 0, theme.width, wallHeight)
          else {
            local(target, position, 0)
            paintBay(target, theme)
            target.restore()
          }
        }
      })
      if (opacity > 0) {
        context.save()
        context.globalAlpha *= opacity
        shape(context, quad, fogColor, fogColor, 0.6)
        context.restore()
      }
    }
  }
  drawEdge([0, 0], 1, 0, east)
  drawEdge([east, 0], 0, 1, south)
  drawEdge([east, south], -1, 0, east)
  drawEdge([0, south], 0, -1, south)
}
