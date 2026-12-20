import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const errors = new WeakMap()
test.beforeEach(({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', e => messages.push(e.message))
  page.on('console', m => { if (m.type() === 'error') messages.push(m.text()) })
  page.on('response', res => { if (res.status() >= 400) messages.push(res.url() + ': ' + res.status()) })
})
test.afterEach(({ page }) => { expect(errors.get(page)).toEqual([]) })

async function openStatic(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.locator('#overlay .pointer')).toHaveCount(0)
  await expect(page.locator('[data-build]:visible')).toHaveCount(100)
  await expect(page.locator('.bar')).toBeHidden()
}

test('film scroll, all 101 builds, slider sweep, footer merge and replay', async ({ page }) => {
  await page.goto('/?film')
  const count = page.locator('.agents b')
  const layers = page.locator('.layers b')
  await expect(count).toHaveText('18')
  await expect(page.locator('.selection').first()).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/film/)
  await page.locator('.speed').click()
  await page.locator('.speed').click()
  await expect(page.locator('.speed')).toHaveText('2×')
  await expect(page.locator('.portrait.painting')).toHaveCount(1)
  await expect(count).toHaveText('20')
  await expect(count).toHaveText('22')
  await expect.poll(() => page.locator('.comparison input').inputValue()).not.toBe('50')
  await expect(page.locator('.comparison input')).toHaveValue('50')
  await expect(layers).toHaveText('101', {timeout: 25000})
  await expect(page.locator('.status')).toHaveText('Live')
  await expect(count).toHaveText('1')
  await expect(page.locator('#overlay .pointer')).toHaveCount(1)
  await expect(page.locator('.pointer')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.locator('html')).not.toHaveClass(/film/)
  await expect(page.locator('.stats dd')).toHaveText(['50+', '3', '2'])
  await expect(page.locator('footer a')).toBeInViewport()
  await page.locator('.live-card .replay').click()
  await expect(layers).toHaveText('0')
  await expect(count).toHaveText('18')
  await page.keyboard.press('Escape')
  await expect(page.locator('html')).not.toHaveClass(/film/)
  await page.keyboard.press('f')
  await expect(page.locator('html')).toHaveClass(/film/)
  await page.keyboard.press('f')
  await expect(page.locator('html')).not.toHaveClass(/film/)
})

