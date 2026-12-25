import {button,sheet} from './chooser.js'
import {icon} from './icons.js'

const storageKey='brrr:appearance'
const modes={light:['Light','#ffffff'],midnight:['Midnight','#050810'],dark:['Dark','#070707']}
const root=document.documentElement
const valid=key=>Object.hasOwn(modes,key)?key:'light'
export function appearance(){
 const trigger=document.querySelector('#appearance')
 const meta=document.querySelector('meta[name=theme-color]')
 function apply(mode){
 const key=valid(mode)
 root.dataset.theme=key
 meta.content=modes[key][1]
 trigger.setAttribute('aria-label','Appearance · '+modes[key][0])
 trigger.title='Appearance · '+modes[key][0]
 document.querySelectorAll('.themeChoice').forEach(b=>b.setAttribute('aria-pressed',String(b.value===key)))
 window.dispatchEvent(new Event('appearancechange'))
 }
 apply(root.dataset.theme)
 window.addEventListener('storage',e=>{if(e.key===storageKey||e.key===null)apply(e.newValue)})
 trigger.onclick=()=>{
 const dialog=sheet('Appearance','Choose a look for this browser.')
 const list=document.createElement('div')
 list.className='themeList'
 for(const [key,[label]] of Object.entries(modes)){
 const option=button('','themeChoice',()=>{
 apply(key)
 try{localStorage.setItem(storageKey,key)}catch{}
 dialog.close()
 })
 option.value=key
 option.innerHTML='<span class="sample" aria-hidden="true"><span class="sampleTop"></span><span class="samplePlot"><svg viewBox="0 0 100 38" preserveAspectRatio="none"><path d="M0 32 13 26 18 28 34 14 43 18 56 9 64 17 75 11 83 12 100 2"/></svg></span><span class="sampleBottom"></span></span><span class="themeName"></span>'
 const caption=option.querySelector('.themeName')
 caption.append(label,icon('check'))
 const current=root.dataset.theme===key
 option.setAttribute('aria-pressed',String(current))
 option.autofocus=current
 list.append(option)
 }
 dialog.append(list)
 dialog.showModal()
 }
}
