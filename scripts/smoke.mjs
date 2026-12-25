import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const extension = resolve('dist')
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium', headless: true, executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
})
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker')
  const popup = await context.newPage()
  await popup.goto(new URL('index.html', worker.url()).href)
  const mute = popup.getByRole('switch', {name:'Auto Mute'})
  await mute.click()
  await popup.waitForFunction(() => document.querySelector('[aria-label="Auto Mute"]').getAttribute('aria-checked') === 'true')
  await context.route('https://www.youtube.com/**', route => route.fulfill({
    contentType:'text/html',
    body:'<div id="movie_player" class="html5-video-player ad-showing"><video class="html5-main-video"></video><button class="ytp-skip-ad-button" disabled>Skip</button></div>'
  }))
  const tabs = await Promise.all([context.newPage(), context.newPage()])
  await Promise.all(tabs.map(async (page, i) => {
    await page.goto('https://www.youtube.com/watch?v=fixture' + i)
    await page.waitForFunction(() => document.querySelector('video').muted)
    await page.evaluate(() => {
      const button = document.querySelector('button')
      button.onclick = () => document.querySelector('#movie_player').classList.remove('ad-showing')
      button.disabled = false
    })
    await page.waitForFunction(() => !document.querySelector('video').muted && !document.querySelector('.ad-showing'))
  }))
  await popup.waitForFunction(() => document.querySelector('.number')?.textContent === '2')
  await popup.getByRole('button',{name:'History',exact:true}).click()
  await popup.getByRole('button',{name:'Weekly'}).click()
  assert.equal(await popup.locator('.bar').count(), 6)
  await popup.getByRole('button',{name:'Settings',exact:true}).click()
  await popup.getByRole('button',{name:'dark',exact:true}).click()
  await popup.reload()
  await popup.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  for (const width of [250,320,380]) {
    await popup.setViewportSize({width, height:600})
    assert.ok(await popup.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect()
      return document.documentElement.scrollWidth <= innerWidth &&
        rect('.brand').right < rect('header button').left &&
        rect('.row strong').right < rect('.row .switch').left &&
        rect('.saved b').right <= rect('.hero').right
    }))
  }
  await popup.getByRole('button',{name:'Settings',exact:true}).focus()
  await popup.keyboard.press('Enter')
  await popup.getByRole('button',{name:'Reset statistics'}).click()
  await popup.getByRole('button',{name:'Erase history'}).click()
  await popup.getByRole('button',{name:'Back to overview'}).click()
  await popup.waitForFunction(() => document.querySelector('.number')?.textContent === '0')
  console.log('Passed unpacked Chromium smoke test: two fixture tabs, mute restoration, counts, history, theme, sizing and keyboard settings.')
} finally { await context.close() }
