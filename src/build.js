import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { portraitPainter } from './portrait.js'

const mobile = matchMedia('(max-width: 740px), (max-width: 1000px) and (max-height: 550px)')
const COLORS = ['#FFA94D', '#3BD9EC', '#A98BFF', '#FF7EB3', '#5EE6B0', '#FFD43B', '#FF8A80', '#7AA8FF']
const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n))
const lerp = (a, b, t) => a + (b - a) * t
const ease = t => 1 - Math.pow(1 - t, 3)
const smooth = t => t * t * (3 - 2 * t)
const $ = selector => document.querySelector(selector)
const rect = el => el.getBoundingClientRect()
const move = (el, x, y) => { el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)' }
const overlay = $('#overlay')
const bar = $('.bar')
const progress = $('progress')
const status = $('.status')
const agents = $('.agents')
const speed = $('.speed')
const sign = $('.word > div')
const portrait = portraitPainter($('.portrait'))
const pendingText = window.Highlight && CSS.highlights ? new Highlight() : null
if (pendingText) CSS.highlights.set('pending', pendingText)

// Preserve the final line breaks and kerning. Only hide the unread text range.
function typewriter(element) {
  if (!pendingText) return t => {
    element.style.clipPath = t === 1 ? '' : 'inset(0 ' + (1 - t) * 100 + '% 0 0)'
  }
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const letters = []
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node.parentElement.closest('.sr,svg')) continue
    for (let i = 0; i < node.length; i++) letters.push([node, i])
  }
  const hidden = new Range()
  hidden.selectNodeContents(element)
  pendingText.add(hidden)
  return t => {
    const point = letters[Math.floor(t * letters.length)]
    if (!point) { pendingText.delete(hidden); return }
    hidden.setStart(...point)
    const caret = new Range()
    caret.setStart(...point)
    caret.collapse(true)
    const r = rect(caret)
    return [r.left - 4, r.top + r.height / 2 - 10]
  }
}

function createAgent(index) {
  const arrow = document.createElement('div')
  arrow.className = 'pointer'
  arrow.style.color = COLORS[index % COLORS.length]
  arrow.innerHTML = '<svg viewBox="0 0 24 24"><path d="M2 2 21 10.2 12.7 12.6 10.1 21Z" fill="currentColor" stroke="white" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  const trail = arrow.cloneNode(true)
  trail.classList.add('trail')
  overlay.append(trail, arrow)
  const x = innerWidth * ((.41 + index * .618) % 1)
  const y = innerHeight * ((.29 + index * .419) % 1)
  move(arrow, x, y)
  move(trail, x, y)
  return { arrow, trail, x, y, trailX: x, trailY: y, index, busy: false, next: 0 }
}

function position(agent, x, y, dt, caret = false) {
  agent.x = x
  agent.y = y
  agent.trailX = lerp(agent.trailX, x, 1 - Math.exp(-dt * 11))
  agent.trailY = lerp(agent.trailY, y, 1 - Math.exp(-dt * 11))
  agent.arrow.classList.toggle('caret', caret)
  move(agent.arrow, x, y)
  move(agent.trail, agent.trailX, agent.trailY)
}

function selection(number) {
  const el = document.createElement('div')
  el.className = number ? 'selection number' : 'selection'
  el.append(document.createElement('span'))
  overlay.prepend(el)
  return el
}

function boxSize(box, r, ratio) {
  const w = Math.round(r.width * ratio)
  const h = Math.round(r.height * ratio)
  move(box, r.left, r.top)
  box.style.width = w + 'px'
  box.style.height = h + 'px'
  box.style.setProperty('--w', w + 'px')
  const badge = box.firstChild
  const label = w + ' × ' + h
  if (badge.textContent !== label) badge.textContent = label
  badge.style.left = clamp(w / 2, 32 - r.left, innerWidth - 32 - r.left) + 'px'
  badge.style.top = r.top + h + 24 > innerHeight ? 'auto' : ''
  badge.style.bottom = r.top + h + 24 > innerHeight ? '4px' : ''
}

function signOn(t) {
  const wipe = clamp(t / .54)
  const root = sign.parentNode
  root.style.clipPath = wipe === 1 ? '' : 'inset(0 0 ' + (1 - wipe) * 100 + '% 0)'
  root.style.opacity = (t > .55 && t < .595) || (t > .69 && t < .73) ? '.36' : ''
  for (const [i, start] of [[1,.74],[4,.8],[7,.86]]) {
    sign.children[i].style.opacity = t > start && t < start + .085 ? '.18' : ''
  }
}

