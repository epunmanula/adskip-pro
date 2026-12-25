import {applyMessage,serialized} from './store'
const enqueue = serialized()
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  const player = sender.url?.startsWith('https://www.youtube.com/') === true
  if (sender.id !== chrome.runtime.id || (!player && sender.url !== chrome.runtime.getURL('index.html'))) return
  enqueue(()=>applyMessage(chrome.storage.local,msg,player)).then(()=>reply({ok:true}),()=>reply({ok:false}))
  return true
})
