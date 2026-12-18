import type { Site } from '../core/config'
import {
  box,
  hatch,
  ink,
  inkBox,
  itemIcon,
  local,
  oval,
  palette,
  paper,
  paw,
  shape,
  spark,
  stroke,
  type Ctx,
} from './paint'

const wood = {
  walnut: '#75462c',
  walnutLight: '#975e3c',
  walnutDark: '#4d2b1b',
  walnutDeep: '#331c12',
  pumpkin: '#b46938',
  pumpkinLight: '#cd834c',
  pumpkinDark: '#874924',
} as const

const fabric = {
  rust: '#a33c34',
  rustLight: '#bc5245',
  rustDark: '#742623',
  rustDeep: '#521a1a',
  peacock: '#3f7376',
  peacockLight: '#5a9093',
  peacockDark: '#2b5156',
  peacockDeep: '#1d383d',
  cream: '#efe3cc',
  creamShade: '#dcc8a8',
} as const

const brass = {
  main: '#d9a84e',
  light: '#edd086',
  dark: '#9b6e24',
} as const

function woodGrain(c: Ctx, x: number, y: number, width: number, height: number, lines: number, color = 'rgba(42,22,14,0.28)') {
  if (width < 28 || height < 10) return
  for (let idx = 1; idx <= lines; idx++) {
    const lineY = y + (height * idx) / (lines + 1)
    const bend = (idx % 2 ? 1 : -1) * Math.min(3, height * 0.08)
    stroke(c, color, 1.4, [x + 8, lineY], [x + width * 0.35, lineY + bend, x + width * 0.68, lineY - bend, x + width - 8, lineY])
  }
}

function stitchRect(c: Ctx, x: number, y: number, width: number, height: number, radius: number, color: string) {
  if (width <= 12 || height <= 12) return
  c.save()
  c.setLineDash?.([4, 4])
  box(c, x, y, width, height, radius, '', color, 1.5)
  c.setLineDash?.([])
  c.restore()
}

function brassStuds(c: Ctx, startX: number, y: number, endX: number, step = 18) {
  if (endX <= startX + 8) return
  const count = Math.max(2, Math.floor((endX - startX) / step))
  for (let idx = 0; idx <= count; idx++) {
    const sx = startX + ((endX - startX) * idx) / count
    oval(c, sx, y, 2.3, 2.3, brass.main, ink, 1.1)
  }
}

function brassScroll(c: Ctx, cx: number, cy: number, span: number, jewelColor: string = fabric.peacock) {
  const half = Math.max(18, Math.min(span * 0.42, 72))
  const scale = Math.min(1, half / 46)
  local(c, cx, cy, scale)
  // Symmetrical S-scroll tendrils inspired by the vintage hotel desk drawers.
  for (const side of [-1, 1]) {
    stroke(
      c,
      ink,
      4.2,
      [side * 12, 0],
      [side * 22, -10, side * 34, -8, side * 40, -1],
      [side * 44, 5, side * 35, 11, side * 29, 6]
    )
    stroke(
      c,
      brass.main,
      2.2,
      [side * 12, 0],
      [side * 22, -10, side * 34, -8, side * 40, -1],
      [side * 44, 5, side * 35, 11, side * 29, 6]
    )
    stroke(c, ink, 3.2, [side * 16, 4], [side * 23, 11, side * 31, 9])
    stroke(c, brass.light, 1.5, [side * 16, 4], [side * 23, 11, side * 31, 9])
  }
  shape(c, [[0, -10], [11, 0], [0, 10], [-11, 0]], brass.main, ink, 2)
  shape(c, [[0, -5.5], [6, 0], [0, 5.5], [-6, 0]], jewelColor, ink, 1.3)
  c.restore()
}

function keyholePlate(c: Ctx, cx: number, cy: number, scale = 1) {
  local(c, cx, cy, scale)
  oval(c, 0, 0, 6.5, 8.5, brass.main, ink, 1.7)
  oval(c, 0, -2, 2.1, 2.1, ink)
  shape(c, [[-1.5, -1], [1.5, -1], [2.4, 4.5], [-2.4, 4.5]], ink)
  c.restore()
}

function bailPull(c: Ctx, cx: number, cy: number, width: number) {
  const half = Math.max(12, Math.min(width, 28))
  inkBox(c, cx - half, cy - 4, half * 2, 8, 3, brass.main, ink, 1.8)
  for (const side of [-1, 1]) oval(c, cx + side * (half - 5), cy, 3.2, 3.2, brass.light, ink, 1.3)
  stroke(c, ink, 4.2, [cx - half + 6, cy + 2], [cx - half + 9, cy + 9, cx + half - 9, cy + 9, cx + half - 6, cy + 2])
  stroke(c, brass.light, 2, [cx - half + 6, cy + 2], [cx - half + 9, cy + 9, cx + half - 9, cy + 9, cx + half - 6, cy + 2])
}

