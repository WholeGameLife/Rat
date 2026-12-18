import {
  box,
  flourish,
  gradient,
  hatch,
  ink,
  inkBox,
  palette,
  paper,
  paperBackdrop,
  ribbon,
  stroke,
  text,
  type Ctx,
} from './paint'

export type Tone = 'gold' | 'green' | 'teal' | 'plain' | 'red' | 'off'
type Handler = (id: number, x: number, y: number) => void
const theme = {
  gold: ['#f2cf78', '#dfb04b', '#9e6f22', '#fbf0c6', ink],
  green: ['#9ad4d9', '#75b7be', '#467c84', '#d6f0f2', ink],
  teal: ['#9ad4d9', '#75b7be', '#467c84', '#d6f0f2', ink],
  plain: ['#f8efe0', '#eadbc1', '#a58869', '#fffaf0', ink],
  red: ['#d76c58', '#bf4e3d', '#862e23', '#f2b1a0', paper],
  off: ['#d9cab8', '#c3b29f', '#897767', '#ebe0d2', '#68564b'],
}

export class UI {
  menuBottom = 0
  private zones: { x: number; y: number; w: number; h: number; press: Handler }[] = []
  private ox = 0
  private oy = 0
  private zoom = 1
  constructor(readonly c: Ctx) {}

  offset(x: number, y: number) {
    this.c.translate(x - this.ox, y - this.oy)
    this.ox = x
    this.oy = y
  }

  clear() {
    this.zones = []
  }

  scaled(factor: number, draw: () => void) {
    if (factor === 1) return draw()
    this.c.save()
    this.c.scale(factor, factor)
    this.zoom = factor
    draw()
    this.zoom = 1
    this.c.restore()
  }

  hit(x: number, y: number) {
    return this.zones
      .slice()
      .reverse()
      .find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)?.press
  }

  zone(x: number, y: number, w: number, h: number, press: Handler) {
    const z = this.zoom
    this.zones.push({ x: x * z + this.ox, y: y * z + this.oy, w: w * z, h: h * z, press })
  }

  button(x: number, y: number, w: number, h: number, label: string, press: Handler, tone: Tone = 'gold', size = 19) {
    const c = this.c
    const [top, base, shade, light, color] = theme[tone]
    const r = Math.min(h * 0.22, 8)
    box(c, x + 2, y + 4, w, h, r, shade, ink, 2.4)
    inkBox(c, x, y, w, h - 1, r, gradient(c, y, y + h, top, base), ink, 2.8)
    hatch(c, x + 3, y + h - 11, w - 6, 8, 6, 'rgba(31,23,21,0.12)', -0.5)
    box(c, x + 3, y + 3, w - 6, h - 8, Math.max(2, r - 2), '', light, 1.4)
    if (label) text(c, label, x + w / 2, y + h / 2, size, color, 'center', '', 0, w - 12)
    if (tone !== 'off') this.zone(x, y, w, h + 4, press)
  }

  close(x: number, y: number, action: Handler) {
    this.button(x - 19, y - 19, 38, 38, '', action, 'teal')
    for (const sign of [-1, 1]) stroke(this.c, ink, 3.2, [x - 7, y + sign * 7], [x + 7, y - sign * 7])
  }

  backButton(x: number, y: number, action: Handler) {
    this.button(x - 20, y - 18, 40, 36, '', action, 'teal')
    const c = this.c
    stroke(c, ink, 3.2, [x + 8, y + 6], [x + 8, y - 1], [x - 8, y - 1])
    stroke(c, ink, 3.2, [x - 2, y - 7], [x - 9, y - 1], [x - 2, y + 5])
  }

  topBar(x: number, y: number, w: number, h: number) {
    const c = this.c
    paperBackdrop(c, x, y, w, h, 'blush')
    stroke(c, ink, 3.4, [x, y + h], [x + w, y + h])
    stroke(c, 'rgba(31,23,21,0.22)', 1.3, [x + w * 0.65, y + h - 4], [x + w - 12, y + h - 4])
    flourish(c, x + w - 18, y + h + 16, 0.72, true, true)
  }

  sheet(x: number, y: number, w: number, h: number, heading: string, close?: Handler) {
    const c = this.c
    box(c, x + 4, y + 7, w, h, 10, 'rgba(31,23,21,0.34)')
    c.save()
    box(c, x, y, w, h, 10, palette.blush)
    c.clip()
    paperBackdrop(c, x, y, w, h, 'blush')
    hatch(c, x + 6, y + h - 18, w - 12, 14, 7, 'rgba(31,23,21,0.1)', -0.55)
    c.restore()
    inkBox(c, x, y, w, h, 10, '', ink, 3.4)
    box(c, x + 7, y + 7, w - 14, h - 14, 7, '', 'rgba(134,46,45,0.42)', 1.6)
    flourish(c, x + w - 26, y + h - 8, 0.92, false, false)
    const size = Math.max(196, heading.length * 26 + 68)
    if (heading) {
      ribbon(c, x + w / 2, y - 14, size, 48, heading)
    }
    if (close) {
      const underMenu = this.menuBottom > y + this.oy - 10
      const closeX = underMenu ? x + (w - size) / 2 - 34 : x + w - 24
      this.close(closeX, y + 24, close)
    }
  }
}
