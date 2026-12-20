import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { setupComparison, setupProjects } from './projects.js'
import { liveBuild } from './build.js'

gsap.registerPlugin(ScrollTrigger)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const filmRequested = new URLSearchParams(location.search).has('film')
const dialog = document.querySelector('dialog')
const comparison = setupComparison()
let lenis
let refreshFrame
let filmY = scrollY
const scrolling = {
  resetScroll() {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    else window.scrollTo(0, 0)
    filmY = 0
  },
  onFilm() { filmY = scrollY }
}

function refresh() {
  cancelAnimationFrame(refreshFrame)
  refreshFrame = requestAnimationFrame(() => {
    lenis?.resize()
    ScrollTrigger.refresh()
  })
}
const resetProjects = setupProjects(refresh)
document.querySelectorAll('details').forEach(detail => {
  detail.addEventListener('toggle', () => {
    if (detail.open && !reduced.matches) {
      gsap.fromTo(detail.querySelector('p'), { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: .32 })
    }
    refresh()
  })
})

function fitMobileHero() {
  const hero = document.querySelector('.hero')
  hero.style.removeProperty('--lift')
  const bar = document.querySelector('.bar')
  if (innerWidth > 740 || innerWidth > innerHeight || bar.hidden) return
  // Keep both actions above the controls even with short screens or safe-area insets.
  const box = selector => hero.querySelector(selector).getBoundingClientRect()
  const portrait = box('.portrait')
  const room = box('h1').top - portrait.top - portrait.height * .71
  const overlap = box('.actions').bottom - hero.getBoundingClientRect().top + 16 - bar.getBoundingClientRect().top
  hero.style.setProperty('--lift', Math.max(0, Math.min(room, overlap)) + 'px')
}

function fitDisplayText() {
  const title = document.querySelector('.word>div')
  const name = document.querySelector('h1')
  title.style.setProperty('--fit', title.parentElement.clientWidth * .997 / title.offsetWidth)
  name.style.setProperty('--fit', Math.min(1.03, name.parentElement.clientWidth * .99 / name.offsetWidth))
  fitMobileHero()
}
window.addEventListener('resize', fitDisplayText)
document.fonts.addEventListener('loadingdone', fitDisplayText)

async function init() {
  const controller = liveBuild({ reduced, comparison, resetProjects, ...scrolling })
  await Promise.allSettled([document.fonts.ready, document.querySelector('.portrait img').decode()])
  fitDisplayText()
  function mount(first) {
    lenis?.destroy()
    lenis = undefined
    if (!reduced.matches) {
      lenis = new Lenis({ lerp: .105, smoothWheel: true, anchors: false })
      lenis.on('scroll', ScrollTrigger.update)
    }
    controller.start(first && filmRequested, first && filmRequested)
    fitMobileHero()
    refresh()
  }
  mount(true)
  function syncMotion() {
    if (reduced.matches === Boolean(lenis)) mount(false)
  }
  reduced.addEventListener('change', syncMotion)
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !lenis) return
      event.preventDefault()
      controller.stopFilm()
      const target = document.querySelector(link.hash)
      history.pushState(null, '', link.hash)
      // If the complete contact section will fit, bring the footer into view too.
      const showFooter = target.id === 'contact' &&
        target.querySelector('.heading').getBoundingClientRect().top + scrollY >= lenis.limit + 6
      lenis.scrollTo(showFooter ? 'bottom' : target, { duration: 1.05, onComplete: () => {
        target.tabIndex = -1
        target.focus({ preventScroll: true })
      } })
    })
  })
  // A keyboard jump should take precedence over any in-flight navigation.
  window.addEventListener('keydown', event => {
    if (!lenis || dialog.open || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.closest('input,textarea,[contenteditable]')) return
    if (event.key === 'End' || event.key === 'Home') {
      event.preventDefault()
      lenis.scrollTo(event.key === 'End' ? 'bottom' : 0, { immediate: true })
    }
  })
  for (const event of ['wheel', 'touchstart', 'pointerdown']) {
    window.addEventListener(event, e => {
      if (event === 'wheel' || !e.target.closest('.bar,.replay')) controller.stopFilm()
    }, { passive: true })
  }
  new MutationObserver(() => {
    document.body.style.overflow = dialog.open ? 'hidden' : ''
    if (dialog.open) { lenis?.stop(); controller.stopFilm() }
    else lenis?.start()
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] })
  gsap.ticker.add((time, delta) => {
    // Some browsers can update the media query without dispatching a change event.
    syncMotion()
    lenis?.raf(time * 1000)
    const step = controller.tick(Math.min(delta, 80) / 1000)
    if (step && lenis) {
      filmY = Math.min(filmY + step, lenis.limit)
      lenis.scrollTo(filmY, { immediate: true })
    }
  })
}
init().catch(error => {
  document.documentElement.classList.remove('preparing', 'constructing')
  document.querySelector('.bar').hidden = true
  console.error(error)
})
