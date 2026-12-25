// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { attach, available, isAd, watchPlayer } from '../src/player'
import { applyMessage, dateKey, defaults, serialized } from '../src/store'

let root: HTMLElement
let prefs = { ...defaults }
let stop: (() => void) | undefined
const record = vi.fn()
const settle = async () => { await vi.advanceTimersByTimeAsync(80) }
function mount(ad = true) {
  const node = document.createElement('div')
  node.id = 'movie_player'
  node.className = 'html5-video-player' + (ad ? ' ad-showing' : '')
  node.innerHTML = '<video class="html5-main-video"></video><button class="ytp-skip-ad-button"></button>'
  document.body.append(node)
  return node
}
function watch() { stop = watchPlayer(root, () => prefs, record).stop }
beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{ width: 30, height: 20 }] as any)
  root = mount()
  prefs = { ...defaults }
  record.mockClear()
})
afterEach(() => { stop?.(); stop = undefined; document.body.replaceChildren(); vi.restoreAllMocks(); vi.useRealTimers() })

describe('native controls', () => {
  it.each(['ytp-ad-skip-button', 'ytp-ad-skip-button-modern', 'ytp-skip-ad-button'])('recognizes %s', name => {
    const button = root.querySelector('button')!
    button.className = name
    expect(available(root)).toBe(button)
  })
  it.each(['disabled', 'hidden', 'aria-disabled="true"', 'style="opacity:0"', 'style="display:none"', 'style="pointer-events:none"'])('ignores %s', attr => {
    root.innerHTML = '<button class="ytp-skip-ad-button" ' + attr + '></button>'
    expect(available(root)).toBeUndefined()
  })
  it('allows skip button with pointer-events:auto inside pointer-events:none overlay', () => {
    root.innerHTML = '<div style="pointer-events:none"><button class="ytp-skip-ad-button" style="pointer-events:auto"></button></div>'
    expect(available(root)).toBe(root.querySelector('button'))
  })
  it('allows skip button with visibility:visible inside visibility:hidden container', () => {
    root.innerHTML = '<div style="visibility:hidden"><button class="ytp-skip-ad-button" style="visibility:visible"></button></div>'
    expect(available(root)).toBe(root.querySelector('button'))
  })
  it('clicks once across mutations and only records a confirmed transition', async () => {
    const click = vi.spyOn(root.querySelector('button')!, 'click')
    watch()
    root.append(document.createElement('div'))
    await settle()
    expect(click).toHaveBeenCalledTimes(1)
    expect(record).not.toHaveBeenCalled()
    root.classList.remove('ad-showing')
    await settle()
    expect(record).toHaveBeenCalledTimes(1)
  })
  it('disregards a late natural ad ending', async () => {
    watch()
    await vi.advanceTimersByTimeAsync(3000)
    root.classList.remove('ad-showing')
    await settle()
    expect(record).not.toHaveBeenCalled()
  })
  it('requires an ad state before clicking or muting', () => {
    root.classList.remove('ad-showing')
    prefs.mute = true
    const click = vi.spyOn(root.querySelector('button')!, 'click')
    watch()
    expect(isAd(root)).toBe(false)
    expect(root.querySelector('video')!.muted).toBe(false)
    expect(click).not.toHaveBeenCalled()
  })
  it.each([true, false])('restores original muted state %s and preserves volume changes', async muted => {
    prefs.mute = true
    const video = root.querySelector('video')!
    video.muted = muted
    watch()
    expect(video.muted).toBe(true)
    video.volume = 0.25
    root.classList.remove('ad-showing')
    await settle()
    expect(video.muted).toBe(muted)
    expect(video.volume).toBe(0.25)
  })
  it('honors manual unmute and subsequent manual mute', async () => {
    prefs.mute = true
    watch()
    const video = root.querySelector('video')!
    video.muted = false
    await settle()
    root.append(document.createElement('div'))
    await settle()
    expect(video.muted).toBe(false)
    video.muted = true
    root.classList.remove('ad-showing')
    await settle()
    expect(video.muted).toBe(true)
  })
  it('uses only ad overlay close controls', () => {
    root.innerHTML = '<button class="ytp-ad-overlay-close-button"></button><div class="ytp-ad-overlay-slot"><button class="ytp-ad-overlay-close-button"></button></div>'
    const clicks = Array.from(root.querySelectorAll('button'), b => vi.spyOn(b,'click'))
    watch()
    expect(clicks[0]).not.toHaveBeenCalled()
    expect(clicks[1]).toHaveBeenCalledOnce()
  })
  it('rebinds on SPA player replacement and retains state for same-player navigation', async () => {
    const first = vi.spyOn(root.querySelector('button')!, 'click')
    stop = attach(() => prefs, record).stop
    document.dispatchEvent(new Event('yt-navigate-finish'))
    await settle()
    expect(first).toHaveBeenCalledOnce()
    root.remove()
    const next = mount()
    const second = vi.spyOn(next.querySelector('button')!, 'click')
    document.dispatchEvent(new Event('yt-navigate-finish'))
    expect(second).toHaveBeenCalledOnce()
    expect(record).not.toHaveBeenCalled()
  })
})

it('persists settings and serializes increments from independent tabs', async () => {
  const state: Record<string, any> = {}
  const storage = {get: async (k: string) => ({[k]: structuredClone(state[k])}), set: async (data: object) => {Object.assign(state,data)}} as any
  const enqueue = serialized()
  await applyMessage(storage, {type:'setting',key:'mute',value:true}, false)
  await applyMessage(storage, {type:'setting',key:'theme',value:'dark'}, false)
  await Promise.all(Array.from({length:20}, () => enqueue(() => applyMessage(storage,{type:'skip'},true))))
  expect(state.history[dateKey()]).toBe(20)
  await applyMessage(storage,{type:'reset'},false)
  expect(state.history).toEqual({})
  expect(state.settings).toEqual({...defaults,mute:true,theme:'dark'})
})
