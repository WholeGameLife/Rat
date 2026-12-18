import type { ItemId } from '../core/config'
import { box, gold, hatch, ink, local, oval, palette, shape, spark, stroke, text, type Ctx } from './paint'

const brass = '#d9a84e'
const brassLight = '#f4dc94'
const brassDark = '#986a23'
const creamLight = '#fbf3e2'
const walnut = '#7a4b2e'
const walnutLight = '#a96e43'
const walnutDark = '#4a2a19'

export function drawCheese(c: Ctx, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  shape(
    c,
    [
      [-17, -3],
      [6, -15],
      [17, -11, 18, -4],
      [18, 11],
      [-17, 14],
    ],
    '#dca139',
    ink,
    2.2
  )
  shape(
    c,
    [
      [-16, 6],
      [17, 3],
      [17, 10],
      [-16, 13],
    ],
    '#be8227'
  )
  hatch(c, -15, 6, 30, 6, 4.5, 'rgba(62,33,14,0.22)', -0.5)
  shape(
    c,
    [
      [-17, -3],
      [6, -15],
      [16, -11, 18, -4],
      [-17, -2],
    ],
    '#f4d97e',
    ink,
    1.6
  )
  stroke(c, '#fff4c8', 1.4, [-12, -5], [5, -13], [14, -9])
  for (const [cx, cy, r] of [
    [-9, 4.5, 3.3],
    [1.5, 9, 2.3],
    [10.5, 3, 4.1],
    [5.5, -8.5, 2.3],
  ]) {
    oval(c, cx + 0.5, cy + 0.6, r, r * 0.86, '#f8e39a')
    oval(c, cx, cy, r, r * 0.86, '#a5671a', ink, 1.2)
    oval(c, cx - r * 0.2, cy - r * 0.18, r * 0.45, r * 0.36, '#7a4711')
  }
  c.restore()
}

function drawCrumb(c: Ctx) {
  shape(
    c,
    [
      [-16, -2],
      [-14, -12, -4, -15, 6, -13],
      [11, -11, 13, -7],
      [8, -3, 14, 1],
      [11, 7, 15, 10],
      [9, 15, -2, 16, -11, 12],
      [-17, 9, -18, 2, -16, -2],
    ],
    '#d99546',
    ink,
    2.2
  )
  shape(
    c,
    [
      [-14, -1],
      [-12, -10, -3, -13, 5, -11],
      [9, -9, 10, -6],
      [6, -2, 11, 2],
      [8, 8, -2, 11, -10, 8],
      [-15, 5, -15, 2, -14, -1],
    ],
    '#ebb96e'
  )
  stroke(c, '#fae1a8', 1.4, [-12, -6], [-6, -12, 3, -11])
  hatch(c, -12, 6, 22, 8, 4.5, 'rgba(92,46,20,0.2)', -0.6)
  for (const [cx, cy, r] of [
    [-7, -4, 2.6],
    [1, -6, 2.1],
    [-3, 4, 2.7],
    [5, 3, 2.1],
  ]) {
    oval(c, cx, cy, r, r * 0.85, '#59301e', ink, 1.1)
    oval(c, cx - 0.6, cy - 0.7, 0.9, 0.6, '#b78566')
  }
  for (const [px, py] of [[-11, 2], [-1, -1], [4, 8]]) oval(c, px, py, 0.9, 0.9, '#935526')
  shape(c, [[13, -12], [17, -13], [18, -9], [14, -8]], '#e7b164', ink, 1.4)
  shape(c, [[15, -3], [19, -4], [19, 0], [16, 1]], '#d69043', ink, 1.3)
}

function drawOat(c: Ctx) {
  const grains = [
    [-7.5, -2.5, -0.58],
    [7, -4.5, 0.55],
    [0.5, 6.5, 1.32],
  ] as const
  for (const [gx, gy, angle] of grains) {
    local(c, gx, gy, 1, angle)
    stroke(c, '#8d6431', 1.2, [0, -10], [0, -15])
    shape(
      c,
      [
        [0, -11],
        [6.5, -6, 6.5, 5, 0, 11],
        [-6.5, 5, -6.5, -6, 0, -11],
      ],
      '#dfb968',
      ink,
      1.9
    )
    shape(
      c,
      [
        [0, -10],
        [4.5, -5, 4.5, 4, 0, 9.5],
        [0.5, 3, 0.5, -4, 0, -10],
      ],
      '#c39344'
    )
    stroke(c, '#7a5222', 1.3, [0, -8], [0, 8])
    stroke(c, '#fbf0c6', 1.3, [-2.7, -5], [-3.4, 0, -2.2, 5])
    c.restore()
  }
}

