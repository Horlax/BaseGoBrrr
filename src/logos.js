import {memeStudio} from './meme-studio.js'
import {sheet,button} from './chooser.js'
import {icon} from './icons.js'
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text)n.textContent=text;return n}
const palettes=[
 ['Base','#0833dd','#47baff','#c4ff3a','#071449'],
 ['Mango','#ff4e24','#ffc93a','#ffef88','#450f20'],
 ['Mint','#005847','#32e7b7','#dbff95','#002c2a'],
 ['Berry','#6013c7','#fd72cb','#ffe972','#270b55'],
 ['Night','#10162c','#495581','#8cf7ff','#070c24'],
 ['Pink','#da145e','#ff9673','#d5ff54','#500732']
]
function render(canvas,style,color,initials,seed){
 const ctx=canvas.getContext('2d'),[,dark,light,accent,ink]=palettes[color]
 const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const disc=(x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
 const rect=(x,y,w,h,r,c)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill()}
 const star=(x,y,r,c,points=4)=>{ctx.beginPath();for(let i=0;i<points*2;i++){const a=i*Math.PI/points,rr=i%2?r*.38:r;ctx.lineTo(x+rr*Math.cos(a),y+rr*Math.sin(a))}ctx.closePath();ctx.fillStyle=c;ctx.fill()}
 const text=(y,size,fill,shadow)=>{
 ctx.font='900 '+size+'px Archivo, Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillStyle=shadow;ctx.fillText(initials,0,y+10,338);ctx.fillStyle=fill;ctx.fillText(initials,0,y,338)
 }
 const grad=ctx.createLinearGradient(80,0,410,512);grad.addColorStop(0,light);grad.addColorStop(1,dark)
 ctx.fillStyle=grad;ctx.fillRect(0,0,512,512)
 ctx.save();ctx.translate(256,256)
 for(let i=0;i<18;i++){ctx.rotate(Math.PI/9);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(380,-24);ctx.lineTo(380,24);ctx.fillStyle='#ffffff13';ctx.fill()}
 ctx.rotate((rnd()-.5)*.38)
 if(style===0){
 disc(0,10,181,ink);disc(0,0,180,accent);disc(0,0,159,ink);disc(0,0,146,dark)
 text(6,initials.length>1?172:225,'white',ink)
 for(const v of [-1,1])star(0,144*v,25,accent)
 }else if(style===1){
 for(const s of [-1,1]){
 disc(s*102,-85,66,ink);disc(s*102,-85,52,accent);disc(s*102,-85,30,light)
 }
 rect(-170,-114,340,263,108,ink);rect(-157,-102,314,230,98,accent)
 const tilt=(rnd()-.5)*28
 for(const s of [-1,1]){
 disc(65*s,-7,51,ink);disc(65*s,-8,43,'white');disc(65*s+tilt,-2,27,ink);disc(65*s+tilt-8,-12,8,'white')
 }
 ctx.strokeStyle=ink;ctx.lineWidth=13;ctx.lineCap='round';ctx.beginPath();ctx.arc(0,45,39,.33,Math.PI-.33);ctx.stroke()
 }else if(style===2){
 disc(0,0,178,ink)
 for(let y=0;y<7;y++)for(let x=0;x<4;x++){
 const on=rnd()>.39
 if(on||(y===0&&x===3)||(y===6&&x===2)||(y===3&&x===0)){
 const c=rnd()>.82?'white':accent
 for(const s of [-1,1])rect(s*(3-x)*34-16,y*34-118,32,32,4,c)
 }
 }
 for(const s of [-1,1])rect(s*43-9,-10,20,24,4,ink)
 }else{
 const planet=ctx.createRadialGradient(-65,-69,8,5,4,147);planet.addColorStop(0,'white');planet.addColorStop(.36,accent);planet.addColorStop(1,dark)
 disc(0,5,141,ink);disc(0,0,137,planet)
 ctx.save();ctx.rotate(-.48)
 ctx.beginPath();ctx.ellipse(0,0,203,61,0,-.85,Math.PI+.85);ctx.lineWidth=27;ctx.strokeStyle=ink;ctx.stroke();ctx.lineWidth=15;ctx.strokeStyle='white';ctx.stroke();ctx.restore()
 star(-118,-119,38,accent);disc(126,-132,18,accent)
 }
 for(let i=0;i<5;i++){
 const angle=i*1.257+rnd()*.56;star(Math.cos(angle)*201,Math.sin(angle)*201,10+rnd()*18,i%2?'white':accent)
 }
 ctx.restore()
}
export async function publishMedia(kind,body){
 const image=kind==='logo'
 const r=await fetch('/media/'+kind,{method:'POST',headers:{'Content-Type':image?'image/jpeg':'application/json','X-Confirm-Public':'yes'},body,signal:AbortSignal.timeout(24000)})
 const result=await r.json().catch(()=>null)
 if(!r.ok||!result?.url)throw Error(result?.error||'Upload failed. Please retry.')
 const url=new URL(result.url)
 if(url.origin!==location.origin||!/^\/media\/[0-9a-f]{64}\.(jpg|json)$/.test(url.pathname))throw Error('Unexpected media URL.')
 const check=await fetch(url,{method:'HEAD',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!check.ok||!check.headers.get('content-type')?.startsWith(image?'image/jpeg':'application/json'))throw Error('Could not verify public access. Please retry.')
 return url.href
}
function jpeg(canvas){return new Promise((resolve,reject)=>canvas.toBlob(b=>b&&b.size<=1048576?resolve(b):reject(Error('Cannot encode this image. Try another file.')),'image/jpeg',.94))}
export function logoStudio(){
 const form=document.querySelector('#form'),field=form.elements.image,host=document.querySelector('#logoStudio'),file=document.querySelector('#logoFile'),thumb=document.querySelector('#thumb'),preview=document.querySelector('#photo'),note=document.querySelector('#logoNote')
 const fallback='JPEG, PNG or WebP · Up to 16 MB. Crop to 512 × 512.'
 const remove=document.querySelector('#removeLogo')
 function sync(){
 const raw=field.value.trim()
 note.textContent=raw?'Loading preview…':fallback
 remove.hidden=!raw;thumb.hidden=true
 if(!raw){thumb.removeAttribute('src');return}
 try{
 const url=new URL(raw.replace(/^ipfs:\/\//,'https://ipfs.io/ipfs/'))
 if(url.protocol!=='https:'&&url.origin!==location.origin)throw Error()
 thumb.referrerPolicy='no-referrer'
 thumb.onload=()=>{thumb.hidden=false;note.textContent=url.origin===location.origin?'Published · 512 × 512':'Logo link added'}
 thumb.onerror=()=>{thumb.hidden=true;note.textContent='Could not load that logo. Check the link.'}
 thumb.src=url.href
 if(thumb.complete&&thumb.naturalWidth)thumb.onload()
 }catch{note.textContent='Enter an HTTPS or IPFS image link.'}
 }
 function setLogo(value){
 field.value=value
 field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}))
 if(value.startsWith(location.origin+'/'))preview.src=value
 }
 remove.onclick=()=>setLogo('')
 let delay
 field.addEventListener('input',()=>{clearTimeout(delay);delay=setTimeout(sync,450)})
 field.addEventListener('change',sync);form.addEventListener('reset',()=>queueMicrotask(sync));sync()
 const choose=document.querySelector('#uploadLogo'),generate=document.querySelector('#generateLogo')
 choose.prepend(icon('arrow-up-right'));generate.prepend(icon('sparkles'))
 choose.onclick=()=>file.click()
 file.onchange=async()=>{
 const selected=file.files[0];file.value=''
 if(!selected)return
 const header=new Uint8Array(await selected.slice(0,12).arrayBuffer())
 const format=header[0]===255&&header[1]===216&&header[2]===255?'image/jpeg':
 [137,80,78,71,13,10,26,10].every((v,i)=>header[i]===v)?'image/png':
 String.fromCharCode(...header.slice(0,4),...header.slice(8))==='RIFFWEBP'?'image/webp':null
 if(!format||selected.size>16*1024*1024){note.textContent='Use a JPEG, PNG or WebP under 16 MB.';return}
 try{
 const img=new Image(),url=URL.createObjectURL(new Blob([selected],{type:format}))
 try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
 if(img.naturalWidth*img.naturalHeight>64000000)throw Error()
 editor(img)
 }catch{note.textContent='This image could not be opened. Try a smaller JPEG or PNG.'}
 }
 async function download(canvas){
 const a=el('a');a.href=URL.createObjectURL(await jpeg(canvas));a.download=(form.elements.symbol.value||'token')+'-logo.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)
 }
 async function publishCanvas(canvas){
 const url=await publishMedia('logo',await jpeg(canvas))
 setLogo(url)
 }
 generate.onclick=()=>memeStudio({form,templates:()=>editor(),download,publish:publishCanvas})
 document.querySelector('#designLogo').onclick=()=>editor()
 function editor(photo){
 const d=sheet(photo?'Crop your logo':'Logo studio',photo?'Position the part you want inside the square.':'Pick a style and colors. Shuffle to try a new variation.')
 const canvas=el('canvas','logoCanvas'),tools=el('div','logoTools'),info=el('p','uploadInfo'),buttons=el('div','editorButtons')
 canvas.width=canvas.height=512;canvas.setAttribute('aria-label','512 pixel logo preview')
 const ctx=canvas.getContext('2d')
 if(photo){
 const zoom=slider('Zoom',100,300,100),panX=slider('Horizontal position',0,100,50),panY=slider('Vertical position',0,100,50)
 function slider(label,min,max,val){
 const wrap=el('label','',label),range=el('input')
 range.type='range';range.min=min;range.max=max;range.value=val
 wrap.append(range);tools.append(wrap);return range
 }
 function paint(){
 const w=photo.naturalWidth,h=photo.naturalHeight,crop=Math.min(w,h)*100/+zoom.value
 ctx.fillStyle='white';ctx.fillRect(0,0,512,512)
 ctx.drawImage(photo,(w-crop)*panX.value/100,(h-crop)*panY.value/100,crop,crop,0,0,512,512)
 }
 tools.oninput=paint;paint()
 }else{
 let style=0,color=0,seed=crypto.getRandomValues(new Uint32Array(1))[0]
 const initials=el('input'),label=el('label','','Logo letters'),styles=el('div','designStyles'),colors=el('div','swatches')
 initials.maxLength=3;initials.value=(form.elements.symbol.value||form.elements.name.value||'BG').slice(0,2).toUpperCase()
 label.append(initials)
 function paint(){
 label.hidden=style!==0
 for(const [i,b] of [...styles.children].entries())b.setAttribute('aria-pressed',String(style===i))
 for(const [i,b] of [...colors.children].entries())b.setAttribute('aria-pressed',String(color===i))
 render(canvas,style,color,initials.value.trim().toUpperCase()||'BG',seed)
 }
 for(const [i,s] of ['Coin','Mascot','Pixel','Orbit'].entries())styles.append(button(s,'',()=>{style=i;paint()}))
 for(const [i,[name,a,b]] of palettes.entries()){
 const swatch=button('','',()=>{color=i;paint()})
 swatch.style.background='linear-gradient(135deg,'+a+','+b+')';swatch.setAttribute('aria-label',name);colors.append(swatch)
 }
 initials.oninput=paint
 const shuffle=button('Shuffle design','shuffle',()=>{seed=crypto.getRandomValues(new Uint32Array(1))[0];color=(color+1+seed%(palettes.length-1))%palettes.length;paint()})
 shuffle.prepend(icon('refresh-cw'));tools.append(styles,label,colors,shuffle);paint()
 document.fonts.ready.then(paint)
 }
 info.setAttribute('role','status')
 info.textContent='512 × 512 JPEG · Publishing creates a public link. Use artwork you have the rights to share.'
 const save=button('Download','',async()=>{
 try{
 await download(canvas)
 }catch(e){info.textContent=e.message}
 })
 const publish=button('Publish logo','primary',async()=>{
 const close=d.querySelector('.dismiss')
 publish.disabled=close.disabled=true;tools.inert=true;d.oncancel=e=>e.preventDefault()
 try{
 info.textContent='Publishing your logo…'
 await publishCanvas(canvas);d.close()
 }catch(e){info.textContent=e.message}
 finally{publish.disabled=close.disabled=false;tools.inert=false;d.oncancel=null}
 })
 buttons.append(save,publish)
 const workspace=el('div','artSpace');workspace.append(canvas,tools);d.append(workspace,info,buttons);d.classList.add('logoEditor');d.showModal()
 }
}
