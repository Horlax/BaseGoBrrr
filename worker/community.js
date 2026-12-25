import {verifyMessage} from 'viem'
import {ed25519} from '@noble/curves/ed25519'
import bs58 from 'bs58'
import {statement,networksRPC} from '../src/board-message.js'
import {EVM_TREASURY} from '../src/fees.js'
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const requireOk=(condition,error,status=400)=>{if(!condition)throw Object.assign(Error(error),{status})}
const validId=s=>typeof s==='string'&&/^[0-9a-f-]{36}$/.test(s)
function address(a,sol){
 if(typeof a!=='string')return false
 if(!sol)return /^0x[0-9a-f]{40}$/.test(a)&&!/^0x0+$/.test(a)
 try{return a.length<=44&&bs58.decode(a).length===32}catch{return false}
}
function parseRoom(room){
 const [network,token,...rest]=String(room).split(':')
 requireOk(!rest.length&&Object.hasOwn(networksRPC,network)&&address(token,network==='solana'),'Invalid token.')
 return {network,token}
}
export async function holds(network,token,wallet){
 const sol=network==='solana'
 const method=sol?'getTokenAccountsByOwner':'eth_call'
 const params=sol?[wallet,{mint:token},{encoding:'jsonParsed',commitment:'confirmed'}]:[{to:token,data:'0x70a08231'+wallet.slice(2).padStart(64,'0')},'latest']
 async function readBalance(url){
 const r=await fetch(url,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(5500)})
 if(!r.ok)throw Error('RPC unavailable')
 const {result,error}=await r.json()
 if(error)throw Error('RPC error')
 if(sol&&Array.isArray(result?.value))return result.value.some(x=>{
 const info=x.account?.data?.parsed?.info
 return info?.mint===token&&info.owner===wallet&&BigInt(info.tokenAmount.amount)>0n
 })
 if(!sol&&typeof result==='string'&&/^0x[a-f\d]{64}$/i.test(result))return BigInt(result)>0n
 throw Error('Invalid balance response')
 }
 // Only contact backups when the primary fails. Zero is a valid response.
 const [primary,...backups]=networksRPC[network]
 try{return await readBalance(primary)}catch{}
 if(network==='base')backups.push('https://base.drpc.org')
 if(backups.length)try{return await Promise.any(backups.map(readBalance))}catch{}
 requireOk(false,'Unable to check your balance right now. Try again shortly.',503)
}
export async function signed(origin,d){
 const sol=!d.wallet.startsWith('0x')
 try{
 const message=statement(origin,d)
 if(sol)return ed25519.verify(bs58.decode(d.signature),new TextEncoder().encode(message),bs58.decode(d.wallet),{zip215:false})
 return await verifyMessage({address:d.wallet,message,signature:d.signature})
 }catch{return false}
}
const hiddenSQL="SELECT room FROM board WHERE action IN ('hide','restore') GROUP BY room HAVING max(CASE WHEN action='hide' THEN created ELSE 0 END)>max(CASE WHEN action='restore' THEN created ELSE 0 END)"
const removedSQL="SELECT target FROM board WHERE action='remove'"
export async function community(request,db,moderator=EVM_TREASURY){
 try{
 const url=new URL(request.url)
 const all=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results
 const first=(sql,...args)=>db.prepare(sql).bind(...args).first()
 if(request.method==='GET'){
 if(url.pathname==='/api/hidden')return response({rooms:(await all(hiddenSQL)).map(t=>t.room)})
 const room=url.searchParams.get('room')
 parseRoom(room)
 const hidden=!!await first('SELECT room FROM ('+hiddenSQL+') WHERE room=?',room)
 const posts=hidden?[]:await all("SELECT id,wallet,body,created FROM board WHERE room=? AND action='post' AND id NOT IN ("+removedSQL+") ORDER BY created DESC LIMIT 40",room)
 return response({posts,hidden})
 }
 requireOk(request.method==='POST'&&url.pathname==='/api/board','Method unavailable.',405)
 requireOk(request.headers.get('Origin')===url.origin&&request.headers.get('Content-Type')==='application/json','Use the site to send messages.',403)
 requireOk(Number(request.headers.get('Content-Length')||0)<=5000,'Message too long.')
 const reader=request.body?.getReader(),decoder=new TextDecoder()
 let raw='',size=0
 if(reader)while(true){
 const {value,done}=await reader.read()
 if(done)break
 size+=value.byteLength
 if(size>5000){reader.cancel();requireOk(false,'Message too long.',413)}
 raw+=decoder.decode(value,{stream:true})
 }
 let d
 try{d=JSON.parse(raw+decoder.decode())}catch{}
 requireOk(d&&typeof d==='object','Invalid request.')
 const {room,wallet,action,body,target,time,id,signature}=d
 if(action==='eligibility'){
 requireOk(typeof room==='string','Invalid token.')
 const {network,token}=parseRoom(room)
 requireOk(address(wallet,network==='solana'),'Invalid wallet.')
 requireOk(!await first('SELECT room FROM ('+hiddenSQL+') WHERE room=?',room),'This listing is hidden.',403)
 return response({eligible:await holds(network,token,wallet)})
 }
 requireOk(typeof room==='string'&&validId(id)&&typeof signature==='string'&&signature.length<190&&typeof body==='string'&&body.length<=280&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(body),'Check your message. Use one line of up to 280 characters.')
 const {network,token}=parseRoom(room)
 const admin=['hide','restore','remove','queue','dismiss'].includes(action)
 requireOk(['post','report'].includes(action)||admin,'Unsupported action.')
 requireOk(address(wallet,!admin&&network==='solana')&&(!admin||wallet===moderator.toLowerCase()),'This wallet cannot perform that action.',403)
 requireOk((action==='remove'||action==='dismiss')?validId(target):action==='report'?target===''||validId(target):target==='','Invalid target.')
 requireOk(Number.isSafeInteger(time)&&time>=Date.now()-120000&&time<=Date.now()+10000,'Signature expired. Check the clock and sign again.')
 requireOk(await signed(url.origin,d),'Wallet signature does not match.',403)
 if(action==='queue'){
 const nonce=await db.prepare("INSERT OR IGNORE INTO board(id,room,wallet,action,body,target,created) VALUES (?,?,?,?,?,?,?)").bind(id,room,wallet,action,body,target,Date.now()).run()
 requireOk(nonce.meta.changes===1,'This review request was already used.',429)
 return response({reports:await all("SELECT b.id,b.room,b.body,b.target,b.created,p.body AS comment FROM board b LEFT JOIN board p ON b.target=p.id WHERE b.action='report' AND b.id NOT IN (SELECT target FROM board WHERE action='dismiss') ORDER BY b.created DESC LIMIT 100")})
 }
 const now=Date.now()
 if(action==='post'){
 requireOk(body.trim().length>0&&!/(?:https?:|www\.|t\.me\/|\w+\.\w{2,}\/|seed phrase|private key|wallet validation)/i.test(body),'Remove links and requests for private information.')
 requireOk(!await first('SELECT room FROM ('+hiddenSQL+') WHERE room=?',room),'This listing is hidden.',403)
 requireOk(await holds(network,token,wallet),'No token balance found for this wallet. Your comment was not posted.',403)
 }
 if(action==='report')requireOk(body.trim().length>=3,'Choose a reason.')
 if(target)requireOk(await first('SELECT id FROM board WHERE id=? AND room=? AND action=?',target,room,action==='dismiss'?'report':'post'),'Item is unavailable.')
 const gap=admin?0:action==='post'?30000:15000
 const inserted=await db.prepare("INSERT OR IGNORE INTO board(id,room,wallet,action,body,target,created) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM board WHERE wallet=? AND created>? AND action=?) AND NOT EXISTS(SELECT 1 FROM board WHERE wallet=? AND room=? AND action=? AND body=? AND target=? AND created>?)").bind(id,room,wallet,action,body,target,now,wallet,now-gap,action,wallet,room,action,body,target,admin?now:now-300000).run()
 requireOk(inserted.meta.changes===1,'Duplicate or too soon. Allow 30 seconds between messages and 5 minutes for repeats.',429)
 return response({ok:true})
 }catch(e){return response({error:e.status?e.message:'Community service unavailable. Try again shortly.'},e.status||503)}
}