function throwPillow(c: Ctx, x: number, y: number, tilt: number, scale: number, warm: boolean) {
  local(c, x, y, scale, tilt)
  const body = warm ? wood.pumpkinLight : fabric.cream
  const shade = warm ? wood.pumpkinDark : fabric.creamShade
  const accent = warm ? fabric.rustDark : fabric.peacockDark
  // Plump pinched cushion silhouette with corner tassels.
  shape(
    c,
    [
      [-26, -22],
      [0, -28, 26, -22],
      [30, 0, 26, 20],
      [0, 25, -26, 20],
      [-30, 0, -26, -22],
    ],
    body,
    ink,
    2.4
  )
  hatch(c, -25, 8, 50, 14, 5, 'rgba(31,23,21,0.16)', -0.5)
  stitchRect(c, -20, -17, 40, 34, 6, shade)
  for (const sx of [-26, 26]) {
    for (const sy of [-21, 20]) oval(c, sx, sy, 3.6, 3.6, brass.main, ink, 1.4)
  }
  if (warm) {
    paw(c, 0, 0, 0.88, accent)
  } else {
    shape(c, [[0, -10], [11, 0], [0, 10], [-11, 0]], accent, ink, 1.5)
    oval(c, 0, 0, 3.5, 3.5, brass.main, ink, 1.1)
  }
  c.restore()
}

function turnedFoot(c: Ctx, cx: number, topY: number, bottomY: number, width: number, fill: string = wood.walnutDark) {
  const height = Math.max(8, bottomY - topY)
  const half = width * 0.5
  shape(
    c,
    [
      [cx - half, topY],
      [cx + half, topY],
      [cx + half * 0.84, topY + height * 0.55],
      [cx + half * 0.58, bottomY],
      [cx - half * 0.58, bottomY],
      [cx - half * 0.84, topY + height * 0.55],
    ],
    fill,
    ink,
    2.4
  )
  box(c, cx - half * 0.62, bottomY - Math.max(4, height * 0.24), half * 1.24, Math.max(4, height * 0.24), 1.5, brass.main, ink, 1.4)
}

