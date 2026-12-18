import type { MapId } from '../core/level'
import { loadImage } from '../platform/host'
import { box, gradient, hatch, ink, inkBox, landmarkArt, local, oval, shape, stroke, tau, type Ctx } from './paint'

let atlas: HTMLImageElement | undefined

export function loadPrints() {
  loadImage('assets/landmarks.png', image => { atlas = image })
}

// Bounds are in the original sheets. Only the illustrations are sampled. All
// text, selection stamps, controls, etc. come from the live game state.
const buildings = {
  home01: [158, 166, 141, 86],
  hotel: [394, 158, 132, 82],
  metro: [622, 166, 142, 86],
}

export function landmarkPrint(c: Ctx, id: MapId, x: number, y: number, w: number, h: number) {
  if (!atlas) return landmarkArt(c, id, x, y, w, h)
  const [sx, sy, sw, sh] = buildings[id]
  c.drawImage(atlas, sx, sy, sw, sh, x, y, w, h)
  // The original selection stamp crosses the corner of the hotel print.
  if (id === 'hotel') c.drawImage(atlas, sx + 5, sy, 11, 15, x + w - 12, y, 12, 17)
  inkBox(c, x, y, w, h, 3, '', ink, 2.5)
  inkBox(c, x + 3, y + 2, w - 6, h - 5, 2, '', '#57443a9c', 1)
}

const deskWood = {
  light: '#c3824d',
  mid: '#9f6138',
  copper: '#8c4e2d',
  walnut: '#754328',
  dark: '#522c1b',
  deep: '#341a12',
} as const

const brass = {
  bright: '#f2d586',
  main: '#dfb050',
  shade: '#ad7828',
  dark: '#754c16',
} as const

function drawWoodGrain(c: Ctx, x: number, y: number, w: number, h: number, count: number, color = 'rgba(46,22,14,0.26)') {
  for (let i = 1; i <= count; i++) {
    const ly = y + (h * i) / (count + 1)
    const bend = (i % 2 ? 1 : -1) * Math.min(2.4, h * 0.09)
    stroke(c, color, 1.15, [x + 6, ly], [x + w * 0.34, ly + bend, x + w * 0.68, ly - bend, x + w - 6, ly])
  }
}

function drawKeyCubbyRack(c: Ctx) {
  // Main back wooden housing behind the clock and pigeonhole wings (x=289..633, y=58..137).
  box(c, 290, 66, 342, 72, 3, deskWood.walnut, ink, 2.3)
  hatch(c, 292, 68, 338, 12, 6, 'rgba(38,18,12,0.2)', -0.6)

  // Stepped carved crown molding & left/right finial ears.
  shape(
    c,
    [
      [287, 68],
      [289, 60],
      [295, 57],
      [308, 61],
      [429, 61],
      [429, 71],
      [288, 71],
    ],
    gradient(c, 57, 71, deskWood.light, deskWood.mid, deskWood.dark),
    ink,
    2.1
  )
  shape(
    c,
    [
      [493, 61],
      [614, 61],
      [627, 57],
      [633, 60],
      [635, 68],
      [634, 71],
      [493, 71],
    ],
    gradient(c, 57, 71, deskWood.light, deskWood.mid, deskWood.dark),
    ink,
    2.1
  )
  // Fine cornice bead line & carved corner spirals.
  stroke(c, 'rgba(248,214,160,0.45)', 1.2, [295, 62], [427, 62])
  stroke(c, 'rgba(248,214,160,0.45)', 1.2, [495, 62], [627, 62])
  for (const fx of [296, 626]) oval(c, fx, 64, 3.2, 3.2, brass.main, ink, 1.1)

  // Twin pigeonhole key wings: 2 rows x 5 columns per wing.
  const wings = [
    { x: 298, missing: new Set(['0,3', '1,1']) },
    { x: 499, missing: new Set(['0,1', '1,4']) },
  ]
  const wingW = 125
  const wingY = 74
  const wingH = 61
  const cols = 5
  const rows = 2
  const cellW = wingW / cols
  const cellH = wingH / rows

  for (const wing of wings) {
    box(c, wing.x, wingY, wingW, wingH, 2, gradient(c, wingY, wingY + wingH, deskWood.deep, '#4c2b1d'), ink, 2)
    hatch(c, wing.x + 1, wingY + 1, wingW - 2, 11, 5.5, 'rgba(20,10,8,0.28)', -0.65)
    hatch(c, wing.x + 1, wingY + cellH + 1, wingW - 2, 9, 5.5, 'rgba(20,10,8,0.24)', -0.65)

    // Vertical cubby dividers and middle shelf.
    for (let col = 1; col < cols; col++) {
      const dx = wing.x + col * cellW
      box(c, dx - 1.6, wingY, 3.2, wingH, 0, deskWood.mid, ink, 1.1)
    }
    box(c, wing.x - 1, wingY + cellH - 2, wingW + 2, 4.2, 0, deskWood.light, ink, 1.3)
    stroke(c, 'rgba(255,228,176,0.35)', 1, [wing.x, wingY + cellH - 1], [wing.x + wingW, wingY + cellH - 1])

    // Tiny brass room keys hanging inside the pigeonholes.
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const kx = wing.x + (col + 0.5) * cellW
        const ky = wingY + row * cellH + 8.5
        // Small brass hook peg.
        oval(c, kx, ky - 1.5, 1.6, 1.6, brass.shade, ink, 0.8)
        if (wing.missing.has(`${row},${col}`)) continue
        const tilt = ((row * 3 + col) % 3 - 1) * 0.05
        local(c, kx, ky, 1, tilt)
        // Cast shadow & hanging antique brass key.
        stroke(c, 'rgba(20,9,6,0.45)', 2, [1.5, 2], [1.5, 16])
        oval(c, 0, 2.2, 3.3, 3.5, '', brass.main, 1.8)
        oval(c, 0, 2.2, 1.4, 1.6, deskWood.deep)
        stroke(c, brass.bright, 2, [0, 5.2], [0, 15.6])
        stroke(c, ink, 0.8, [-1.1, 5.5], [-1.1, 15.6])
        stroke(c, brass.main, 1.6, [0, 12.2], [3.6, 12.2])
        stroke(c, brass.main, 1.6, [0, 14.8], [3, 14.8])
        c.restore()
      }
    }
  }
}

