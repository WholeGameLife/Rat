import { config } from '../core/config'
import { box, cheese, glow, gradient, itemIcon, local, oval, shape, spark, stroke, tau, text, type Ctx } from './paint'

const outline = '#492234'
const cream = '#fff0c0'

function ear(c: Ctx, x: number, y: number, r: number, angle: number) {
  local(c, x, y, r / 50, angle)
  oval(c, 0, 0, 48, 51, gradient(c, -50, 50, '#ffdd8a', '#cb7743'), outline, 4)
  oval(c, -1, 2, 36, 39, gradient(c, -38, 39, '#dc6660', '#ffb590'), '#974137', 3)
  stroke(c, '#ffd599', 3, [-28, 7], [-27, -21, -7, -23])
  stroke(c, '#fff1af', 4, [-33, -28], [-22, -44, -1, -45])
  oval(c, 4, -45, 2.5, 2, cream)
  c.restore()
}

function face(c: Ctx, t: number, little = false) {
  ear(c, -63, -45, 45, -0.4)
  ear(c, 63, -52, 56, 0.38)
  const fur = gradient(c, -76, 50, '#ffdf89', little ? '#f5bc69' : '#db8540', '#ab4d2b')
  shape(
    c,
    [
      [-79, -4],
      [-72, -44, -56, -63, -24, -69],
      [-30, -74, -29, -80, -27, -83],
      [-18, -80, -11, -78, -5, -70],
      [0, -81, 12, -84, 22, -82],
      [14, -78, 13, -74, 12, -68],
      [54, -62, 80, -35, 84, 3],
      [99, 14, 97, 39, 77, 54],
      [55, 73, 18, 78, -14, 76],
      [-61, 76, -95, 51, -95, 26],
      [-95, 15, -92, 6, -79, -4],
    ],
    fur,
    outline,
    4.5
  )
  shape(
    c,
    [
      [-92, 24],
      [-83, 4, -59, 5, -50, 7],
      [-33, 3, -29, -8, -17, -7],
      [0, -8, 4, 12, 20, 12],
      [46, 12, 54, 0, 70, 7],
      [102, 15, 88, 51, 63, 60],
      [21, 82, -48, 79, -76, 54],
      [-87, 45, -92, 36, -92, 24],
    ],
    gradient(c, 5, 75, '#fff8d1', '#ffdc9e')
  )
  stroke(c, '#fff1a6', 4, [-69, -32], [-57, -55, -40, -60, -25, -63])
  stroke(c, '#f6bb66', 4, [60, -32], [66, -28, 69, -20])
  for (const side of [-1, 1]) {
    const x = side * 45 - 10
    oval(c, x + side * 10, 24, 16, 9, '#ff9377')
    stroke(c, '#ffd0a0', 2, [x + side * 10 - 6, 26], [x + side * 10 - 4, 22])
    stroke(c, '#ffd0a0', 2, [x + side * 10, 26], [x + side * 10 + 2, 22])
    if (little || (t + 0.1) % 4.7 < 0.16) {
      stroke(c, outline, 4.5, [x - 11, 0], [x, little ? 11 : -11, x + 11, 0])
    } else {
      oval(c, x, -4, 14.5, 19.5, gradient(c, -18, 15, '#271420', '#502329', '#a65827'), '#311325', 3)
      oval(c, x - 3, -11, 5.5, 6.5, '#fffee8')
      oval(c, x + 6, -1, 2.5, 2.6, '#fff8d1')
      stroke(c, '#743223', 3.3, [x - 8, -31], [x, -37, x + 4, -34])
    }
    const base = side > 0 ? 76 : -81
    stroke(c, outline, 2.5, [base, 24], [base + side * 18, 20, base + side * 37, 19])
    stroke(c, outline, 2.4, [base, 32], [base + side * 21, 35, base + side * 30, 41])
  }
  local(c, -15, 12, 1)
  if (!little) {
    shape(
      c,
      [
        [-12, 15],
        [1, 12, 15, 16],
        [15, 42, -10, 44, -12, 15],
      ],
      '#782e34',
      outline,
      3
    )
    oval(c, 1, 27, 8, 5, '#ff877a')
  }
  shape(
    c,
    [
      [-26, 8],
      [-18, 3, 18, 0, 27, 8],
      [26, 18, 13, 24, 0, 13],
      [-7, 22, -22, 22, -26, 8],
    ],
    '#fff1c5'
  )
  stroke(c, outline, 3, [-24, 13], [-17, 23, -5, 19, 0, 12], [5, 20, 18, 23, 23, 13])
  stroke(c, outline, 2.5, [0, 5], [0, 13])
  shape(
    c,
    [
      [-12, -3],
      [-12, -10, 13, -10, 12, -3],
      [12, 2, 5, 8, 0, 8],
      [-5, 8, -12, 3, -12, -3],
    ],
    '#d95c54',
    outline,
    3
  )
  oval(c, -4, -3, 4, 2, '#ffcda6')
  c.restore()
}

