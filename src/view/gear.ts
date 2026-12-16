import type { Session } from '../app'
import { sensors } from '../core/config'
import { sensorNames, sensorSlots, type SensorLoadout, type SensorSlot } from '../core/sensors'
import { box, coin, dark, gold, gradient, ink, local, oval, paper, paw, shape, spark, stroke, text, type Ctx } from './paint'
import { scentPrint, soundWave } from './signals'
import type { UI } from './widgets'

// Enamel, shadow and backing fabric, from white to red.
const colors = [
  ['#fffdf0', '#a4b0bb', '#efece4'],
  ['#98ee95', '#43a770', '#c2ecac'],
  ['#89d9ff', '#4886d1', '#bde5ff'],
  ['#d7a4ff', '#9558c9', '#e5c9ff'],
  ['#ffe569', '#eb912a', '#ffe293'],
  ['#ff8a7b', '#cd3c4f', '#ffb4a0'],
]

function sensorIcon(c: Ctx, slot: SensorSlot, tier: number, x: number, y: number, scale: number) {
  const [light, shade] = colors[tier]
  local(c, x, y, scale, slot === 'scent' ? -0.12 : 0.12)
  const enamel = gradient(c, -7, 20, light, shade)
  if (slot === 'scent') {
    for (const i of [-1, 0, 1]) {
      const dx = i * 11
      const tip = i ? -19 : -25
      const curl = [[dx, -9], [dx - 8, -15, dx + 6, -17, dx, tip]]
      stroke(c, ink, 5, ...curl)
      stroke(c, '#80ffdd', 2.2, ...curl)
    }
    box(c, -16, -10, 32, 16, 6, shade, ink, 2.8)
    box(c, -22, -6, 44, 30, 10, enamel, ink, 3)
    box(c, -16, 0, 32, 16, 7, '#255058', ink, 2)
    for (const dx of [-9, -3, 3, 9]) stroke(c, '#87f6cf', 2.6, [dx, 5], [dx, 10])
    oval(c, 11, 20, 1.7, 1.7, '#fffad6')
    stroke(c, '#fffadc', 2, [-17, -1], [-16, -3, -11, -3])
  } else {
    const band = [[-21, 6], [-24, -32, 24, -32, 21, 6]]
    stroke(c, ink, 10, ...band)
    stroke(c, shade, 5, ...band)
    stroke(c, light, 3.5, [-19, -7], [-13, -24, 6, -25, 14, -16])
    for (const sign of [-1, 1]) {
      local(c, 19 * sign, 9, 1, -sign * 0.19)
      box(c, -8, -13, 16, 26, 7, enamel, ink, 3)
      box(c, -sign * 6 - 3, -12, 6, 24, 3, '#476278', ink, 2)
      oval(c, sign * 2, -7, 2, 2, '#fffad6')
      c.restore()
    }
    for (const i of [-1, 0, 1]) {
      const h = i ? 3 : 7
      stroke(c, ink, 3.3, [i * 5, 6 - h], [i * 5, 6 + h])
    }
  }
  c.restore()
}

function stat(slot: SensorSlot, tier: number) {
  const item = sensors.tiers[tier]
  return slot === 'scent' ? `${item.scentSec} 秒` : `${item.soundMeters} 米`
}

export function gearSlots(ui: UI, app: Session, right: number, top: number) {
  const { c } = ui
  const x = Math.min(right, 925) - 178
  const y = Math.max(99, top + 75)
  box(c, x + 23, y - 24, 132, 36, 13, '#793634', ink, 2.6)
  text(c, '外带装备', x + 89, y - 9, 17, paper)
  sensorSlots.forEach((slot, i) => {
    const tier = app.profile.sensors[slot]
    const cy = y + i * 63 + 28
    box(c, x, cy - 25, 178, 56, 15, '#8c4328', ink, 3)
    box(c, x, cy - 28, 178, 56, 15, gradient(c, cy - 28, cy + 28, '#fff0be', '#ffcf83'), ink, 2.6)
    box(c, x + 6, cy - 22, 44, 44, 11, colors[tier][2], colors[tier][1], 2)
    sensorIcon(c, slot, tier, x + 28, cy, 0.67)
    text(c, sensorNames[slot], x + 59, cy - 10, 17, ink, 'left')
    text(c, `${sensors.tiers[tier].name} · ${stat(slot, tier)}`, x + 59, cy + 11, 15, '#834127', 'left')
    stroke(c, '#a7562e', 3, [x + 158, cy - 6], [x + 164, cy], [x + 158, cy + 6])
    ui.zone(x, cy - 28, 178, 60, () => {
      app.sensorSlot = slot
      app.panel = 'gear'
    })
  })
}

