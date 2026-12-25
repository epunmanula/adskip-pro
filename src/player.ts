import type {Settings} from './store'
const skipSelectors = ['button.ytp-skip-ad-button','button.ytp-ad-skip-button-modern','button.ytp-ad-skip-button','.ytp-ad-skip-button-container button.ytp-ad-skip-button-slot']
const overlaySelectors = ['.ytp-ad-overlay-container button.ytp-ad-overlay-close-button','.ytp-ad-overlay-slot button.ytp-ad-overlay-close-button']
export function available(root: HTMLElement, selectors = skipSelectors) {
  return [...root.querySelectorAll<HTMLButtonElement>(selectors.join(','))].find(button=>{
    if (button.matches(':disabled') || button.closest('[hidden],[inert],[aria-disabled="true"],[aria-hidden="true"]') || !Array.from(button.getClientRects()).some(rect=>rect.width>0 && rect.height>0)) return false
    for (let node: HTMLElement|null = button; node; node=node.parentElement) {
      const css = getComputedStyle(node)
      if (css.display==='none' || css.visibility!=='visible' || css.opacity==='0' || css.pointerEvents==='none') return false
    }
    return true
  })
}
export const isAd = (root: HTMLElement) => root.classList.contains('ad-showing')
export function watchPlayer(root: HTMLElement, settings: ()=>Settings, record: ()=>void) {
  let timer: ReturnType<typeof setTimeout>|undefined
  let pending: {button: HTMLElement, at:number, source:string}|undefined
  let attempted = false
  let closed = new WeakSet<HTMLElement>()
  let media: HTMLVideoElement|null = null
  let ownsMute = false
  function volumeChanged() { if (media && !media.muted) ownsMute=false }
  function release() {
    media?.removeEventListener('volumechange',volumeChanged)
    if (media && ownsMute && media.muted) media.muted=false
    media=null
    ownsMute=false
  }
  function scan() {
    timer=undefined
    if (!root.isConnected) { release(); return }
    const prefs=settings()
    const ad=isAd(root)
    const video=root.querySelector<HTMLVideoElement>('video.html5-main-video')
    const button=ad ? available(root) : undefined
    const source=video?.currentSrc || ''
    if (pending && (!ad || (source && source!==pending.source))) {
      if (performance.now()-pending.at < 1600) record()
      pending=undefined
      attempted=false
    }
    if (!ad) { attempted=false; closed=new WeakSet() }
    if (!prefs.enabled || !prefs.mute || !ad || video!==media) release()
    if (!prefs.enabled) return
    if (prefs.mute && ad && video && !media) {
      media=video
      ownsMute=!video.muted
      video.addEventListener('volumechange',volumeChanged)
      if (ownsMute) video.muted=true
    }
    if (prefs.overlay) {
      const close=available(root,overlaySelectors)
      if (close && !closed.has(close)) { closed.add(close); close.click() }
    }
    if (prefs.skip && ad && button && !attempted) {
      attempted=true
      pending={button,at:performance.now(),source}
      if (prefs.debug) console.debug('[AdSkip Pro] Clicked native skip control')
      button.click()
    }
  }
  function schedule() { if (timer===undefined) timer=setTimeout(scan,16) }
  const observer=new MutationObserver(schedule)
  observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','inert','style','disabled','aria-disabled','aria-hidden','src']})
  const events=['loadedmetadata','transitionend','animationend']
  events.forEach(e=>root.addEventListener(e,schedule,true))
  scan()
  return {schedule,stop(){observer.disconnect(); clearTimeout(timer); events.forEach(e=>root.removeEventListener(e,schedule,true)); release()}}
}
export function attach(settings: ()=>Settings,record: ()=>void) {
  let root: HTMLElement|null=null
  let active: ReturnType<typeof watchPlayer>|undefined
  let timer: ReturnType<typeof setTimeout>|undefined
  const locator=new MutationObserver(()=>{if(timer===undefined) timer=setTimeout(bind,25)})
  function bind() {
    clearTimeout(timer); timer=undefined
    const player=document.querySelector<HTMLElement>('#movie_player.html5-video-player')
    if (player!==root) {active?.stop(); root=player; active=player?watchPlayer(player,settings,record):undefined}
    locator.disconnect()
    if (!root) locator.observe(document.documentElement,{childList:true,subtree:true})
    else for(let n=root.parentElement;n;n=n.parentElement) locator.observe(n,{childList:true})
    active?.schedule()
  }
  function navigate(){bind()}
  document.addEventListener('yt-navigate-finish',navigate)
  document.addEventListener('fullscreenchange',bind)
  bind()
  return {refresh:()=>active?.schedule(),stop(){clearTimeout(timer);active?.stop();locator.disconnect();document.removeEventListener('yt-navigate-finish',navigate);document.removeEventListener('fullscreenchange',bind)}}
}