function drawMantelClock(c: Ctx) {
  const cx = 461
  const cy = 89
  // Carved walnut clock tower housing rising to y=53.
  shape(
    c,
    [
      [cx - 34, 137],
      [cx - 32, 92],
      [cx - 32, 53, cx + 32, 53, cx + 32, 92],
      [cx + 34, 137],
    ],
    gradient(c, 53, 137, deskWood.light, deskWood.walnut, deskWood.dark),
    ink,
    2.4
  )
  // Recessed dark mahogany arch panel below the clock dial.
  box(c, cx - 23, 114, 46, 20, 3, deskWood.dark, ink, 1.5)
  for (const fx of [cx - 14, cx - 5, cx + 5, cx + 14]) {
    stroke(c, 'rgba(38,18,12,0.45)', 1.2, [fx, 116], [fx, 132])
  }
  hatch(c, cx - 22, 115, 44, 18, 5, 'rgba(31,18,14,0.22)', -0.6)

  // Stepped arch trim ring around the clock face.
  oval(c, cx, cy, 29.5, 29.5, deskWood.dark, ink, 2.2)
  oval(c, cx, cy, 26.5, 26.5, brass.main, ink, 1.9)
  oval(c, cx, cy, 23.2, 23.2, gradient(c, cy - 23, cy + 23, '#fbf1dc', '#efdec0', '#dfca9f'), ink, 1.6)
  // Subtle top inner rim shadow on dial.
  c.save()
  c.beginPath()
  c.arc(cx, cy, 22.2, Math.PI * 1.12, Math.PI * 1.88)
  c.strokeStyle = 'rgba(130,92,56,0.28)'
  c.lineWidth = 2.4
  c.stroke()
  c.restore()

  // 12 radial hour markers.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * tau - Math.PI / 2
    const major = i % 3 === 0
    const r0 = major ? 16.2 : 18
    const r1 = 20.8
    stroke(c, ink, major ? 2 : 1.25, [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1])
  }
  // Classic spade clock hands (~10:08).
  stroke(c, ink, 2.7, [cx, cy], [cx - 10.5, cy - 6.8])
  stroke(c, ink, 2, [cx, cy], [cx + 12.5, cy - 11.2])
  stroke(c, '#a33c34', 1, [cx, cy], [cx + 3, cy + 12])
  oval(c, cx, cy, 2.7, 2.7, brass.main, ink, 1.3)
}

function drawBankerLamp(c: Ctx, cx: number) {
  // Soft warm ambient pool over the adjacent key rack and countertop.
  const glow = c.createRadialGradient(cx, 114, 6, cx, 116, 48)
  glow.addColorStop(0, 'rgba(255,226,148,0.28)')
  glow.addColorStop(0.55, 'rgba(244,190,104,0.1)')
  glow.addColorStop(1, 'rgba(244,190,104,0)')
  oval(c, cx, 116, 48, 42, glow)

  // Grounded oval base & cast shadow on the walnut counter.
  oval(c, cx + 1, 145.5, 16, 4.8, 'rgba(38,18,12,0.34)')
  oval(c, cx, 144, 14.5, 4.4, deskWood.dark, ink, 1.8)
  oval(c, cx, 142.2, 11.8, 3.5, gradient(c, 139, 146, brass.bright, brass.main, brass.dark), ink, 1.6)
  // Turned brass lamp column.
  box(c, cx - 2.6, 122, 5.2, 19.5, 1.5, gradient(c, 122, 141, brass.shade, brass.bright, brass.shade), ink, 1.6)
  oval(c, cx, 132.5, 4.6, 3.4, brass.main, ink, 1.5)

  // Pleated trapezoidal cream-gold lampshade (y=89..124).
  shape(
    c,
    [
      [cx - 12.5, 90],
      [cx + 12.5, 90],
      [cx + 22, 123],
      [cx - 22, 123],
    ],
    gradient(c, 90, 123, '#f7e1a5', '#ecc476', '#d8a14d'),
    ink,
    2.1
  )
  // Inner underside glow peeking below shade rim.
  oval(c, cx, 123.4, 18, 2.5, 'rgba(255,240,185,0.55)')
  // Vertical fabric pleats & hand-drawn edge shading.
  for (const [tx, bx] of [[-8, -14], [-4, -7], [0, 0], [4, 7], [8, 14]]) {
    stroke(c, 'rgba(130,78,30,0.45)', 1.15, [cx + tx, 91], [cx + bx, 122])
  }
  hatch(c, cx + 8, 92, 13, 30, 5, 'rgba(110,60,24,0.18)', -0.7)
  // Braided antique gold top/bottom shade trims & finial knob.
  box(c, cx - 13, 88.8, 26, 3, 1.5, brass.main, ink, 1.3)
  box(c, cx - 22.4, 121.2, 44.8, 3.2, 1.5, brass.main, ink, 1.5)
  oval(c, cx, 85.4, 3.4, 3.6, brass.bright, ink, 1.5)
}

function drawDesktopProps(c: Ctx) {
  // Left-center guest register book (peacock-teal cover with cream pages).
  c.save()
  shape(c, [[340, 152], [387, 152], [395, 140], [349, 140]], 'rgba(34,16,12,0.28)')
  shape(c, [[339, 149], [386, 149], [394, 137], [348, 137]], '#2d585b', ink, 1.9)
  shape(c, [[339, 149], [386, 149], [386, 152.8], [339, 152.8]], '#efe2c7', ink, 1.4)
  shape(c, [[386, 149], [394, 137], [394, 140.5], [386, 152.8]], '#d6c3a1', ink, 1.3)
  stroke(c, 'rgba(235,192,108,0.65)', 1.2, [347, 146], [382, 146], [388, 139.5])
  // Red ribbon bookmark peeking out.
  shape(c, [[362, 149], [367, 149], [366, 155], [363.5, 153], [361, 155]], '#a63b34', ink, 1)
  c.restore()

  // Center antique brass reception call bell (cx=461).
  const bx = 461
  oval(c, bx + 1.5, 152, 20.5, 6, 'rgba(34,16,12,0.34)')
  oval(c, bx, 149.8, 18.8, 5.4, deskWood.dark, ink, 1.9)
  oval(c, bx, 147.8, 16.5, 4.5, brass.shade, ink, 1.6)
  // Domed bell body.
  shape(
    c,
    [
      [bx - 14.8, 147.4],
      [bx - 14.5, 131, bx + 14.5, 131, bx + 14.8, 147.4],
      [bx + 8, 150.2, bx - 8, 150.2, bx - 14.8, 147.4],
    ],
    gradient(c, 131, 150, brass.bright, brass.main, brass.shade),
    ink,
    2
  )
  stroke(c, 'rgba(255,248,214,0.75)', 2, [bx - 8.5, 143], [bx - 8, 137, bx - 3, 134.5])
  hatch(c, bx + 2, 136, 12, 12, 4.5, 'rgba(84,48,14,0.22)', -0.65)
  // Plunger collar & button.
  box(c, bx - 3.6, 127.5, 7.2, 5.4, 1.5, brass.shade, ink, 1.5)
  oval(c, bx, 124.5, 5.2, 3.6, brass.bright, ink, 1.6)

  // Right-center antique brass room key resting on the counter.
  local(c, 514, 146.5, 1, 0.08)
  oval(c, -9, 2.2, 6.2, 4.2, 'rgba(34,16,12,0.28)')
  stroke(c, 'rgba(34,16,12,0.28)', 3.2, [-4, 2.2], [17, 2.2])
  oval(c, -9.5, 0, 5.8, 4.2, brass.main, ink, 1.6)
  oval(c, -9.5, 0, 2.4, 1.8, deskWood.mid, ink, 1)
  box(c, -4.5, -1.7, 21.5, 3.4, 1, brass.bright, ink, 1.4)
  box(c, 9.5, 1.3, 3.2, 4.4, 0.5, brass.main, ink, 1.2)
  box(c, 13.8, 1.3, 3, 3.5, 0.5, brass.main, ink, 1.2)
  c.restore()

  // Vintage terracotta-and-brass desk pencil alongside the key.
  local(c, 558, 147, 1, -0.14)
  stroke(c, 'rgba(34,16,12,0.26)', 3.5, [-18, 2.2], [18, 2.2])
  // Sharpened wood tip & graphite lead.
  shape(c, [[12, -2.2], [20, 0], [12, 2.2]], '#ebd4ad', ink, 1.3)
  shape(c, [[17.2, -0.8], [20.5, 0], [17.2, 0.8]], ink)
  // Lacquered pencil body.
  box(c, -13, -2.3, 25.5, 4.6, 1, '#b84639', ink, 1.4)
  stroke(c, 'rgba(255,212,188,0.45)', 1, [-11, -0.9], [10, -0.9])
  // Brass ferrule & pink eraser.
  box(c, -16.8, -2.3, 4.2, 4.6, 0.5, brass.main, ink, 1.2)
  box(c, -20.2, -2.1, 3.8, 4.2, 1.4, '#dfa096', ink, 1.2)
  c.restore()
}