export function hero(c: Ctx, t: number) {
  const bounce = Math.sin(t * 2.8)
  oval(c, 20, 185, 138, 19, '#371c32a8')
  const tail = [
    [64, 157],
    [110, 189, 202, 187, 192, 138],
    [186, 107, 149, 111, 155, 137],
    [160, 150, 169, 145, 171, 141 + 6 * bounce],
  ]
  stroke(c, outline, 12, ...tail)
  stroke(c, '#ff9a79', 6.5, ...tail)
  for (const x of [-44, 35]) {
    oval(c, x, 174, 31, 14, '#f6a568', outline, 4, -0.1)
    stroke(c, '#a0593a', 2, [x - 17, 181], [x - 18, 175, x - 15, 172])
    stroke(c, '#a0593a', 2, [x - 8, 182], [x - 9, 176, x - 6, 173])
  }
  local(c, 0, 2 * bounce)
  local(c, 81, 96, 1, 0.15)
  box(c, -22, -65, 42, 42, 17, '#b5683a', outline, 4)
  box(c, -43, -49, 89, 110, 22, gradient(c, -49, 63, '#62bda6', '#1a766e', '#275466'), outline, 5)
  box(c, -12, 3, 61, 44, 14, '#338682', outline, 3)
  stroke(c, '#95ddab', 2, [13, 9], [33, 9], [43, 9, 43, 20])
  cheese(c, 18, -53, 1.33)
  box(c, -40, -46, 87, 36, 12, '#52ae96', outline, 4)
  stroke(c, '#a5e29f', 3, [8, -40], [30, -40], [41, -39, 41, -32])
  box(c, 6, -32, 18, 35, 4, '#a55b2d', outline, 3)
  box(c, 3, -24, 24, 17, 4, '#ffbd53', outline, 3)
  c.restore()
  oval(c, 0, 104, 77, 70, gradient(c, 68, 179, '#c3662e', '#ea9e4f'), outline, 4)
  oval(c, -10, 117, 49, 51, gradient(c, 75, 172, '#ffc876', '#fff5cc'))
  for (const side of [-1, 1]) {
    const x = side * 53 - 6
    stroke(c, outline, 19, [x, 73], [x + side * 7, 104, x, 141])
    stroke(c, '#88432a', 13, [x, 73], [x + side * 7, 104, x, 141])
    stroke(c, '#db9049', 3, [x, 90], [x + side * 3, 104, x, 134])
    oval(c, x + side * 5, 114, 20, 16, '#ffbd77', outline, 3.5, side * 0.35)
    for (const d of [0, 7]) stroke(c, '#bd673c', 2, [x - side * 10, 108 + d], [x, 108 + d])
  }
  local(c, 0, 2 * bounce, 1, -0.06 + bounce * 0.014)
  shape(
    c,
    [
      [40, 57],
      [78, 53, 90, 74, 114, 73],
      [106, 84],
      [116, 93],
      [75, 100, 54, 88, 40, 57],
    ],
    '#de462b',
    outline,
    4
  )
  shape(
    c,
    [
      [-62, 48],
      [-78, 72, -55, 94, -7, 92],
      [20, 92, 68, 85, 67, 51],
    ],
    gradient(c, 60, 91, '#b63025', '#ff6a32'),
    outline,
    4
  )
  stroke(c, '#ffac52', 3, [-46, 79], [-18, 94, 27, 81])
  face(c, t)
  c.restore()
  c.restore()
}

