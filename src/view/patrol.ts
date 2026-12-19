import type { MapId } from '../core/level'
import type { Owner, Run } from '../core/model'
import { alertness } from '../core/owner'
import { box, gold, gradient, hatch, ink, local, oval, paper, shape, stroke, text, type Ctx } from './paint'
import { clamp, type RoomView } from './perspective'

const outfits = {
  home01: { cloth: '#976055', shadow: '#573331', seam: '#e3b581', leather: '#446662', highlight: '#88a195' },
  hotel: { cloth: '#50434a', shadow: '#2f2328', seam: '#b4997f', leather: '#683a2b', highlight: '#b97048' },
  metro: { cloth: '#446064', shadow: '#213438', seam: '#bea16a', leather: '#473932', highlight: '#95613e' },
}

function trouser(c: Ctx, id: MapId, swing: number) {
  const { cloth, shadow, seam } = outfits[id]
  const hem = id === 'metro' ? -47 : -34
  local(c, 0, hem)
  // Each leg pivots at the knee. A soft ink fade blends the crop into the room.
  const top = -110 - hem
  const fabric = gradient(c, top, 0, cloth + '00', cloth, cloth, shadow)
  const edge = gradient(c, top, 0, ink + '00', ink, ink, ink)
  c.transform(1, 0, swing / -top, 1, 0, 0)
  c.beginPath()
  c.moveTo(-20, top)
  c.quadraticCurveTo(-16, -36, -21, -17)
  c.lineTo(-18, -10)
  c.lineTo(-22, -4)
  c.quadraticCurveTo(-17, 3, 18, 0)
  c.lineTo(21, -7)
  c.lineTo(17, -15)
  c.quadraticCurveTo(20, -20, 21, top)
  c.fillStyle = fabric
  c.fill()
  c.strokeStyle = edge
  c.lineWidth = 2.6
  c.stroke()
  stroke(c, shadow, 1.8, [-17, -14], [-5, -14, 10, -6])
  stroke(c, '#ffebc34c', 1.3, [15, -41], [11, -20], [15, -14])
  if (id === 'home01') {
    for (const x of [-12, 0, 11]) {
      stroke(c, '#e1a881', 2, [x, -53], [x - 2, -31, x, -16])
      stroke(c, shadow, 1, [x + 3, -53], [x + 1, -30, x + 3, -16])
    }
  } else if (id === 'hotel') {
    stroke(c, '#cbb6a754', 1.5, [2, -52], [1, -24], [5, -12])
    stroke(c, shadow, 2.4, [-13, -49], [-10, -24], [-16, -17])
  } else {
    box(c, -19, -33, 36, 7, 1, '#c49840', shadow, 1.5)
    stroke(c, '#f4d275', 1.3, [-17, -31], [17, -31])
  }
  box(c, -21, -7, 42, 11, 3, cloth, ink, 2.2)
  hatch(c, -19, -4, 12, 7, 3, '#180f136d')
  stroke(c, seam, 1.1, [-18, -5], [17, -5])
  c.restore()
}

function slipper(c: Ctx, back: boolean) {
  const { leather, highlight } = outfits.home01
  oval(c, 8, -6, 33, 8, '#744733', ink, 2.4)
  oval(c, 8, -10, 32, 8, '#d9a872', ink, 1.9)
  shape(c, [[-17, -39], [13, -39], [13, -25], [25, -16, 23, -11], [-7, -5, -18, -11], [-14, -22]], '#ebd4ac', ink, 2)
  stroke(c, '#a36a49', 2.3, [-14, -22], [0, -19, 15, -22])
  shape(c, [[-8, -9], [-6, -30, 8, -32, 17, -29], [32, -27, 43, -20, 39, -11], [23, -5, 9, -6, -8, -9]], gradient(c, -30, -7, highlight, leather), ink, 2.4)
  stroke(c, '#eed8ad', 4.4, [-7, -10], [-3, -27, 8, -31, 16, -28])
  for (const x of [12, 20, 28]) stroke(c, '#b4bd91', 2.3, [x, -23], [x - 3, -18, x - 2, -12])
  if (back) oval(c, -5, -14, 16, 7, '#dbc29e', ink, 1.8)
}