function drawDrawerScrollwork(c: Ctx, cx: number, cy: number, span: number) {
  const half = span * 0.36
  // Symmetrical vintage brass S-scroll tendrils.
  for (const side of [-1, 1]) {
    c.save()
    c.translate(cx, cy)
    c.scale(side, 1)
    // Outer ink backing then bright antique brass stroke.
    stroke(c, ink, 4.2, [10, 0], [18, -8, 28, -8, 34, -2], [39, 3, half, 7, half - 4, 1], [half - 7, -3, half - 10, 1, half - 7, 3])
    stroke(c, brass.main, 2.2, [10, 0], [18, -8, 28, -8, 34, -2], [39, 3, half, 7, half - 4, 1], [half - 7, -3, half - 10, 1, half - 7, 3])
    stroke(c, brass.bright, 0.9, [11, -0.8], [18, -8.5, 28, -8.5, 34, -2.5])
    // Lower counter-curl flourish.
    stroke(c, ink, 3.2, [13, 3], [21, 9, 29, 7, 31, 2])
    stroke(c, brass.shade, 1.5, [13, 3], [21, 9, 29, 7, 31, 2])
    c.restore()
  }
  // Central ornate antique brass diamond escutcheon + peacock-teal jewel.
  shape(c, [[cx, cy - 10.5], [cx + 12, cy], [cx, cy + 10.5], [cx - 12, cy]], brass.main, ink, 1.9)
  shape(c, [[cx, cy - 6.8], [cx + 7.8, cy], [cx, cy + 6.8], [cx - 7.8, cy]], '#3f7376', ink, 1.4)
  shape(c, [[cx, cy - 5], [cx + 3.4, cy - 1.2], [cx, cy + 1.4], [cx - 3.4, cy - 1.2]], '#6da2a4')
  for (const sx of [-15.5, 15.5]) oval(c, cx + sx, cy, 2, 2, brass.bright, ink, 1)
}

function drawDrawerPanel(c: Ctx, x: number, y: number, w: number, h: number) {
  // Recessed outer frame & warm copper-walnut drawer face.
  box(c, x, y, w, h, 3, deskWood.dark, ink, 2)
  box(c, x + 4.5, y + 4.5, w - 9, h - 9, 2, gradient(c, y + 4, y + h - 4, deskWood.mid, deskWood.copper, deskWood.walnut), ink, 1.7)
  drawWoodGrain(c, x + 6, y + 6, w - 12, h - 12, 3)
  hatch(c, x + 6, y + h - 13, w - 12, 7.5, 5.5, 'rgba(34,16,12,0.2)', -0.55)
  stroke(c, 'rgba(248,210,158,0.34)', 1.2, [x + 7, y + 6.5], [x + w - 7, y + 6.5])
  // Antique brass corner studs.
  for (const px of [x + 9.5, x + w - 9.5]) {
    for (const py of [y + 9.5, y + h - 9.5]) oval(c, px, py, 1.8, 1.8, brass.main, ink, 0.9)
  }
  drawDrawerScrollwork(c, x + w * 0.5, y + h * 0.5, w)
}

