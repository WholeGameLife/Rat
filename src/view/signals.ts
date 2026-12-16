import { hz } from '../core/config'
import type { Run } from '../core/model'
import { known } from '../core/perception'
import { scentLifetime } from '../core/sensors'
import { box, ink, local, oval, shape, stroke, type Ctx } from './paint'

const mint = '#86ffdc'
const deep = '#155354'

export function scentPrint(c: Ctx, x: number, y: number, angle: number, side: number, age: number) {
  local(c, x, y, 1, angle)
  c.translate(0, side * 7)
  oval(c, 0, 0, 17, 10, '#43f5bb47')
  box(c, -12, -5.5, 7, 11, 3, mint, deep, 1.8)
  box(c, -2, -6.5, 15, 13, 5, mint, deep, 1.8)
  for (const dx of [1, 5]) stroke(c, deep, 1.6, [dx, -3], [dx + 1, 3])
  c.restore()
  // The vapour drifts upwards while the print stays on the original floor tile.
  const phase = age * 3 + side
  const rise = 3 * Math.sin(phase)
  stroke(c, deep, 4, [x - 4, y - 12], [x - 12, y - 19, x + 4, y - 18, x - 3, y - 26 + rise])
  stroke(c, '#bcffe1', 2, [x - 4, y - 12], [x - 12, y - 19, x + 4, y - 18, x - 3, y - 26 + rise])
  oval(c, x + 5, y - 17 - rise, 2.2, 2.2, mint, deep, 1)
}

export function drawScent(c: Ctx, run: Run, tile: number) {
  const lifetime = scentLifetime(run)
  c.save()
  for (const mark of run.scentTrail) {
    if (!known(run, mark.pos)) continue
    const age = run.frame - mark.frame
    if (age >= lifetime) continue
    c.globalAlpha = 1 - age / lifetime
    const [x, y] = mark.pos
    if (tile === 1) oval(c, x, y, 0.41, 0.41, mint, deep, 0.13)
    else scentPrint(c, x * tile, y * tile, Math.atan2(mark.facing[1], mark.facing[0]), mark.left ? -1 : 1, age / hz)
  }
  c.restore()
}

// A short arc of radial bars points from the mouse to the sound source, even outside the camera.
export function soundWave(c: Ctx, x: number, y: number, angle: number, strength: number, beat: number, scale = 1) {
  local(c, x, y, scale, angle)
  const radius = 89 + beat * 4
  const color = strength > 0.55 ? '#ff785e' : '#ffbc67'
  const heights = [1, 0.58, 0.24, 0.75, 0.4, 0.26, 0.46, 0.17]
  for (let i = -7; i <= 7; i++) {
    const h = 1.7 + heights[Math.abs(i)] * (6 + strength * 7 + beat * 6)
    local(c, 0, 0, 1, i * 0.071)
    stroke(c, ink, 6.7, [radius - h, 0], [radius + h, 0])
    stroke(c, color, 3.7, [radius - h, 0], [radius + h, 0])
    c.restore()
  }
  const tip = radius + 18 + strength * 6 + beat * 4
  shape(c, [[tip, -9], [tip + 11, 0], [tip, 9], [tip + 3, 0]], '#fff0b0', ink, 2.5)
  c.restore()
}
