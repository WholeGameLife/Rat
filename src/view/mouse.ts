import type { Point } from '../core/config'
import type { Gait } from '../core/model'
import { box, hatch, ink, inkBox, local, oval, palette, shape, stroke, type Ctx } from './paint'

const cream = '#f0dfc6'
const coat = '#92847a'
const coatShade = '#71635b'
const rose = '#d69280'

export type MousePose = 'side' | 'front' | 'back'

export function mousePose(facing: Point): { pose: MousePose; flip: 1 | -1 } {
  const [dx, dy] = facing
  if (Math.abs(dy) > Math.abs(dx)) return { pose: dy < 0 ? 'back' : 'front', flip: 1 }
  return { pose: 'side', flip: dx < 0 ? -1 : 1 }
}

function sideHead(c: Ctx, blink: boolean) {
  // Far ear and the brow are tucked behind a single continuous snout.
  oval(c, 13, -87, 11, 10, '#715f55', ink, 2)
  oval(c, 13, -86, 7.5, 7, rose, '#543c36', 1.3)
  shape(c, [[-26, -73], [-23, -88, -8, -92, 4, -88], [18, -86, 17, -75, 29, -72],
    [31, -59, 16, -50, 1, -49], [-16, -46, -28, -54, -26, -73]], coat, ink, 2.2)
  shape(c, [[-24, -70], [-11, -80, -5, -79, -4, -69], [1, -59, 16, -62, 27, -70],
    [27, -58, 13, -50, 0, -50], [-18, -49, -23, -58, -24, -70]], '#71635b')
  shape(c, [[-15, -59], [-7, -64, 1, -60, 11, -65], [18, -69, 19, -72, 29, -71],
    [30, -62, 23, -58, 17, -55], [5, -48, -10, -50, -15, -59]], cream, '#38251e', 1.1)
  oval(c, -21, -81, 15.8, 16.2, '#ac9d8f', ink, 2.3)
  oval(c, -21, -81, 12.5, 12.8, '#9c574f', '#48352b', 1.3)
  oval(c, -21, -83, 11.5, 10.2, '#df998a')
  stroke(c, '#fad3a9', 1.8, [-30, -84], [-28, -92, -20, -93, -16, -90])
  stroke(c, '#6a413a', 1.3, [-12, -73], [-21, -69, -23, -79, -17, -78])
  shape(c, [[-11, -77], [-13, -70], [-17, -72], [-16, -68], [-21, -67], [-15, -60], [-4, -67]], coat)
  stroke(c, ink, 1.25, [-12, -75], [-17, -73], [-15, -69], [-21, -68], [-18, -64])
  for (let i = 0; i < 9; i++) {
    const x = -13 + i * 2
    stroke(c, i % 2 ? '#50433a' : '#cec0ac', 0.8, [x, -78 - i % 3], [x + 3, -82 - i % 3])
  }
  stroke(c, '#ede0bd', 1.2, [-6, -85], [6, -90, 14, -82, 16, -79])
  stroke(c, ink, 1.8, [-1, -77], [5, -84, 10, -79])
  if (blink) stroke(c, ink, 2, [0, -69], [5, -74, 11, -69])
  else {
    oval(c, 5, -69, 5.9, 7.9, '#e3d7bb', '#51403a', 1.3, 0.08)
    oval(c, 6, -69, 4.4, 6.9, '#171518', ink, 1)
    oval(c, 7.7, -72, 1.5, 1.9, '#fff8e6')
    oval(c, 4, -66, 0.85, 0.8, '#f8d9b5')
  }
  oval(c, 29, -70, 4.4, 3.3, '#1b1317', ink, 1.3, -0.38)
  oval(c, 28, -71.3, 1.4, 0.7, '#eed5b2')
  oval(c, -5, -60.7, 5, 2.8, '#cf8378')
  stroke(c, ink, 1.1, [23, -62], [18, -56, 9, -54, 3, -56])
  for (const x of [15, 19, 22]) oval(c, x, -63 + x % 2, 0.65, 0.6, ink)
  stroke(c, ink, 1.1, [17, -64], [36, -71, 43, -69, 52, -69])
  stroke(c, ink, 1, [18, -63], [33, -65, 41, -60, 49, -58])
  stroke(c, ink, 1, [16, -61], [28, -61, 38, -53, 41, -51])
  stroke(c, ink, 1.1, [-4, -61], [-13, -65, -24, -62, -32, -59])
  stroke(c, ink, 0.95, [-5, -59], [-15, -60, -26, -56, -32, -52])
}

