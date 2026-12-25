import {button,sheet} from './chooser.js'
import {icon} from './icons.js'
import {paintMeme} from './meme-art.js'
import {designs,mascots} from './meme-model.js'

function element(tag,cls,text){
 const node=document.createElement(tag)
 if(cls)node.className=cls
 if(text)node.textContent=text
 return node
}
export function memeStudio({form,templates,download,publish}){
 const d=sheet('Meme studio','Get four logo ideas from a name. Pick one or remix the set.')
 d.classList.add('memeStudio')
 const label=element('label','memeLabel','Logo inspiration')
 const name=element('input')
 name.placeholder='Try Moon Dog or Rocket Cat'
 name.maxLength=form.elements.name.maxLength
 name.value=form.elements.name.value.trim()
 name.autocomplete='off'
 name.autofocus=!name.value
 label.append(name)
 const grid=element('div','memeGrid'),bar=element('div','memeBar'),footer=element('div','editorButtons')
 const hint=element('p','memeHint'),status=element('p','memeStatus')
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Choose a meme logo')
 status.setAttribute('role','status')
 const note=element('p','memeNotice','Made on this device from 32 AI-drawn mascots. Only Publish logo creates a public link.')
 const save=button('Download','',async()=>{
 if(!selected)return
 try{await download(selected)}catch{status.textContent='Download failed. Please try again.'}
 })
 const use=button('Publish logo','primary',async()=>{
 if(!selected||busy)return
 busy=true
 d.querySelector('.dismiss').disabled=true
 d.oncancel=e=>e.preventDefault()
 const oldClick=d.onclick;d.onclick=null
 controls(true)
 status.textContent='Publishing your logo…'
 try{
 await publish(selected)
 d.close()
 }catch(err){status.textContent=err.message}
 finally{
 busy=false;d.onclick=oldClick;d.oncancel=null
 d.querySelector('.dismiss').disabled=false
 controls(false)
 }
 })
 let selected=null,revision=0,timer,round=0,last='',busy=false
 const remix=button('Remix','memeShuffle',()=>{
 if(busy)return
 clearTimeout(timer)
 if(last===name.value.trim())round++
 else round=0
 generate()
 })
 const classic=button('Design by hand','plain',()=>{if(!busy){d.close();templates()}})
 remix.prepend(icon('refresh-cw'))
 bar.append(hint,remix)
 footer.append(save,use)
 d.append(label,bar,grid,status,footer,note,classic)
 function controls(lock){
 name.disabled=busy
 grid.inert=busy
 classic.disabled=busy
 use.disabled=save.disabled=lock||!selected
 remix.disabled=lock||!name.value.trim()
 }
 function pick(canvas){
 selected=canvas
 for(const card of grid.children)card.setAttribute('aria-pressed',String(card.firstChild===canvas))
 controls(false)
 }
 function reset(){
 revision++
 selected=null
 status.textContent=''
 hint.textContent='Preparing designs…'
 grid.removeAttribute('aria-busy')
 grid.replaceChildren()
 controls(true)
 if(name.value.trim())return
 hint.textContent='Enter a name to begin'
 const intro=element('div','memeSample')
 for(const id of [0,1,2]){
 const art=new Image();art.alt='';art.src='/mascots/'+id+'.webp';intro.append(art)
 }
 grid.append(intro)
 }
 async function generate(){
 const value=name.value.trim()
 reset()
 if(!value||!d.open)return
 const job=revision
 last=value
 grid.setAttribute('aria-busy','true')
 const options=designs(value,round)
 const cards=options.map((item,i)=>{
 const canvas=element('canvas')
 const card=button('','memeCard',()=>pick(canvas))
 const check=element('span','memeCheck')
 check.append(icon('check'))
 card.disabled=true
 card.setAttribute('aria-label','Design '+(i+1)+' · '+mascots[item.id])
 card.append(canvas,check)
 grid.append(card)
 return {card,canvas,item}
 })
 const results=await Promise.allSettled(cards.map(({canvas,item})=>paintMeme(canvas,item)))
 if(job!==revision||!d.open)return
 grid.removeAttribute('aria-busy')
 const ready=[]
 for(const [i,r] of results.entries()){
 const {card,canvas}=cards[i]
 if(r.status==='fulfilled'){ready.push(canvas);card.disabled=false}
 else card.remove()
 }
 if(!ready.length){
 last=''
 status.textContent='Could not load the artwork. Check your connection and tap Remix.'
 hint.textContent='Try again'
 controls(false);return
 }
 if(ready.length<4)status.textContent='Some designs couldn’t load. Tap Remix for more.'
 hint.textContent='Choose a logo'
 pick(ready[0])
 }
 name.oninput=()=>{
 clearTimeout(timer);round=0;reset()
 if(name.value.trim())timer=setTimeout(generate,300)
 }
 name.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){e.preventDefault();clearTimeout(timer);generate();name.blur()}
 }
 d.addEventListener('close',()=>{clearTimeout(timer);revision++},{once:true})
 d.showModal()
 generate()
}
