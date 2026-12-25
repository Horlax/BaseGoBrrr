import {random} from './meme-model.js'

const schemes=[
 ['#0630c9','#0477ff','#60edff','#effd6d'],
 ['#92002c','#ff3a12','#ffa844','#fff67a'],
 ['#00494d','#00af87','#a8ff6b','#fffb92'],
 ['#95148b','#ff469b','#ffae85','#ffff85'],
 ['#ff691a','#ffbd18','#fff195','#efffff'],
 ['#29138b','#8746ff','#fc8bff','#7affea'],
 ['#120d34','#172775','#266aff','#79ffdf'],
 ['#0c1527','#353554','#8a8aad','#ecff4c']
]
const cache=new Map()
async function load(id){
 if(!cache.has(id)){
 const img=new Image()
 img.src='/mascots/'+id+'.webp'
 cache.set(id,img.decode().then(()=>img).catch(()=>{cache.delete(id);throw Error('Artwork could not load. Check your connection and try again.')}))
 }
 return cache.get(id)
}

// A small, seeded compositional pattern producing network. It maps (x, y, radius)
// to a continuous field, so every name gets its own texture without a model download.
function backdrop(ctx,colors,rnd){
 const size=112,layer=document.createElement('canvas')
 layer.width=layer.height=size
 const c=layer.getContext('2d'),image=c.createImageData(size,size)
 const rgb=colors.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)))
 const neurons=Array.from({length:5},()=>Array.from({length:5},()=>rnd()*2-1))
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
 const x=2*i/size-1,y=2*j/size-1,r=Math.sqrt(x*x+y*y)
 let sum=0
 for(let k=0;k<5;k++){
 const w=neurons[k]
 sum+=w[4]*Math.sin(5*(x*w[0]+y*w[1]+r*w[2]+w[3]))
 }
 const t=Math.min(1.999,Math.max(0,1.83-r*.97-y*.4+.42*Math.sin(sum*1.9)))
 const base=Math.floor(t),ptr=4*(j*size+i)
 for(let b=0;b<3;b++)image.data[ptr+b]=rgb[base][b]+(rgb[base+1][b]-rgb[base][b])*(t-base)
 image.data[ptr+3]=255
 }
 c.putImageData(image,0,0)
 ctx.drawImage(layer,0,0,512,512)
}
export async function paintMeme(canvas,design){
 const {id,style,seed,color,motif}=design,rnd=random(seed)
 const colors=schemes[color],accent=colors[3]
 const [img,prop]=await Promise.all([load(id),motif!=null&&load(motif)])
 const ctx=canvas.getContext('2d')
 canvas.width=canvas.height=512
 ctx.imageSmoothingQuality='high'
 backdrop(ctx,colors,rnd)
 const circle=(x,y,r,fill)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
 function star(x,y,r,fill){
 ctx.beginPath()
 for(let i=0;i<8;i++){const a=i*Math.PI/4,rad=i%2?r*.29:r;ctx.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad)}
 ctx.closePath();ctx.fillStyle=fill;ctx.fill()
 }
 ctx.save();ctx.translate(256,256)
 ctx.save()
 ctx.rotate(rnd()*.4-.2)
 if(style===0){
 const count=12+Math.floor(rnd()*7)
 for(let i=0;i<count;i++){
 ctx.rotate(Math.PI*2/count);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(385,-34);ctx.lineTo(385,24)
 ctx.fillStyle='#ffffff30';ctx.fill()
 }
 }else if(style===1){
 for(let j=-14;j<=14;j++)for(let i=-14;i<=14;i++)circle(21*i+(j%2)*10,21*j,2.5+2.2*Math.cos(i*.25+j*.18),'#ffffff43')
 circle(0,-1,221,accent);circle(0,-1,211,colors[0])
 circle(0,-1,202,colors[1])
 }else if(style===2){
 ctx.rotate(-.4)
 for(let i=-12;i<=12;i++){
 ctx.fillStyle=i%3?'#ffffff29':accent
 ctx.fillRect(-370,i*32,740,3+rnd()*10)
 }
 }else{
 for(let i=0;i<8;i++){
 ctx.beginPath();ctx.arc(0,0,88+i*35,0,Math.PI*2)
 ctx.strokeStyle=i%2?'#ffffff38':colors[0]+'50';ctx.lineWidth=5+i;ctx.stroke()
 }
 }
 ctx.restore()
 for(let i=0;i<48;i++){
 const x=rnd()*512-256,y=rnd()*512-256
 circle(x,y,1+rnd()*3,'#ffffff90')
 }
 function sticker(sprite,x,y,size,angle){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle)
 const f=size/Math.max(sprite.naturalWidth,sprite.naturalHeight)
 ctx.shadowColor='#030b4c7f';ctx.shadowBlur=12;ctx.shadowOffsetY=10
 ctx.drawImage(sprite,-sprite.naturalWidth*f/2,-sprite.naturalHeight*f/2,sprite.naturalWidth*f,sprite.naturalHeight*f)
 ctx.restore()
 }
 if(prop&&style===1)sticker(prop,124,-137,149,.16)
 sticker(img,prop&&style===1?-19:0,prop&&style===1?19:0,style===1?338:370+20*rnd(),(rnd()-.5)*.36)
 if(prop&&style!==1)sticker(prop,120,131,126,.15)
 for(let i=0;i<8;i++){
 const a=i*Math.PI/4+.08+rnd()*.12
 if(prop&&i===(style===1?7:1))continue
 const radius=203+rnd()*23
 star(Math.cos(a)*radius,Math.sin(a)*radius,9+rnd()*19,i%2?'white':accent)
 }
 ctx.restore()
}