test('manual animation, 80% start, project navigation and reduced motion changes', async ({ page }) => {
  await page.goto('/')
  const layers = page.locator('.layers b')
  await expect(layers).toHaveText('24')
  await expect(page.locator('#project-heading')).toBeHidden()
  await page.mouse.wheel(0, 85)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(55)
  await expect(page.locator('#project-heading')).toBeHidden()
  await page.locator('.actions .button').click()
  await expect(page).toHaveURL(/#projects$/)
  await expect(page.locator('#project-heading')).toBeInViewport()
  await expect(layers).toHaveText('52')
  await page.locator('[data-filter="python"]').click()
  await page.locator('.bar .replay').click()
  await expect(page.locator('[data-filter="all"]')).toHaveAttribute('aria-pressed','true')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.pointer')).toHaveCount(0)
  await expect(page.locator('#contact-heading')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.pointer:not(.trail)')).toHaveCount(18)
  await page.locator('.bar .status').click()
  await expect(page.locator('html')).toHaveClass(/film/)
  await page.mouse.wheel(0, 10)
  await expect(page.locator('html')).not.toHaveClass(/film/)
})

test('search, empty results, combined filters and all three project views', async ({ page }) => {
  await openStatic(page)
  const visible = page.locator('article:visible h3')
  const field = page.getByRole('searchbox')
  await field.fill('mapbox')
  await expect(visible).toHaveText(['Airbnb Website'])
  await page.locator('[data-filter="python"]').click()
  await expect(page.locator('.empty')).toBeVisible()
  await page.locator('.empty button').click()
  await expect(visible).toHaveCount(3)
  for (const filter of ['mern', 'python', 'javascript']) {
    await page.locator('[data-filter="'+filter+'"]').click()
    await expect(visible).toHaveCount(1)
    const title = await visible.textContent()
    await page.locator('article:visible button').click()
    await expect(page.locator('dialog')).toBeVisible()
    await expect(page.locator('#dialog-title')).toHaveText(title)
    if (filter === 'mern') {
      await expect(page.locator('dialog a')).toHaveAttribute('href','https://airbnb-1-kqw1.onrender.com/')
      for (const feature of await page.locator('dialog summary').all()) {
        await feature.click()
        await expect(page.locator('dialog details[open] p')).toBeVisible()
        await feature.click()
      }
      await page.keyboard.press('Escape')
    } else if (filter === 'python') {
      const input = page.locator('dialog input')
      for (const [msg, match] of [['hello',/How can I help/],['time',/local time/],['<b>F<\/b>',/recognize/],['help',/hello, time/],['bye',/Goodbye/]]) {
        await input.fill(msg)
        await page.getByRole('button',{name:'Send'}).click()
        await expect(page.locator('[role=log] > div').last()).toHaveText(match)
      }
      await expect(page.locator('html')).not.toHaveClass(/film/)
      await page.locator('.close').click()
    } else {
      await expect(page.locator('dialog a')).toHaveAttribute('href',/vercel.app/)
      await page.locator('.sound').click()
      await expect(page.locator('.sound')).toHaveText('Sound off')
      await page.locator('.sound').click()
      await page.locator('.start').click()
      const name = await page.waitForFunction(() => document.querySelector('.try-game .lit')?.getAttribute('aria-label'), null, {timeout:3500}).then(handle => handle.jsonValue())
      await page.getByRole('button',{name,exact:true}).click()
      await expect(page.locator('.try-game [role=status]')).toContainText('Score 1')
      await expect(page.locator('.try-game [role=status]')).toContainText('Your turn')
      await page.locator('.try-game .pads button:not([aria-label="'+name+'"])').first().click()
      await expect(page.locator('.start')).toHaveText('Play again')
      await page.locator('.start').click()
      await page.mouse.click(12,12)
    }
    await expect(page.locator('dialog')).not.toBeVisible()
  }
  await page.locator('[data-filter="all"]').click()
  await expect(visible).toHaveCount(3)
})

test('all anchors, details, contacts and actual downloaded PDF bytes', async ({page}) => {
  await openStatic(page)
  for (const key of ['projects','about','journey','contact']) {
    await page.locator('nav a[href="#'+key+'"]').click()
    await expect(page.locator('#'+key)).toBeInViewport()
  }
  await page.locator('footer a').click()
  await expect(page.locator('header')).toBeInViewport()
  await page.locator('.talk').click()
  await expect(page.locator('#contact')).toBeInViewport()
  await page.locator('.brand').click()
  await expect(page.locator('header')).toBeInViewport()
  for (const item of await page.locator('details').all()) {
    await item.locator('summary').click()
    await expect(item.locator('p')).toBeVisible()
    await item.locator('summary').click()
    await expect(item.locator('p')).toBeHidden()
  }
  const urls = await page.locator('.links a').evaluateAll(items => items.map(i => i.getAttribute('href')))
  expect(urls).toEqual(['mailto:bbharath.cse.rymec@gmail.com','tel:+918050684069','https://www.linkedin.com/in/bharath-banakar-b587813aa/','https://github.com/Bharath-hub-16','./my_resume.pdf'])
  const resume = await readFile('public/my_resume.pdf')
  for(const link of await page.locator('[download]').all()) {
    const [download] = await Promise.all([page.waitForEvent('download'),link.click()])
    expect(download.suggestedFilename()).toBe('B-Bharath-Resume.pdf')
    expect((await readFile(await download.path())).equals(resume)).toBeTruthy()
  }
})

test('draggable comparison and keyboard controls', async ({page}) => {
  await openStatic(page)
  const input = page.getByRole('slider')
  await input.scrollIntoViewIfNeeded()
  const r = await input.boundingBox()
  await page.mouse.move(r.x+r.width*.5,r.y+r.height*.5)
  await page.mouse.down()
  await page.mouse.move(r.x+r.width*.18,r.y+r.height*.5,{steps:10})
  await page.mouse.up()
  expect(Number(await input.inputValue())).toBeLessThan(23)
  await input.press('End')
  await expect(input).toHaveAttribute('aria-valuetext','100% draft')
  await input.press('Home')
  await expect(input).toHaveAttribute('aria-valuetext','0% draft')
})

test('mobile touch, no horizontal overflow and readable controls', async ({browser}) => {
  const page = await browser.newPage({isMobile:true,hasTouch:true, viewport:{width:390,height:844},reducedMotion:'reduce'})
  const runtime = []
  page.on('pageerror', e => runtime.push(e.message))
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'})
  for (const [width,height] of [[320,680],[375,812],[390,844],[430,932],[740,900],[768,1024],[1024,768],[1122,780],[1280,720],[1440,900],[1920,1080]]) {
    await page.setViewportSize({width,height})
    await page.evaluate(() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const bounds = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('nav a, .actions a, article, .links a, summary, h1, h2, .word>div, .stats, .steps, .comparison')]
      return [document.documentElement.scrollWidth, ...boxes.filter(el=> {
        const r=el.getBoundingClientRect()
        return r.left < -1 || r.right > innerWidth + 1
      }).map(el=>el.className || el.tagName)]
    })
    expect(bounds).toEqual([width])
  }
  await page.setViewportSize({width:390,height:844})
  await page.locator('.actions a').first().tap()
  await page.locator('[data-filter=python]').tap()
  await page.locator('article:visible button').tap()
  await expect(page.locator('dialog')).toBeVisible()
  await page.locator('.close').tap()
  await page.locator('details summary').first().tap()
  await expect(page.locator('details p').first()).toBeVisible()
  await page.locator('.comparison input').tap({position:{x:45,y:50}})
  expect(Number(await page.locator('.comparison input').inputValue())).toBeLessThan(25)
  expect(runtime).toEqual([])
  await page.close()
})