function drawPeanut(c: Ctx) {
  local(c, -2, -1, 1, -0.58)
  shape(
    c,
    [
      [-15, 0],
      [-15, -8, -7, -9, -2, -5.5],
      [1, -4, 3, -5.5, 7, -8.5],
      [14, -9, 17, -4, 16, 1],
      [15, 7, 8, 9, 3, 6],
      [0, 4.5, -2, 5.5, -6, 8],
      [-13, 9, -16, 5, -15, 0],
    ],
    '#d2a468',
    ink,
    2.1
  )
  shape(
    c,
    [
      [-14, 2],
      [-10, 7, -4, 6, 0, 4],
      [5, 7, 13, 7, 15, 1],
      [14, 5, 7, 7, 2, 5],
      [-4, 7, -12, 7, -14, 2],
    ],
    '#a6763f'
  )
  for (let i = -11; i <= 11; i += 4.5) {
    stroke(c, 'rgba(92,55,23,0.45)', 0.9, [i, -6], [i + 3, 6])
    stroke(c, 'rgba(92,55,23,0.45)', 0.9, [i + 3, -6], [i, 6])
  }
  stroke(c, '#f6e1b8', 1.3, [-11, -4.5], [-6, -6.5, -2, -4])
  stroke(c, '#f6e1b8', 1.2, [5, -5.5], [10, -6.5, 13, -3.5])
  c.restore()

  local(c, 9.5, 8.5, 1, 0.35)
  oval(c, 0, 0, 7.2, 4.8, '#b86835', ink, 1.8)
  oval(c, -1.5, -1.2, 4.5, 2.2, '#df9960')
  stroke(c, '#f7d6a6', 1.1, [-4, -1.8], [-1, -2.6, 2.5, -1.5])
  c.restore()
}

function drawToast(c: Ctx) {
  local(c, 0, 1, 1, -0.09)
  shape(
    c,
    [
      [-15, -4],
      [-17, -11, -11, -16, 0, -16],
      [11, -16, 17, -11, 15, -4],
      [14, 13],
      [14, 15, 11, 15],
      [-11, 15],
      [-14, 15, -14, 13],
    ],
    '#9a582b',
    ink,
    2.3
  )
  shape(
    c,
    [
      [-11, -3],
      [-13, -8, -8, -12, 0, -12],
      [8, -12, 13, -8, 11, -3],
      [10, 11],
      [-10, 11],
    ],
    '#f2e2c2',
    '#7b431f',
    1.2
  )
  shape(c, [[-10, 4], [10, 4], [10, 11], [-10, 11]], '#dec79e')
  stroke(c, '#e8ae66', 1.5, [-11, -12], [-4, -14.5, 4, -14.5, 11, -12])
  box(c, -5, -4, 10, 8, 2, '#f2cc63', '#966521', 1.2)
  stroke(c, '#fff6cc', 1.2, [-3.5, -2.2], [2.5, -2.2])
  for (const [px, py] of [[-7, -6], [6, -7], [-6, 7], [5, 7], [7, 1]]) {
    oval(c, px, py, 0.9, 0.7, '#c4a678')
  }
  c.restore()
}

function drawBerry(c: Ctx) {
  stroke(c, walnutDark, 2.2, [0, -15], [1, -9, -1, -5])
  for (const side of [-1, 1] as const) {
    local(c, side * 7, -8, 1, side * 0.65)
    shape(
      c,
      [
        [0, -7],
        [6, -3, 6, 4, 0, 7],
        [-6, 4, -6, -3, 0, -7],
      ],
      side < 0 ? palette.sage : palette.sageLight,
      ink,
      1.7
    )
    stroke(c, palette.sageDark, 1, [0, -5], [0, 5])
    c.restore()
  }
  for (const [bx, by, r, fill] of [
    [-7.5, 2, 7.2, '#9a3548'],
    [7.5, 2.5, 7.0, '#86293d'],
    [0, 7.5, 7.5, '#b64659'],
  ] as const) {
    oval(c, bx, by, r, r * 0.95, fill, ink, 2)
    oval(c, bx + 1.2, by + 1.6, r * 0.6, r * 0.52, '#621c2c')
    oval(c, bx - 2.3, by - 2.5, 2.2, 1.4, '#f8d3cc', '', 0, -0.5)
    stroke(c, ink, 1.1, [bx - 2, by + r * 0.58], [bx, by + r * 0.78], [bx + 2, by + r * 0.58])
  }
}