// The upper half of the reception island is a cutout. It can stand in
// front of different walls, with room for the player to go behind it.
export function receptionPrint(c: Ctx, x: number, base: number, w: number, h: number, open: boolean): void {
  c.save()
  c.translate(x, base)
  c.scale(w / 458, h / 182)
  c.translate(-232, -235)

  // 1. Back key-rack cabinet and central arched mantel clock.
  drawKeyCubbyRack(c)
  drawMantelClock(c)

  // 2. Lower desk carcass, stepped plinth, and grounded corner/pilaster feet (y=174..235).
  box(c, 238, 174, 446, 52, 3, gradient(c, 174, 226, deskWood.walnut, deskWood.dark), ink, 2.5)
  box(c, 236, 222, 450, 8, 2, deskWood.dark, ink, 2.2)
  hatch(c, 238, 223, 446, 6, 5.5, 'rgba(22,10,8,0.28)', -0.5)
  // 4 sturdy stepped bun/block feet grounded flush at y=235.
  for (const fx of [240, 382, 526, 666]) {
    shape(
      c,
      [
        [fx, 229],
        [fx + 16, 229],
        [fx + 14.5, 234.8],
        [fx + 1.5, 234.8],
      ],
      deskWood.deep,
      ink,
      1.8
    )
  }

  // Deep cast shadow directly beneath the overhanging counter lip.
  box(c, 240, 175, 442, 7.5, 0, 'rgba(30,14,10,0.42)')
  hatch(c, 240, 175, 442, 8, 6, 'rgba(24,10,8,0.26)', -0.65)

  // 4 vertical fluted walnut pilasters framing the three drawer bays.
  for (const px of [240, 382, 526, 670]) {
    const pw = px === 240 || px === 670 ? 12 : 14
    box(c, px, 176, pw, 47, 1.5, gradient(c, 176, 223, deskWood.mid, deskWood.walnut, deskWood.dark), ink, 1.8)
    stroke(c, 'rgba(34,16,10,0.45)', 1.1, [px + pw * 0.35, 181], [px + pw * 0.35, 218])
    stroke(c, 'rgba(34,16,10,0.45)', 1.1, [px + pw * 0.65, 181], [px + pw * 0.65, 218])
    box(c, px - 1, 177, pw + 2, 4.5, 1, deskWood.light, ink, 1.3)
  }

  // Left & right carved scrollwork drawers.
  drawDrawerPanel(c, 255, 183, 124, 37)
  drawDrawerPanel(c, 543, 183, 124, 37)

  // Center drawer driven by open state (never obscured by reference caption).
  if (open) {
    // Dark drawer cavity & wooden inner rails.
    box(c, 399, 183, 124, 37, 2, '#281512', ink, 2)
    hatch(c, 401, 185, 120, 14, 5, 'rgba(10,4,4,0.35)', -0.6)
    // Subtle paper ledger slip & brass luggage tag glimpsed inside the open drawer.
    shape(c, [[418, 196], [452, 192], [455, 199], [419, 200]], '#efe2c7', ink, 1.2)
    oval(c, 488, 195, 7.5, 4.2, brass.main, ink, 1.2)
    // Open drawer side walls and cast drop shadow.
    box(c, 393, 229, 136, 6, 3, 'rgba(26,12,10,0.36)')
    shape(c, [[399, 193], [405, 193], [401, 202], [395, 202]], deskWood.mid, ink, 1.4)
    shape(c, [[523, 193], [517, 193], [521, 202], [527, 202]], deskWood.mid, ink, 1.4)
    box(c, 395, 198, 132, 34, 3, deskWood.light, ink, 1.6)
    drawDrawerPanel(c, 395, 200, 132, 33)
  } else {
    drawDrawerPanel(c, 399, 183, 124, 37)
  }

  // 3. Foreshortened walnut countertop slab & stepped molded front cornice lip (y=136..176).
  shape(
    c,
    [
      [242, 136],
      [680, 136],
      [690, 158],
      [232, 158],
    ],
    gradient(c, 136, 158, deskWood.mid, deskWood.light, '#cf9059'),
    ink,
    2.4
  )
  // Subtle back shadow where key rack meets counter & warm wood grain lines.
  box(c, 286, 136.5, 350, 4.8, 0, 'rgba(42,20,12,0.28)')
  drawWoodGrain(c, 246, 139, 430, 17, 3, 'rgba(72,36,20,0.22)')
  stroke(c, 'rgba(255,232,190,0.42)', 1.4, [242, 155.5], [680, 155.5])

  // Heavy stepped front counter molding (y=158..176).
  box(c, 232, 158, 458, 6.5, 2, deskWood.light, ink, 2)
  box(c, 235, 164.5, 452, 4.8, 1, deskWood.dark, ink, 1.6)
  box(c, 234, 169.2, 454, 6.8, 2, gradient(c, 169, 176, deskWood.mid, deskWood.walnut), ink, 2.2)
  hatch(c, 236, 170.5, 450, 4.5, 6, 'rgba(34,16,10,0.22)', -0.55)

  // 4. Desktop props & twin pleated banker lamps perched cleanly on the counter.
  drawDesktopProps(c)
  drawBankerLamp(c, 267)
  drawBankerLamp(c, 657)

  c.restore()
}

function drawBroadLeaf(
  c: Ctx,
  x: number,
  y: number,
  angle: number,
  len: number,
  width: number,
  curve: number,
  fill: string,
  shade: string,
  vein: string
) {
  local(c, x, y, 1, angle)
  const tipX = curve
  const tipY = -len
  const midX = curve * 0.42
  // Organic arching broadleaf blade with natural bend.
  shape(
    c,
    [
      [0, 0],
      [midX - width * 0.88, -len * 0.28, tipX * 0.75 - width * 0.68, -len * 0.74, tipX, tipY],
      [tipX * 0.75 + width * 0.68, -len * 0.74, midX + width * 0.88, -len * 0.28, 0, 0],
    ],
    fill,
    ink,
    2.1
  )
  // Shaded half of the frond along the curved midrib for volume.
  shape(
    c,
    [
      [0, -2],
      [midX + width * 0.76, -len * 0.3, tipX * 0.76 + width * 0.58, -len * 0.74, tipX, tipY + 2],
      [midX, -len * 0.5, 0, -2],
    ],
    shade
  )
  // Prominent curved central midrib vein and arched lateral veins.
  stroke(c, vein, 1.9, [0, -2], [midX, -len * 0.5, tipX * 0.94, tipY + 5])
  for (let i = 1; i <= 5; i++) {
    const t = i / 6.2
    const omt = 1 - t
    const vx = 2 * omt * t * midX + t * t * tipX
    const vy = -len * t
    const span = width * Math.sin(t * Math.PI) * 0.66
    stroke(c, vein, 1.15, [vx, vy], [vx - span * 0.55, vy - 5, vx - span, vy - 9])
    stroke(c, 'rgba(24,48,40,0.45)', 1.15, [vx, vy], [vx + span * 0.55, vy - 5, vx + span, vy - 9])
  }
  // Delicate pen-hatching strokes along the shaded right curve.
  for (let i = 0; i < 4; i++) {
    const t = 0.24 + i * 0.14
    const omt = 1 - t
    const hx = 2 * omt * t * midX + t * t * tipX
    const hy = -len * t
    stroke(c, 'rgba(20,40,34,0.35)', 1, [hx + width * 0.2, hy], [hx + width * 0.54, hy - 5])
  }
  c.restore()
}