function windowLight(c: Ctx, t: number) {
  oval(c, 0, 0, 178, 178, '#542833', '#361f30', 8)
  oval(c, 0, -2, 167, 167, '#ac5631', '#d38442', 4)
  oval(c, 0, 0, 153, 153, gradient(c, -155, 143, '#151c43', '#236685', '#6abbad'), '#45233a', 9)
  c.save()
  c.clip()
  glow(c, 63, -83, 91, 'rgba(255,224,147,0.32)')
  shape(
    c,
    [
      [78, -119],
      [41, -102, 67, -55, 102, -76],
      [92, -50, 55, -47, 41, -74],
      [31, -94, 49, -124, 78, -119],
    ],
    '#fff3aa'
  )
  for (let i = 0; i < 34; i++) {
    const x = ((i * 83) % 293) - 146
    const y = ((i * 53) % 179) - 151
    if (x > 30 && x < 115 && y < -47) continue
    spark(c, x, y, 1.4 + (i % 5 === 0 ? 2 : 0) + Math.sin(t * 1.5 + i) * 0.8, '#ffeeb9')
  }
  for (const side of [-1, 1]) {
    local(c, 0, 0)
    c.scale(side, 1)
    for (let i = 0; i < 6; i++) {
      const x = 122 - i * 18
      const y = 7 + i * 19
      stroke(c, '#16455b', 5, [x, 157], [x + 7, y + 25, x + 18, y])
      oval(c, x + 8, y + 2, 11, 26, '#17475a', '', 0, 0.38)
      oval(c, x - 5, y + 29, 11, 26, '#153d54', '', 0, -0.75)
    }
    c.restore()
  }
  c.restore()
  for (let i = 0; i < 12; i++) {
    local(c, 0, 0, 1, (i * tau) / 12)
    stroke(c, '#61302b', 3, [0, -155], [0, -176])
    stroke(c, '#e4994c', 2, [4, -156], [4, -171])
    oval(c, 39, -161, 3, 3, '#532536')
    c.restore()
  }
}

function lights(c: Ctx, x: number, y: number, dx: number, dy: number, sag: number, n: number, t: number) {
  stroke(c, '#2d1826', 4, [x, y], [x + dx / 2, y + dy / 2 + sag, x + dx, y + dy])
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n
    const a = x + u * dx
    const b = y + u * dy + 2 * sag * u * (1 - u)
    local(c, a, b, 1, 0.25 * Math.sin(7 * i + 0.8 * t))
    stroke(c, '#382434', 2, [0, 0], [0, 11])
    box(c, -5, 9, 10, 8, 2, '#301d22')
    glow(c, 0, 20, 35 + 4 * Math.sin(t + i), 'rgba(255,137,32,0.66)')
    oval(c, 0, 21, 5.7, 7.8, '#ffbe44', '#ff9d2b', 1.3)
    oval(c, 0, 20, 3.5, 5.5, '#fffac4')
    c.restore()
  }
}

function room(c: Ctx, t: number) {
  box(c, -1200, -1100, 3360, 2200, 0, '#211528')
  for (let i = -6; i < 13; i++) {
    const x = i * 106 + 16
    box(
      c,
      x,
      -300,
      104,
      680,
      7,
      gradient(c, -35, 375, '#3c2230', i % 2 ? '#804132' : '#713735', '#402033'),
      '#341c2c',
      4
    )
    stroke(c, '#ac644145', 3, [x + 7, 15], [x + 7, 373])
    for (let j = 0; j < 4; j++) {
      const y = (i * 51 + j * 91 + 900) % 370
      const a = x + 13 + (((j + 3) * 37) % 74)
      stroke(c, '#281a283b', 1.8, [a, y - 26], [a - 6, y + 4, a + 12, y + 17, a, y + 65])
    }
  }
  glow(c, 290, 174, 347, 'rgba(219,100,31,0.36)')
  local(c, 654, 210)
  windowLight(c, t)
  c.restore()
  box(c, -700, 343, 2360, 41, 3, gradient(c, 343, 384, '#9b5135', '#4a2430'), '#321a29', 4)
  for (let i = 0; i < 10; i++) {
    const y = 381 + 36 * i + 4 * i * i
    const h = 36 + 8 * i
    box(c, -1000, y, 2960, h + 5, 0, gradient(c, y, y + h, '#be6e3b', '#8d4732'), '#4d2430', 4)
    stroke(c, '#ffbd634d', 2, [-750, y + 4], [1537, y + 4])
    for (let j = -2; j < 5; j++) {
      const x = j * 319 + (i % 2) * 187
      stroke(c, '#552a2a', 3, [x, y], [x + (x - 480) / 12, y + h])
      const a = x + 76 + i * 27
      stroke(c, '#71353077', 2, [a - 43, y + 19], [a - 6, y + 26, a + 35, y + 15, a + 96, y + 19])
      oval(c, x + 28, y + 13, 4, 2, '#783b2a')
    }
  }
  glow(c, 602, 392, 326, 'rgba(255,176,56,0.5)')
  for (const [x, y, s] of [
    [467, 368, 0.72],
    [913, 352, 1.15],
    [981, 381, 0.94],
    [33, 362, 1.1],
  ]) {
    local(c, x, y, s)
    for (let i = -2; i < 3; i++) {
      const a = 0.49 * i + 0.07
      const px = Math.sin(a) * 64
      const py = -Math.cos(a) * 74 + (i % 2) * 15
      oval(c, px, py, 19, 48, i % 2 ? '#396353' : '#3d7964', '#392734', 3, a)
      stroke(c, '#243b39', 3, [0, 10], [px, py])
    }
    shape(
      c,
      [
        [-43, -23],
        [43, -23],
        [32, 28],
        [-32, 28],
      ],
      '#bb5835',
      '#57272c',
      3
    )
    box(c, -49, -32, 98, 19, 5, '#de7a43', '#4f262d', 4)
    c.restore()
  }
  oval(c, 624, 433, 248, 52, '#562632', '#462234', 5)
  oval(c, 624, 430, 248, 51, '#a3393b', '#ef9248', 3)
  oval(c, 624, 430, 228, 44, '#c85337', '#70252b', 2.5)
  c.setLineDash?.([9, 7])
  oval(c, 624, 430, 216, 39, '', '#ffc562', 2.3)
  c.setLineDash?.([])
  lights(c, -135, 8, 641, -35, 58, 12, t)
  lights(c, 506, -27, 365, 0, 79, 7, t)
  lights(c, 871, -27, 315, 15, 154, 7, t)
}