function drawMarble(c: Ctx) {
  oval(c, 0, 0, 15.5, 15.5, '#3b7f89', ink, 2.3)
  oval(c, -1.5, -1.5, 12.2, 12.2, '#5ca8b1')
  shape(
    c,
    [
      [-10, 4],
      [-5, -7, 3, -9, 10, -4],
      [6, 5, -2, 9, -10, 4],
    ],
    '#e4b958',
    '#2a535a',
    1.1
  )
  shape(
    c,
    [
      [-8, 3],
      [-3, -3, 3, -4, 8, -2],
      [4, 2, -2, 5, -8, 3],
    ],
    '#d5644a'
  )
  stroke(c, '#21484f', 2.6, [-10, 9], [-2, 13.5, 8, 11, 12, 4])
  stroke(c, '#a8e3df', 1.8, [1, 11.5], [8, 10, 11.5, 4])
  oval(c, -5.8, -6.5, 4.4, 2.6, '#fff8e6', '', 0, -0.62)
  oval(c, -1.5, -9.8, 1.4, 1.0, '#fff8e6')
}

function drawBlock(c: Ctx) {
  shape(c, [[0, -16], [15, -8.5], [0, -1], [-15, -8.5]], '#8ac0ac', ink, 2)
  shape(c, [[-15, -8.5], [0, -1], [0, 16], [-15, 8.5]], '#4a857e', ink, 2)
  shape(c, [[0, -1], [15, -8.5], [15, 8.5], [0, 16]], '#335d5b', ink, 2)
  hatch(c, 2, -5, 11, 18, 4, 'rgba(20,25,28,0.22)', -0.5)
  shape(c, [[-12.2, -4.6], [-2.6, 0.4], [-2.6, 12.2], [-12.2, 7.2]], '#efe2c7', '#2f5350', 1.2)
  stroke(c, '#d7f0df', 1.3, [-11, -8.5], [0, -14], [11, -8.5])
  local(c, -7.4, 3.9, 0.72)
  c.transform(1, 0.46, 0, 1, 0, 0)
  text(c, 'A', 0, 0, 18, '#b54638')
  c.restore()
  shape(c, [[7.5, -0.5], [11, 2.5], [7.5, 8], [4, 5]], brass, ink, 1.1)
}

function drawWheel(c: Ctx) {
  oval(c, 0, 0, 16, 16, '#393232', ink, 2.3)
  stroke(c, '#685f5d', 1.8, [-11, -9], [-5, -13.5, 4, -13.5, 10, -9])
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    stroke(c, ink, 1.4, [Math.cos(a) * 13.5, Math.sin(a) * 13.5], [Math.cos(a) * 16.2, Math.sin(a) * 16.2])
  }
  oval(c, 0, 0, 11.2, 11.2, '#a74838', ink, 1.8)
  oval(c, 0, 0, 8.6, 8.6, '#281f1d', ink, 1.3)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.25
    stroke(c, brass, 2.1, [0, 0], [Math.cos(a) * 8.6, Math.sin(a) * 8.6])
  }
  oval(c, 0, 0, 4.4, 4.4, brass, ink, 1.6)
  oval(c, -1, -1, 1.7, 1.5, brassLight)
}