function drawPottedPlant(c: Ctx, cx: number, baseY: number, right: boolean) {
  const dir = right ? -1 : 1
  // Ground shadow + darker contact rim under the rounded planter foot.
  oval(c, cx + dir * 2, baseY + 1, 30, 8, 'rgba(28,16,12,0.28)')
  oval(c, cx, baseY, 21, 4.5, 'rgba(22,12,10,0.42)')

  // Staggered, organic asymmetrical back & mid broadleaf fronds (non-fan silhouette).
  const stemY = baseY - 52
  // [dx, dy, angle, len, width, curve, fill, shade, vein]
  type LeafSpec = [number, number, number, number, number, number, string, string, string]
  const backFronds: LeafSpec[] = right
    ? [
        [-12, 2, -0.96, 84, 23, -18, '#2d564b', 'rgba(18,36,32,0.3)', '#70a088'],
        [-5, -2, -0.44, 114, 27, -10, '#366356', 'rgba(18,36,32,0.26)', '#7aa991'],
        [2, -4, 0.08, 106, 25, 11, '#3d6e5f', 'rgba(18,36,32,0.22)', '#81b097'],
        [9, 0, 0.56, 98, 26, 16, '#335e52', 'rgba(18,36,32,0.26)', '#76a68e'],
        [14, 4, 1.04, 78, 22, 20, '#2c5248', 'rgba(18,36,32,0.3)', '#6d9b84'],
      ]
    : [
        [-14, 4, -1.02, 80, 22, -20, '#2d554a', 'rgba(18,36,32,0.3)', '#6e9d85'],
        [-8, -1, -0.52, 102, 26, -14, '#376558', 'rgba(18,36,32,0.25)', '#7aa890'],
        [-1, -5, -0.05, 116, 27, 8, '#3f7061', 'rgba(18,36,32,0.22)', '#84b39a'],
        [8, -2, 0.48, 104, 26, 13, '#366356', 'rgba(18,36,32,0.26)', '#77a78f'],
        [14, 3, 0.94, 86, 23, 19, '#2e574c', 'rgba(18,36,32,0.3)', '#709f87'],
      ]
  for (const [dx, dy, ang, len, w, curve, fill, shade, vein] of backFronds) {
    drawBroadLeaf(c, cx + dx, stemY + dy, ang, len, w, curve, fill, shade, vein)
  }

  const midFronds: LeafSpec[] = right
    ? [
        [-15, 5, -1.16, 76, 23, -24, '#4b7e6b', 'rgba(22,46,38,0.22)', '#90bca2'],
        [-7, 3, -0.66, 92, 25, -12, '#578b76', 'rgba(22,46,38,0.18)', '#9bc6ad'],
        [1, 1, -0.14, 96, 26, 9, '#60957e', 'rgba(22,46,38,0.16)', '#a4ceb6'],
        [9, 4, 0.36, 88, 25, 14, '#518571', 'rgba(22,46,38,0.2)', '#95c1a7'],
        [15, 7, 0.84, 78, 23, 21, '#477866', 'rgba(22,46,38,0.24)', '#8ab69d'],
      ]
    : [
        [-15, 6, -0.86, 82, 24, -20, '#4c7f6c', 'rgba(22,46,38,0.22)', '#90bca2'],
        [-7, 2, -0.34, 90, 25, -12, '#5b907a', 'rgba(22,46,38,0.18)', '#9ec9b0'],
        [2, 2, 0.16, 98, 26, -8, '#629780', 'rgba(22,46,38,0.16)', '#a6d0b8'],
        [10, 4, 0.68, 90, 25, 15, '#528672', 'rgba(22,46,38,0.2)', '#96c2a8'],
        [16, 6, 1.18, 74, 22, 24, '#477967', 'rgba(22,46,38,0.24)', '#8ab69d'],
      ]
  for (const [dx, dy, ang, len, w, curve, fill, shade, vein] of midFronds) {
    drawBroadLeaf(c, cx + dx, stemY + dy, ang, len, w, curve, fill, shade, vein)
  }

  // Back rim of the round planter mouth & dark rich potting soil.
  oval(c, cx, baseY - 51, 32, 7.6, brass.shade, ink, 2)
  oval(c, cx, baseY - 50.5, 28.5, 5.8, '#3a2218', ink, 1.6)

  // Rounded, gently bulging vertically ribbed peacock-green ceramic planter pot.
  shape(
    c,
    [
      [cx - 31, baseY - 48],
      [cx - 34, baseY - 31, cx - 28, baseY - 14, cx - 20, baseY - 6],
      [cx, baseY - 1.5, cx + 20, baseY - 6],
      [cx + 28, baseY - 14, cx + 34, baseY - 31, cx + 31, baseY - 48],
      [cx, baseY - 43, cx - 31, baseY - 48],
    ],
    gradient(c, baseY - 48, baseY - 4, '#43797b', '#2f5e61', '#1f3f43'),
    ink,
    2.3
  )

  // Vertical scalloped ceramic ribs following the rounded belly curve.
  for (const frac of [-0.72, -0.44, -0.15, 0.15, 0.44, 0.72]) {
    const topX = cx + frac * 30
    const midX = cx + frac * 33
    const botX = cx + frac * 19.5
    const topY = baseY - 45 + (1 - frac * frac) * 2.5
    const botY = baseY - 6 + (1 - frac * frac) * 1.8
    stroke(c, 'rgba(20,38,42,0.58)', 1.5, [topX, topY], [midX, baseY - 26, botX, botY])
    if (frac < 0.45) {
      stroke(c, 'rgba(154,210,206,0.32)', 1.6, [topX + 3, topY + 1], [midX + 3.2, baseY - 26, botX + 2.2, botY - 1])
    }
  }
  hatch(c, cx + 7, baseY - 44, 24, 36, 5, 'rgba(16,30,34,0.28)', -0.68)

  // Curved antique gold round-mouth front lip, belly ring, and rounded foot collar.
  shape(
    c,
    [
      [cx - 33.5, baseY - 51.5],
      [cx, baseY - 44.5, cx + 33.5, baseY - 51.5],
      [cx + 32, baseY - 44],
      [cx, baseY - 37.5, cx - 32, baseY - 44],
    ],
    gradient(c, baseY - 52, baseY - 38, brass.bright, brass.main, brass.shade),
    ink,
    2.1
  )
  stroke(c, 'rgba(255,244,200,0.65)', 1.3, [cx - 26, baseY - 48.5], [cx - 4, baseY - 44.2, cx + 14, baseY - 46])
  shape(
    c,
    [
      [cx - 28.5, baseY - 23.5],
      [cx, baseY - 19, cx + 28.5, baseY - 23.5],
      [cx + 27, baseY - 18.5],
      [cx, baseY - 14.5, cx - 27, baseY - 18.5],
    ],
    gradient(c, baseY - 24, baseY - 15, brass.bright, brass.main, brass.shade),
    ink,
    1.5
  )
  shape(
    c,
    [
      [cx - 21.5, baseY - 7.5],
      [cx, baseY - 3.8, cx + 21.5, baseY - 7.5],
      [cx + 22.5, baseY - 1],
      [cx, baseY + 2.5, cx - 22.5, baseY - 1],
    ],
    gradient(c, baseY - 8, baseY + 2, brass.main, brass.shade),
    ink,
    2
  )

  // Low, outward-drooping foreground leaves draping over the rounded golden rim.
  const droopFronds: LeafSpec[] = right
    ? [
        [-18, 4, -1.36, 70, 21, -28, '#538773', 'rgba(22,46,38,0.22)', '#99c5ab'],
        [17, 5, 1.32, 66, 20, 26, '#5b907a', 'rgba(22,46,38,0.2)', '#a0cbb2'],
        [-4, 5, -0.58, 60, 19, -18, '#669b83', 'rgba(24,48,40,0.16)', '#aad4bc'],
      ]
    : [
        [-17, 5, -1.32, 68, 20, -26, '#5a8f79', 'rgba(22,46,38,0.2)', '#9ecab0'],
        [18, 4, 1.38, 70, 21, 28, '#508470', 'rgba(22,46,38,0.22)', '#96c2a8'],
        [5, 5, 0.54, 62, 19, 17, '#669b83', 'rgba(24,48,40,0.16)', '#aad4bc'],
      ]
  for (const [dx, dy, ang, len, w, curve, fill, shade, vein] of droopFronds) {
    drawBroadLeaf(c, cx + dx, stemY + dy, ang, len, w, curve, fill, shade, vein)
  }
}

