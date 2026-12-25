export const defaults = { enabled: true, skip: true, mute: false, overlay: true, debug: false, theme: 'system' }
export type Settings = typeof defaults
export type History = Record<string, number>
export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}
export function serialized() {
  let tail = Promise.resolve()
  return <T>(job: () => Promise<T>) => {
    const result = tail.then(job)
    tail = result.then(()=>{}, ()=>{})
    return result
  }
}
export async function applyMessage(storage: Pick<chrome.storage.StorageArea,'get'|'set'>, message: any, fromPlayer: boolean) {
  if (message?.type === 'skip' && fromPlayer) {
    const { history = {} } = await storage.get('history') as {history?: History}
    const day = dateKey()
    await storage.set({ history: {...history, [day]: (history[day] || 0) + 1} })
  } else if (!fromPlayer && message?.type === 'reset') {
    await storage.set({history:{}})
  } else if (!fromPlayer && message?.type === 'setting' && Object.hasOwn(defaults,message.key)) {
    const key = message.key as keyof Settings
    if (key === 'theme' ? !['dark','light','system'].includes(message.value) : typeof message.value !== 'boolean') throw Error('Invalid setting')
    const {settings} = await storage.get('settings')
    await storage.set({settings:{...defaults,...(settings as Partial<Settings>),[key]:message.value}})
  }
}