function drawDuck(c: Ctx) {
  shape(
    c,
    [
      [-12, 3],
      [-11, -4, -3, -5, 4, -3],
      [11, -1, 15, -5, 17, -7],
      [18, 2, 15, 12, 4, 13.5],
      [-7, 15, -14, 10, -12, 3],
    ],
    '#e7b742',
    ink,
    2.1
  )
  shape(
    c,
    [
      [-10, 8],
      [-2, 13, 9, 12, 14, 6],
      [11, 12, -3, 14, -10, 8],
    ],
    '#c48a25'
  )
  shape(
    c,
    [
      [-2, 1],
      [6, -1, 12, 2, 11, 7],
      [6, 10, -2, 8, -2, 1],
    ],
    '#d89d30',
    ink,
    1.5
  )
  stroke(c, '#fae394', 1.3, [0, 2], [5, 1.5, 9, 3.5])
  shape(
    c,
    [
      [-13, -6],
      [-13, -14, -7, -16.5, -2, -15],
      [0, -18, 3, -15, 2, -13],
      [5, -10, 4, -3, -2, -1],
      [-9, 1, -13, -1, -13, -6],
    ],
    '#ecc04c',
    ink,
    2.1
  )
  stroke(c, '#fff0b2', 1.4, [-10, -11], [-7, -14, -3, -13.5])
  shape(
    c,
    [
      [-12, -8],
      [-19, -7, -19, -3.5, -12.5, -2.5],
      [-10.5, -4, -10.5, -7, -12, -8],
    ],
    '#d66835',
    ink,
    1.7
  )
  stroke(c, ink, 1, [-17, -5.2], [-12.5, -5])
  oval(c, -8.5, -9, 2.2, 2.5, ink)
  oval(c, -9.1, -9.8, 0.8, 0.8, creamLight)
  oval(c, -6, -5.5, 2.4, 1.4, '#d87d72')
}

function drawTop(c: Ctx) {
  local(c, 0, 1, 1, 0.34)
  box(c, -3.2, -18, 6.4, 8, 2, walnutLight, ink, 1.8)
  oval(c, 0, -17.5, 3.8, 2, walnut, ink, 1.4)
  shape(c, [[-3.5, 10], [3.5, 10], [0, 17]], '#c5bcb0', ink, 1.8)
  shape(
    c,
    [
      [-14.5, -5],
      [-13, -11, -5, -12, 0, -12],
      [5, -12, 13, -11, 14.5, -5],
      [13, 3, 6, 9, 0, 11.5],
      [-6, 9, -13, 3, -14.5, -5],
    ],
    '#bc4839',
    ink,
    2.2
  )
  shape(c, [[-14, -4.5], [0, -2, 14, -4.5], [13.2, 0], [0, 2.5, -13.2, 0]], '#efe0c2', ink, 1.2)
  shape(c, [[-12.2, 1.5], [0, 4, 12.2, 1.5], [8.5, 6.5], [0, 8.5, -8.5, 6.5]], '#42797c', ink, 1.2)
  stroke(c, brass, 2.2, [-10.5, -8], [0, -6.2, 10.5, -8])
  hatch(c, 3, -10, 10, 18, 4, 'rgba(31,23,21,0.22)', -0.5)
  stroke(c, '#f9d8bc', 1.6, [-10, -8], [-11, -4, -9, 1])
  c.restore()
}

function drawTrain(c: Ctx) {
  local(c, 15.5, -5, 1, 0.25)
  oval(c, 0, -3.5, 3.6, 2.8, brassLight, ink, 1.4)
  oval(c, 0, 3.5, 3.6, 2.8, brassLight, ink, 1.4)
  box(c, -4.5, -1.6, 5, 3.2, 1, brass, ink, 1.3)
  c.restore()
  shape(c, [[-12.5, -4], [-14.5, -13], [-7.5, -13], [-9.5, -4]], '#3f3535', ink, 1.8)
  box(c, -15, -15, 8, 2.6, 1, brass, ink, 1.4)
  oval(c, -3.5, -6, 3.6, 3.2, brass, ink, 1.5)
  box(c, -15, -6, 19, 13, 3, '#b8493a', ink, 2.1)
  stroke(c, '#e89578', 1.5, [-12, -3.5], [1, -3.5])
  for (const bx of [-9, -2]) stroke(c, brass, 2, [bx, -5.5], [bx, 6.5])
  box(c, 1, -14.5, 13.5, 21.5, 2.5, '#417679', ink, 2.1)
  box(c, 0, -16, 15.5, 3.2, 1.5, '#86312a', ink, 1.7)
  box(c, 4, -10.5, 7.5, 7, 2, '#f4e6c7', ink, 1.4)
  box(c, -16.5, 5.5, 31.5, 3.8, 1.5, '#3b2c27', ink, 1.6)
  shape(c, [[-15.5, 5], [-19, 10.5], [-13.5, 10.5]], brass, ink, 1.5)
  for (const [wx, r] of [
    [-9.5, 5.3],
    [0.5, 5.3],
    [9.5, 6.3],
  ] as const) {
    oval(c, wx, 10.5, r, r, '#46332c', ink, 1.8)
    oval(c, wx, 10.5, r - 2, r - 2, brass, ink, 1.2)
    oval(c, wx, 10.5, 1.6, 1.6, ink)
  }
  stroke(c, brassLight, 2.2, [-9.5, 10.5], [9.5, 10.5])
}