function drawVintageSuitcase(c: Ctx, cx: number, baseY: number, tilt: number, sideDir: number) {
  // Two-layer grounded floor shadow & tight contact shadow directly under the wheels.
  oval(c, cx + sideDir * 2, baseY + 0.5, 32, 7.5, 'rgba(28,14,12,0.26)')
  oval(c, cx, baseY + 0.2, 24, 3.8, 'rgba(22,10,8,0.46)')

  local(c, cx, baseY, 1, tilt)
  const w = 52
  const h = 68
  const x = -w * 0.5
  const y = -h - 5.5
  const depth = 9 * sideDir

  // Small caster wheels seated flush onto the ground line y=0.
  for (const wx of [-16, 16]) {
    oval(c, wx, 0.4, 5.4, 1.8, 'rgba(20,9,8,0.52)')
    oval(c, wx, -3.8, 4.2, 4.2, '#3b241c', ink, 1.8)
    oval(c, wx, -3.8, 1.6, 1.6, brass.main)
  }

  // Arched leather carrying handle at the top.
  shape(c, [[-11, y + 1], [-10, y - 10, 10, y - 10, 11, y + 1]], '', ink, 5.2)
  shape(c, [[-11, y + 1], [-10, y - 10, 10, y - 10, 11, y + 1]], '', '#8b4d2b', 2.4)
  for (const bx of [-12, 8]) box(c, bx, y - 2, 4.5, 4.2, 1, brass.main, ink, 1.2)

  // Shaded 3D leather side thickness strip.
  const sx = sideDir > 0 ? x + w - 2 : x + 2
  shape(
    c,
    [
      [sx, y + 4],
      [sx + depth, y + 7],
      [sx + depth, y + h - 3],
      [sx, y + h - 1],
    ],
    '#753f23',
    ink,
    2
  )

  // Main saddle-tan leather body.
  inkBox(c, x, y, w, h, 7, gradient(c, y, y + h, '#c9854e', '#b46e3c', '#93532c'), ink, 2.4)
  hatch(c, x + 3, y + h - 18, w - 6, 14, 5.5, 'rgba(42,18,12,0.2)', -0.6)
  // Stitched inner border line.
  c.save()
  c.setLineDash?.([3.5, 3.5])
  box(c, x + 4.5, y + 4.5, w - 9, h - 9, 4, '', 'rgba(246,216,166,0.52)', 1.2)
  c.setLineDash?.([])
  c.restore()

  // Dark leather reinforced corner caps with brass rivets.
  for (const [cx0, cy0, rx, ry] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ]) {
    shape(c, [[cx0, cy0], [cx0 + rx * 11, cy0], [cx0, cy0 + ry * 11]], '#5d311d', ink, 1.5)
    oval(c, cx0 + rx * 4, cy0 + ry * 4, 1.3, 1.3, brass.bright)
  }

  // Twin vertical dark leather straps with antique brass buckles.
  for (const strapX of [-13, 13]) {
    box(c, strapX - 3.6, y + 1, 7.2, h - 2, 1, '#5c301c', ink, 1.5)
    box(c, strapX - 4.8, y + 25, 9.6, 8.5, 1.5, brass.main, ink, 1.4)
    box(c, strapX - 2.3, y + 27.3, 4.6, 3.8, 0.8, '#5c301c', ink, 0.9)
  }

  // Hanging parchment luggage tag suspended from the handle (no text label).
  local(c, 10 * sideDir, y + 12, 1, -0.22 * sideDir)
  stroke(c, ink, 1.3, [-3 * sideDir, -10], [0, -2])
  shape(c, [[-4.5, -2], [4.5, -2], [6.5, 3], [6.5, 17], [-6.5, 17], [-6.5, 3]], '#f4e6cb', ink, 1.6)
  oval(c, 0, 1.2, 1.8, 1.8, brass.main, ink, 0.9)
  stroke(c, 'rgba(90,56,42,0.55)', 1.2, [-3.6, 7.5], [3.6, 7.5])
  stroke(c, 'rgba(90,56,42,0.42)', 1.1, [-3.6, 11.5], [2.4, 11.5])
  c.restore()

  c.restore()
}

function drawCandyPiece(c: Ctx, x: number, y: number, r: number, color: string, stripe?: string, wrapper?: boolean) {
  local(c, x, y, 1, (x * 0.13 + y * 0.09) % 1.4 - 0.7)
  if (wrapper) {
    for (const side of [-1, 1]) {
      shape(c, [[side * r * 0.8, 0], [side * (r + 5), -3.8], [side * (r + 5), 3.8]], color, ink, 1.1)
    }
  }
  oval(c, 0, 0, r, r * 0.9, color, ink, 1.35)
  if (stripe) {
    stroke(c, stripe, 2, [-r * 0.65, -r * 0.4], [0, 0, r * 0.65, r * 0.4])
    stroke(c, stripe, 1.6, [-r * 0.5, r * 0.45], [0, 0, r * 0.5, -r * 0.45])
  }
  oval(c, -r * 0.32, -r * 0.3, r * 0.24, r * 0.16, 'rgba(255,255,255,0.65)')
  c.restore()
}