export function drawUpholstery(c: Ctx, w: number, h: number, couch: boolean, open: boolean) {
  const topWash = couch ? fabric.rustLight : fabric.peacockLight
  const main = couch ? fabric.rust : fabric.peacock
  const frontShade = couch ? fabric.rustDark : fabric.peacockDark
  const deep = couch ? fabric.rustDeep : fabric.peacockDeep
  const piping = couch ? brass.light : fabric.cream
  const railWood = couch ? wood.walnut : wood.pumpkinDark
  const railLight = couch ? wood.walnutLight : wood.pumpkin

  const armW = Math.max(24, Math.min(w * 0.125, 56))
  const legH = Math.max(14, Math.min(h * 0.13, 28))
  const railH = Math.max(14, Math.min(h * 0.1, 22))
  const railY = h - legH - railH
  const seatFrontH = Math.max(22, h * 0.22)
  const seatEdgeY = railY - seatFrontH
  const seatTopY = Math.max(h * 0.34, seatEdgeY - h * 0.18)
  const backTopY = 2
  const backH = seatTopY - backTopY + 12
  const count = w >= 330 ? 3 : 2
  const seatW = (w - armW * 2) / count

  // Grounded shadow band under the frame between legs.
  box(c, armW * 0.6, h - legH * 0.45, w - armW * 1.2, legH * 0.45, 4, 'rgba(31,23,21,0.22)')
  hatch(c, armW * 0.7, railY + railH, w - armW * 1.4, legH - 2, 6, 'rgba(31,23,21,0.18)', -0.5)

  // Four turned walnut feet aligned strictly to bottom y = h.
  const footW = Math.max(16, Math.min(26, armW * 0.56))
  turnedFoot(c, armW * 0.62, railY + railH - 4, h, footW, wood.walnutDark)
  turnedFoot(c, w - armW * 0.62, railY + railH - 4, h, footW, wood.walnutDark)
  if (w >= 320) {
    turnedFoot(c, w * 0.5, railY + railH - 3, h - 2, footW * 0.85, wood.walnutDeep)
  }

  // Tall vintage hotel tufted backrest elevation (visible front face + narrow carved top molding).
  inkBox(c, armW * 0.45, backTopY, w - armW * 0.9, backH, 14, main, ink, 3.2)
  // Carved walnut crown rail along the top of the backrest.
  inkBox(c, armW * 0.58, backTopY - 2, w - armW * 1.16, Math.max(11, h * 0.065), 6, railLight, ink, 2.5)
  stroke(c, brass.light, 1.5, [armW * 0.85, backTopY + 2], [w - armW * 0.85, backTopY + 2])
  // Subtle top bevel & stitched inner border on backrest.
  stitchRect(c, armW * 0.72, backTopY + 13, w - armW * 1.44, Math.max(14, seatTopY - backTopY - 18), 8, piping)
  hatch(c, armW * 0.6, seatTopY - 12, w - armW * 1.2, 14, 6, 'rgba(31,23,21,0.18)', -0.5)

  // Diamond Chesterfield tufting across backrest panels.
  for (let idx = 0; idx < count; idx++) {
    const panelX = armW + idx * seatW
    const panelCenterX = panelX + seatW * 0.5
    if (idx > 0) stroke(c, deep, 2.4, [panelX, backTopY + 12], [panelX, seatTopY])
    const tuftY = backTopY + (seatTopY - backTopY) * 0.52
    for (const side of [-1, 1]) {
      const bx = panelCenterX + side * seatW * 0.24
      stroke(c, deep, 1.6, [bx - 12, tuftY - 10], [bx, tuftY], [bx + 12, tuftY - 10])
      stroke(c, deep, 1.6, [bx - 12, tuftY + 10], [bx, tuftY], [bx + 12, tuftY + 10])
      oval(c, bx, tuftY, 4.5, 4.5, brass.main, ink, 1.6)
    }
  }

  // Narrower foreshortened seat cushion tops + tall front elevation faces.
  for (let idx = 0; idx < count; idx++) {
    const cx = armW + idx * seatW
    // Foreshortened top surface.
    inkBox(c, cx + 1, seatTopY, seatW - 2, seatEdgeY - seatTopY + 6, 8, topWash, ink, 2.6)
    stitchRect(c, cx + 8, seatTopY + 5, seatW - 16, Math.max(8, seatEdgeY - seatTopY - 8), 5, piping)
    // Small hand-drawn fabric brushstrokes on seat top.
    stroke(c, 'rgba(31,23,21,0.16)', 1.5, [cx + seatW * 0.25, seatTopY + 8], [cx + seatW * 0.45, seatTopY + 11])
    stroke(c, 'rgba(255,245,224,0.22)', 1.4, [cx + seatW * 0.56, seatEdgeY - 7], [cx + seatW * 0.78, seatEdgeY - 7])
    // Front vertical face of boxed cushion.
    inkBox(c, cx + 1, seatEdgeY, seatW - 2, seatFrontH, 7, frontShade, ink, 2.8)
    hatch(c, cx + 4, seatEdgeY + seatFrontH - 11, seatW - 8, 9, 5, 'rgba(31,23,21,0.22)', -0.5)
    stroke(c, piping, 2, [cx + 7, seatEdgeY + 3], [cx + seatW - 7, seatEdgeY + 3])
    // Subtle vertical tuck lines on cushion front.
    stroke(c, deep, 1.5, [cx + seatW * 0.5, seatEdgeY + 6], [cx + seatW * 0.5, seatEdgeY + seatFrontH - 6])
    oval(c, cx + seatW * 0.5, seatEdgeY + seatFrontH * 0.5, 3.2, 3.2, brass.main, ink, 1.2)
  }

  // Carved walnut base rail with brass tacks and center medallion.
  inkBox(c, armW * 0.4, railY, w - armW * 0.8, railH, 4, railWood, ink, 2.8)
  woodGrain(c, armW * 0.5, railY, w - armW, railH, 1)
  brassStuds(c, armW + 10, railY + railH * 0.5, w - armW - 10, 22)
  shape(
    c,
    [
      [w * 0.5, railY + 3],
      [w * 0.5 + 11, railY + railH * 0.5],
      [w * 0.5, railY + railH - 3],
      [w * 0.5 - 11, railY + railH * 0.5],
    ],
    brass.main,
    ink,
    1.6
  )

  // Rolled left and right armrests seen in front elevation (foreshortened top + spiral scroll face).
  const armTopY = seatTopY - Math.min(20, h * 0.08)
  const armBottomY = railY + railH * 0.72
  for (const side of [0, 1]) {
    const ax = side === 0 ? 2 : w - armW - 2
    // Side-top roll receding toward backrest.
    inkBox(c, ax, armTopY, armW, armBottomY - armTopY, armW * 0.34, main, ink, 3)
    // Narrow lighter top strip on armrest.
    box(c, ax + 4, armTopY + 3, armW - 8, Math.max(10, (seatEdgeY - armTopY) * 0.45), armW * 0.22, topWash)
    // Carved walnut front scroll plate + brass stud curve on armrest front face.
    const faceY = seatEdgeY - 4
    const faceH = armBottomY - faceY
    inkBox(c, ax + 3, faceY, armW - 6, faceH, 7, frontShade, ink, 2.4)
    hatch(c, ax + 5, faceY + faceH - 12, armW - 10, 10, 5, 'rgba(31,23,21,0.2)', -0.5)
    oval(c, ax + armW * 0.5, faceY + faceH * 0.34, armW * 0.31, armW * 0.31, railLight, ink, 2.2)
    oval(c, ax + armW * 0.5, faceY + faceH * 0.34, armW * 0.14, armW * 0.14, brass.main, ink, 1.4)
    stitchRect(c, ax + 6, faceY + 5, armW - 12, faceH - 10, 5, piping)
  }

  // Two angled vintage throw pillows nestled on the seat.
  const pillowScale = Math.min(1.05, w / 340, h / 210)
  const pillowY = seatTopY + (seatEdgeY - seatTopY) * 0.32
  throwPillow(c, armW + seatW * 0.42, pillowY, -0.18, pillowScale, true)
  throwPillow(c, w - armW - seatW * 0.42, pillowY + 2, 0.17, pillowScale * 0.94, false)

  // Open state: cotton lint & loose brass button tucked out of cushion crease.
  if (open) {
    itemIcon(c, 'lint', armW + seatW * 0.78, seatEdgeY - 4, 0.76)
    oval(c, armW + seatW * 0.22, seatEdgeY + 8, 4, 4, brass.main, ink, 1.4)
  }
}

