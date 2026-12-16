import type { ItemId } from '../core/config'

export type Ctx = CanvasRenderingContext2D
type Fill = string | CanvasGradient
export const ink = '#492735'
export const paper = '#fff1c8'
export const dark = '#341f2b'
export const gold = '#ffcf57'
export const tau = Math.PI * 2

// Outer cloth, trim and lining for the shop and the equipped pocket.
export const fabrics = {
  cloth: ['#338479', '#88d6ac', '#dbffcd'],
  patch: ['#ae4d37', '#f49763', '#ffe8a8'],
  saddle: ['#435e82', '#79afd0', '#d2f4ec'],
  travel: ['#814465', '#d88896', '#ffe1b5'],
} as const

export function local(c: Ctx, x: number, y: number, scale = 1, rotation = 0) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  if (rotation) c.rotate(rotation)
}

export function gradient(c: Ctx, y1: number, y2: number, ...colors: string[]) {
  const fill = c.createLinearGradient(0, y1, 0, y2)
  colors.forEach((v, i) => fill.addColorStop(i / (colors.length - 1), v))
  return fill
}

export function finish(c: Ctx, fill: Fill, line = '', weight = 2) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (line) {
    c.lineWidth = weight
    c.strokeStyle = line
    c.stroke()
  }
}

export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: Fill, line = '', weight = 2) {
  r = Math.max(0, Math.min(w * 0.5, h * 0.5, r))
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
  finish(c, fill, line, weight)
}

export function oval(
  c: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: Fill,
  line = '',
  weight = 2,
  angle = 0
) {
  c.beginPath()
  if (c.ellipse) c.ellipse(x, y, rx, ry, angle, 0, tau)
  else {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(rx, ry)
    c.arc(0, 0, 1, 0, tau)
    c.restore()
  }
  finish(c, fill, line, weight)
}

export function glow(c: Ctx, x: number, y: number, radius: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(255,155,57,0)')
  oval(c, x, y, radius, radius, g)
}

// Each segment is an endpoint, or one/two control points followed by the endpoint.
export function shape(c: Ctx, segments: number[][], fill: Fill, line = '', weight = 2) {
  c.beginPath()
  c.moveTo(segments[0][0], segments[0][1])
  for (let i = 1; i < segments.length; i++) {
    const [x, y, a, b, d, e] = segments[i]
    if (a === undefined) c.lineTo(x, y)
    else if (d === undefined) c.quadraticCurveTo(x, y, a, b)
    else c.bezierCurveTo(x, y, a, b, d, e)
  }
  if (fill) c.closePath()
  finish(c, fill, line, weight)
}

export function stroke(c: Ctx, line: string, weight: number, ...segments: number[][]) {
  shape(c, segments, '', line, weight)
}

export function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  size: number,
  color: Fill = paper,
  align: CanvasTextAlign = 'center',
  outline = '',
  weight = 3,
  maxWidth = 1300
) {
  c.font = `bold ${size}px Nunito, "Microsoft YaHei", "PingFang SC", sans-serif`
  c.textAlign = align
  c.textBaseline = 'middle'
  if (outline) {
    c.lineWidth = weight
    c.strokeStyle = outline
    c.strokeText(s, x, y, maxWidth)
  }
  c.fillStyle = color
  c.fillText(s, x, y, maxWidth)
}

export function spark(c: Ctx, x: number, y: number, r: number, color = '#fff4ab') {
  local(c, x, y, r)
  shape(
    c,
    [
      [0, -1.3],
      [0.1, -0.15, 1, 0],
      [0.1, 0.15, 0, 1.3],
      [-0.1, 0.15, -1, 0],
      [-0.1, -0.15, 0, -1.3],
    ],
    color
  )
  c.restore()
}

export function paw(c: Ctx, x: number, y: number, scale: number, color: string) {
  local(c, x, y, scale, -0.24)
  oval(c, -9, -3, 3.5, 4.7, color, '', 0, -0.5)
  oval(c, 0, -8, 3.7, 5, color)
  oval(c, 9, -3, 3.5, 4.7, color, '', 0, 0.5)
  shape(
    c,
    [
      [-9, 8],
      [-9, 4, -4, -1, 0, -1],
      [4, -1, 9, 4, 9, 8],
      [9, 15, 2, 10, 0, 11],
      [-3, 10, -9, 15, -9, 8],
    ],
    color
  )
  c.restore()
}

export function coin(c: Ctx, x: number, y: number, r: number) {
  local(c, x, y, r / 16)
  oval(c, 0, 1, 16, 16, '#ea8824', '#713519')
  oval(c, 0, -1, 15, 15, '#ffd54c', '#fff4a5', 1.6)
  oval(c, 0, -1, 11.4, 11.4, '#ffb633', '#dd781b', 1.5)
  oval(c, 0, -1, 3.8, 8, '#ffea86', '#ce731e', 1.5, 0.54)
  stroke(c, '#fff9ba', 2.4, [-12, -5], [-11, -10, -5, -13])
  c.restore()
}

export function pack(c: Ctx, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  box(c, -6, -21, 12, 10, 5, '#a56436', ink, 2.6)
  box(c, -17, -15, 34, 34, 8, '#418579', ink, 2.6)
  box(c, -17, -16, 34, 18, 6, '#6bc4a4', ink, 2.4)
  stroke(c, '#bcf2bc', 2, [-13, -10], [-13, -13, -7, -13])
  box(c, -11, 6, 22, 9, 3, '#59b498', ink, 1.6)
  box(c, -4, -4, 8, 10, 2, '#ffca62', ink, 2)
  c.restore()
}

