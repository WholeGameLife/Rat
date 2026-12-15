import type { Site } from '../core/config'
import { box, gold, gradient, ink, itemIcon, local, oval, paper, paw, shape, spark, stroke, type Ctx } from './paint'

function pillow(c: Ctx, x: number, y: number, side: number, scale: number) {
  local(c, x, y, scale, side * 0.22)
  const [light, base, mark] = side > 0 ? ['#fff1a1', '#ffa741', '#d46a34'] : ['#b7ecc7', '#52af9a', '#33786f']
  box(c, -63, -43, 132, 121, 32, '#5c24385e')
  box(c, -66, -57, 132, 122, 29, mark, ink, 3.5)
  box(c, -66, -61, 132, 115, 29, gradient(c, -60, 54, light, base), ink, 3)
  c.setLineDash?.([5, 5])
  box(c, -56, -51, 112, 95, 21, '', mark, 1.8)
  c.setLineDash?.([])
  for (const dx of [-1, 1]) {
    stroke(c, '#80362a55', 3, [56 * dx, -49], [39 * dx, -36])
    stroke(c, '#80362a55', 3, [55 * dx, 44], [42 * dx, 32])
  }
  paw(c, 0, -4, 2.42, mark)
  c.restore()
}

export function drawUpholstery(c: Ctx, w: number, h: number, couch: boolean, open: boolean) {
  const light = couch ? '#ff9968' : '#c4aae6'
  const mid = couch ? '#ea5c42' : '#8873b2'
  const shade = couch ? '#9b3540' : '#564a85'
  const trim = couch ? '#ffbe88' : '#f4d5e6'
  const arm = couch ? w * 0.093 : w * 0.1
  const back = h * 0.26
  const front = h - 42
  const count = couch ? 3 : 2
  const breadth = (w - 2 * arm) / count

  // Front rail and inset feet sit inside the same rectangle as the seat and armrests.
  for (const x of [24, w - 82]) box(c, x, h - 45, 58, 44, 12, '#854132', ink, 4)
  box(c, 2, 1, w - 4, h - 12, 41, shade, ink, 4)
  stroke(c, mid, 5, [53, h - 24], [w - 53, h - 24])
  box(c, 1, -8, w - 2, back + 33, 37, gradient(c, -8, back, light, mid, shade), ink, 4)
  box(c, 12, 2, w - 24, back + 10, 27, '', trim, 2.6)

  for (let i = 0; i < count; i++) {
    const x = arm + i * breadth
    const cx = x + breadth / 2
    if (i) stroke(c, shade, 3, [x, -6], [x - 6, 15, x + 5, back - 12, x, back])
    for (const dx of [-1, 1]) {
      const bx = cx + dx * breadth / 4
      oval(c, bx, back * 0.47, 15, 12, '#822b3944')
      oval(c, bx, back * 0.47 + 2, 8, 7, shade, trim, 2)
    }
    box(c, x, back + 5, breadth, front - back + 4, 24, shade, ink, 3)
    box(c, x, back - 6, breadth, front - back, 26, gradient(c, back, front, light, mid, mid, shade), ink, 3)
    box(c, x + 9, back + 3, breadth - 18, front - back - 18, 20, '', trim, 2.2)
    const cy = (front + back) / 2 - 5
    for (const side of [-1, 1]) {
      stroke(c, '#7b27374a', 3, [cx - 29, cy + 17 * side], [cx, cy - 12 * side, cx + 29, cy + 17 * side])
    }
    oval(c, cx, cy, 10, 9, shade, trim, 2)
  }
  for (const x of [0, w - arm - 4]) {
    box(c, x, 35, arm + 4, h - 61, arm / 2, shade, ink, 4)
    box(c, x, 33, arm + 4, h - 86, arm / 2, gradient(c, 33, front, light, mid), ink, 3)
    box(c, x + 10, 43, arm - 16, h - 106, arm / 2, '', trim, 3)
  }
  pillow(c, arm + breadth * 0.42, back + 41, 1, couch ? 1 : 0.92)
  pillow(c, w - arm - breadth * 0.42, back + 38, -1, couch ? 1 : 0.92)
  if (open) itemIcon(c, 'lint', arm + 11, 18, 0.84)
}

