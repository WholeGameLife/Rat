import type { Session } from '../app'
import { hz, rules, unit } from '../core/config'
import type { Run } from '../core/model'
import { footstepSignal } from '../core/sensors'
import { remaining } from '../core/sim'
import { box, gold, ink, itemIcon, oval, paper, paw, shape, stroke, text, type Ctx } from './paint'
import { soundWave } from './signals'
import type { UI } from './widgets'

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function mapButton(ui: UI, app: Session, x: number, y: number) {
  const { c } = ui
  const sec = remaining(app.run)
  const size = sec <= 10 ? 29 + 5 * (1 - (app.run.frame % hz) / hz) : 28
  box(c, x - 96, y - 25, 192, 50, 22, '#371d2be8', '#dc995b', 2)
  text(c, clock(sec), x - 46, y, size, sec <= 30 ? '#ff8762' : paper)
  stroke(c, '#b57751', 1.5, [x + 2, y - 13], [x + 2, y + 13])
  shape(c, [
    [x + 15, y - 10], [x + 24, y - 13], [x + 32, y - 9], [x + 40, y - 12],
    [x + 40, y + 10], [x + 32, y + 13], [x + 24, y + 9], [x + 15, y + 12],
  ], gold, ink, 1.5)
  shape(c, [[x + 24, y - 13], [x + 32, y - 9], [x + 32, y + 13], [x + 24, y + 9]], '#da873b')
  text(c, '地图', x + 63, y, 17, paper)
  ui.zone(x - 96, y - 26, 192, 52, id => {
    app.mapOpen = true
    app.mapTouch = { id, start: app.time }
  })
}

export function vitals(c: Ctx, run: Run, x: number, y: number) {
  for (const i of [0, 1]) {
    const n = (i ? run.satiety : run.stamina) / unit
    const cy = y + i * 30
    const color = i ? (n <= rules.lowFoodFlashAt ? '#ff8762' : gold) : '#8ce4bc'
    if (i) itemIcon(c, 'cheese', x + 12, cy, 0.55)
    else shape(c, [
      [x + 15, cy - 11], [x + 4, cy + 2], [x + 13, cy + 2],
      [x + 9, cy + 11], [x + 22, cy - 3], [x + 14, cy - 3],
    ], color)
    box(c, x + 31, cy - 7, 128, 14, 7, '#1d101c')
    if (n > 0) box(c, x + 33, cy - 5, 124 * n / 100, 10, 5, color)
    text(c, String(Math.ceil(n)), x + 198, cy, 16, paper, 'right')
  }
}

export function soundDial(c: Ctx, signal: NonNullable<ReturnType<typeof footstepSignal>>, x: number, y: number) {
  oval(c, x, y, 27, 27, '#371d2be8', '#dc995b', 2)
  paw(c, x, y, 0.65, paper)
  soundWave(c, x, y, signal.angle, signal.strength, signal.beat, 0.23)
}
