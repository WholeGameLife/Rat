import type { StoragePort } from './store'

declare global {
  const __WEB__: boolean
  const __DEBUG__: boolean
}

type Touch = { identifier: number; clientX: number; clientY: number }
type TouchHandler = (event: { changedTouches: Touch[] }) => void
type Rect = { left: number; top: number; right: number; bottom: number }
type MenuRect = { bottom?: number }
type WindowInfo = { windowWidth: number; windowHeight: number; pixelRatio: number; safeArea?: Rect }
declare const wx: {
  createCanvas(): HTMLCanvasElement
  createImage(): HTMLImageElement
  createOffscreenCanvas?(options: { type: '2d'; width: number; height: number }): HTMLCanvasElement
  getWindowInfo?(): WindowInfo
  getSystemInfoSync(): WindowInfo
  getMenuButtonBoundingClientRect?(): MenuRect
  getStorageSync(key: string): string
  setStorageSync(key: string, value: string): void
  onTouchStart(cb: TouchHandler): void
  onTouchMove(cb: TouchHandler): void
  onTouchEnd(cb: TouchHandler): void
  onTouchCancel(cb: TouchHandler): void
  onHide(cb: () => void): void
  onShow(cb: () => void): void
  onWindowResize?(cb: () => void): void
}

// Create the native image only after the primary WeChat canvas exists.
export function loadImage(path: string, ready: (image: HTMLImageElement) => void) {
  const image = __WEB__ ? new Image() : wx.createImage()
  image.onload = () => ready(image)
  image.onerror = () => console.warn('插画载入失败', path)
  image.src = path
}

export function offscreenCanvas(width: number, height: number) {
  const canvas = __WEB__
    ? document.createElement('canvas')
    : (wx.createOffscreenCanvas?.({ type: '2d', width, height }) ?? wx.createCanvas())
  canvas.width = width
  canvas.height = height
  return canvas
}

export interface Controls {
  down(id: number, x: number, y: number, mouseButton?: number): void
  move(id: number, x: number, y: number): void
  up(id: number, cancel: boolean, x: number, y: number): void
  key(code: string, pressed: boolean): void
  hide(): void
  show(): void
  resize(): void
}

export function wechatInsets(info: WindowInfo, scale: number, menu?: MenuRect) {
  const { windowWidth: w, windowHeight: h, safeArea: safe } = info
  let inset = 16
  if (safe) {
    // Some landscape devices still report the safe area in portrait coordinates.
    const margin = safe.bottom > h ? Math.max(safe.top, w - safe.bottom) : Math.max(safe.left, w - safe.right)
    if (Number.isFinite(margin)) inset = margin
  }
  const edge = Math.min(w * 0.12, Math.max(0, inset)) / scale
  // The simulator can return an empty menu rectangle during startup.
  const bottom = menu?.bottom ?? 0
  const menuBottom = Number.isFinite(bottom) && bottom > 0 && bottom < h ? (bottom + 6) / scale : 0
  return { edge, menuBottom }
}

export function createHost() {
  const canvas = __WEB__ ? document.querySelector('canvas')! : wx.createCanvas()
  const storage: StoragePort = __WEB__
    ? {
        read: key => localStorage.getItem(key),
        write: (key, data) => localStorage.setItem(key, data),
      }
    : {
        read: key => wx.getStorageSync(key),
        write: (key, data) => wx.setStorageSync(key, data),
      }

  function resize() {
    const info: WindowInfo = __WEB__
      ? {
          windowWidth: window.innerWidth,
          windowHeight: window.innerHeight,
          pixelRatio: window.devicePixelRatio,
        }
      : (wx.getWindowInfo?.() ?? wx.getSystemInfoSync())
    const { windowWidth: w, windowHeight: h } = info
    const dpr = Math.min(2.5, info.pixelRatio || 1)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    const scale = Math.min(w / 960, h / 540)
    const width = w / scale
    const height = h / scale
    const { edge, menuBottom } = __WEB__
      ? { edge: 0, menuBottom: 0 }
      : wechatInsets(info, scale, wx.getMenuButtonBoundingClientRect?.())
    return { scale, width, height, edge, menuBottom, ratio: scale * dpr }
  }

  function listen(c: Controls) {
    if (__WEB__) {
      canvas.addEventListener('pointerdown', e => {
        canvas.setPointerCapture(e.pointerId)
        c.down(e.pointerId, e.clientX, e.clientY, e.pointerType === 'mouse' ? e.button : undefined)
      })
      canvas.addEventListener('pointermove', e => c.move(e.pointerId, e.clientX, e.clientY))
      canvas.addEventListener('pointerup', e => c.up(e.pointerId, false, e.clientX, e.clientY))
      canvas.addEventListener('pointercancel', e => c.up(e.pointerId, true, e.clientX, e.clientY))
      canvas.addEventListener('contextmenu', e => e.preventDefault())
      window.addEventListener('keydown', e => {
        if (e.repeat || e.altKey || e.metaKey) return
        const movement = e.code.startsWith('Arrow') || ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)
        if (e.ctrlKey && !movement && !e.code.startsWith('Control')) return
        if (movement) e.preventDefault()
        c.key(e.code, true)
      })
      window.addEventListener('keyup', e => c.key(e.code, false))
      window.addEventListener('resize', c.resize)
      window.addEventListener('blur', c.hide)
      window.addEventListener('focus', c.show)
      document.addEventListener('visibilitychange', () => (document.hidden ? c.hide() : c.show()))
      window.addEventListener('pagehide', c.hide)
    } else {
      wx.onTouchStart(e => e.changedTouches.forEach(t => c.down(t.identifier, t.clientX, t.clientY)))
      wx.onTouchMove(e => e.changedTouches.forEach(t => c.move(t.identifier, t.clientX, t.clientY)))
      wx.onTouchEnd(e => e.changedTouches.forEach(t => c.up(t.identifier, false, t.clientX, t.clientY)))
      wx.onTouchCancel(e => e.changedTouches.forEach(t => c.up(t.identifier, true, t.clientX, t.clientY)))
      wx.onHide(c.hide)
      wx.onShow(c.show)
      wx.onWindowResize?.(c.resize)
    }
  }
  return { canvas, storage, resize, listen }
}
export type Screen = ReturnType<ReturnType<typeof createHost>['resize']>