function elevationTeacup(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 10, 22, 7.5, fabric.creamShade, ink, 2)
  oval(c, 0, 9, 17, 5, fabric.cream, fabric.peacock, 1.5)
  // Cup handle.
  oval(c, 13, 0, 6.5, 5.5, '', ink, 4.4)
  oval(c, 13, 0, 6.5, 5.5, '', fabric.cream, 2)
  // Cup body in elevation.
  shape(c, [[-13, -7], [13, -7], [10, 7], [-10, 7]], fabric.cream, ink, 2.2)
  stroke(c, brass.main, 2, [-11, -2], [11, -2])
  oval(c, 0, -7, 13, 4.2, '#6d3926', ink, 1.8)
  // Gentle steam curl.
  stroke(c, 'rgba(245,235,216,0.75)', 1.7, [-3, -13], [-7, -20, 2, -23, -2, -29])
  c.restore()
}

function candyJar(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 16, 17, 6, 'rgba(31,23,21,0.22)')
  oval(c, 0, 1, 18, 16, '#c7dfe0', ink, 2.4)
  // Colorful vintage bonbons inside the glass jar.
  for (const [cx, cy, color] of [
    [-7, 6, fabric.rust],
    [2, 8, brass.main],
    [9, 4, fabric.peacock],
    [-3, -1, '#d97a64'],
    [6, -3, '#72a889'],
    [-9, -2, brass.light],
    [0, -6, fabric.rustLight],
  ] as const) {
    oval(c, cx, cy, 4.4, 3.8, color, ink, 1.3)
  }
  stroke(c, 'rgba(255,255,255,0.75)', 2, [-12, -5], [-11, 2, -8, 6])
  box(c, -11, -18, 22, 6, 2.5, brass.main, ink, 2)
  oval(c, 0, -21, 5, 4, brass.light, ink, 1.8)
  spark(c, 18, -14, 5.5, paper)
  c.restore()
}

function candlestick(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 12, 12, 4.2, brass.dark, ink, 1.8)
  box(c, -3, -6, 6, 17, 2, brass.main, ink, 1.8)
  oval(c, 0, -6, 8, 3, brass.light, ink, 1.6)
  box(c, -3.5, -24, 7, 18, 1.5, fabric.cream, ink, 1.7)
  shape(c, [[0, -34], [4.2, -26], [0, -23], [-4.2, -26]], '#f4d275', ink, 1.4)
  c.restore()
}

function elevationPlate(c: Ctx, x: number, y: number, scale: number, kind?: 'toast' | 'cheese') {
  local(c, x, y, scale)
  oval(c, 0, 2, 26, 10, fabric.creamShade, ink, 2.2)
  oval(c, 0, 0, 25, 9, fabric.cream, ink, 2)
  oval(c, 0, 0, 19, 6.2, '', fabric.peacock, 1.6)
  if (kind) itemIcon(c, kind, 0, -4, 0.72)
  c.restore()
}