function drawLint(c: Ctx) {
  const puffs = [
    [-9.5, 2.5, 7.5],
    [-4.5, -5.5, 8.8],
    [5.5, -4.5, 8.5],
    [10, 3, 7.2],
    [1, 6.5, 8.6],
    [-6, 6.5, 6.8],
  ] as const
  stroke(c, '#7a6559', 1.3, [-14, -4], [-18, -8, -16, -12])
  stroke(c, '#7a6559', 1.3, [13, -7], [17, -10, 18, -5])
  stroke(c, '#7a6559', 1.2, [12, 8], [16, 12, 13, 14])
  stroke(c, '#7a6559', 1.2, [-12, 9], [-16, 11, -15, 14])
  for (const [px, py, r] of puffs) oval(c, px, py, r, r * 0.94, '#d3c1ae', ink, 2.1)
  for (const [px, py, r] of puffs) oval(c, px, py - 0.6, r - 1.1, r * 0.88 - 1, '#f3ead9')
  oval(c, -2, -5, 8.5, 5.5, '#fbf6ea')
  oval(c, 5.5, -3.5, 6, 4.5, '#fbf6ea')
  stroke(c, '#b7a18f', 1.6, [-10, 6], [-4, 10, 3, 9, 10, 6])
  stroke(c, '#c9b6a4', 1.3, [-6, -1], [-1, 2, 5, -1])
}

function drawCap(c: Ctx) {
  local(c, 0, 1, 1, -0.15)
  const teeth = 14
  const pts: number[][] = []
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth
    const r = i % 2 === 0 ? 15.8 : 13.6
    pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.9 + 1.4])
  }
  shape(c, pts, '#892d27', ink, 1.9)
  oval(c, 0, -0.8, 12.6, 11.4, '#c74c3b', ink, 1.9)
  oval(c, 0, -0.8, 9.6, 8.6, '#d6604c', creamLight, 1.3)
  spark(c, 0, -0.8, 5.2, creamLight)
  stroke(c, '#fae0ce', 1.5, [-8, -6.5], [-3, -9.5, 4, -9.2])
  c.restore()
}

function drawThread(c: Ctx) {
  local(c, -1, 0, 1, 0.36)
  stroke(c, '#8c3f26', 1.6, [8, 4], [16, 8, 18, 1, 14, -4])
  box(c, -9.5, -10.5, 19, 21, 2, '#be683c', ink, 2)
  hatch(c, 1, -9.5, 7.5, 19, 3.8, 'rgba(62,25,14,0.25)', -0.3)
  for (let y = -8; y <= 8; y += 3.4) {
    stroke(c, '#e6a56d', 1.2, [-8.5, y], [8.5, y + 1.4])
    stroke(c, '#7a381d', 0.9, [-8.5, y + 1.6], [8.5, y + 3])
  }
  for (const fy of [-14.5, 9.5]) {
    box(c, -13.5, fy, 27, 5.2, 2.2, walnutLight, ink, 2)
    stroke(c, '#deb07a', 1.2, [-10, fy + 1.5], [9, fy + 1.5])
  }
  oval(c, 0, -14.5, 12.5, 2.8, walnut, ink, 1.5)
  oval(c, 0, -14.5, 3.2, 1.2, ink)
  stroke(c, '#e8d8b0', 1.8, [-13, -6], [13, 6])
  stroke(c, ink, 0.7, [-13, -6], [13, 6])
  oval(c, -11.5, -5.3, 1.5, 0.9, ink, '', 0, 0.45)
  c.restore()
}

function drawRibbon(c: Ctx) {
  shape(
    c,
    [
      [-3, 1],
      [-11, 6, -15, 11, -14, 15.5],
      [-9, 12.5],
      [-6, 16.5],
      [-3, 10, -1, 5, 1, 2],
    ],
    '#a43839',
    ink,
    1.9
  )
  shape(
    c,
    [
      [3, 1],
      [11, 6, 15, 11, 14, 15.5],
      [9, 12.5],
      [6, 16.5],
      [3, 10, 1, 5, -1, 2],
    ],
    '#bc4645',
    ink,
    1.9
  )
  for (const side of [-1, 1] as const) {
    shape(
      c,
      [
        [side * 2, -2],
        [side * 10, -13, side * 18, -11, side * 16.5, -2],
        [side * 15, 6, side * 8, 5, side * 2, 1],
      ],
      side < 0 ? '#c84e4a' : '#b84240',
      ink,
      2
    )
    stroke(c, '#7c2427', 1.4, [side * 4, -1], [side * 10, -2, side * 13, 0])
    stroke(c, '#f3b8aa', 1.5, [side * 5, -6], [side * 10, -9, side * 14, -6])
  }
  box(c, -4.5, -5, 9, 8.5, 3, '#d76258', ink, 1.9)
  stroke(c, '#f8cec1', 1.2, [-2.5, -3], [2.5, -3])
}