const duration = {
  count: .86, portrait: 2.65, sign: 1.45, slider: 2.5
}
function createLayer(element, index, scene) {
  const kind = element.dataset.build
  const text = element.textContent
  const isYear = element.tagName === 'TIME'
  const time = kind === 'type' ? clamp(text.length * .025, .36, 1.72) : (duration[kind] || .32)
  const wait = scene.id === 'top'
    ? [0,.04,.09,.14,.19,.22,.23,.28,.33,.14,.35,.76,.92,1.05,1.14,1.26,1.32,1.48,1.6,1.63,1.78,1.81,1.96,1.99][index]
    : index * (innerWidth < 741 ? .077 : .055)
  return {
    element, kind, text, time, wait, isYear, scene,
    group: element.closest('article, .steps, blockquote, .skills > div, .timeline details, .certs, .live-card'),
    team: element.hasAttribute('data-team'),
    parent: element.parentElement.closest('[data-build]'), state: 'waiting'
  }
}

export function liveBuild({ reduced, comparison, resetScroll, resetProjects, onFilm }) {
  const scenes = [...document.querySelectorAll('[data-scene]')].map(el => ({
    el, layers: [...el.querySelectorAll('[data-build]')].map((node, i) => createLayer(node, i, el))
  }))
  const layers = scenes.flatMap(scene => scene.layers)
  let pool = [], queued = [], jobs = [], triggers = []
  let built = 0, time = 0, merge = 0, factor = 1, film = false, sweeping = false
  let lastScroll = scrollY, lastWidth = innerWidth
  let idleTargets = [], updateAt = 0
  sign.replaceChildren(...Array.from(sign.textContent, char => {
    const span = document.createElement('span')
    span.textContent = char
    return span
  }))
  progress.max = layers.length
  $('.layers span').textContent = layers.length

  function setFilm(value) {
    film = value && !reduced.matches
    document.documentElement.classList.toggle('film', film)
    status.setAttribute('aria-pressed', String(film))
    onFilm(film)
  }
  function updateCount(count) {
    agents.querySelector('b').textContent = count
    agents.querySelector('span').textContent = count === 1 ? 'agent' : 'agents'
  }
  function population(n) {
    while (pool.length < n) pool.push(createAgent(pool.length))
    updateCount(pool.length)
  }
  function activate(scene) {
    if (scene.started) return
    scene.started = true
    if (scene !== scenes[0]) population(Math.min(22, pool.length + 2))
    for (const layer of scene.layers) {
      layer.ready = time + layer.wait
      queued.push(layer)
    }
  }
  function nearest(x, y) {
    let best, distance = Infinity
    for (const agent of pool) {
      if (agent.busy) continue
      const d = (agent.x - x) ** 2 + (agent.y - y) ** 2
      if (d < distance) { best = agent; distance = d }
    }
    if (best) {
      best.busy = true
      best.parked = false
      best.arrow.classList.remove('resting')
      best.trail.classList.remove('resting')
      best.fromX = best.x
      best.fromY = best.y
    }
    return best
  }
  function assign(layer, r) {
    const agent = nearest(r.left, r.top)
    if (!agent) return false
    const team = [agent]
    if (layer.team) {
      for (const [x, y] of [[r.right,r.top],[r.left,r.bottom],[r.right,r.bottom]]) {
        const helper = nearest(x, y)
        if (helper) team.push(helper)
      }
    }
    const flight = .2 + clamp(Math.hypot(r.left - agent.x, r.top - agent.y) / innerWidth) * .28
    const drag = layer.team || layer.kind === 'sign' ? .54 : .33
    jobs.push({ layer, team, flight, drag, start: time, box: null, write: null })
    layer.state = 'active'
    return true
  }
  function finish(layer) {
    const { element, kind, text } = layer
    if (kind === 'count') element.textContent = text
    if (kind === 'portrait') portrait.reset()
    element.classList.add('shown')
    element.style.opacity = ''
    element.style.clipPath = ''
    layer.state = 'done'
    progress.value = ++built
    $('.layers b').textContent = built
    if (built === layers.length) {
      status.textContent = 'Live'
      merge = time + .15
      pool.forEach(a => { a.fromX = a.x; a.fromY = a.y })
    }
  }
  function runJob(job, dt, r) {
    const { layer, team, flight, drag } = job
    const { element, text, kind } = layer
    const age = time - job.start
    const travel = ease(clamp(age / flight))
    const expand = smooth(clamp((age - flight) / drag))
    // In film mode, bring the handle fully into view before the comparison pauses scrolling.
    let t = clamp((age - flight - drag - .06 - (job.hold || 0)) / layer.time)
    if (kind === 'slider' && film && t >= .12 && r.top + r.height / 2 > innerHeight * .61) {
      job.hold = age - flight - drag - .06 - .12 * layer.time
      t = .12
    }
    if (age >= flight) {
      job.box ??= selection(kind === 'count')
      boxSize(job.box, r, expand)
    }
    let tip
    if (t > 0) {
      if (!element.classList.contains('shown')) {
        element.classList.add('shown')
        if (kind === 'type') job.write = typewriter(element)
        job.box.classList.add('filling')
      }
      switch (kind) {
        case 'type':
          tip = job.write(t)
          break
        case 'count': {
          const end = parseInt(text, 10)
          const start = layer.isYear ? end - 25 : 0
          const n = Math.round(lerp(start, end, ease(t)))
          element.textContent = String(n).padStart(/^0/.test(text) ? 2 : 1, '0') + (text.includes('+') ? '+' : '')
          break
        }
        case 'sign':
          signOn(t)
          tip = [r.right - 16, r.top + r.height * clamp(t / .54)]
          break
        case 'portrait':
          tip = portrait.draw(t)
          element.style.opacity = String(clamp(t * 7))
          break
        case 'slider':
          element.style.opacity = String(clamp(t * 8))
          if (t <= .12) comparison.sweep(0)
          if (t > .12) sweeping = comparison.sweep((t - .12) / .88)
          break
        default:
          element.style.opacity = String(ease(t))
      }
      job.box.style.opacity = String(clamp((1 - t) * 5))
    }
    team.forEach((a, i) => {
      let x = r.left + r.width * (i === 2 ? 0 : expand)
      let y = r.top + r.height * (i === 1 ? 0 : expand)
      if (i === 3) { x = r.left + r.width * expand / 2; y = r.top }
      if (i === 0 && tip) [x, y] = tip
      else if (t > 0) {
        x += Math.sin(time * 5 + a.index) * 15
        y += Math.cos(time * 4 + a.index) * 12
      }
      // Keep off-screen contributors visible along the corresponding viewport edge.
      position(a, clamp(lerp(a.fromX, x, travel), 0, innerWidth - 17),
        clamp(lerp(a.fromY, y, travel), 0, innerHeight - 18), dt, !!tip && i === 0 && kind === 'type')
    })
    if (t === 1) {
      job.box.remove()
      team.forEach(a => { a.busy = false; a.next = 0 })
      finish(layer)
      return false
    }
    return true
  }

  function hover(dt, scrollDelta) {
    // Follow active corners and nearby unfinished layers. Once a viewport is
    // settled, park the swarm around the margins to keep the text readable.
    if (time >= updateAt || Math.abs(scrollDelta) > 10) {
      idleTargets = []
      for (const { element, state } of layers) {
        if (state === 'done') continue
        const r = rect(element)
        if (r.bottom > 0 && r.top < innerHeight && r.width > 0) idleTargets.push(r)
      }
      updateAt = time + .22
    }
    const compact = mobile.matches
    const parked = compact && !jobs.length
    for (const a of pool) {
      if (a.busy) continue
      if (a.parked !== parked) {
        a.parked = parked
        a.next = 0
        a.arrow.classList.toggle('resting', parked)
        a.trail.classList.toggle('resting', parked)
      }
      const i = a.index
      const edge = !(i % 2)
      a.y -= scrollDelta * .65
      if (time >= a.next || a.y < -50 || a.y > innerHeight + 50) {
        const r = !parked && idleTargets[(i * 7 + Math.floor(time)) % idleTargets.length]
        if (r) {
          a.tx = (edge ? r.left : r.right) + (Math.random() - .5) * 106
          a.ty = lerp(r.top, r.bottom, Math.random()) + (Math.random() - .5) * 92
        } else if (parked) {
          // Fit the idle arrows in the gutters, clear of copy and controls.
          a.tx = edge ? 1.5 : innerWidth - 14
          a.ty = (Math.floor(i / 2) + .24 + Math.random() * .52) * (innerHeight - 75) / Math.ceil(pool.length / 2)
        } else {
          const pad = Math.min(40, innerWidth * .039)
          a.tx = (edge ? .5 : innerWidth - pad - 14) + Math.random() * pad * .65
          a.ty = (Math.floor(i / 2) + .45 + Math.random() * .5) * (innerHeight - 58) / Math.ceil(pool.length / 2)
        }
        if (!parked) a.tx = clamp(a.tx, 2, innerWidth - 21)
        a.ty = clamp(a.ty, 4, innerHeight - 34)
        a.next = time + .75 + Math.random() * 1.35
      }
      const k = 1 - Math.exp(-dt * 3.6)
      const sway = parked ? 1.4 : idleTargets.length ? 19 : 5
      position(a, lerp(a.x, a.tx + sway * Math.cos(i + time * 2.7), k),
        lerp(a.y, a.ty + (parked ? 8 : sway) * Math.sin(i * 4 + time * 2), k), dt)
    }
  }

  function mergePointers(dt) {
    if (pool.length === 1) return
    const t = clamp((time - merge) / 1.25)
    pool.forEach(a => {
      const k = smooth(clamp(t * 1.3 - a.index / pool.length * .3))
      position(a, lerp(a.fromX, innerWidth / 2, k), lerp(a.fromY, innerHeight / 2, k), dt)
    })
    if (t === 1) {
      const final = pool[0]
      overlay.replaceChildren(final.arrow)
      final.arrow.style.color = 'white'
      final.arrow.classList.remove('caret')
      pool = [final]
      updateCount(1)
    }
  }

  function tick(seconds) {
    if (reduced.matches || $('dialog').open) return 0
    const dt = seconds * factor
    time += dt
    // Subpixel rounding on mobile can leave the last clamped trigger one pixel short.
    const footer = scenes.at(-1)
    const atBottom = scrollY >= ScrollTrigger.maxScroll(window) - 1
    if (!footer.started && atBottom) activate(footer)
    const dy = scrollY - lastScroll
    lastScroll = scrollY
    sweeping = false
    if (merge) mergePointers(dt)
    else {
      for (let i = 0; i < queued.length;) {
        const layer = queued[i]
        if (layer.ready > time || (layer.parent && !layer.parent.classList.contains('shown'))) { i++; continue }
        // On narrow screens the cards stack. Build each as it enters view.
        if (mobile.matches && !atBottom && layer.group && rect(layer.group).top > innerHeight * .8) {
          i++
          continue
        }
        const r = rect(layer.element)
        if (!r.width || !r.height) finish(layer)
        else if (!assign(layer, r)) break
        queued.splice(i, 1)
      }
      const bounds = jobs.map(job => rect(job.layer.element))
      jobs = jobs.filter((job, i) => runJob(job, dt, bounds[i]))
      if (!merge) hover(dt, dy)
    }
    if (!film || !scenes[0].layers.every(l => l.state === 'done')) return 0
    if (atBottom) {
      if (pool.length === 1) setFilm(false)
      return 0
    }
    return dt * (sweeping ? 6 : jobs.length || (!mobile.matches && queued.length) ? 110 : 190)
  }

  function start(rewind = true, useFilm = false) {
    triggers.forEach(trigger => trigger.kill())
    triggers = []
    time = merge = built = updateAt = 0
    if (rewind) {
      resetProjects()
      document.querySelectorAll('details[open]').forEach(item => { item.open = false })
      resetScroll()
    }
    lastScroll = scrollY
    pool = []
    jobs = []
    queued = []
    overlay.replaceChildren()
    pendingText?.clear()
    signOn(1)
    portrait.reset()
    comparison.reset()
    setFilm(useFilm)
    layers.forEach(layer => {
      layer.state = 'waiting'
      const el = layer.element
      el.classList.remove('shown')
      el.style.opacity = el.style.clipPath = ''
      if (layer.kind === 'count') el.textContent = layer.text
    })
    scenes.forEach(scene => { scene.started = false })
    document.documentElement.classList.toggle('constructing', !reduced.matches)
    document.documentElement.classList.remove('preparing')
    clearTimeout(window.pageFallback)
    bar.hidden = reduced.matches
    status.textContent = 'Building'
    progress.value = 0
    $('.layers b').textContent = 0
    if (reduced.matches) return
    population(18)
    activate(scenes[0])
    for (const scene of scenes.slice(1)) {
      triggers.push(ScrollTrigger.create({
        trigger: scene.el,
        start: 'clamp(top 80%)',
        once: true,
        onEnter: () => activate(scene)
      }))
    }
    ScrollTrigger.refresh()
  }

  document.querySelectorAll('.replay').forEach(button => {
    button.onclick = () => {
      if (reduced.matches) return
      history.replaceState(null, '', location.pathname + location.search)
      start(true, film || new URLSearchParams(location.search).has('film'))
    }
  })
  speed.onclick = () => {
    factor = factor === 1 ? 1.5 : factor === 1.5 ? 2 : factor === 2 ? .5 : 1
    speed.textContent = factor + '×'
  }
  function toggleFilm() {
    if (merge && !film) start(true, true)
    else setFilm(!film)
  }
  status.onclick = toggleFilm
  window.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,[contenteditable]') || $('dialog').open) return
    if (e.key.toLowerCase() === 'f') toggleFilm()
    if (['Escape','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' '].includes(e.key)) setFilm(false)
  })
  window.addEventListener('resize', () => {
    if (lastWidth !== innerWidth) {
      lastWidth = innerWidth
      pool.forEach(a => { a.next = 0 })
    }
    if (pool.length === 1) move(pool[0].arrow, innerWidth / 2, innerHeight / 2)
  })
  return { start, tick, stopFilm: () => setFilm(false) }
}