function cot(c: Ctx, t: number, quest: number) {
  oval(c, 0, 44, 103, 16, '#3e1c2d80')
  box(c, -78, -16, 156, 61, 8, '#cd8042', outline, 4)
  box(c, -83, -27, 166, 40, 7, '#f4b760', outline, 4)
  box(c, -76, -19, 152, 29, 5, '#753332')
  local(c, -3, -30 + Math.sin(t * 2) * 2, 0.48, 0.13)
  face(c, t, true)
  c.restore()
  if (quest > 0) {
    for (let i = 0; i < 5; i++) itemIcon(c, 'lint', i * 29 - 58, -6, 1.32)
  }
  box(c, -84, 2, 168, 44, 5, '#dd6240', outline, 4)
  box(c, -79, 8, 158, 31, 4, '#bd4435', '#ffbc62', 2)
  for (const x of [-53, -25, 0, 25, 53]) spark(c, x, 23, x === 0 ? 9 : 5, '#ffe298')
  for (const x of [-29, 26]) oval(c, x, 1, 10, 7, '#ffc680', outline, 2)
  if (quest > 1) {
    oval(c, -82, 54, 27, 6, '#572c2d')
    box(c, -91, 31, 19, 23, 6, '#398775', outline)
    oval(c, -82, 30, 28, 8, '#4caa93', outline, 2)
    itemIcon(c, 'oat', -83, 22, 0.6)
  }
  if (quest > 2) itemIcon(c, 'train', 63 + 20 * Math.sin(t), 47, 1.2)
}

function title(c: Ctx) {
  local(c, 0, 0, 1, -0.045)
  ear(c, -153, -37, 24, -0.32)
  ear(c, -98, -36, 20, 0.24)
  const letters = [...config.title]
  const fill = gradient(c, -41, 48, '#fffbd3', '#ffe8a4', '#ffc65d')
  for (const [dy, line, thickness] of [
    [10, '#2e1423', 19],
    [5, '#a93d21', 14],
    [1, '#5e251d', 13],
    [0, '#ffdb77', 5],
  ] as const) {
    for (let i = 0; i < letters.length; i++) {
      local(c, -131 + i * 88, (i % 2 ? 3 : -3) + dy, 1, [-0.1, 0.07, -0.04, 0.12][i])
      text(c, letters[i], 0, 0, 87, fill, 'center', line, thickness)
      c.restore()
    }
  }
  cheese(c, 150, -48, 1.08)
  for (const [x, y, r] of [
    [-198, -20, 9],
    [-182, -43, 4],
    [190, 13, 8],
    [202, -6, 4],
    [-33, -54, 7],
  ])
    spark(c, x, y, r)
  c.restore()
}

export function drawDen(c: Ctx, t: number, quest: number) {
  room(c, t)
  local(c, 842, 339, 0.95)
  cot(c, t, quest)
  c.restore()
  local(c, 600, 251, 0.98)
  hero(c, t)
  c.restore()
  const vignette = c.createRadialGradient(505, 262, 205, 505, 262, 583)
  vignette.addColorStop(0, 'rgba(31,11,32,0)')
  vignette.addColorStop(1, 'rgba(31,11,32,0.64)')
  box(c, -800, -400, 2600, 1400, 0, vignette)
  for (let i = 0; i < 31; i++) {
    const x = ((i * 229.5) % 1100) - 65 + 8 * Math.sin(t + i)
    const y = 500 - ((i * 61 + t * 6) % 520)
    const r = 1.5 + 0.9 * Math.sin(i + t * 2)
    glow(c, x, y, r * 6, 'rgba(251,143,39,0.35)')
    oval(c, x, y, r, r, '#ffd578aa')
  }
  local(c, 244, 141)
  title(c)
  c.restore()
}
