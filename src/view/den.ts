import { config } from '../core/config'
import { drawMouse } from './mouse'
import {
  box,
  cheese,
  flourish,
  glow,
  gradient,
  hatch,
  ink,
  inkBox,
  local,
  oval,
  palette,
  paper,
  paperBackdrop,
  shape,
  spark,
  stroke,
  text,
  type Ctx,
} from './paint'

const outline = ink
const cream = palette.furBelly

function ear(c: Ctx, x: number, y: number, r: number, angle: number) {
  local(c, x, y, r / 50, angle)
  oval(c, 0, 0, 48, 51, gradient(c, -50, 50, palette.furLight, palette.fur, palette.furDark), outline, 4.5)
  oval(c, -1, 2, 35, 38, gradient(c, -38, 39, '#c97268', '#ebaea2'), '#7f3f3a', 2.8)
  stroke(c, '#f6dcd3', 2.5, [-25, 6], [-24, -19, -7, -21])
  stroke(c, '#ece5d8', 3.4, [-32, -28], [-21, -42, -2, -43])
  oval(c, 4, -45, 2.5, 2, cream)
  c.restore()
}

function face(c: Ctx, t: number, little = false) {
  ear(c, -63, -45, 45, -0.4)
  ear(c, 63, -52, 56, 0.38)
  const fur = gradient(c, -76, 55, '#cbc5bc', little ? '#b3aca2' : palette.fur, palette.furDark)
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
    gradient(c, 5, 75, '#f6efe2', '#e4d8c4')
  )
  stroke(c, '#ebe4d8', 3.5, [-69, -32], [-57, -55, -40, -60, -25, -63])
  stroke(c, '#837b73', 3, [58, -32], [65, -26, 68, -18])
  for (const side of [-1, 1]) {
    const x = side * 45 - 10
    oval(c, x + side * 10, 24, 16, 9, palette.cheek)
    stroke(c, '#f5c7bc', 1.8, [x + side * 10 - 6, 26], [x + side * 10 - 4, 22])
    stroke(c, '#f5c7bc', 1.8, [x + side * 10, 26], [x + side * 10 + 2, 22])
    if (little || (t + 0.1) % 4.7 < 0.16) {
      stroke(c, outline, 4.5, [x - 11, 0], [x, little ? 11 : -11, x + 11, 0])
    } else {
      oval(c, x, -4, 14, 18.5, gradient(c, -18, 15, '#191312', '#3a2a24', '#63473a'), outline, 3)
      oval(c, x - 3.5, -10, 5, 6, '#fffef7')
      oval(c, x + 5.5, -1, 2.3, 2.3, '#f7efe0')
      stroke(c, '#584e48', 3, [x - 8, -30], [x, -36, x + 5, -33])
    }
    const base = side > 0 ? 76 : -81
    stroke(c, outline, 2.6, [base, 22], [base + side * 20, 18, base + side * 40, 17])
    stroke(c, outline, 2.4, [base, 31], [base + side * 22, 34, base + side * 34, 41])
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
      '#6d292a',
      outline,
      3
    )
    oval(c, 1, 27, 8, 5, '#e2887d')
  }
  shape(
    c,
    [
      [-26, 8],
      [-18, 3, 18, 0, 27, 8],
      [26, 18, 13, 24, 0, 13],
      [-7, 22, -22, 22, -26, 8],
    ],
    cream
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
    '#2d2220',
    outline,
    3
  )
  oval(c, -4, -3, 3.6, 1.8, '#8a7a74')
  c.restore()
}

export function hero(c: Ctx, t: number) {
  oval(c, 0, 185, 116, 17, 'rgba(31,23,21,0.3)')
  local(c, 0, 185, 2.85)
  c.scale(-1, 1)
  drawMouse(c, t)
  c.restore()
}

