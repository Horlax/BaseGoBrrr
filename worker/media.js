const maxBytes=1024*1024
const reply=(error,status=400)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}})
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
export async function media(request,env){
 const {origin,pathname}=new URL(request.url)
 try{
 if(/^\/media\/[0-9a-f]{64}\.(jpg|json)$/.test(pathname)&&['HEAD','GET'].includes(request.method)){
 const file=await env.BUCKET.get(pathname.slice(1))
 if(!file)return reply('No file found.',404)
 return new Response(request.method==='HEAD'?null:file.body,{headers:{
 'Content-Type':pathname.endsWith('.jpg')?'image/jpeg':'application/json; charset=utf-8',
 'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",
 'Access-Control-Allow-Origin':'*','Cache-Control':'public,max-age=31536000,immutable','Content-Length':String(file.size)
 }})
 }
 if(!['/media/logo','/media/metadata'].includes(pathname)||request.method!=='POST')return reply('Unknown upload path.',404)
 if(request.headers.get('Origin')!==origin||request.headers.get('X-Confirm-Public')!=='yes')return reply('Publish directly from the launch form.',403)
 const logo=pathname.endsWith('/logo'),limit=logo?maxBytes:8192
 if(!request.body||request.headers.get('Content-Type')!==(logo?'image/jpeg':'application/json'))return reply('Check file type and size.')
 if(Number(request.headers.get('Content-Length'))>limit)return reply('File is too large.',413)
 const hour=Math.floor(Date.now()/3600000)
 const id=await digest(new TextEncoder().encode(hour+':'+(request.headers.get('CF-Connecting-IP')||'local')))
 const result=await env.DB.prepare('INSERT INTO media_limits(id,count,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 WHERE count<40').bind(id,hour+2).run()
 if(!result.meta.changes)return reply('Upload limit reached. Try again next hour.',429)
 await env.DB.prepare('DELETE FROM media_limits WHERE expires < ?').bind(hour).run()
 const reader=request.body.getReader(),buf=new Uint8Array(limit)
 let pos=0
 while(true){
 const {done,value}=await reader.read()
 if(done)break
 if(value.length+pos>limit){reader.cancel();return reply('File is too large.',413)}
 buf.set(value,pos);pos+=value.length
 }
 let bytes=buf.slice(0,pos)
 if(logo){
 if(!squareJpeg(bytes))return reply('Use a 512 × 512 JPEG made in the logo editor.')
 }else{
 let d
 try{d=JSON.parse(new TextDecoder().decode(bytes))}catch{}
 if(!d||!['name','symbol','image','description','website','twitter','telegram'].every(k=>typeof d[k]==='string'&&d[k].length<=400&&!/[\u0000-\u0008\u000b-\u001f]/.test(d[k]))||
 !d.name.trim()||d.name.length>32||!/^[A-Z0-9]{1,10}$/.test(d.symbol)||![d.website,d.twitter,d.telegram,d.image].every(s=>!s||/^https:\/\/[^\s]+$/i.test(s)))return reply('Check the token details and use HTTPS links.')
 const {name,symbol,description,image,website,twitter,telegram}=d
 bytes=new TextEncoder().encode(JSON.stringify({name,symbol,image,description,twitter,website,telegram,showName:true}))
 }
 const path='media/'+await digest(bytes)+(logo?'.jpg':'.json')
 await env.BUCKET.put(path,bytes,{httpMetadata:{contentType:logo?'image/jpeg':'application/json'}})
 return Response.json({url:origin+'/'+path},{headers:{'Cache-Control':'no-store'}})
 }catch{return reply('Could not save the file. Please retry.',503)}
}
function squareJpeg(b){
 if(b.length<100||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)return false
 let frame=false
 for(let i=2;i+9<b.length;){
 if(b[i]!==255)return false
 const marker=b[i+1],len=b[i+2]*256+b[i+3]
 if(len<2||i+len+2>b.length)return false
 if(marker===192||marker===194){
 if(frame||b[i+4]!==8||b[i+5]!==2||b[i+6]!==0||b[i+7]!==2||b[i+8]!==0)return false
 frame=true
 }
 if(marker===218)return frame
 if(![224,226,219,192,194,196,221,238].includes(marker))return false
 i+=len+2
 }
 return false
}