export function drawTable(c: Ctx, w: number, h: number, dining: boolean) {
  const topH = Math.max(30, h * (dining ? 0.36 : 0.34))
  const lipH = Math.max(10, Math.min(16, h * 0.07))
  const apronH = Math.max(22, h * 0.22)
  const apronY = topH + lipH - 2
  const legTopY = apronY + apronH - 4
  const legW = Math.max(14, Math.min(24, w * 0.065))
  const inset = Math.max(16, w * 0.075)

  // Floor shadow & pen hatching beneath the table legs.
  box(c, inset + 4, h - 10, w - (inset + 4) * 2, 10, 4, 'rgba(31,23,21,0.22)')
  hatch(c, inset + legW, legTopY + 2, w - (inset + legW) * 2, Math.max(10, h - legTopY - 8), 7, 'rgba(31,23,21,0.12)', -0.5)

  // Recessed rear legs for authentic 2.5D elevation depth.
  for (const side of [0, 1]) {
    const rearX = side === 0 ? inset + legW * 1.15 : w - inset - legW * 1.15
    turnedFoot(c, rearX, legTopY - 2, h - 8, legW * 0.82, wood.walnutDeep)
  }

  // Lower stretcher rail or slatted magazine shelf connecting the legs.
  const shelfY = legTopY + (h - legTopY) * 0.52
  inkBox(c, inset + legW * 0.5, shelfY, w - inset * 2 - legW, Math.max(10, h * 0.065), 3, wood.walnutDark, ink, 2.2)
  if (!dining) {
    stroke(c, brass.main, 1.4, [inset + legW, shelfY + 4], [w - inset - legW, shelfY + 4])
  }

  // Prominent front turned walnut legs grounded at y = h.
  turnedFoot(c, inset + legW * 0.5, legTopY - 3, h, legW, wood.walnut)
  turnedFoot(c, w - inset - legW * 0.5, legTopY - 3, h, legW, wood.walnut)
  if (dining && w >= 480) {
    turnedFoot(c, w * 0.5, legTopY - 3, h, legW * 0.9, wood.walnutDark)
  }

  // Carved walnut front apron beneath tabletop lip.
  inkBox(c, inset * 0.65, apronY, w - inset * 1.3, apronH, 4, wood.walnut, ink, 2.8)
  hatch(c, inset * 0.7, apronY + 1, w - inset * 1.4, Math.min(11, apronH * 0.42), 5, 'rgba(31,23,21,0.24)', -0.5)
  woodGrain(c, inset * 0.75, apronY, w - inset * 1.5, apronH, 2)
  if (dining) {
    const bays = w >= 440 ? 3 : 2
    const bayW = (w - inset * 1.7) / bays
    for (let idx = 0; idx < bays; idx++) {
      const bx = inset * 0.85 + idx * bayW
      box(c, bx + 5, apronY + 5, bayW - 10, apronH - 10, 3, '', wood.walnutDark, 1.8)
      brassScroll(c, bx + bayW * 0.5, apronY + apronH * 0.52, bayW * 0.72, fabric.rust)
    }
  } else {
    // Small central tea-table drawer with brass pull and carved side brackets.
    const drawerW = Math.min(w * 0.44, 130)
    const drawerX = (w - drawerW) * 0.5
    inkBox(c, drawerX, apronY + 4, drawerW, apronH - 8, 3, wood.pumpkin, ink, 2.2)
    bailPull(c, w * 0.5, apronY + apronH * 0.5, drawerW * 0.28)
    for (const side of [-1, 1]) {
      const sx = w * 0.5 + side * (drawerW * 0.5 + 16)
      if (sx > inset + 8 && sx < w - inset - 8) oval(c, sx, apronY + apronH * 0.5, 3.5, 3.5, brass.main, ink, 1.3)
    }
  }

  // Narrow foreshortened tabletop (slight perspective trapezoid) + thick beveled front lip.
  const backInset = Math.min(18, w * 0.04)
  shape(
    c,
    [
      [backInset, 2],
      [w - backInset, 2],
      [w - 2, topH],
      [2, topH],
    ],
    dining ? wood.walnutLight : wood.pumpkinLight,
    ink,
    3.2
  )
  woodGrain(c, backInset + 8, 4, w - backInset * 2 - 16, topH - 6, 3)
  // Inlaid brass hairline border on tabletop.
  shape(
    c,
    [
      [backInset + 9, 8],
      [w - backInset - 9, 8],
      [w - 11, topH - 6],
      [11, topH - 6],
    ],
    '',
    'rgba(217,168,78,0.6)',
    1.5
  )
  // Beveled front lip.
  inkBox(c, 2, topH - 1, w - 4, lipH, 3, wood.walnutDark, ink, 2.8)
  stroke(c, 'rgba(237,208,134,0.45)', 1.5, [8, topH + 2], [w - 8, topH + 2])

  // Embroidered runner draping from the narrow top down over the front apron!
  const runnerW = Math.min(w * 0.24, dining ? 132 : 92)
  const runnerX = (w - runnerW) * 0.5
  const runnerFill = dining ? fabric.rust : fabric.peacock
  const runnerTrim = brass.main
  const drapeEnd = apronY + apronH + Math.min(16, (h - legTopY) * 0.28)
  shape(
    c,
    [
      [runnerX + 4, 2],
      [runnerX + runnerW - 4, 2],
      [runnerX + runnerW, topH],
      [runnerX, topH],
    ],
    runnerFill,
    ink,
    2
  )
  shape(
    c,
    [
      [runnerX, topH],
      [runnerX + runnerW, topH],
      [runnerX + runnerW, drapeEnd - 10],
      [w * 0.5, drapeEnd],
      [runnerX, drapeEnd - 10],
    ],
    dining ? fabric.rustDark : fabric.peacockDark,
    ink,
    2.2
  )
  stitchRect(c, runnerX + 5, topH + 4, runnerW - 10, Math.max(10, drapeEnd - topH - 16), 2, runnerTrim)
  shape(
    c,
    [
      [w * 0.5, drapeEnd - 18],
      [w * 0.5 + 7, drapeEnd - 11],
      [w * 0.5, drapeEnd - 4],
      [w * 0.5 - 7, drapeEnd - 11],
    ],
    brass.light,
    ink,
    1.3
  )
  oval(c, w * 0.5, drapeEnd + 2, 3.5, 4.5, brass.main, ink, 1.3)

  // Charming mini elevation props resting cleanly on the narrow tabletop.
  const propY = topH * 0.52
  const propScale = Math.min(1.08, w / 280, topH / 46)
  if (dining) {
    elevationPlate(c, w * 0.2, propY + 2, propScale, 'toast')
    elevationPlate(c, w * 0.8, propY + 2, propScale, 'cheese')
    if (w >= 440) {
      elevationPlate(c, w * 0.34, propY - 4, propScale * 0.88)
      elevationPlate(c, w * 0.66, propY - 4, propScale * 0.88)
    }
    candlestick(c, w * 0.5, propY + 4, propScale * 0.95)
  } else {
    // Vintage hardcover hotel book + apothecary candy jar + teacup!
    local(c, w * 0.25, propY + 3, propScale * 0.92, -0.06)
    inkBox(c, -24, -10, 48, 20, 3, fabric.rust, ink, 2)
    box(c, -21, 4, 42, 6, 1.5, fabric.cream, ink, 1.4)
    stroke(c, brass.main, 2, [-14, -9], [-14, 4])
    paw(c, 5, -3, 0.55, brass.light)
    c.restore()
    candyJar(c, w * 0.54, propY - 2, propScale * 0.95)
    elevationTeacup(c, w * 0.8, propY + 3, propScale * 0.84)
  }
}