test('fast forward to contact on a phone, merge and return to the top', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  await page.locator('.speed').click()
  await page.locator('.speed').click()
  await page.locator('.talk').click()
  await expect(page.locator('#contact-heading')).toBeInViewport()
  await page.keyboard.press('End')
  await expect(page.locator('.layers b')).toHaveText('101',{timeout:14000})
  await expect(page.locator('.agents b')).toHaveText('1')
  await expect(page.locator('footer a')).toBeInViewport()
  await page.locator('footer a').click()
  await expect(page.locator('header')).toBeInViewport()
  await expect(page.locator('.stats dd')).toHaveText(['50+', '3', '2'])
  await expect(page.locator('.bar')).toBeInViewport({ratio:1})
})

test('phone actions stay clear of controls and every mobile card builds on scroll', async ({ page }) => {
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  await expect(page.locator('.layers b')).toHaveText('24')
  for (const [width,height] of [[320,568],[360,640],[375,667],[393,736],[390,844],[430,932],[540,860]]) {
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const gap = await page.evaluate(()=>{
      const box = s=>document.querySelector(s).getBoundingClientRect()
      return box('.bar').top - box('.actions').bottom
    })
    expect(gap).toBeGreaterThan(7)
    await expect(page.locator('.download')).toBeInViewport({ratio:1})
  }
  await page.setViewportSize({width:390,height:844})
  await page.locator('.speed').click()
  await page.locator('.speed').click()
  await page.locator('.actions .button').click()
  await expect(page.locator('article').first()).toBeVisible()
  await expect(page.locator('article').last()).toBeHidden()
  await page.locator('.bar .status').click()
  await expect(page.locator('.layers b')).toHaveText('101',{timeout:38000})
  await expect(page.locator('.agents b')).toHaveText('1')
  await expect(page.locator('.live-card .replay')).toBeInViewport()
})
