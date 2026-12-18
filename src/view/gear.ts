import type { Session } from '../app'
import { sensors } from '../core/config'
import { sensorNames, sensorSlots, type SensorLoadout, type SensorSlot } from '../core/sensors'
import { box, coin, gradient, ink, inkBox, local, oval, palette, paper, paw, shape, spark, stroke, text, type Ctx } from './paint'
import { scentPrint, soundWave } from './signals'
import type { UI } from './widgets'

// Enamel, shadow and backing fabric, from white to red.
const colors = [
  [palette.cream, palette.creamEdge, palette.creamWarm],
  [palette.tealLight, palette.tealDark, '#c2e3d4'],
  ['#a8d9da', '#4c7c83', '#d8eef0'],
  ['#d4a6ad', '#88515b', '#ecd4d8'],
  ['#f0cf76', '#aa762b', '#f7e4a9'],
  ['#e68a79', palette.terracottaDark, '#f3b8a7'],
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
  inkBox(c, x + 23, y - 24, 132, 34, 6, palette.terracotta, ink, 2.6)
  text(c, '外带装备', x + 89, y - 9, 17, paper)
  sensorSlots.forEach((slot, i) => {
    const tier = app.profile.sensors[slot]
    const cy = y + i * 63 + 28
    box(c, x + 2, cy - 24, 178, 56, 8, 'rgba(31,23,21,0.28)')
    inkBox(c, x, cy - 28, 178, 56, 8, palette.cream, ink, 2.6)
    inkBox(c, x + 6, cy - 22, 44, 44, 6, colors[tier][2], ink, 2)
    sensorIcon(c, slot, tier, x + 28, cy, 0.67)
    text(c, sensorNames[slot], x + 59, cy - 10, 17, ink, 'left')
    text(c, `${sensors.tiers[tier].name} · ${stat(slot, tier)}`, x + 59, cy + 11, 15, palette.inkSoft, 'left')
    stroke(c, palette.terracottaDark, 2.8, [x + 158, cy - 6], [x + 164, cy], [x + 158, cy + 6])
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
  inkBox(c, 100, 187, 760, 53, 8, palette.walnutDark, ink, 2.4)
  if (slot === 'scent') {
    c.save()
    for (let i = 0; i < 4; i++) {
      const age = 3 - i + (time * 1.8) % 1
      c.globalAlpha = 1 - age / 5
      scentPrint(c, 147 + i * 35, 219, -0.05, i % 2 ? 1 : -1, age)
    }
    c.restore()
    text(c, '巡逻脚印会随气味变淡，越亮的脚印越新。', 319, 214, 19, paper, 'left')
  } else {
    paw(c, 183, 214, 1.05, paper)
    soundWave(c, 183, 214, 0, 0.7, 1 - (time * 2) % 1, 0.45)
    text(c, '音纹指向最近的脚步，距离越近，跳动越强。', 319, 214, 19, paper, 'left')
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
    box(c, x + 2, 101, 372, 73, 8, 'rgba(31,23,21,0.22)')
    inkBox(c, x, 97, 372, 73, 8, active ? palette.teal : palette.cream, active ? palette.tealDark : ink, active ? 3.2 : 2.4)
    inkBox(c, x + 10, 105, 57, 57, 6, colors[tier][2], ink, 2)
    sensorIcon(c, slot, tier, x + 38, 134, 0.88)
    text(c, sensorNames[slot], x + 83, 121, 22, ink, 'left')
    text(c, `${sensors.tiers[tier].name} · 已装备`, x + 83, 149, 16, palette.inkSoft, 'left')
    text(c, label, x + 297, 117, 15, palette.inkSoft)
    text(c, stat(slot, tier), x + 297, 146, 24, ink)
    if (active) shape(c, [[x + 174, 171], [x + 186, 181], [x + 198, 171]], palette.tealDark, ink, 1.8)
    ui.zone(x, 97, 372, 78, () => { app.sensorSlot = slot })
  })
  effectPreview(c, sensorSlot, app.time)
  sensors.tiers.forEach((item, tier) => {
    const x = 160 + tier * 128
    const [light, shade, cloth] = colors[tier]
    const equipped = profile.sensors[sensorSlot] === tier
    const owned = profile.ownedSensors[sensorSlot].includes(tier)
    box(c, x - 57, 257, 118, 161, 8, 'rgba(31,23,21,0.2)')
    inkBox(c, x - 59, 253, 118, 161, 8, gradient(c, 255, 402, light, cloth, palette.cream), equipped ? palette.tealDark : ink, equipped ? 3.6 : 2.3)
    box(c, x - 54, 258, 108, 151, 5, '', shade, 1.4)
    text(c, item.name, x, 274, 17, ink)
    oval(c, x, 336, 29, 5, 'rgba(31,23,21,0.2)')
    sensorIcon(c, sensorSlot, tier, x, 312, 0.98)
    if (tier >= 4) {
      spark(c, x - 32, 301, 6, paper)
      spark(c, x + 32, 320, 5, paper)
    }
    text(c, stat(sensorSlot, tier), x, 354, 21, ink)
    const fill = equipped ? palette.teal : owned ? '#d6ecee' : palette.terracotta
    inkBox(c, x - 48, 371, 96, 32, 5, fill, ink, 1.8)
    if (owned) {
      text(c, equipped ? '已装备' : '换上', x, 387, 17, ink)
    } else {
      coin(c, x - 28, 387, 11)
      text(c, `${item.price}`, x + 10, 387, 18, paper)
    }
    if (!equipped) ui.zone(x - 59, 253, 118, 165, () => app.equipSensor(tier))
  })
  if (!app.toast || app.time >= app.toastUntil) {
    text(c, '两件装备可自由搭配，买过的档位可免费换上。', __DEBUG__ ? 390 : 480, 451, 18, palette.inkSoft)
  }
  if (__DEBUG__) ui.button(717, 429, 139, 37, '红装试玩', () => app.launch('sensors'), 'teal', 17)
}