function hotelWindow(c: Ctx, x: number, y: number, w: number, h: number, t: number) {
  inkBox(c, x - 8, y - 8, w + 16, h + 16, 4, palette.walnutDark, outline, 3.5)
  box(c, x, y, w, h, 2, gradient(c, y, y + h, '#4c6972', '#6f8e95', '#9ab2b3'), outline, 3)
  c.save()
  c.beginPath()
  c.rect(x + 2, y + 2, w - 4, h - 4)
  c.clip()
  glow(c, x + w * 0.68, y + h * 0.25, 86, 'rgba(248,225,168,0.32)')
  shape(
    c,
    [
      [x + w * 0.72, y + 26],
      [x + w * 0.54, y + 36, x + w * 0.66, y + 62, x + w * 0.84, y + 50],
      [x + w * 0.78, y + 66, x + w * 0.58, y + 67, x + w * 0.52, y + 52],
      [x + w * 0.47, y + 40, x + w * 0.57, y + 24, x + w * 0.72, y + 26],
    ],
    '#f7e9b8'
  )
  for (let i = 0; i < 14; i++) {
    const sx = x + 18 + ((i * 61) % Math.max(20, w - 36))
    const sy = y + 18 + ((i * 43) % Math.max(20, h * 0.6))
    spark(c, sx, sy, 1.6 + Math.sin(t * 1.6 + i) * 0.7, '#f7e6b8')
  }
  for (const col of [x + w * 0.34, x + w * 0.67]) stroke(c, palette.walnutDark, 5, [col, y], [col, y + h])
  for (const row of [y + h * 0.36, y + h * 0.72]) stroke(c, palette.walnutDark, 5, [x, row], [x + w, row])
  c.restore()
  for (const side of [-1, 1]) {
    const cx = side < 0 ? x - 12 : x + w + 12
    shape(
      c,
      [
        [cx, y - 10],
        [cx - side * 52, y - 10],
        [cx - side * 34, y + h * 0.56, cx - side * 20, y + h * 0.66],
        [cx - side * 46, y + h * 0.85, cx - side * 48, y + h + 18],
        [cx, y + h + 18],
      ],
      gradient(c, y, y + h, palette.burgundy, palette.burgundyDeep),
      outline,
      3
    )
    stroke(c, palette.gold, 4.5, [cx - side * 2, y + h * 0.64], [cx - side * 26, y + h * 0.68])
  }
  box(c, x - 20, y - 18, w + 40, 11, 4, palette.walnut, outline, 2.8)
}

function hotelLamp(c: Ctx, x: number, y: number, t: number) {
  local(c, x, y)
  glow(c, 0, -24, 96 + 6 * Math.sin(t * 2), 'rgba(246,204,116,0.44)')
  box(c, -16, 18, 32, 8, 3, palette.goldDeep, outline, 2.4)
  box(c, -6, -6, 12, 26, 4, palette.gold, outline, 2.4)
  shape(c, [[-28, -4], [-17, -44], [17, -44], [28, -4]], gradient(c, -44, -4, '#fbf0cc', '#e5ba68'), outline, 2.8)
  for (const dx of [-12, 0, 12]) stroke(c, 'rgba(150,94,36,0.38)', 1.5, [dx * 0.65, -42], [dx, -6])
  c.restore()
}

function pottedPlant(c: Ctx, x: number, y: number, s: number) {
  local(c, x, y, s)
  oval(c, 0, 29, 44, 11, 'rgba(31,23,21,0.28)')
  hatch(c, -48, 22, 96, 18, 6, 'rgba(31,23,21,0.16)', -0.45)
  for (let i = -3; i <= 3; i++) {
    const a = 0.36 * i
    const px = Math.sin(a) * 58
    const py = -Math.cos(a) * 74 + Math.abs(i) * 8
    oval(c, px, py, 18, 46, i % 2 ? palette.sageDark : palette.sage, outline, 2.8, a)
    stroke(c, '#83b59b', 2, [0, -10], [px * 0.9, py * 0.92])
  }
  shape(c, [[-38, -22], [38, -22], [27, 28], [-27, 28]], '#3e6963', outline, 3)
  box(c, -35, -6, 70, 8, 2, palette.gold, outline, 2)
  box(c, -44, -31, 88, 15, 4, palette.gold, outline, 3)
  c.restore()
}

function room(c: Ctx, t: number) {
  paperBackdrop(c, -600, -360, 2160, 720, 'blush')
  for (let x = -480; x < 1440; x += 68) {
    box(c, x, -320, 32, 680, 0, 'rgba(176,102,90,0.12)')
    for (let y = 30; y < 290; y += 76) {
      shape(c, [[x + 16, y - 9], [x + 23, y], [x + 16, y + 9], [x + 9, y]], 'rgba(156,82,72,0.16)')
    }
  }
  box(c, -600, 250, 2160, 110, 0, gradient(c, 250, 360, palette.walnutLight, palette.walnut, palette.walnutDark), outline, 3)
  for (let x = -480; x < 1440; x += 130) {
    box(c, x + 12, 266, 106, 76, 3, '', palette.walnutDark, 2.2)
    box(c, x + 18, 272, 94, 64, 2, '', 'rgba(229,181,75,0.28)', 1.2)
  }
  box(c, -600, 240, 2160, 16, 2, '#995f3c', outline, 2.8)
  hotelWindow(c, 534, 48, 242, 206, t)
  hotelLamp(c, 456, 232, t)
  hotelLamp(c, 846, 232, t)
  box(c, -600, 356, 2160, 520, 0, '#d7b5a1')
  const rows = [356, 392, 434, 486, 550, 630]
  for (let r = 0; r < rows.length - 1; r++) {
    const y1 = rows[r]
    const y2 = rows[r + 1]
    const spread1 = 1 + r * 0.16
    const spread2 = 1 + (r + 1) * 0.16
    for (let j = -10; j <= 14; j++) {
      const x1a = 480 + (j - 2) * 86 * spread1
      const x1b = 480 + (j - 1) * 86 * spread1
      const x2a = 480 + (j - 2) * 86 * spread2
      const x2b = 480 + (j - 1) * 86 * spread2
      const light = (r + j) % 2 === 0
      shape(
        c,
        [[x1a, y1], [x1b, y1], [x2b, y2], [x2a, y2]],
        light ? '#ecd5c0' : '#b88274',
        'rgba(31,23,21,0.38)',
        1.6
      )
    }
  }
  hatch(c, -520, 356, 2000, 18, 7, 'rgba(31,23,21,0.22)', -0.5)
  stroke(c, outline, 3.4, [-600, 356], [1560, 356])
  shape(
    c,
    [[416, 366], [834, 366], [886, 540], [364, 540]],
    gradient(c, 366, 540, '#a33c38', '#832929'),
    outline,
    3.4
  )
  shape(c, [[434, 376], [816, 376], [860, 532], [390, 532]], '', palette.gold, 2.6)
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.5) / 6
    const ly = 382 + u * 144
    const lx = 424 - u * 44
    const rx = 826 + u * 44
    for (const dx of [lx, rx]) shape(c, [[dx, ly - 6], [dx + 8, ly], [dx, ly + 6], [dx - 8, ly]], palette.gold)
  }
  oval(c, 625, 452, 130, 38, 'rgba(229,181,75,0.12)', 'rgba(229,181,75,0.38)', 1.8)
  pottedPlant(c, 458, 344, 0.72)
  pottedPlant(c, 916, 346, 0.96)
  pottedPlant(c, 34, 358, 0.92)
}

