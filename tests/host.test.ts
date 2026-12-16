import assert from 'node:assert/strict'
import test from 'node:test'
import { wechatInsets } from '../src/platform/host'

const windowInfo = { windowWidth: 844, windowHeight: 390, pixelRatio: 3 }
const scale = windowInfo.windowHeight / 540

test('微信首帧胶囊坐标缺失或无效时，首页按钮仍有可用坐标', () => {
  for (const menu of [undefined, {}, { bottom: NaN }, { bottom: Infinity }, { bottom: 0 }, { bottom: 844 }]) {
    const { menuBottom, edge } = wechatInsets(windowInfo, scale, menu)
    assert.equal(menuBottom, 0)
    assert.equal(edge, 16 / scale)
  }
})

test('微信横屏将胶囊和两种方向的安全区换算为游戏坐标', () => {
  const landscape = { left: 47, top: 0, right: 797, bottom: 369 }
  const portrait = { left: 0, top: 47, right: 390, bottom: 810 }
  for (const safeArea of [landscape, portrait]) {
    const insets = wechatInsets({ ...windowInfo, safeArea }, scale, { bottom: 42 })
    assert.deepEqual(insets, { edge: 47 / scale, menuBottom: 48 / scale })
  }
})