function refrigerator(c: Ctx, w: number, h: number, open: boolean) {
  const topH = Math.max(18, h * 0.13)
  const baseH = Math.max(14, h * 0.08)
  const bodyY = topH
  const bodyH = h - topH - baseH
  const splitY = bodyY + bodyH * 0.36
  const enamelTop = '#dce4d4'
  const enamelFront = '#b9ccc2'
  const trimTeal = fabric.peacock

  // Short grounded plinth feet aligned to y = h.
  box(c, 12, h - baseH, w - 24, baseH, 3, fabric.peacockDeep, ink, 2.6)
  turnedFoot(c, 24, h - baseH - 2, h, 18, wood.walnutDark)
  turnedFoot(c, w - 24, h - baseH - 2, h, 18, wood.walnutDark)

  // Main matte vintage enamel body.
  inkBox(c, 4, bodyY, w - 8, bodyH, 10, trimTeal, ink, 3.2)
  // Narrow curved roof surface.
  shape(
    c,
    [
      [14, 2],
      [w - 14, 2],
      [w - 4, topH + 2],
      [4, topH + 2],
    ],
    enamelTop,
    ink,
    3
  )
  // Upper freezer door & lower pantry door (flat matte enamel + fine ink hatching).
  for (const [doorY, doorH] of [
    [bodyY + 4, splitY - bodyY - 7],
    [splitY + 3, bodyY + bodyH - splitY - 7],
  ]) {
    inkBox(c, 10, doorY, w - 20, doorH, 8, enamelFront, ink, 2.6)
    box(c, 15, doorY + 4, w - 30, doorH - 10, 5, '', 'rgba(245,239,224,0.65)', 1.5)
    hatch(c, 13, doorY + doorH - 12, w - 26, 9, 5, 'rgba(31,23,21,0.16)', -0.5)
    // Vintage brass latch handle on the left edge.
    const handleH = Math.min(36, doorH * 0.48)
    const handleY = doorY + (doorH - handleH) * 0.5
    inkBox(c, 18, handleY, 11, handleH, 4, brass.main, ink, 2)
    stroke(c, brass.light, 1.5, [21, handleY + 4], [21, handleY + handleH - 4])
  }

  // Brass hotel nameplate & vintage memo note pinned with rust-red magnet.
  const noteScale = Math.min(0.95, w / 210)
  local(c, w * 0.64, bodyY + (splitY - bodyY) * 0.52, noteScale, 0.12)
  inkBox(c, -22, -22, 44, 46, 2, fabric.cream, ink, 1.8)
  paw(c, 0, 4, 0.72, wood.walnut)
  oval(c, 0, -18, 6, 6, fabric.rust, ink, 1.6)
  c.restore()

  // Tiny brass temperature dial on lower door + mini ceramic jug on narrow roof.
  oval(c, w * 0.72, splitY + 26, 9, 9, fabric.cream, ink, 1.8)
  stroke(c, fabric.rustDark, 1.8, [w * 0.72, splitY + 26], [w * 0.72 + 5, splitY + 22])
  if (open) {
    box(c, w - 18, splitY + 12, 10, Math.max(24, bodyY + bodyH - splitY - 24), 3, wood.walnutDeep, ink, 2)
    hatch(c, w - 17, splitY + 14, 8, Math.max(20, bodyY + bodyH - splitY - 28), 4, 'rgba(245,235,216,0.2)', -0.5)
  }
}

function miniDeskLamp(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  oval(c, 0, 12, 11, 4, brass.dark, ink, 1.8)
  box(c, -3, -2, 6, 14, 2, brass.main, ink, 1.8)
  shape(c, [[-15, -1], [-9, -19], [9, -19], [15, -1]], '#f0d28b', ink, 2)
  for (const dx of [-6, 0, 6]) stroke(c, 'rgba(130,82,30,0.45)', 1.2, [dx * 0.65, -18], [dx, -2])
  c.restore()
}

