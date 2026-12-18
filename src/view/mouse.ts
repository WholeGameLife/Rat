import type { Gait } from '../core/model'
import { box, hatch, ink, inkBox, local, oval, palette, shape, stroke, type Ctx } from './paint'

const cream = '#f0dfc6'
const coat = '#92847a'
const rose = '#d69280'

function head(c: Ctx, blink: boolean) {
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

function scarf(c: Ctx, sway: number) {
  shape(c, [[-15, -52], [-30, -52, -33, -56, -52, -58 + sway], [-48, -50 + sway],
    [-54, -46 + sway], [-31, -46 + sway, -28, -42, -13, -46]], palette.scarf, ink, 2)
  stroke(c, '#802622', 1.4, [-49, -54 + sway], [-39, -49, -32, -52, -21, -48])
  shape(c, [[-18, -53], [-7, -48, 8, -47, 21, -52], [23, -47, 22, -44, 17, -43],
    [6, -39, -10, -41, -18, -46]], '#b73128', ink, 2.1)
  stroke(c, '#fc9561', 1.6, [-13, -49], [0, -43, 13, -46, 19, -48])
  oval(c, -16, -49, 5, 5.7, '#cf4934', ink, 1.4)
}

export function drawMouse(c: Ctx, t: number, gait: Gait = 'idle', busy = false) {
  const phase = t * ({ idle: 2.5, sneak: 6, walk: 11, sprint: 19 }[gait])
  const stride = gait === 'idle' ? 0 : Math.sin(phase)
  const bob = gait === 'idle' ? Math.sin(phase) : -Math.abs(stride) * (gait === 'sprint' ? 4 : 2)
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
  head(c, t % 4.7 > 4.54)
  scarf(c, Math.sin(phase) * 2)
  c.restore()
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
  head(c, false)
  scarf(c, 0)
  c.restore()
  c.restore()
}