function sideScarf(c: Ctx, sway: number) {
  shape(c, [[-15, -52], [-30, -52, -33, -56, -52, -58 + sway], [-48, -50 + sway],
    [-54, -46 + sway], [-31, -46 + sway, -28, -42, -13, -46]], palette.scarf, ink, 2)
  stroke(c, '#802622', 1.4, [-49, -54 + sway], [-39, -49, -32, -52, -21, -48])
  shape(c, [[-18, -53], [-7, -48, 8, -47, 21, -52], [23, -47, 22, -44, 17, -43],
    [6, -39, -10, -41, -18, -46]], '#b73128', ink, 2.1)
  stroke(c, '#fc9561', 1.6, [-13, -49], [0, -43, 13, -46, 19, -48])
  oval(c, -16, -49, 5, 5.7, '#cf4934', ink, 1.4)
}

function drawSideMouse(c: Ctx, t: number, gait: Gait, busy: boolean, phase: number, stride: number, bob: number) {
  const tail = [[-16, -16], [-25, -2, -61, 6, -60, -14], [-59, -29, -40, -26, -45, -15 + bob], [-47, -12 + bob, -52, -15]]
  stroke(c, ink, 5.4, ...tail)
  stroke(c, '#ce8471', 2.3, ...tail)
  for (const side of [-1, 1]) {
    const lift = Math.max(0, Math.cos(phase) * side) * (gait === 'idle' ? 0 : 5)
    local(c, side * (9 + stride * 7), -4 - lift, 1, lift * 0.055)
    oval(c, 0, -1, 7, 5.4, coat, ink, 1.5)
    oval(c, 3, 0, 10.7, 4, rose, ink, 1.7)
    for (const dx of [4, 8]) stroke(c, '#5d3430', 1, [dx, 2], [dx + 1, -1])
    c.restore()
  }
  local(c, 0, bob, 1, gait === 'sprint' ? 0.12 : gait === 'sneak' ? 0.055 : 0)
  local(c, -30, -32, 1, 0.22)
  inkBox(c, -12, -15, 25, 32, 7, '#325454', ink, 2)
  inkBox(c, -11, -15, 24, 16, 5, '#668c80', ink, 1.7)
  hatch(c, -9, 7, 17, 7, 3, '#1d2b26a6')
  box(c, -5, -15, 5, 24, 1, '#b2733b', ink, 1.3)
  box(c, -7, -3, 9, 6, 1, palette.gold, ink, 1.3)
  c.restore()
  oval(c, -1, -26, 23.4, 22, coat, ink, 2.3, -0.12)
  oval(c, 8, -23, 13.2, 16.5, cream, '#59463f', 1.3, -0.21)
  for (let i = 0; i < 6; i++) {
    stroke(c, '#49342b', 0.8, [-21 + i * 2, -23 + i], [-16 + i * 2, -18 + i])
    stroke(c, '#49342b', 0.7, [-17 + i * 2, -17 + i], [-13 + i * 2, -14 + i])
  }
  stroke(c, ink, 6, [-16, -44], [-19, -30, -12, -28, -4, -28])
  stroke(c, '#a36b42', 3.4, [-16, -44], [-19, -30, -12, -28, -4, -28])
  const reach = busy ? Math.sin(t * 18) * 4 : stride * 2
  oval(c, 22, -34 + reach, 5, 6.5, rose, ink, 1.5, -0.4)
  oval(c, -6, -33 - reach, 10, 6, coat, ink, 1.6, 0.45)
  oval(c, 0, -31 - reach, 5.6, 5, rose, ink, 1.5)
  stroke(c, '#63312c', 1, [0, -34 - reach], [3, -32 - reach])
  stroke(c, '#63312c', 1, [-1, -32 - reach], [2, -30 - reach])
  sideHead(c, t % 4.7 > 4.54)
  sideScarf(c, Math.sin(phase) * 2)
  c.restore()
}