function cup(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale, -0.24)
  oval(c, 1, 6, 39, 34, '#70382f55')
  oval(c, 0, 1, 38, 33, paper, ink, 2.8)
  oval(c, 0, 1, 32, 27, '', '#4c9989', 2.5)
  oval(c, 25, 1, 11, 8, '', ink, 7)
  oval(c, 25, 1, 11, 8, '', paper, 3)
  oval(c, 0, 1, 25, 23, '#d8ae7b', ink, 2.5)
  oval(c, 0, -4, 25, 22, '#fffadf', ink, 2.5)
  oval(c, 0, -4, 20, 17, '#853e2c', '#b37146', 2)
  stroke(c, '#ffc083', 3, [-14, -9], [-9, -18, 3, -16])
  c.restore()
}

function setting(c: Ctx, x: number, y: number, scale: number, opposite: boolean) {
  local(c, x, y, scale, opposite ? Math.PI : 0)
  oval(c, 0, 3, 57, 49, '#45233248')
  oval(c, 0, 0, 56, 48, '#fff7d6', ink, 3)
  oval(c, 0, 0, 49, 41, '', '#468d81', 3)
  oval(c, 0, 0, 39, 31, '#f7dfaf', '#d9aa73', 1.5)
  stroke(c, '#fff9db', 3, [-30, 12], [-23, 26, -7, 26])
  for (const dx of [-74, 74]) {
    stroke(c, ink, 8, [dx, -12], [dx, 34])
    stroke(c, '#fff1c3', 4, [dx, -12], [dx, 34])
  }
  oval(c, 74, -22, 10, 15, '#faf3ce', ink, 2.5)
  stroke(c, ink, 4, [-82, -36], [-82, -13], [-74, -7], [-66, -13], [-66, -36])
  stroke(c, ink, 4, [-74, -36], [-74, -12])
  c.restore()
}

export function drawTable(c: Ctx, w: number, h: number, dining: boolean) {
  const radius = Math.min(h * 0.2, 34)
  box(c, 3, 4, w - 6, h - 6, radius, '#924835', ink, 4)
  box(c, 2, -7, w - 4, h - 11, radius, gradient(c, -7, h, '#ffc773', '#ce7641'), ink, 4)
  box(c, 12, 3, w - 24, h - 31, radius - 7, '', '#ffe498', 2)
  for (let i = 1; i < 4; i++) {
    const y = (h - 24) * i / 4
    stroke(c, '#90442c45', 2, [17, y], [w * 0.45, y + 3, w - 17, y])
  }
  const cy = h / 2 - 11
  if (dining) {
    const scale = Math.min(w / 570, (h - 38) / 248)
    const space = (h - 38) * 0.26
    box(c, w * 0.39, -5, w * 0.22, h - 1, 5, '#479788', ink, 2)
    for (const x of [0.41, 0.59]) stroke(c, '#aeddad', 3, [w * x, -3], [w * x, h - 8])
    for (const x of [w * 0.216, w * 0.784]) {
      setting(c, x, cy - space, scale, true)
      setting(c, x, cy + space, scale, false)
    }
    itemIcon(c, 'toast', w * 0.216, cy + space, 1.35 * scale)
    itemIcon(c, 'cheese', w * 0.784, cy - space, 1.35 * scale)
    cup(c, w / 2, cy, scale * 1.24)
  } else {
    const scale = Math.min(w / 310, (h - 34) / 135)
    local(c, w * 0.34, cy, scale, -0.16)
    box(c, -54, -47, 108, 103, 8, '#9f442e', ink, 3)
    box(c, -49, 35, 98, 14, 5, paper, ink, 2)
    box(c, -54, -52, 108, 94, 8, '#d76045', ink, 3)
    stroke(c, '#843531', 3, [-37, -50], [-37, 39])
    paw(c, 7, -5, 1.65, paper)
    c.restore()
    cup(c, w * 0.73, cy, scale * 1.37)
  }
}

