import { Session } from './app'
import { hz, rules, scenarios } from './core/config'
import { levelOf } from './core/level'
import { createHost } from './platform/host'
import { Store } from './platform/store'
import { drawDen } from './view/den'
import { home, homePanel, receipt } from './view/home'
import { fullMap, hud } from './view/hud'
import { box, dark, ink, paper, printGrain, text } from './view/paint'
import { loadPrints } from './view/prints'
import { bag, dragItem, endDrag } from './view/search'
import { UI } from './view/widgets'
import { drawWorld, pickSite, type SiteHit } from './view/world'
import { RoomView } from './view/perspective'

const host = createHost()
let screen = host.resize()
const c = host.canvas.getContext('2d')!
const ui = new UI(c)
let siteHits: SiteHit[] = []
loadPrints()
const app = new Session(new Store(host.storage))
const camera = app.camera
if (__WEB__ && __DEBUG__ && !app.error) {
  const scene = new URLSearchParams(location.search).get('scene')
  const start = scenarios.find(id => id === scene)
  if (start) app.launch(start)
}
let hidden = false
let previous = 0
let accumulator = 0

function dim() {
  ui.clear()
  box(c, -screen.width, -screen.height, 3 * screen.width, 3 * screen.height, 0, '#1e1023aa')
}

function pausePanel() {
  ui.sheet(240, 123, 480, 299, levelOf(app.run).name + ' · 暂停')
  ui.button(326, 193, 308, 53, '继续觅食', () => app.resume(), 'gold', 23)
  if (__DEBUG__ && app.start !== 'normal') {
    ui.button(326, 264, 308, 50, '重置试玩', () => app.launch(app.start), 'green')
    ui.button(326, 334, 308, 50, '退出试玩', () => app.leaveTrial(), 'plain')
  } else {
    ui.button(
      326,
      289,
      308,
      50,
      '放弃本局',
      () => {
        app.ask('放弃会丢失本局口袋里的全部物品。', '确认放弃', () => {
          app.resume()
          app.commands.push({ type: 'abandon' })
        })
      },
      'plain'
    )
  }
}

function draw() {
  const { width, height, ratio, menuBottom, edge } = screen
  const left = (width - 960) / 2
  const top = (height - 540) / 2
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  ui.menuBottom = menuBottom
  ui.clear()
  if (app.profile.run) {
    let view: RoomView | undefined
    if (app.panel !== 'bag' || app.mapOpen) {
      const focus = camera.focus(app.run, width, height, edge, app.time)
      view = new RoomView(app.run, width, height, edge, focus, camera.yaw, camera.pitch)
      siteHits = drawWorld(c, app.run, view, app.time, app.ripples, app.focus)
    }
    if (!app.mapOpen) {
      if (app.panel === 'bag') bag(ui, app, screen)
      else hud(ui, app, screen, view)
    }
    ui.offset(left, top)
    if (app.panel === 'pause') {
      dim()
      pausePanel()
    } else if (app.mapOpen) {
      dim()
      fullMap(ui, app)
    }
  } else {
    ui.offset(left, top)
    drawDen(c, app.time)
    if (app.panel === 'home') home(ui, app, Math.max(19, edge - left + 12), Math.max(14, menuBottom - top))
    else {
      dim()
      if (app.panel === 'receipt') receipt(ui, app)
      else homePanel(ui, app)
    }
  }
  if (app.toast && app.time < app.toastUntil && !app.mapOpen && app.panel !== 'bag') {
    const y = app.profile.run ? 144 : app.panel === 'maps' ? 402 : 446
    const w = Math.min(570, app.toast.length * 20 + 55)
    box(c, 480 - w / 2, y - 22, w, 44, 18, dark, '#fbba67', 2)
    text(c, app.toast, 480, y, 18, paper, 'center', '', 0, w - 24)
  }
  if (app.error) {
    dim()
    const label = { read: '存档读取失败，点这里重试', save: '存档没写好，点这里重试', corrupt: '存档已损坏，重新开始' }
    ui.button(273, 235, 414, 68, label[app.error], () => app.retry())
  }
  if (app.prompt) {
    const prompt = app.prompt
    dim()
    ui.sheet(203, 166, 554, 203, '')
    text(c, prompt.message, 480, 232, 20, ink, 'center', '', 0, 501)
    ui.button(
      249,
      282,
      213,
      51,
      '取消',
      () => {
        app.prompt = undefined
      },
      'plain'
    )
    ui.button(498, 282, 213, 51, prompt.ok, () => {
      app.prompt = undefined
      prompt.confirm()
    })
  }
  ui.offset(0, 0)
  printGrain(c, width, height)
}