function frontEar(c: Ctx, side: -1 | 1) {
  local(c, side * 21, -83, 1, side * 0.24)
  oval(c, 0, 0, 14.5, 15.2, '#ac9d8f', ink, 2.2)
  oval(c, 0, 0.5, 11.2, 11.8, '#9c574f', '#48352b', 1.2)
  oval(c, 0, -1, 10, 9.2, '#df998a')
  stroke(c, '#fad3a9', 1.6, [-7 * side, -8], [-2 * side, -13, 6 * side, -11, 9 * side, -7])
  c.restore()
}

function drawFrontMouse(c: Ctx, t: number, gait: Gait, busy: boolean, phase: number, stride: number, bob: number) {
  const tailSway = Math.sin(phase * 0.5) * (gait === 'idle' ? 3 : 6)
  const tail = [
    [14, -15],
    [32, -8, 43 + tailSway * 0.4, -18, 36 + tailSway, -29],
    [31 + tailSway, -36, 22 + tailSway * 0.7, -34, 24 + tailSway * 0.6, -26],
  ]
  stroke(c, ink, 5.2, ...tail)
  stroke(c, '#ce8471', 2.2, ...tail)

  // Backpack peeking cleanly behind both shoulders.
  local(c, 0, bob, 1, gait === 'idle' ? 0 : stride * 0.035)
  inkBox(c, -28, -46, 56, 30, 8, '#325454', ink, 2)
  inkBox(c, -26, -46, 52, 13, 5, '#668c80', ink, 1.5)
  c.restore()

  // Feet stepping alternately toward the camera.
  for (const side of [-1, 1] as const) {
    const step = gait === 'idle' ? 0 : Math.sin(phase) * side
    const lift = gait === 'idle' ? 0 : Math.max(0, Math.cos(phase) * side) * (gait === 'sprint' ? 6 : 4)
    const footY = -3 + step * (gait === 'sprint' ? 5 : 3.5) - lift
    local(c, side * 12, footY, 1, side * -0.06)
    oval(c, 0, -2, 7.6, 5.6, coat, ink, 1.5)
    oval(c, 0, 1.2, 8.6, 4.7, rose, ink, 1.7)
    for (const dx of [-3, 0, 3]) stroke(c, '#5d3430', 1, [dx, 4.8], [dx, 1.6])
    c.restore()
  }

  // Body with cream belly and shoulder straps.
  const tilt = gait === 'idle' ? 0 : stride * (gait === 'sprint' ? 0.07 : 0.04)
  local(c, 0, bob, 1, tilt)
  oval(c, 0, -27, 23.5, 22, coat, ink, 2.3)
  oval(c, 0, -24, 15.2, 16.8, cream, '#59463f', 1.3)
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 4; i++) {
      stroke(c, '#49342b', 0.8, [side * (19 - i * 1.4), -29 + i * 3], [side * (15 - i * 1.4), -25 + i * 3])
    }
    stroke(c, ink, 5.8, [side * 15, -45], [side * 18, -32, side * 14, -22, side * 11, -17])
    stroke(c, '#a36b42', 3.2, [side * 15, -45], [side * 18, -32, side * 14, -22, side * 11, -17])
  }

  // Paws reaching slightly forward when busy or swinging softly while walking.
  const reach = busy ? Math.sin(t * 18) * 3.5 : stride * 2.5
  for (const side of [-1, 1] as const) {
    const py = -31 + (busy ? Math.abs(reach) * 0.4 - 2 : side * reach)
    const px = busy ? side * (12 + Math.sin(t * 18 + side) * 2) : side * 19.5
    oval(c, px, py - 1, 7.6, 5.8, coat, ink, 1.6, side * 0.35)
    oval(c, px - side * 2.5, py + 1.5, 5.2, 4.7, rose, ink, 1.5)
    stroke(c, '#63312c', 1, [px - side * 3.5, py + 3.5], [px - side * 2, py + 1])
  }

  // Front scarf collar + fluttering tail behind one shoulder.
  const sway = Math.sin(phase) * 2.4
  shape(c, [
    [14, -49],
    [26, -50, 32, -45, 39, -40 + sway],
    [32, -36 + sway],
    [36, -31 + sway],
    [24, -36 + sway * 0.6, 17, -41, 11, -44],
  ], palette.scarf, ink, 1.9)
  shape(c, [
    [-21, -50],
    [-9, -43, 9, -43, 21, -50],
    [22, -44, 19, -40, 14, -39],
    [5, -36, -5, -36, -14, -39],
    [-19, -40, -22, -44, -21, -50],
  ], '#b73128', ink, 2.1)
  stroke(c, '#fc9561', 1.5, [-15, -45], [-4, -40, 4, -40, 15, -45])
  oval(c, 15, -45, 4.8, 5.2, '#cf4934', ink, 1.4)

  // Front head: two big round ears, rounded cheeks, centered nose, and whiskers.
  frontEar(c, -1)
  frontEar(c, 1)
  shape(c, [
    [-24, -71],
    [-22, -88, -10, -93, 0, -92],
    [10, -93, 22, -88, 24, -71],
    [25, -57, 14, -49, 0, -48],
    [-14, -49, -25, -57, -24, -71],
  ], coat, ink, 2.2)
  shape(c, [
    [-21, -67],
    [-14, -78, -6, -80, 0, -76],
    [6, -80, 14, -78, 21, -67],
    [21, -56, 12, -50, 0, -49],
    [-12, -50, -21, -56, -21, -67],
  ], coatShade)
  shape(c, [
    [-17, -61],
    [-11, -67, -4, -67, 0, -65],
    [4, -67, 11, -67, 17, -61],
    [16, -53, 8, -48, 0, -48],
    [-8, -48, -16, -53, -17, -61],
  ], cream, '#38251e', 1.1)
  for (let i = -3; i <= 3; i++) {
    stroke(c, i % 2 ? '#50433a' : '#cec0ac', 0.8, [i * 2.4, -84], [i * 2.4 + 1.2, -89])
  }
  stroke(c, '#ede0bd', 1.2, [-9, -86], [-2, -91, 4, -90, 9, -86])

  const blink = t % 4.7 > 4.54
  for (const side of [-1, 1] as const) {
    stroke(c, ink, 1.6, [side * 13.5, -77], [side * 9.5, -82, side * 5.5, -78])
    if (blink) {
      stroke(c, ink, 2, [side * 13.5, -69], [side * 9.5, -73, side * 5.5, -69])
    } else {
      oval(c, side * 9.5, -69, 4.9, 6.9, '#e3d7bb', '#51403a', 1.2)
      oval(c, side * 9, -69, 3.7, 5.9, '#171518', ink, 1)
      oval(c, side * 7.8, -71.5, 1.3, 1.7, '#fff8e6')
      oval(c, side * 10.6, -66.5, 0.75, 0.7, '#f8d9b5')
    }
    oval(c, side * 13.8, -60.5, 4.2, 2.5, '#cf8378')
    stroke(c, ink, 1.05, [side * 10, -61], [side * 24, -64, side * 34, -62, side * 42, -61])
    stroke(c, ink, 0.95, [side * 10, -59], [side * 23, -59, side * 33, -55, side * 39, -53])
    stroke(c, ink, 0.9, [side * 9, -57], [side * 21, -55, side * 29, -49, side * 34, -47])
  }
  oval(c, 0, -62.5, 4.6, 3.3, '#1b1317', ink, 1.3)
  oval(c, -1.2, -63.6, 1.4, 0.7, '#eed5b2')
  stroke(c, ink, 1.15, [0, -59], [0, -55.5])
  stroke(c, ink, 1.15, [-5.5, -54.5], [-2.5, -52.5, 0, -55.5])
  stroke(c, ink, 1.15, [5.5, -54.5], [2.5, -52.5, 0, -55.5])
  c.restore()
}