export function wornGear(c: Ctx, loadout: SensorLoadout, x: number, y: number) {
  sensorSlots.forEach((slot, i) => {
    const tier = loadout[slot]
    const cy = y + i * 64 + 32
    const [, shade, cloth] = colors[tier]
    box(c, x, cy - 23, 46, 46, 10, gradient(c, cy - 23, cy + 23, cloth, shade), shade, 1.5)
    sensorIcon(c, slot, tier, x + 23, cy, 0.72)
    text(c, sensorNames[slot], x + 57, cy - 10, 17, paper, 'left')
    text(c, sensors.tiers[tier].name, x + 57, cy + 12, 15, cloth, 'left')
    text(c, stat(slot, tier), x + 206, cy, 18, cloth, 'right')
  })
}

function effectPreview(c: Ctx, slot: SensorSlot, time: number) {
  box(c, 100, 187, 760, 53, 14, '#452835', ink, 2)
  if (slot === 'scent') {
    c.save()
    for (let i = 0; i < 4; i++) {
      const age = 3 - i + (time * 1.8) % 1
      c.globalAlpha = 1 - age / 5
      scentPrint(c, 147 + i * 35, 219, -0.05, i % 2 ? 1 : -1, age)
    }
    c.restore()
    text(c, '主人的脚印会随气味变淡，越亮的脚印越新。', 319, 214, 19, paper, 'left')
  } else {
    paw(c, 183, 214, 1.05, paper)
    soundWave(c, 183, 214, 0, 0.7, 1 - (time * 2) % 1, 0.45)
    text(c, '音纹指向主人的脚步，距离越近，跳动越强。', 319, 214, 19, paper, 'left')
  }
}

export function gearPanel(ui: UI, app: Session) {
  const { c } = ui
  const { profile, sensorSlot } = app
  sensorSlots.forEach((slot, i) => {
    const tier = profile.sensors[slot]
    const active = sensorSlot === slot
    const x = 100 + 388 * i
    const label = slot === 'scent' ? '气味残留' : '接收范围'
    box(c, x, 101, 372, 73, 16, active ? '#1e534f' : '#b77448', ink, 2.5)
    box(c, x, 97, 372, 73, 16, active ? '#327568' : '#f2c589', active ? '#194942' : '#914e30', 2.5)
    box(c, x + 10, 105, 57, 57, 13, colors[tier][2], colors[tier][1], 2.5)
    sensorIcon(c, slot, tier, x + 38, 134, 0.88)
    text(c, sensorNames[slot], x + 83, 121, 22, active ? paper : ink, 'left')
    text(c, `${sensors.tiers[tier].name} · 已装备`, x + 83, 149, 16, active ? '#c4f5d2' : '#85452f', 'left')
    text(c, label, x + 297, 117, 15, active ? '#c4f5d2' : '#85452f')
    text(c, stat(slot, tier), x + 297, 146, 24, active ? gold : ink)
    if (active) shape(c, [[x + 174, 171], [x + 186, 181], [x + 198, 171]], '#1e534f')
    ui.zone(x, 97, 372, 78, () => { app.sensorSlot = slot })
  })
  effectPreview(c, sensorSlot, app.time)
  sensors.tiers.forEach((item, tier) => {
    const x = 160 + tier * 128
    const [light, shade, cloth] = colors[tier]
    const equipped = profile.sensors[sensorSlot] === tier
    const owned = profile.ownedSensors[sensorSlot].includes(tier)
    box(c, x - 59, 257, 118, 161, 14, '#ac6943')
    box(c, x - 59, 253, 118, 161, 14, gradient(c, 255, 402, light, cloth, '#ffeac2'), equipped ? '#216050' : ink, equipped ? 4 : 2.3)
    box(c, x - 54, 258, 108, 151, 10, '', shade, 1.6)
    text(c, item.name, x, 274, 17, ink)
    oval(c, x, 336, 29, 5, '#78323b38')
    sensorIcon(c, sensorSlot, tier, x, 312, 0.98)
    if (tier >= 4) {
      spark(c, x - 32, 301, 6, paper)
      spark(c, x + 32, 320, 5, paper)
    }
    text(c, stat(sensorSlot, tier), x, 354, 21, ink)
    const fill = equipped ? '#216050' : owned ? '#96e0b6' : dark
    box(c, x - 48, 371, 96, 32, 12, fill, ink, 1.6)
    if (owned) {
      text(c, equipped ? '已装备' : '换上', x, 387, 17, equipped ? paper : ink)
    } else {
      coin(c, x - 28, 387, 11)
      text(c, `${item.price}`, x + 10, 387, 18, gold)
    }
    if (!equipped) ui.zone(x - 59, 253, 118, 165, () => app.equipSensor(tier))
  })
  if (!app.toast || app.time >= app.toastUntil) {
    text(c, '两件装备可自由搭配，买过的档位可免费换上。', __DEBUG__ ? 390 : 480, 451, 18, '#80402b')
  }
  if (__DEBUG__) ui.button(717, 429, 139, 37, '红装试玩', () => app.launch('sensors'), 'green', 17)
}