function refrigerator(c: Ctx, w: number, h: number, open: boolean) {
  const split = h * 0.35
  box(c, 3, 0, w - 6, h - 2, 26, '#477579', ink, 4)
  for (const [y, height] of [[-7, split], [split, h - split - 18]]) {
    box(c, 3, y, w - 6, height, 22, gradient(c, y, y + height, '#e4f3d6', '#89c4b9'), ink, 3.5)
    stroke(c, '#ffffe5', 4, [19, y + 28], [19, y + 12, 35, y + 12], [w * 0.55, y + 12])
    box(c, 22, y + height * 0.28, 16, height * 0.52, 8, '#59918f', ink, 3)
    box(c, 22, y + height * 0.26, 16, height * 0.5, 8, paper, ink, 2.5)
  }
  local(c, w * 0.63, split * 0.48, Math.min(w / 230, h / 370), 0.15)
  box(c, -35, -34, 70, 75, 3, '#fff1ae', '#986444', 2)
  paw(c, -1, 8, 1.45, '#d0985f')
  oval(c, 0, -29, 11, 10, '#e7704e', ink, 2)
  c.restore()
  if (open) box(c, 6, split + 18, 10, h - split - 54, 4, ink)
}

function cabinetTop(c: Ctx, site: Site, w: number, h: number) {
  const scale = Math.min(w / 340, h / 124)
  local(c, w / 2, h / 2 - 4, scale)
  switch (site.id) {
    case 'L3':
      box(c, -89, -24, 178, 53, 18, '#764033', ink, 3)
      box(c, -139, -28, 278, 33, 9, '#40505c', ink, 3)
      stroke(c, '#8cabb5', 3, [-126, -20], [103, -20])
      oval(c, 114, -11, 3, 3, '#ff8448')
      break
    case 'R2':
      itemIcon(c, 'ribbon', -88, -3, 1.8)
      itemIcon(c, 'thread', -33, 8, 1.5)
      stroke(c, '#ffd88b', 3, [-21, 15], [3, 51, 68, -11, 100, 26])
      for (const x of [41, 73]) {
        oval(c, x, -13, 16, 15, x === 41 ? '#79cabb' : '#ffdf85', ink, 2)
        for (const dx of [-4, 4]) oval(c, x + dx, -13, 2, 2, ink)
      }
      break
    case 'R1':
      itemIcon(c, 'duck', -29, 2, 2.4)
      spark(c, 42, -10, 21, '#ffe495')
      spark(c, 69, 13, 10, paper)
      break
    case 'D3':
      for (const side of [-1, 1]) {
        shape(c, [[0, 0], [side * 74, -71, side * 94, 15, 0, 0]], '#ffca59', ink, 3)
      }
      box(c, -14, -14, 28, 27, 9, gold, ink, 3)
      break
    default:
      oval(c, 0, 7, 92, 36, paper, ink, 3)
      oval(c, 0, 6, 82, 29, '', '#56998a', 2)
      itemIcon(c, 'toast', -26, -4, 1.45)
      itemIcon(c, 'berry', 26, 3, 1.27)
  }
  c.restore()
}

export function drawCabinet(c: Ctx, w: number, h: number, site: Site, open: boolean) {
  if (site.id === 'K2') return refrigerator(c, w, h, open)
  const gift = site.id === 'D3'
  const cool = site.pool === 'fresh' || site.pool === 'toybox'
  const base = gift ? '#bb4943' : cool ? '#367876' : '#91482e'
  const light = gift ? '#fc9173' : cool ? '#a2e3c7' : '#f6b966'
  const top = h * 0.69
  box(c, 4, 2, w - 8, h - 4, 17, base, ink, 4)
  box(c, 2, -7, w - 4, top + 7, 18, gradient(c, -7, top, light, base), ink, 4)
  box(c, 12, 2, w - 24, top - 13, 11, '', '#fff2b985', 2)
  if (gift) {
    box(c, 5, top * 0.39, w - 10, top * 0.22, 3, gold, ink, 2)
    box(c, w / 2 - 14, -6, 28, h, 3, gold, ink, 2)
  }
  cabinetTop(c, site, w, top)
  const drawers = site.pool === 'cabinet' ? 2 : 1
  const width = (w - 24) / drawers
  const depth = h - top - 13
  for (let i = 0; i < drawers; i++) {
    const x = 12 + i * width
    const pulled = open && i === 0
    const offset = pulled ? depth * 0.37 : 0
    if (pulled) box(c, x + 3, top + 4, width - 6, depth, 6, '#4b2932', ink, 2)
    if (!gift || pulled) box(c, x + 3, top + 5 + offset, width - 6, depth - offset, 7, light, ink, 2.5)
    const handle = x + width / 2
    box(c, handle - 24, top + (depth + offset) / 2 - 1, 48, 12, 6, gold, ink, 2.5)
  }
}