function cot(c: Ctx, t: number) {
  oval(c, 0, 44, 103, 16, 'rgba(31,23,21,0.3)')
  inkBox(c, -78, -16, 156, 61, 6, palette.walnut, outline, 3.6)
  inkBox(c, -83, -27, 166, 40, 6, palette.walnutLight, outline, 3.6)
  box(c, -76, -19, 152, 29, 4, palette.burgundyDeep)
  local(c, -3, -30 + Math.sin(t * 2) * 2, 0.48, 0.13)
  face(c, t, true)
  c.restore()
  inkBox(c, -84, 2, 168, 44, 5, palette.terracotta, outline, 3.6)
  box(c, -79, 8, 158, 31, 3, palette.burgundy, palette.gold, 1.8)
  for (const x of [-53, -25, 0, 25, 53]) spark(c, x, 23, x === 0 ? 8 : 5, palette.gold)
  for (const x of [-29, 26]) oval(c, x, 1, 10, 7, palette.furBelly, outline, 2.2)
}

function title(c: Ctx) {
  local(c, 0, 0, 1, -0.03)
  ear(c, -148, -39, 23, -0.3)
  ear(c, -96, -38, 19, 0.22)
  const letters = [...config.title]
  const fill = gradient(c, -40, 44, '#faf1de', palette.cream, '#e5cfab')
  for (const [dy, line, thickness] of [
    [8, 'rgba(31,23,21,0.45)', 16],
    [4, palette.terracottaDark, 12],
    [0, outline, 9],
  ] as const) {
    for (let i = 0; i < letters.length; i++) {
      local(c, -126 + i * 84, (i % 2 ? 2 : -2) + dy, 1, [-0.07, 0.05, -0.03, 0.08][i])
      text(c, letters[i], 0, 0, 82, fill, 'center', line, thickness)
      c.restore()
    }
  }
  cheese(c, 148, -46, 1.04)
  flourish(c, 155, 56, 0.85, false, false)
  flourish(c, -155, 56, 0.85, true, false)
  for (const [x, y, r] of [
    [-194, -18, 8],
    [-178, -41, 4],
    [186, 12, 7],
    [198, -6, 4],
    [-32, -52, 6],
  ])
    spark(c, x, y, r, paper)
  c.restore()
}

export function drawDen(c: Ctx, t: number) {
  room(c, t)
  local(c, 842, 339, 0.95)
  cot(c, t)
  c.restore()
  local(c, 600, 251, 0.98)
  hero(c, t)
  c.restore()
  const vignette = c.createRadialGradient(505, 262, 205, 505, 262, 583)
  vignette.addColorStop(0, 'rgba(42,24,20,0)')
  vignette.addColorStop(1, 'rgba(42,24,20,0.42)')
  box(c, -800, -400, 2600, 1400, 0, vignette)
  for (let i = 0; i < 18; i++) {
    const x = ((i * 229.5) % 1100) - 65 + 8 * Math.sin(t + i)
    const y = 500 - ((i * 61 + t * 6) % 520)
    const r = 1.3 + 0.7 * Math.sin(i + t * 2)
    glow(c, x, y, r * 5, 'rgba(244,212,138,0.28)')
    oval(c, x, y, r, r, 'rgba(248,231,182,0.65)')
  }
  local(c, 244, 141)
  title(c)
  c.restore()
}
