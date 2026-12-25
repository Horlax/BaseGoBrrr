import {networksRPC} from '../src/board-message.js'
// Only serve known public pool lists. No browser-provided upstream URLs or wallet data.
const cache=new Map()
export async function pools(request){
 const [, ,network,list]=new URL(request.url).pathname.split('/')
 if(request.method!=='GET'||!Object.hasOwn(networksRPC,network)||!['new_pools','trending_pools'].includes(list))return new Response(null,{status:404})
 const key=network+'/'+list
 let item=cache.get(key)
 if(!item||Date.now()-item.at>45000){
 try{
 const r=await fetch('https://api.geckoterminal.com/api/v2/networks/'+key+'?include=base_token',{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(7500)})
 if(!r.ok)throw Error()
 const json=await r.json()
 if(!Array.isArray(json.data)||!Array.isArray(json.included))throw Error()
 item={at:Date.now(),body:JSON.stringify(json)}
 if(item.body.length<500000)cache.set(key,item)
 }catch{return Response.json({error:'Pool list temporarily unavailable.'},{status:503})}
 }
 return new Response(item.body,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
}
