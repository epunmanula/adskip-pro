import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Activity, SlidersHorizontal,VolumeX,SkipForward,PanelTopClose,ArrowUpRight,Clock3,ShieldCheck,Power,ChevronLeft} from 'lucide-react'
import {defaults,dateKey,type Settings,type History} from './store'
import './style.css'
const features=[
  {key:'skip',name:'Auto Skip',description:'Click available skip buttons',Icon:SkipForward},
  {key:'mute',name:'Auto Mute',description:'Silence ads during playback',Icon:VolumeX},
  {key:'overlay',name:'Close Overlay',description:'Dismiss closable ad overlays',Icon:PanelTopClose}
] as const
function Switch({on,label,change,disabled=false}:{on:boolean,label:string,change:()=>void,disabled?:boolean}){
  return <button type="button" role="switch" aria-label={label} aria-checked={on} disabled={disabled} onClick={change} className="switch"><i/></button>
}
function App(){
  const [prefs,setPrefs]=useState(defaults),[history,setHistory]=useState<History>({}),[page,setPage]=useState('Overview'),[weekly,week]=useState(false),[confirm,ask]=useState(false),[error,fail]=useState(''),[ready,loaded]=useState(false)
  useEffect(()=>{
    let changedPrefs=false,changedHistory=false
    function update(c:Record<string,chrome.storage.StorageChange>,area:string){if(area!=='local')return
      if(c.settings){changedPrefs=true;setPrefs({...defaults,...c.settings.newValue as Partial<Settings>})}
      if(c.history){changedHistory=true;setHistory((c.history.newValue||{}) as History)}
    }
    chrome.storage.onChanged.addListener(update)
    chrome.storage.local.get(['settings','history']).then(data=>{if(!changedPrefs)setPrefs({...defaults,...data.settings as Partial<Settings>});if(!changedHistory)setHistory((data.history||{}) as History);loaded(true)}).catch(()=>fail('Could not read local storage.'))
    return ()=>chrome.storage.onChanged.removeListener(update)
  },[])
  useEffect(()=>{document.documentElement.dataset.theme=prefs.theme},[prefs.theme])
  async function send(message:object){try{if(!(await chrome.runtime.sendMessage(message))?.ok)throw Error();fail('')}catch{fail('Could not save this change. Please try again.')}}
  function setting(key:keyof Settings,value:boolean|string){void send({type:'setting',key,value})}
  const today=new Date(),total=Object.values(history).reduce((a,b)=>a+b,0),seconds=total*5
  const points=Array.from({length:weekly?6:7},(_,i)=>{
    const day=new Date(today);day.setDate(day.getDate()-(weekly?(5-i)*7+(day.getDay()+6)%7:6-i))
    const label=day.toLocaleDateString(undefined,weekly?{month:'short',day:'numeric'}:{weekday:'short'})
    let value=0
    for(let j=0;j<(weekly?7:1);j++){value+=history[dateKey(day)]||0;day.setDate(day.getDate()+1)}
    return {label,value}
  })
  return <main><header className="app-header"><div className="brand"><img src="icons/48.png" alt=""/>AdSkip <b>Pro</b></div><button className="icon" aria-label={page==='Settings'?'Back to overview':'Settings'} onClick={()=>{setPage(page==='Settings'?'Overview':'Settings');ask(false)}}>{page==='Settings'?<ChevronLeft/>:<SlidersHorizontal/>}</button></header>
  {error&&<p role="alert">{error}</p>}
  {page==='Settings'?<><h1>Settings</h1><section className="box"><h2>Appearance</h2><div className="seg">{['light','dark','system'].map(t=><button key={t} aria-pressed={prefs.theme===t} onClick={()=>setting('theme',t)}>{t}</button>)}</div></section><section className="box"><div className="row"><div><strong>Debug logging</strong><small>Log skip clicks in the page console</small></div><Switch label="Debug logging" on={prefs.debug} change={()=>setting('debug',!prefs.debug)}/></div></section><section className="box"><h2>Statistics</h2><small>{confirm?'Erase all locally saved skip counts?':'Clear your daily and weekly history.'}</small><button className="action" onClick={()=>{if(confirm){void send({type:'reset'});ask(false)}else ask(true)}}>{confirm?'Erase history':'Reset statistics'}</button>{confirm&&<button className="action" onClick={()=>ask(false)}>Cancel</button>}</section><small>Developed by Epun Manula · EmmE Labs</small></>:<>
  <div className="status"><Power size={17}/><strong>{prefs.enabled?'Extension active':'Extension paused'}</strong><Switch label="Enable extension" disabled={!ready} on={prefs.enabled} change={()=>setting('enabled',!prefs.enabled)}/></div>
  <nav aria-label="Dashboard views">{['Overview','History'].map(t=><button key={t} aria-pressed={page===t} onClick={()=>setPage(t)}>{t}</button>)}</nav>
  {page==='Overview'?<><section className="hero"><div className="metricLabel"><Activity size={16}/> Ads skipped</div><div className="number">{total.toLocaleString()}</div><span className="today"><ArrowUpRight size={15}/>{history[dateKey()]||0} today</span><div className="saved"><Clock3 size={14}/> Estimated time saved <b>{seconds<60?seconds+' sec':Math.round(seconds/60)+' min'}</b></div></section>
  <h2>Player controls</h2><div className="controls">{features.map(({key,name,description,Icon})=><div className="row" key={key}><span className="tile"><Icon size={18}/></span><div><strong>{name}</strong><small>{description}</small></div><Switch label={name} on={prefs[key]} disabled={!ready||!prefs.enabled} change={()=>setting(key,!prefs[key])}/></div>)}</div></>:<section className="box"><h1>Skip history</h1><div className="seg">{['Daily','Weekly'].map((t,i)=><button key={t} aria-pressed={weekly===Boolean(i)} onClick={()=>week(Boolean(i))}>{t}</button>)}</div><small>{weekly?'Weeks beginning Monday':'Last seven days'}</small>{points.map(p=><div className="bar" key={p.label}><span>{p.label}</span><i style={{width:(p.value/Math.max(1,...points.map(v=>v.value))*55)+'%'}}/><b>{p.value}</b></div>)}</section>}</>}
  <footer><ShieldCheck size={13}/> Stored on this device <span>EmmE Labs</span></footer></main>
}
// Toolbar popups negotiate their size from document content before a viewport exists.
if (chrome.extension.getViews({ type: 'popup' }).includes(window)) {
  document.documentElement.classList.add('toolbar-popup')
}
createRoot(document.getElementById('root')!).render(<App/>)