function backEar(c: Ctx, side: -1 | 1) {
  local(c, side * 20, -83, 1, side * 0.22)
  oval(c, 0, 0, 14.5, 15.2, '#887b71', ink, 2.2)
  oval(c, -side * 1.5, -1, 10.2, 11.4, coat)
  stroke(c, '#d7cab9', 1.5, [-side * 7, -8], [0, -13, side * 6, -10])
  stroke(c, '#584a42', 1.2, [side * 5, 8], [side * 9, 1, side * 7, -6])
  c.restore()
}

function drawBackMouse(c: Ctx, t: number, gait: Gait, busy: boolean, phase: number, stride: number, bob: number) {
  // Feet stepping away from the camera.
  for (const side of [-1, 1] as const) {
    const step = gait === 'idle' ? 0 : Math.sin(phase) * side
    const lift = gait === 'idle' ? 0 : Math.max(0, Math.cos(phase) * side) * (gait === 'sprint' ? 6 : 4)
    const footY = -4 - step * (gait === 'sprint' ? 4.5 : 3) - lift
    local(c, side * 11.5, footY, 1, side * 0.05)
    oval(c, 0, -2, 7.6, 5.6, coat, ink, 1.5)
    oval(c, 0, 1.5, 8.2, 4.4, rose, ink, 1.7)
    c.restore()
  }

  const tilt = gait === 'idle' ? 0 : -stride * (gait === 'sprint' ? 0.065 : 0.038)
  local(c, 0, bob, 1, tilt)

  // Paws visible slightly at the sides (lifting outward when busy).
  const reach = busy ? Math.sin(t * 18) * 3.5 : stride * 2.5
  for (const side of [-1, 1] as const) {
    const px = side * (22 + (busy ? 1.5 : 0))
    const py = -32 + (busy ? -Math.abs(reach) * 0.6 : side * reach)
    oval(c, px, py, 6.2, 5.4, coat, ink, 1.6, side * -0.25)
    oval(c, px + side * 2, py + 1.5, 4.2, 4.2, rose, ink, 1.4)
  }

  // Back of the body.
  oval(c, 0, -27, 23.5, 22, coat, ink, 2.3)
  oval(c, 0, -25, 19.5, 17, coatShade)

  // Back of the head and ears (drawn before the scarf knot & pack flap so they sit cleanly).
  backEar(c, -1)
  backEar(c, 1)
  shape(c, [
    [-24, -71],
    [-22, -88, -10, -93, 0, -92],
    [10, -93, 22, -88, 24, -71],
    [24, -57, 14, -49, 0, -48],
    [-14, -49, -24, -57, -24, -71],
  ], coat, ink, 2.2)
  shape(c, [
    [-20, -68],
    [-14, -78, 14, -78, 20, -68],
    [21, -57, 12, -50, 0, -49],
    [-12, -50, -21, -57, -20, -68],
  ], coatShade)
  for (let i = -4; i <= 4; i++) {
    stroke(c, i % 2 ? '#50433a' : '#cec0ac', 0.85, [i * 2.5, -80 - Math.abs(i % 2)], [i * 2.5 + 1, -86])
  }
  stroke(c, '#ede0bd', 1.2, [-10, -86], [-2, -91, 5, -90, 10, -86])
  // Subtle whisker tips peeking past both cheeks.
  for (const side of [-1, 1] as const) {
    stroke(c, ink, 0.95, [side * 22, -62], [side * 33, -63])
    stroke(c, ink, 0.85, [side * 22, -58], [side * 32, -56])
  }

  // Red scarf wrapping around the back of the neck with trailing tails.
  const sway = Math.sin(phase) * 3
  shape(c, [
    [-21, -51],
    [-9, -46, 9, -46, 21, -51],
    [22, -45, 19, -42, 14, -41],
    [5, -38, -5, -38, -14, -41],
    [-19, -42, -22, -45, -21, -51],
  ], '#b73128', ink, 2.1)
  stroke(c, '#fc9561', 1.5, [-15, -47], [0, -43, 15, -47])

  // Green canvas backpack centered on the mouse's back.
  inkBox(c, -21, -43, 42, 34, 8, '#325454', ink, 2.1)
  hatch(c, -18, -22, 36, 10, 3.5, '#1d2b26a6')
  inkBox(c, -20, -43, 40, 17, 6, '#668c80', ink, 1.8)
  for (const sx of [-11, 6]) {
    box(c, sx, -43, 5, 27, 1, '#b2733b', ink, 1.3)
    box(c, sx - 1.5, -28, 8, 5.5, 1, palette.gold, ink, 1.2)
  }

  // Scarf knot & two tails resting over the top of the backpack.
  shape(c, [
    [-4, -45],
    [-12, -37, -15 + sway * 0.4, -27, -18 + sway, -18],
    [-10 + sway, -19],
    [-6 + sway * 0.7, -15],
    [-4 + sway * 0.4, -25, -1, -34, 2, -43],
  ], palette.scarf, ink, 1.9)
  shape(c, [
    [2, -44],
    [10, -37, 14 + sway * 0.4, -29, 17 + sway, -22],
    [10 + sway, -23],
    [6 + sway * 0.7, -19],
    [5 + sway * 0.4, -28, 2, -35, -2, -43],
  ], palette.scarf, ink, 1.9)
  stroke(c, '#802622', 1.2, [-11 + sway * 0.6, -24], [-6 + sway * 0.3, -33, -2, -41])
  oval(c, 0, -44, 5.5, 5.2, '#cf4934', ink, 1.5)

  // Curled pink tail emerging below the backpack.
  const tailSway = Math.sin(phase) * (gait === 'idle' ? 3 : 7)
  const tail = [
    [0, -11],
    [4 + tailSway * 0.4, 2, 24 + tailSway, 7, 27 + tailSway, -6],
    [29 + tailSway, -16, 17 + tailSway * 0.7, -19, 19 + tailSway * 0.6, -10],
  ]
  stroke(c, ink, 5.4, ...tail)
  stroke(c, '#ce8471', 2.3, ...tail)
  c.restore()
}