function drawCandyJarLid(c: Ctx, cx: number, cy: number) {
  // Warm antique-gold dome lid with stepped brass flange & copper finial bead.
  oval(c, cx, cy + 1.5, 13.8, 4.1, gradient(c, cy - 2, cy + 5, brass.main, brass.shade), ink, 1.8)
  shape(
    c,
    [
      [cx - 12.8, cy + 0.5],
      [cx - 11, cy - 9.5, cx + 11, cy - 9.5, cx + 12.8, cy + 0.5],
      [cx + 6, cy + 2.8, cx - 6, cy + 2.8, cx - 12.8, cy + 0.5],
    ],
    gradient(c, cy - 9.5, cy + 2.8, '#f6da8a', brass.main, brass.shade),
    ink,
    2
  )
  stroke(c, 'rgba(255,250,224,0.82)', 1.8, [cx - 7.5, cy - 2.5], [cx - 6.5, cy - 6.2, cx - 2.5, cy - 7.4])
  hatch(c, cx + 2, cy - 6.5, 9.5, 8, 4, 'rgba(92,52,16,0.24)', -0.65)
  // Turned brass neck collar & warm copper knob bead.
  oval(c, cx, cy - 8.8, 3.6, 1.6, brass.shade, ink, 1.2)
  oval(c, cx, cy - 12.5, 4.7, 4.5, gradient(c, cy - 17, cy - 8, '#e39660', '#b86234', '#7e391a'), ink, 1.7)
  oval(c, cx - 1.5, cy - 14, 1.5, 1.2, '#f9d2b0')
}

function drawCandyTable(c: Ctx, cx: number, baseY: number, opened: boolean) {
  // Table ground shadow.
  oval(c, cx, baseY - 2, 41, 9.5, 'rgba(30,16,14,0.3)')

  // Four curved slender walnut/rattan legs grounded at baseY.
  const topY = baseY - 56
  for (const [topOff, footOff, front] of [
    [-28, -32, false],
    [28, 32, false],
    [-19, -24, true],
    [19, 24, true],
  ] as const) {
    const legColor = front ? '#8e5330' : '#653720'
    stroke(c, ink, 7.6, [cx + topOff, topY + 6], [cx + topOff * 0.9, baseY - 26, cx + footOff, baseY - 2])
    stroke(c, legColor, 3.8, [cx + topOff, topY + 6], [cx + topOff * 0.9, baseY - 26, cx + footOff, baseY - 2])
    oval(c, cx + footOff, baseY - 2, 3.5, 2.2, brass.shade, ink, 1.1)
  }

  // Curved lower rattan stretcher hoop & woven crisscross apron band.
  oval(c, cx, baseY - 21, 24, 6.2, '', ink, 5.2)
  oval(c, cx, baseY - 21, 24, 6.2, '', '#a86b3e', 2.4)
  shape(
    c,
    [
      [cx - 34, topY + 3],
      [cx + 34, topY + 3],
      [cx + 31, topY + 14],
      [cx, topY + 19, cx - 31, topY + 14],
    ],
    '#9a5e36',
    ink,
    2
  )
  for (let wx = cx - 26; wx <= cx + 24; wx += 8) {
    stroke(c, 'rgba(62,30,16,0.52)', 1.2, [wx, topY + 5], [wx + 6, topY + 15])
    stroke(c, 'rgba(244,202,146,0.36)', 1.1, [wx + 6, topY + 5], [wx, topY + 15])
  }

  // Foreshortened oval walnut tabletop rim & surface.
  oval(c, cx, topY + 3, 44, 14.5, deskWood.dark, ink, 2.4)
  oval(c, cx, topY, 44, 13.8, gradient(c, topY - 14, topY + 14, '#d3935c', '#ba7946', '#9a5d34'), ink, 2.3)
  oval(c, cx, topY, 37, 10.2, '', 'rgba(92,48,26,0.35)', 1.2)
  stroke(c, 'rgba(255,232,188,0.42)', 1.5, [cx - 28, topY - 5], [cx, topY - 10, cx + 28, topY - 5])

  // Glass apothecary candy jar perched on the tabletop.
  const jx = cx + 4
  const jarBaseY = topY + 1
  const jarCenterY = jarBaseY - 22
  oval(c, jx, jarBaseY + 1.5, 20, 6.2, 'rgba(38,18,12,0.3)')

  // Back glass wall tint.
  oval(c, jx, jarCenterY, 22, 23, 'rgba(208,236,232,0.45)', ink, 2.3)

  // Packed colorful vintage candies clipped inside the glass jar belly.
  c.save()
  oval(c, jx, jarCenterY, 19.6, 20.5, '')
  c.clip()
  const candies: [number, number, number, string, string | undefined, boolean][] = [
    [-11, 12, 6.2, '#c84a3d', '#f7ebd2', false],
    [0, 14, 6.5, '#5ca39e', '#d6f0ee', true],
    [11, 11, 6, '#e5b04a', '#fff0bf', false],
    [-13, 3, 5.8, '#dd837b', undefined, true],
    [-3, 5, 6.4, '#e6b24d', '#b85b2c', false],
    [8, 4, 6.2, '#c9493e', '#f7ebd2', false],
    [-10, -5, 5.8, '#6ab0aa', '#e8f7f5', false],
    [1, -4, 6.1, '#d87b42', '#fae0b2', true],
    [11, -4, 5.6, '#964e62', '#f0cfd6', false],
    [-5, -13, 5.5, '#e8ba56', '#fff2c4', false],
    [5, -12, 5.4, '#c84a3d', '#f7ebd2', true],
  ]
  for (const [dx, dy, r, col, st, wrap] of candies) {
    drawCandyPiece(c, jx + dx, jarCenterY + dy, r, col, st, wrap)
  }
  c.restore()

  // Jar shoulder, rim collar, glass specular streaks & lower-right pen hatching.
  oval(c, jx, jarCenterY, 22, 23, 'rgba(232,248,245,0.14)', ink, 2.3)
  stroke(c, 'rgba(255,255,255,0.78)', 3, [jx - 13, jarCenterY - 12], [jx - 17, jarCenterY - 2, jx - 13, jarCenterY + 9])
  stroke(c, 'rgba(255,255,255,0.55)', 1.6, [jx - 8, jarCenterY - 15], [jx - 10, jarCenterY - 9])
  hatch(c, jx + 6, jarCenterY + 3, 14, 16, 4.5, 'rgba(42,68,72,0.2)', -0.7)
  oval(c, jx, jarBaseY - 1, 15.5, 4.5, 'rgba(220,242,238,0.55)', ink, 1.8)

  // Glass neck opening.
  box(c, jx - 13, jarCenterY - 25.5, 26, 6.2, 2.5, 'rgba(224,244,240,0.68)', ink, 2)

  if (opened) {
    // Open jar mouth with peeking candies and two spilled candies on the tabletop.
    oval(c, jx, jarCenterY - 25, 12.5, 3.6, '#4c3832', ink, 1.6)
    drawCandyPiece(c, jx - 4, jarCenterY - 25, 4.6, '#e8b34c', '#fff0c4', false)
    drawCandyPiece(c, jx + 4, jarCenterY - 24, 4.5, '#60a6a1', undefined, true)
    drawCandyPiece(c, cx - 22, topY + 6, 4.4, '#c84a3d', '#f7ebd2', true)
    drawCandyPiece(c, cx + 28, topY + 4, 4.2, '#e8b34c', undefined, false)
    // Warm gold dome lid with copper bead resting tilted off to the left of the jar.
    local(c, cx - 24, topY - 2, 0.92, -0.34)
    oval(c, 0, 5, 13.5, 4, 'rgba(38,18,12,0.26)')
    drawCandyJarLid(c, 0, 0)
    c.restore()
  } else {
    // Closed warm gold dome lid with copper bead seated on the glass neck.
    drawCandyJarLid(c, jx, jarCenterY - 25.5)
  }
}

