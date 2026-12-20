const $ = (selector, root = document) => root.querySelector(selector)

function chatPreview(root) {
  const log = $('[role="log"]', root)
  const form = $('form', root)
  const now = new Date().getHours()
  const greeting = 'Good ' + (now < 12 ? 'morning' : now < 18 ? 'afternoon' : 'evening') + '!'
  function say(text, who = 'bot') {
    const bubble = document.createElement('div')
    bubble.textContent = text
    bubble.className = who
    log.append(bubble)
    log.scrollTop = log.scrollHeight
  }
  const rules = [
    [/\b(hello|hi|hey)\b/i, () => greeting + ' How can I help?'],
    [/\b(time|clock)\b/i, () => 'Your local time is ' + new Date().toLocaleTimeString() + '.'],
    [/\b(date|day)\b/i, () => new Date().toLocaleDateString(undefined, { dateStyle: 'full' })],
    [/\b(bye|goodbye|exit)\b/i, () => 'Goodbye!'],
    [/\b(help|commands)\b/i, () => 'Try hello, time, date or goodbye.']
  ]
  say(greeting + ' Say hello, ask for the time or type “help”.')
  form.onsubmit = event => {
    event.preventDefault()
    const field = form.elements.message
    const message = field.value.trim()
    if (!message) return
    say(message, 'user')
    const rule = rules.find(([test]) => test.test(message))
    say(rule ? rule[1]() : 'I didn’t recognize that. Type “help” for the keywords.')
    field.value = ''
    field.focus()
  }
}

function patternPreview(root) {
  const pads = [...root.querySelectorAll('.pads button')]
  const sound = $('.sound', root)
  const start = $('.start', root)
  const status = $('[role="status"]', root)
  const pattern = []
  let next, audio, timer, light, muted = false
  const enable = enabled => pads.forEach(p => { p.disabled = !enabled })
  enable(false)
  sound.onclick = () => {
    muted = !muted
    sound.textContent = muted ? 'Sound off' : 'Sound on'
    sound.setAttribute('aria-pressed', String(!muted))
  }
  function flash(index) {
    clearTimeout(light)
    pads.forEach((p, i) => p.classList.toggle('lit', i === index))
    light = setTimeout(() => pads[index].classList.remove('lit'), 300)
    if (muted || !audio) return
    const tone = audio.createOscillator()
    const gain = audio.createGain()
    tone.frequency.value = [262, 330, 392, 523][index]
    gain.gain.setValueAtTime(0.055, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.25)
    tone.connect(gain).connect(audio.destination)
    tone.start()
    tone.stop(audio.currentTime + 0.25)
  }
  function round() {
    enable(false)
    next = 0
    pattern.push(Math.floor(Math.random() * 4))
    const score = 'Score ' + (pattern.length - 1)
    status.textContent = score + ' · Watch the pattern'
    let i = 0
    function play() {
      if (i < pattern.length) {
        flash(pattern[i++])
        timer = setTimeout(play, 560)
      } else {
        status.textContent = score + ' · Your turn'
        enable(true)
      }
    }
    timer = setTimeout(play, 530)
  }
  start.onclick = () => {
    if (window.AudioContext && !audio) audio = new AudioContext()
    start.hidden = true
    pattern.length = 0
    round()
  }
  pads.forEach((pad, i) => {
    pad.onclick = () => {
      flash(i)
      if (pattern[next++] !== i) {
        enable(false)
        status.textContent = 'Final score ' + (pattern.length - 1)
        start.textContent = 'Play again'
        start.hidden = false
      } else if (next === pattern.length) round()
    }
  })
  return () => {
    clearTimeout(timer)
    clearTimeout(light)
    audio?.close()
  }
}

export function setupProjects(layoutChanged) {
  const search = $('.search input')
  const cards = [...document.querySelectorAll('article')]
  const filters = [...document.querySelectorAll('[data-filter]')]
  const dialog = $('dialog')
  const dates = { stays: 'Mar – Jun 2026', memory: 'Sep – Oct 2025', chat: 'Feb 2026' }
  let active = 'all'
  let dispose

  function update() {
    const terms = search.value.trim().toLowerCase().split(/\s+/)
    let count = 0
    for (const card of cards) {
      const text = card.dataset.keywords
      card.hidden = (active !== 'all' && card.dataset.category !== active) || !terms.every(term => text.includes(term))
      if (!card.hidden) count++
    }
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === active)))
    $('#result').textContent = count + (count === 1 ? ' project' : ' projects')
    $('.empty').hidden = !!count
    layoutChanged()
  }
  filters.forEach(button => {
    button.onclick = () => { active = button.dataset.filter; update() }
  })
  search.oninput = update
  function resetProjects() {
    active = 'all'
    search.value = ''
    update()
  }
  $('.empty button').onclick = () => {
    resetProjects()
    search.focus()
  }
  cards.forEach(card => {
    const key = card.dataset.project
    const template = $('#' + key).content
    const title = $('h3', card).textContent
    card.dataset.keywords = [title, $('.project-meta', card).textContent, $('p', card).textContent,
      ...[...template.querySelectorAll('p')].map(p => p.textContent)].join(' ').toLowerCase()
    const open = $('.project-open', card)
    open.setAttribute('aria-label', 'View project — ' + title)
    open.onclick = () => {
      $('.meta', dialog).textContent = dates[key]
      $('#dialog-title').textContent = title
      const content = $('.dialog-content', dialog)
      content.replaceChildren(template.cloneNode(true))
      if (key === 'chat') chatPreview(content)
      if (key === 'memory') dispose = patternPreview(content)
      dialog.showModal()
      dialog.scrollTop = 0
    }
  })
  $('.close', dialog).onclick = () => dialog.close()
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close()
  })
  dialog.onclose = () => { dispose?.(); dispose = undefined }
  return resetProjects
}

export function setupComparison() {
  const box = $('.comparison')
  const range = $('input', box)
  for (const target of ['.chatbot', '.draft']) {
    $(target, box).append($('.screen .chat-window').cloneNode(true))
  }
  let touched = false
  const set = n => {
    range.value = Math.round(n)
    box.style.setProperty('--position', range.value + '%')
    range.setAttribute('aria-valuetext', range.value + '% draft')
  }
  range.onpointerdown = () => { touched = true }
  range.oninput = () => { touched = true; set(range.valueAsNumber) }
  return {
    reset() { touched = false; set(50) },
    sweep(t) {
      if (touched) return false
      // Glide from the wireframe to the finished screen and settle at halfway.
      const ease = n => (1 - Math.cos(Math.PI * n)) / 2
      set(t < .72 ? 100 * (1 - ease(t / .72)) : 50 * ease((t - .72) / .28))
      return true
    }
  }
}