function leatherShoe(c: Ctx, id: 'hotel' | 'metro', back: boolean) {
  const { leather, highlight } = outfits[id]
  const boot = id === 'metro'
  const collar = boot ? -46 : -32
  const trim = boot ? '#e9b63d' : '#a77046'
  // Welt and stacked heel.
  box(c, -22, -11, 27, 11, 2, '#342422', ink, 2.3)
  shape(c, [[-22, -15], [41, -15], [43, -5, 36, -2], [15, 0, 5, -4], [-22, -6]], '#332320', ink, 2.3)
  if (boot) {
    for (let x = 7; x < 39; x += 7) box(c, x, -6, 4, 6, 1, ink)
  }
  const upper = gradient(c, collar, -9, leather, highlight, leather, '#34201c')
  shape(c, [[-19, collar], [15, collar], [14, -26, 21, -23, 26, -22], [37, -21, 43, -17, 40, -10], [25, -6, 13, -6, 1, -10], [-21, -10], [-23, -21, -18, -24, -19, collar]], upper, ink, 2.6)
  stroke(c, trim, boot ? 3.7 : 1.9, [-21, -10], [1, -10], [16, -6, 27, -6, 40, -10])
  stroke(c, '#f0b780', 1.8, [24, -19], [34, -18, 36, -15])
  stroke(c, ink, 1.3, [24, -21], [18, -16, 20, -9])
  for (let i = 0; i < 6; i++) stroke(c, '#170f10aa', 1.1, [-18 + 3 * i, -16], [-15 + 3 * i, -12])
  if (back) {
    box(c, -20, collar + 4, 31, -collar - 15, 4, leather, ink, 1.6)
    stroke(c, trim, 1.6, [-5, collar + 5], [-5, -13])
    return
  }
  if (boot) box(c, -21, collar - 2, 39, 8, 3, trim, ink, 2)
  const rows = boot ? 4 : 3
  for (let i = 0; i < rows; i++) {
    const x = 14 - i * 2.8
    const y = -18 - i * 5.5
    for (const side of [-1, 1]) oval(c, x + side * 6, y, 1.9, 1.9, trim, ink, 1)
    stroke(c, ink, 3, [x - 6, y], [x + 6, y - 2])
    stroke(c, boot ? gold : '#eac196', 1.4, [x - 6, y], [x + 6, y - 2])
  }
}

export function drawPatrol(c: Ctx, run: Run, o: Owner, t: number, view: RoomView) {
  const [x, y] = view.project(...o.pos)
  const [dx, dy] = view.rotateVector(...o.facing)
  const chase = o.mode === 'chase'
  const moving = o.moving && !o.wait
  const phase = t * (chase ? 11 : 7) * (1 + alertness(run).speedPercent / 100)
  const stride = moving ? Math.sin(phase) * (chase ? 18 : 13) : 0
  const lift = moving ? Math.cos(phase) * (chase ? 15 : 10) : 0
  const scale = clamp(view.scaleAtPoint(...o.pos), 0.72, 1.24) * 1.28
  local(c, x, y, scale)
  oval(c, 0, 2, 58, 12, '#341e1d49')
  // Draw the nearer leg last as the patrol turns or walks toward the player.
  const depth = dx * 6 + dy * stride * 0.48
  for (const side of depth < 0 ? [1, -1] : [-1, 1]) {
    const swing = dx * side * stride
    const footX = side * (25 - 6 * Math.abs(dx)) + swing - 8 * dx
    const footY = side * depth
    const up = Math.max(0, lift * side)
    const direction = Math.abs(dx) > 0.35 ? Math.sign(dx) : side
    oval(c, footX + direction * 7, footY, 32 - up * 0.45, 7, '#24171866')
    local(c, footX, footY - up)
    c.scale(direction, 1)
    trouser(c, run.mapId, swing * direction)
    c.scale(0.74 + 0.26 * Math.abs(dx), 1)
    c.rotate(-up * 0.01)
    if (run.mapId === 'home01') slipper(c, dy < -0.5)
    else leatherShoe(c, run.mapId, dy < -0.5)
    c.restore()
  }
  c.restore()
  if (o.mode !== 'patrol') {
    const cy = Math.max(80, y - scale * 124) + Math.sin(t * 6) * 2
    const tint = chase ? '#b93827' : gold
    oval(c, x, cy, 15, 18, tint, ink, 2.5)
    text(c, chase ? '!' : '?', x, cy + 1, 27, chase ? paper : ink)
  }
}