export function drawMouse(c: Ctx, t: number, gait: Gait = 'idle', busy = false, facing: Point = [1, 0]) {
  const phase = t * ({ idle: 2.5, sneak: 6, walk: 11, sprint: 19 }[gait])
  const stride = gait === 'idle' ? 0 : Math.sin(phase)
  const bob = gait === 'idle' ? Math.sin(phase) : -Math.abs(stride) * (gait === 'sprint' ? 4 : 2)
  const { pose, flip } = mousePose(facing)
  if (pose === 'front') {
    drawFrontMouse(c, t, gait, busy, phase, stride, bob)
    return
  }
  if (pose === 'back') {
    drawBackMouse(c, t, gait, busy, phase, stride, bob)
    return
  }
  if (flip < 0) {
    c.save()
    c.scale(-1, 1)
    drawSideMouse(c, t, gait, busy, phase, stride, bob)
    c.restore()
    return
  }
  drawSideMouse(c, t, gait, busy, phase, stride, bob)
}

export function portrait(c: Ctx, x: number, y: number, size: number) {
  const half = size / 2
  inkBox(c, x - half, y - half, size, size, 4, '#e4c9a6', ink, 2.5)
  c.save()
  c.beginPath()
  c.rect(x - half + 1, y - half + 1, size - 2, size - 2)
  c.clip()
  local(c, x + size * 0.035, y + size * 0.92, size / 76)
  oval(c, -1, -26, 23, 21, coat, ink)
  sideHead(c, false)
  sideScarf(c, 0)
  c.restore()
  c.restore()
}