export function cheese(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  shape(
    c,
    [
      [-19, -4],
      [7, -16],
      [18, -13, 19, -5],
      [19, 12],
      [-19, 15],
    ],
    '#ffb327',
    '#804026',
    2.4
  )
  shape(
    c,
    [
      [-19, -4],
      [7, -16],
      [17, -13, 19, -5],
      [-19, -3],
    ],
    '#ffed85',
    '#a76020',
    1.5
  )
  for (const [a, b, r] of [
    [-10, 4, 3.4],
    [1, 9, 2.5],
    [11, 3, 4.4],
    [6, -10, 2.4],
  ]) {
    oval(c, a, b, r, r * 0.88, '#e28723', '#ffd950', 1)
  }
  c.restore()
}

export function itemIcon(c: Ctx, kind: ItemId, x: number, y: number, scale = 1) {
  local(c, x, y, scale)
  const brown = '#7c4128'
  switch (kind) {
    case 'cheese':
      cheese(c, 0, 0, 1)
      break
    case 'lint': {
      const clouds = [
        [-10, 2, 8],
        [6, 2, 11],
        [-3, -6, 10],
        [-4, 6, 10],
        [12, 5, 6],
      ]
      for (const [a, b, r] of clouds) oval(c, a, b, r, r, '#d7c5bc', '#795349', 2.5)
      for (const [a, b, r] of clouds) oval(c, a, b - 0.4, r, r - 0.6, '#fffcef')
      stroke(c, '#e0cfc1', 2, [-9, 4], [-4, 9, 1, 3], [7, 7, 9, 1])
      break
    }
    case 'crumb':
      shape(
        c,
        [
          [-14, -10],
          [-2, -16],
          [8, -12],
          [6, -6, 14, -4],
          [12, 3, 17, 4],
          [11, 13],
          [0, 16],
          [-12, 12],
          [-17, 0],
        ],
        '#f3a344',
        brown,
        2.5
      )
      for (const [a, b] of [
        [-10, -4],
        [-3, 8],
        [6, 2],
        [-1, -9],
        [14, -11],
        [19, -7],
      ])
        oval(c, a, b, 2.4, 2.4, '#8e4927')
      break
    case 'marble':
    case 'wheel':
    case 'cap':
      oval(c, 0, 0, 16, 16, kind === 'wheel' ? '#456169' : kind === 'cap' ? '#e55b47' : '#44b2d6', ink, 2.5)
      oval(c, -1, -1, 10, 10, kind === 'wheel' ? '#f7c258' : '#ffffff44', '#ffedc6', 2)
      oval(c, -6, -7, 4, 2.5, '#fffce8', '', 0, -0.6)
      break
    case 'thread':
    case 'ribbon':
      c.rotate(0.43)
      box(c, -10, -13, 20, 26, 2, kind === 'thread' ? '#cd8550' : '#e77977', brown)
      for (let i = -8; i < 10; i += 5) stroke(c, '#ffce98', 1.5, [-9, i], [9, i + 2])
      for (const i of [-15, 10]) box(c, -14, i, 28, 6, 2, '#efb364', brown)
      break
    case 'oat':
    case 'peanut':
    case 'berry':
      for (const [a, b, angle] of [
        [-8, 0, -0.6],
        [7, -5, 0.6],
        [3, 9, 1.4],
      ]) {
        oval(
          c,
          a,
          b,
          6,
          10,
          kind === 'berry' ? '#c55668' : kind === 'peanut' ? '#ca8442' : '#ffd270',
          brown,
          1.8,
          angle
        )
        oval(c, a - 1, b - 2, 1, 5, '#fff1bd', '', 1, angle)
      }
      break
    case 'train':
      box(c, -17, -4, 34, 14, 3, '#d96148', ink)
      box(c, 1, -16, 15, 17, 3, '#4eb9ac', ink)
      box(c, -15, -12, 8, 9, 1, '#f4ac39', ink)
      for (const i of [-10, 9]) oval(c, i, 11, 6, 6, gold, ink, 2.5)
      break
    case 'stamp':
    case 'block':
    case 'toast':
      c.rotate(-0.12)
      box(c, -15, -15, 30, 30, kind === 'toast' ? 9 : 2, kind === 'block' ? '#5dbda0' : '#ffdd89', brown, 3)
      if (kind === 'toast') box(c, -10, -10, 20, 20, 6, '#fff4cc')
      else if (kind === 'block') text(c, 'A', 0, 0, 21, paper)
      else spark(c, 0, 0, 11, '#eb6d3e')
      break
    case 'duck':
      oval(c, 0, 5, 17, 10, '#ffda47', brown)
      oval(c, -6, -6, 10, 10, '#ffda47', brown)
      oval(c, -16, -4, 5, 3, '#fb7f36', brown, 1.5)
      oval(c, -8, -8, 2, 2, ink)
      break
    case 'bell':
    case 'top':
      c.rotate(kind === 'top' ? 3.4 : -0.25)
      oval(c, 0, -10, 5, 7, gold, brown)
      shape(
        c,
        [
          [-17, 9],
          [-12, 3],
          [-11, -16, 11, -16, 12, 3],
          [17, 9],
        ],
        kind === 'top' ? '#db5b45' : gold,
        brown
      )
      oval(c, 0, 10, 17, 4, brown, ink)
      oval(c, 0, 12, 5, 5, gold, brown)
      break
  }
  c.restore()
}