function drawSafeLocker(c: Ctx, cx: number, baseY: number, opened: boolean) {
  const w = 104
  const h = 90
  const x = cx - w * 0.5
  const y = baseY - h

  // Ground shadow beneath the cabinet.
  oval(c, cx, baseY + 1, w * 0.54, 8.5, 'rgba(28,14,12,0.3)')
  oval(c, cx, baseY + 0.5, w * 0.48, 3.6, 'rgba(22,10,8,0.42)')

  // Corner plinth feet grounded at baseY.
  for (const fx of [x + 5, x + w - 17]) {
    shape(c, [[fx, baseY - 6], [fx + 12, baseY - 6], [fx + 10.5, baseY], [fx + 1.5, baseY]], deskWood.deep, ink, 1.8)
  }

  // Main walnut cabinet carcass & bottom plinth.
  inkBox(c, x, y + 10, w, h - 14, 4, gradient(c, y + 10, baseY - 4, deskWood.walnut, deskWood.dark), ink, 2.5)
  box(c, x - 2, baseY - 10, w + 4, 6.5, 2, deskWood.dark, ink, 2)
  hatch(c, x + 2, baseY - 9, w - 4, 4.5, 5, 'rgba(22,10,8,0.28)', -0.5)

  // Foreshortened walnut top cornice overhanging the carcass.
  shape(
    c,
    [
      [x + 4, y],
      [x + w - 4, y],
      [x + w + 3, y + 10],
      [x - 3, y + 10],
    ],
    gradient(c, y, y + 10, deskWood.light, deskWood.mid),
    ink,
    2.3
  )
  box(c, x - 3, y + 10, w + 6, 5.2, 1.5, deskWood.dark, ink, 2)
  drawWoodGrain(c, x + 4, y + 1, w - 8, 8, 2, 'rgba(66,34,18,0.24)')
  stroke(c, 'rgba(255,232,188,0.38)', 1.2, [x + 4, y + 2], [x + w - 4, y + 2])

  // 3 columns x 2 rows of peacock-teal safe-deposit cubby doors with round brass keyhole plates.
  const gridX = x + 6
  const gridY = y + 18
  const gap = 3.5
  const cols = 3
  const rows = 2
  const cellW = (w - 12 - gap * (cols - 1)) / cols
  const cellH = (h - 30 - gap * (rows - 1)) / rows

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const dx = gridX + col * (cellW + gap)
      const dy = gridY + row * (cellH + gap)
      const isOpenCell = opened && row === 0 && col === 1
      if (isOpenCell) {
        // Deep shadowed vault interior with rolled parchment & brass coin tag inside.
        box(c, dx, dy, cellW, cellH, 2.5, '#211413', ink, 2)
        hatch(c, dx + 2, dy + 2, cellW - 4, 10, 4.5, 'rgba(8,4,4,0.38)', -0.6)
        box(c, dx + 4, dy + cellH - 11, cellW - 8, 7, 1.5, '#462b21', ink, 1.1)
        shape(c, [[dx + 6, dy + cellH - 12], [dx + 19, dy + cellH - 15], [dx + 22, dy + cellH - 9], [dx + 8, dy + cellH - 7]], '#efe2c7', ink, 1.1)
        oval(c, dx + cellW - 8, dy + cellH - 8, 3.8, 3.4, brass.bright, ink, 1.1)
        // Swung-open foreshortened peacock-teal locker door hinged on the left edge.
        shape(
          c,
          [
            [dx, dy],
            [dx - 16, dy - 5],
            [dx - 16, dy + cellH + 5],
            [dx, dy + cellH],
          ],
          gradient(c, dy, dy + cellH, '#4b8284', '#315d60'),
          ink,
          2.1
        )
        shape(
          c,
          [
            [dx - 16, dy - 5],
            [dx - 19, dy - 4],
            [dx - 19, dy + cellH + 6],
            [dx - 16, dy + cellH + 5],
          ],
          brass.shade,
          ink,
          1.3
        )
        oval(c, dx - 9, dy + cellH * 0.5, 3.2, 5.2, brass.main, ink, 1.3)
        continue
      }

      // Closed peacock-teal enamel locker door.
      box(c, dx, dy, cellW, cellH, 2.5, gradient(c, dy, dy + cellH, '#4a8082', '#37676a', '#2b5256'), ink, 2)
      stroke(c, 'rgba(164,218,216,0.38)', 1.2, [dx + 2.5, dy + 2.5], [dx + cellW - 2.5, dy + 2.5])
      hatch(c, dx + 2, dy + cellH - 8, cellW - 4, 6, 4.5, 'rgba(18,36,40,0.28)', -0.55)
      // Tiny brass hinge pins on the left stile.
      for (const hy of [dy + 6, dy + cellH - 6]) box(c, dx + 0.5, hy - 1.5, 2.4, 3, 0.6, brass.main, ink, 0.8)

      // Centered round antique brass lock plate & dark keyhole slot.
      const kx = dx + cellW * 0.5
      const ky = dy + cellH * 0.5
      oval(c, kx, ky, 6.8, 6.8, gradient(c, ky - 7, ky + 7, brass.bright, brass.main, brass.shade), ink, 1.6)
      oval(c, kx, ky - 1.6, 2, 2, ink)
      shape(c, [[kx - 1.2, ky - 0.6], [kx + 1.2, ky - 0.6], [kx + 1.8, ky + 3.6], [kx - 1.8, ky + 3.6]], ink)
    }
  }
}

// Standalone hand-drawn side ensemble flanking the hotel reception desk (~180x245 at scale=1).
// Origin (x, base) sits at the horizontal center and ground baseline of the ensemble.
export function receptionSide(c: Ctx, x: number, base: number, scale: number, right: boolean, opened: boolean): void {
  local(c, x, base, scale)
  if (!right) {
    drawPottedPlant(c, -2, -88, false)
    drawVintageSuitcase(c, -58, -1, -0.06, 1)
    drawCandyTable(c, 18, 0, opened)
  } else {
    drawPottedPlant(c, 2, -88, true)
    drawVintageSuitcase(c, 58, -1, 0.06, -1)
    drawSafeLocker(c, -14, 0, opened)
  }
  c.restore()
}
