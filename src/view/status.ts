import type { Session } from '../app'
import { hz, rules, unit } from '../core/config'
import type { Run } from '../core/model'
import { footstepSignal } from '../core/sensors'
import { remaining } from '../core/sim'
import { box, gold, ink, inkBox, itemIcon, mapIcon, oval, palette, paper, paw, shape, stroke, text, type Ctx } from './paint'
import { soundWave } from './signals'
import type { UI } from './widgets'

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function mapButton(ui: UI, app: Session, x: number, y: number) {
  const { c } = ui
  const sec = remaining(app.run)
  const size = sec <= 10 ? 23 + 4 * (1 - (app.run.frame % hz) / hz) : 22
  box(c, x - 79, y - 15, 158, 33, 4, ink)
  inkBox(c, x - 79, y - 17, 158, 33, 4, paper, ink, 2.5)
  text(c, clock(sec), x - 40, y, size, sec <= 30 ? palette.terracottaDark : ink)
  stroke(c, palette.inkSoft, 1.4, [x, y - 11], [x, y + 10])
  mapIcon(c, x + 19, y, 0.72)
  text(c, '地图', x + 53, y, 16, ink)
  ui.zone(x - 96, y - 26, 192, 52, id => {
    app.mapOpen = true
    app.mapTouch = { id, start: app.time }
  })
}

export function vitals(c: Ctx, run: Run, x: number, y: number, compact = false) {
  const width = compact ? 111 : 128
  for (const i of [0, 1]) {
    const n = (i ? run.satiety : run.stamina) / unit
    const cy = y + i * (compact ? 19 : 30)
    const color = i ? (n <= rules.lowFoodFlashAt ? palette.scarf : gold) : palette.terracotta
    if (i) itemIcon(c, 'cheese', x + 12, cy, 0.47)
    else shape(c, [
      [x + 15, cy - 10], [x + 5, cy + 1], [x + 12, cy + 1],
      [x + 9, cy + 10], [x + 21, cy - 2], [x + 14, cy - 2],
    ], gold, ink, 1.5)
    inkBox(c, x + 29, cy - 5, width, 10, 1, ink, ink, 1.5)
    if (n > 0) box(c, x + 30, cy - 4, (width - 2) * n / 100, 8, 1, color)
    text(c, String(Math.ceil(n)), x + width + 36, cy, 15, compact ? ink : paper, 'left')
  }
}

export function soundDial(c: Ctx, signal: NonNullable<ReturnType<typeof footstepSignal>>, x: number, y: number) {
  oval(c, x, y, 27, 27, '#371d2be8', '#dc995b', 2)
  paw(c, x, y, 0.65, paper)
  soundWave(c, x, y, signal.angle, signal.strength, signal.beat, 0.23)
}