function drawBell(c: Ctx) {
  local(c, 0, 1, 1, -0.22)
  oval(c, 0, -13.5, 4.4, 4.8, brass, ink, 1.9)
  oval(c, 0, -13.5, 1.8, 2.2, '#4a2e1f', ink, 1)
  shape(
    c,
    [
      [-15.5, 8],
      [-11.5, 3],
      [-11, -11, 11, -11, 11.5, 3],
      [15.5, 8],
      [8, 11, -8, 11, -15.5, 8],
    ],
    brass,
    ink,
    2.2
  )
  shape(c, [[2, -10], [10, -8, 11, 2, 14.5, 7.5], [6, 9, 1, 9, 2, -10]], brassDark)
  hatch(c, 3, -6, 9, 12, 4, 'rgba(54,28,12,0.22)', -0.5)
  stroke(c, brassLight, 2, [-7.5, -6], [-9, -1, -10.5, 4.5])
  stroke(c, '#7a4d18', 1.5, [-11, 2.5], [0, 4.5, 11, 2.5])
  oval(c, 0, 9.2, 14, 3.8, '#4a2d1d', ink, 1.8)
  oval(c, 0, 11.2, 4.6, 4.4, brassLight, ink, 1.8)
  oval(c, -1.2, 10.2, 1.5, 1.2, '#fff7d4')
  c.restore()
}

function drawStamp(c: Ctx) {
  local(c, 0, 0, 1, -0.1)
  box(c, -14.5, -16, 29, 32, 2, '#f2e5cb', ink, 2)
  for (let x = -11; x <= 11; x += 5.5) {
    oval(c, x, -16, 1.5, 1.5, ink)
    oval(c, x, 16, 1.5, 1.5, ink)
  }
  for (let y = -11; y <= 11; y += 5.5) {
    oval(c, -14.5, y, 1.5, 1.5, ink)
    oval(c, 14.5, y, 1.5, 1.5, ink)
  }
  box(c, -11, -12.5, 22, 25, 1, '#39696f', ink, 1.4)
  box(c, -9, -10.5, 18, 21, 0.5, '', '#f2e5cb', 1)
  spark(c, 0, -1, 8.8, gold)
  spark(c, 0, -1, 4.5, '#fff3c4')
  stroke(c, 'rgba(31,23,21,0.5)', 1.1, [3, -10], [7, -12, 11, -10])
  stroke(c, 'rgba(31,23,21,0.5)', 1.1, [4, -7], [8, -9, 12, -7])
  oval(c, 8, 8.5, 3.8, 3.8, '', 'rgba(31,23,21,0.45)', 1)
  c.restore()
}

export function drawItemIcon(c: Ctx, kind: ItemId, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  switch (kind) {
    case 'cheese':
      drawCheese(c, 0, 0, 1)
      break
    case 'crumb':
      drawCrumb(c)
      break
    case 'oat':
      drawOat(c)
      break
    case 'peanut':
      drawPeanut(c)
      break
    case 'toast':
      drawToast(c)
      break
    case 'berry':
      drawBerry(c)
      break
    case 'marble':
      drawMarble(c)
      break
    case 'block':
      drawBlock(c)
      break
    case 'wheel':
      drawWheel(c)
      break
    case 'duck':
      drawDuck(c)
      break
    case 'top':
      drawTop(c)
      break
    case 'train':
      drawTrain(c)
      break
    case 'lint':
      drawLint(c)
      break
    case 'cap':
      drawCap(c)
      break
    case 'thread':
      drawThread(c)
      break
    case 'ribbon':
      drawRibbon(c)
      break
    case 'bell':
      drawBell(c)
      break
    case 'stamp':
      drawStamp(c)
      break
  }
  c.restore()
}