function miniVase(c: Ctx, x: number, y: number, scale: number) {
  local(c, x, y, scale)
  for (const [dx, dy, angle] of [
    [-7, -18, -0.4],
    [0, -22, 0],
    [7, -17, 0.42],
  ]) {
    oval(c, dx, dy, 4.2, 8.5, palette.sage, ink, 1.5, angle)
  }
  oval(c, 0, 2, 10, 11, fabric.peacock, ink, 2)
  box(c, -5, -11, 10, 6, 2, brass.main, ink, 1.6)
  stroke(c, brass.light, 1.5, [-7, 2], [7, 2])
  c.restore()
}

function cabinetTop(c: Ctx, site: Site, w: number, topH: number) {
  const scale = Math.min(1.05, w / 260, topH / 42)
  const cy = topH * 0.44
  local(c, w * 0.5, cy, scale)
  switch (site.id) {
    case 'L3':
      // Vintage walnut radio/television set with brass dials and antenna.
      stroke(c, ink, 2, [-14, -22], [-30, -38])
      stroke(c, ink, 2, [14, -22], [28, -37])
      inkBox(c, -56, -22, 112, 34, 6, wood.walnutDark, ink, 2.5)
      inkBox(c, -48, -16, 62, 22, 4, '#5e7c80', ink, 1.8)
      for (const gy of [-12, -6, 0]) stroke(c, brass.main, 1.6, [22, gy], [46, gy])
      for (const dx of [26, 40]) oval(c, dx, 5, 3.2, 3.2, brass.light, ink, 1.3)
      break
    case 'R2':
      // Sewing spools, rust-red pincushion, and vintage buttons.
      itemIcon(c, 'ribbon', -48, -2, 0.96)
      itemIcon(c, 'thread', -14, 1, 0.92)
      oval(c, 22, 2, 14, 10, fabric.rust, ink, 2)
      for (const [px, py] of [[16, -12], [24, -14], [30, -10]]) {
        stroke(c, ink, 1.5, [22, -2], [px, py])
        oval(c, px, py, 2.5, 2.5, brass.light, ink, 1.1)
      }
      oval(c, 52, 4, 9, 6, fabric.peacockLight, ink, 1.7)
      break
    case 'R1':
      // Toy duck + painted wooden block + sparkle.
      itemIcon(c, 'duck', -26, -2, 1.15)
      itemIcon(c, 'block', 22, 0, 0.95)
      spark(c, 48, -11, 7, brass.light)
      break
    case 'D3':
      // Hand-inked brass ribbon bow crowning the gift chest.
      for (const side of [-1, 1]) {
        shape(c, [[0, 0], [side * 34, -26, side * 44, 6, 0, 4]], brass.main, ink, 2.4)
      }
      inkBox(c, -10, -8, 20, 16, 4, brass.light, ink, 2)
      break
    default:
      if (site.pool === 'fresh') {
        // Footed porcelain pastry stand + berries + toast.
        box(c, -8, 6, 16, 7, 2, fabric.creamShade, ink, 1.8)
        oval(c, 0, 4, 34, 11, fabric.cream, ink, 2.2)
        oval(c, 0, 3, 27, 7, '', fabric.peacock, 1.5)
        itemIcon(c, 'toast', -11, -5, 0.78)
        itemIcon(c, 'berry', 12, -3, 0.72)
      } else {
        // Vintage hotel sideboard props: warm pleated lamp, tiny brass key, and sage vase!
        miniDeskLamp(c, -46, 0, 0.96)
        // Small leather ledger & brass hotel key in center.
        inkBox(c, -16, -3, 30, 14, 2, fabric.peacockDark, ink, 1.8)
        stroke(c, brass.main, 2, [-9, 4], [8, 4])
        oval(c, 22, 4, 4.5, 4.5, brass.main, ink, 1.5)
        stroke(c, ink, 3.2, [26, 4], [38, 4])
        stroke(c, brass.main, 1.8, [26, 4], [38, 4])
        miniVase(c, 52, 1, 0.92)
      }
  }
  c.restore()
}

