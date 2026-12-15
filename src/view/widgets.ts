import { box, dark, gradient, ink, paper, stroke, text, type Ctx } from './paint'

export type Tone = 'gold' | 'green' | 'plain' | 'red' | 'off'
type Handler = (id: number, x: number, y: number) => void
const theme = {
  gold: ['#ffed8a', '#ffbd3b', '#dc681d', '#fff7b6', '#682b1c'],
  green: ['#92dfbd', '#47ae96', '#257070', '#cbf3c0', '#19393c'],
  plain: ['#fff4ce', '#ffd99b', '#b66940', '#fffadc', '#673426'],
  red: ['#ffa670', '#ed654a', '#a23334', '#ffe49e', '#541e25'],
  off: ['#c9b59e', '#b19783', '#765549', '#ddccb8', '#6f554d'],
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
    const r = Math.min(h / 2, 19)
    box(c, x, y + 4, w, h, r, shade, ink, 3.2)
    box(c, x, y, w, h - 1, r, gradient(c, y, y + h, top, base), ink, 3.2)
    box(c, x + 3, y + 3, w - 6, h - 8, r - 2, '', light, 1.7)
    if (label) text(c, label, x + w / 2, y + h / 2, size, color, 'center', '', 0, w - 10)
    if (tone !== 'off') this.zone(x, y, w, h + 4, press)
  }

  close(x: number, y: number, action: Handler) {
    this.button(x - 19, y - 19, 38, 38, '', action, 'red')
    for (const sign of [-1, 1]) stroke(this.c, ink, 3.5, [x - 7, y + sign * 7], [x + 7, y - sign * 7])
  }

  sheet(x: number, y: number, w: number, h: number, heading: string, close?: Handler) {
    const c = this.c
    box(c, x, y + 7, w, h, 25, '#883e2c', dark, 5)
    box(c, x, y, w, h, 25, gradient(c, y, y + h, '#fff2cb', '#ffe0a3'), ink, 4)
    box(c, x + 8, y + 8, w - 16, h - 16, 19, '', '#d98a4e', 2)
    const size = Math.max(196, heading.length * 27 + 64)
    if (heading) {
      box(c, x + (w - size) / 2, y - 11, size, 53, 16, '#793634', ink, 3)
      box(c, x + (w - size) / 2 + 5, y - 6, size - 10, 43, 12, '', '#d48047', 1.8)
      text(c, heading, x + w / 2, y + 16, 25, paper)
    }
    if (close) {
      const underMenu = this.menuBottom > y + this.oy - 10
      const closeX = underMenu ? x + (w - size) / 2 - 34 : x + w - 14
      this.close(closeX, y + 11, close)
    }
  }
}