function render(now = Date.now()) {
  if (!hidden) {
    const elapsed = previous && !app.resetClock ? Math.max(0, now - previous) : 0
    if (app.resetClock) accumulator = 0
    app.resetClock = false
    previous = now
    app.time += elapsed / 1000
    if (app.active && app.panel === 'run' && !app.prompt && !app.mapOpen) {
      const horizontal = Number(app.keys.has('KeyL')) - Number(app.keys.has('KeyJ'))
      const vertical = Number(app.keys.has('KeyK')) - Number(app.keys.has('KeyI'))
      const cameraStick = app.cameraStick
      const seconds = Math.min(0.1, elapsed / 1000)
      camera.orbit((horizontal + (cameraStick?.dx ?? 0)) * seconds * 2.4,
        (vertical + (cameraStick?.dy ?? 0)) * seconds * 0.7)
    }
    accumulator = app.active ? accumulator + elapsed : 0
    for (let i = 0; i < rules.maxCatchUpSteps && accumulator >= 1000 / hz; i++) {
      app.step()
      accumulator -= 1000 / hz
    }
    draw()
  }
  requestAnimationFrame(render)
}

host.listen({
  down(id, px, py, mouseButton) {
    if (app.drag) return
    const x = px / screen.scale
    const y = py / screen.scale
    const orbitOnly = mouseButton === 2
    const press = orbitOnly ? undefined : ui.hit(x, y)
    if (press) {
      press(id, x, y)
      if (!app.drag) app.lastItemTap = undefined
      draw()
      return
    }
    if (!app.active || app.prompt || app.mapOpen || app.panel === 'bag') return
    const site = orbitOnly ? undefined : pickSite(siteHits, x, y)
    if (mouseButton === undefined && !site && x < screen.width * 0.47 && y > screen.height * 0.46 && !app.stick) {
      app.stick = { id, x, y, dx: 0, dy: 0 }
      return
    }
    camera.beginDrag(id, x, y, site)
  },
  move(id, px, py) {
    if (app.drag?.id === id) return dragItem(app.drag, px / screen.scale, py / screen.scale)
    const cameraStick = app.cameraStick
    if (cameraStick?.id === id) {
      const dx = px / screen.scale - cameraStick.x
      const dy = py / screen.scale - cameraStick.y
      const scale = Math.max(54, Math.hypot(dx, dy))
      cameraStick.dx = dx / scale
      cameraStick.dy = dy / scale
      return
    }
    if (app.panel === 'run' && !app.mapOpen && !app.prompt) camera.dragTo(id, px / screen.scale, py / screen.scale)
    const stick = app.stick
    if (stick?.id !== id) return
    const dx = px / screen.scale - stick.x
    const dy = py / screen.scale - stick.y
    const scale = Math.max(54, Math.hypot(dx, dy))
    stick.dx = dx / scale
    stick.dy = dy / scale
  },
  up(id, cancel, px, py) {
    const site = camera.endDrag(id, px / screen.scale, py / screen.scale, cancel)
    if (site) app.pointToSite(site)
    if (app.drag?.id === id) {
      endDrag(app, screen, px / screen.scale, py / screen.scale, cancel)
      draw()
      return
    }
    if (app.stick?.id === id) app.stick = undefined
    if (app.cameraStick?.id === id) app.cameraStick = undefined
    if (app.mapTouch?.id === id) {
      if (cancel || app.time - app.mapTouch.start >= 0.3) app.mapOpen = false
      app.mapTouch = undefined
      draw()
    }
    if (app.sprintTouch === id) {
      app.sprintTouch = undefined
      app.sprint = false
    }
    if (app.exitTouch === id) {
      app.exitTouch = undefined
      app.stopExtract()
    }
    if (cancel && app.active) {
      app.commands = []
      if (app.panel === 'bag' && app.run.action?.type === 'search') app.closeBag()
      delete app.run.action
    }
  },
  key(code, pressed) {
    if (!pressed) {
      app.keys.delete(code)
      if (code === 'KeyE' || code === 'Space') app.stopExtract()
      if (code === 'KeyM') app.mapOpen = false
      return
    }
    if (app.error) return
    if (app.prompt) {
      if (code === 'Escape') app.prompt = undefined
      return
    }
    if (code === 'Escape') {
      if (app.mapOpen) app.mapOpen = false
      else if (app.panel === 'bag') app.closeBag()
      else if (app.panel === 'pause') app.resume()
      else if (app.panel === 'routes') app.panel = 'maps'
      else if (app.active) app.pause()
      else app.home()
      return
    }
    if (!app.active) return
    if (code === 'KeyC' && !app.mapOpen && app.panel === 'run') return camera.reset()
    if (code === 'KeyM' && !app.drag) app.mapOpen = true
    if (app.mapOpen) {
      if (app.panel === 'run') app.keys.add(code)
      return
    }
    if (code === 'KeyR' && app.panel === 'bag') {
      app.rotateItem()
      return
    }
    app.keys.add(code)
    if (code === 'KeyB') app.toggleBag()
    if (code === 'KeyQ') app.tunnel('burrow')
    if (code === 'KeyR') app.tunnel('gnaw')
    if (code === 'KeyE' || code === 'Space') app.interact()
  },
  hide() {
    if (hidden) return
    hidden = true
    app.pause()
    app.release()
  },
  show() {
    hidden = false
    app.resetClock = true
    draw()
  },
  resize() {
    app.release()
    screen = host.resize()
    draw()
  },
})

requestAnimationFrame(render)