export function drawCabinet(c: Ctx, w: number, h: number, site: Site, open: boolean) {
  if (site.id === 'K2') return refrigerator(c, w, h, open)
  const gift = site.id === 'D3'
  const cool = site.pool === 'fresh' || site.pool === 'toybox'
  const bodyFill = gift ? fabric.rust : cool ? fabric.peacock : wood.walnut
  const panelFill = gift ? fabric.rustDark : cool ? fabric.peacockDark : wood.pumpkinDark
  const topFill = gift ? fabric.rustLight : cool ? fabric.peacockLight : wood.walnutLight
  const trimFill = gift ? fabric.rustDeep : cool ? fabric.peacockDeep : wood.walnutDark
  const jewelFill = gift ? brass.light : cool ? fabric.rust : fabric.peacock

  const topH = Math.max(24, h * 0.27)
  const lipH = Math.max(9, Math.min(14, h * 0.065))
  const baseH = Math.max(14, Math.min(24, h * 0.11))
  const facadeY = topH + lipH - 2
  const facadeH = h - facadeY - baseH + 2

  // Grounded carved bracket plinth & floor shadow strictly aligned to y = h.
  box(c, 10, h - 8, w - 20, 8, 3, 'rgba(31,23,21,0.22)')
  inkBox(c, 8, h - baseH, w - 16, baseH - 2, 3, trimFill, ink, 2.6)
  // Decorative arched plinth cutout in the center bottom.
  shape(
    c,
    [
      [w * 0.34, h],
      [w * 0.38, h - baseH * 0.56],
      [w * 0.62, h - baseH * 0.56],
      [w * 0.66, h],
    ],
    'rgba(31,23,21,0.34)',
    ink,
    1.8
  )
  turnedFoot(c, 18, h - baseH, h, 16, trimFill)
  turnedFoot(c, w - 18, h - baseH, h, 16, trimFill)

  // Prominent front elevation cabinet body.
  inkBox(c, 6, facadeY, w - 12, facadeH, 5, bodyFill, ink, 3.2)
  hatch(c, 8, facadeY + 1, w - 16, Math.min(12, facadeH * 0.14), 5, 'rgba(31,23,21,0.24)', -0.5)
  woodGrain(c, 10, facadeY + 6, w - 20, facadeH - 12, 3)

  // Brass corner brackets on front cabinet frame.
  for (const bx of [10, w - 20]) {
    for (const by of [facadeY + 4, facadeY + facadeH - 14]) {
      box(c, bx, by, 10, 10, 2, brass.main, ink, 1.4)
    }
  }

  if (gift) {
    // Vintage velvet gift trunk front with brass vertical ribbon band & ornate lock.
    box(c, 16, facadeY + 10, w - 32, facadeH - 20, 4, panelFill, brass.main, 1.8)
    hatch(c, 18, facadeY + facadeH - 22, w - 36, 10, 5, 'rgba(31,23,21,0.2)', -0.5)
    inkBox(c, w * 0.5 - 13, facadeY, 26, facadeH, 2, brass.main, ink, 2.2)
    keyholePlate(c, w * 0.5, facadeY + facadeH * 0.48, 1.2)
  } else {
    // Adaptive front drawer/door compartments (2-3 columns for wide cabinets, 2 stacked drawers for narrow ones).
    const cols = w >= 330 ? 3 : w >= 210 ? 2 : 1
    const rows = facadeH >= 120 && cols <= 2 ? 2 : 1
    const padX = 14
    const padY = 10
    const gap = 8
    const cellW = (w - padX * 2 - gap * (cols - 1)) / cols
    const cellH = (facadeH - padY * 2 - gap * (rows - 1)) / rows

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const dx = padX + col * (cellW + gap)
        const dy = facadeY + padY + row * (cellH + gap)
        const pulled = open && row === 0 && col === 0
        const shift = pulled ? Math.min(12, cellH * 0.22) : 0

        if (pulled) {
          // Dark open drawer cavity with folded cloth peek.
          inkBox(c, dx, dy, cellW, cellH, 4, wood.walnutDeep, ink, 2)
          box(c, dx + 6, dy + 4, cellW - 12, Math.max(8, shift + 4), 2, fabric.creamShade, ink, 1.4)
        }
        inkBox(c, dx, dy + shift, cellW, cellH - shift * 0.35, 4, panelFill, ink, 2.4)
        box(c, dx + 5, dy + shift + 5, cellW - 10, Math.max(8, cellH - shift * 0.35 - 10), 2, '', brass.main, 1.3)
        hatch(c, dx + 4, dy + cellH - 10, cellW - 8, 8, 5, 'rgba(31,23,21,0.18)', -0.5)

        const midX = dx + cellW * 0.5
        const midY = dy + shift + (cellH - shift * 0.35) * 0.5
        if (cellW >= 90 && cellH >= 48) {
          brassScroll(c, midX, midY - 6, cellW * 0.78, jewelFill)
          bailPull(c, midX, midY + Math.min(18, cellH * 0.24), cellW * 0.22)
        } else if (cellH >= 64) {
          keyholePlate(c, midX, midY, 0.95)
        } else {
          bailPull(c, midX, midY, cellW * 0.25)
        }
      }
    }
  }

  // Narrow overhanging cornice top surface + beveled front molding.
  const topInset = Math.min(14, w * 0.04)
  shape(
    c,
    [
      [topInset, 2],
      [w - topInset, 2],
      [w - 2, topH],
      [2, topH],
    ],
    topFill,
    ink,
    3
  )
  woodGrain(c, topInset + 6, 4, w - topInset * 2 - 12, topH - 6, 2)
  if (gift) {
    box(c, w * 0.5 - 12, 2, 24, topH - 2, 1, brass.main, ink, 1.8)
  }
  inkBox(c, 2, topH - 1, w - 4, lipH, 3, trimFill, ink, 2.6)
  stroke(c, 'rgba(237,208,134,0.45)', 1.5, [7, topH + 2], [w - 7, topH + 2])

  // Elevation mini props resting on the narrow cornice top.
  cabinetTop(c, site, w, topH)
}
