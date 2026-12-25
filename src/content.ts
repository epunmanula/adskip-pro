import {defaults,type Settings} from './store'
import {attach} from './player'
let prefs: Settings={...defaults}
let controller: ReturnType<typeof attach>|undefined
let revision=0
function changed(changes: {[key:string]:chrome.storage.StorageChange},area:string){
  if(area==='local' && changes.settings){revision++; prefs={...defaults,...changes.settings.newValue as Partial<Settings>};controller?.refresh()}
}
async function start(){
  chrome.storage.onChanged.addListener(changed)
  const version=++revision
  const {settings}=await chrome.storage.local.get('settings')
  if(version===revision) prefs={...defaults,...settings as Partial<Settings>}
  if (!chrome.storage.onChanged.hasListener(changed)) return
  controller=attach(()=>prefs,()=>{chrome.runtime.sendMessage({type:'skip'}).catch(()=>{})})
}
window.addEventListener('pagehide',()=>{revision++; controller?.stop(); chrome.storage.onChanged.removeListener(changed)})
window.addEventListener('pageshow',e=>{if(e.persisted) void start()})
void start()
