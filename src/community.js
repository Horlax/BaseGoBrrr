import {choice} from './chooser.js'
import {roomKey,statement} from './board-message.js'
import {EVM_TREASURY} from './fees.js'
import {currentWallet} from './order.js'
import {stringToHex} from 'viem'
import bs58 from 'bs58'
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
const hidden=new Set()
export const removed=c=>hidden.has(roomKey(c))
function update(rooms){
 hidden.clear()
 for(const room of rooms)hidden.add(room)
 window.dispatchEvent(new Event('moderated'))
}
async function api(url,init={}){
 const r=await fetch('/api/'+url,{cache:'no-store',signal:AbortSignal.timeout(17000),...init})
 const data=await r.json().catch(()=>null)
 if(!r.ok||!data)throw Error(data?.error||'Community unavailable. Try again later.')
 return data
}
export async function syncHidden(){
 try{const d=await api('hidden');if(Array.isArray(d.rooms))update(d.rooms)}catch{}
}
const requestBoard=d=>api('board',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
async function submit(action,room,body='',target='',check){
 const admin=!['post','report'].includes(action),sol=!admin&&room.startsWith('solana:')
 const active=currentWallet()
 const matching=active&&sol===!active.owner.startsWith('0x')
 const provider=matching?active.provider:sol?(window.phantom?.solana||window.solflare||window.solana):(window.okxwallet?.request?window.okxwallet:window.ethereum)
 if(!provider)throw Error('Open this site in a compatible '+(sol?'Solana':'EVM')+' wallet browser or connect an extension.')
 const wallet=matching?active.owner:sol?(await provider.connect()).publicKey.toBase58():(await provider.request({method:'eth_requestAccounts'}))[0]
 if(!wallet)throw Error('Connect your wallet to continue.')
 if(action==='post'){
 const address=sol?wallet:wallet.toLowerCase()
 const label=wallet.slice(0,6)+'…'+wallet.slice(-4)
 check('Checking '+label+'…')
 const result=await requestBoard({action:'eligibility',room,wallet:address})
 if(result.eligible!==true)throw Error(label+' has no balance of this token. Connect a wallet that holds it and try again. No signature requested.')
 check('Sign the comment in '+label+'.')
 }
 if(admin&&wallet.toLowerCase()!==EVM_TREASURY.toLowerCase())throw Error('Only the moderator wallet can review reports.')
 const d={wallet:sol?wallet:wallet.toLowerCase(),id:crypto.randomUUID(),time:Date.now(),action,room,target,body}
 const msg=statement(location.origin,d)
 if(sol){
 if(!provider.signMessage)throw Error('Use a wallet that supports signing messages.')
 const result=await provider.signMessage(new TextEncoder().encode(msg),'utf8')
 d.signature=bs58.encode(result.signature||result)
 }else d.signature=await provider.request({method:'personal_sign',params:[stringToHex(msg),wallet]})
 return requestBoard(d)
}
function signButton(label,status,fn,waiting='Check the message in your wallet.'){
 const b=el('button',label);b.type='button'
 b.onclick=async()=>{
 b.disabled=true;status.classList.remove('error');status.textContent=waiting
 try{await fn()}catch(e){status.classList.add('error');status.textContent=e.code===4001?'Signature cancelled.':String(e.message||'Unable to sign.').slice(0,200)}
 finally{b.disabled=false}
 }
 return b
}
function report(room,target=''){
 const box=el('details',null,'report'),status=el('p'),reason=el('button')
 status.setAttribute('role','status')
 const reasons=[
 ['Impersonation','Someone is using another project’s name or identity.','copy'],
 ['Scam or phishing','An attempt to steal funds or wallet access.','wallet'],
 ['Spam','Repeated messages or unrelated promotions.','layers'],
 ['Abuse','Harassment, threats or hateful content.','activity'],
 ['Misleading details','False claims about the project or its trading activity.','search']
 ].map(([value,note,icon])=>({value,label:value,note,icon}))
 const render=choice(reason,'Report reason','Choose the closest match. You can review it before signing.',reasons,()=>{status.textContent=''})
 render('Impersonation')
 box.append(el('summary',target?'Report':'Report this coin'),reason,signButton('Sign & report',status,async()=>{
 await submit('report',room,reason.value,target);status.textContent='Sent for review.'
 }),status)
 return box
}
export function board(box,c,signal,onHidden){
 const room=roomKey(c),posts=el('div',null,'postList'),input=el('input'),status=el('p'),fresh=el('p','Loading comments…')
 input.placeholder='Write a comment…';input.maxLength=280;input.setAttribute('aria-label','Public comment')
 status.setAttribute('role','status')
 const send=signButton('Check & post',status,async()=>{
 const body=input.value.trim()
 if(!body)throw Error('Write a comment first.')
 await submit('post',room,body,'',message=>{
 if(signal.aborted||body!==input.value.trim())throw Error('Comment changed. Please check it again.')
 status.textContent=message
 })
 if(input.value.trim()===body)input.value=''
 status.textContent='Comment posted.';posts.scrollTop=0;await refresh(true)
 },'Checking wallet…')
 send.className='primary'
 const composer=el('div',null,'composer')
 composer.append(input,send)
 box.append(el('p','We check your token balance before asking you to sign. Only holders can post. Signing is free. Your comment and wallet address will be public.'),composer,status,fresh,posts,report(room))
 let serial=0,previous=''
 async function refresh(force=false){
 if(signal.aborted||(!force&&document.hidden))return
 const id=++serial
 try{
 const data=await api('board?room='+encodeURIComponent(room))
 if(signal.aborted||id!==serial)return
 if(data.hidden){hidden.add(room);window.dispatchEvent(new Event('moderated'));onHidden();return}
 fresh.textContent=data.posts.length?'Latest comments · checked every 30s':'No comments yet. Be the first holder to post.'
 const ids=data.posts.map(p=>p.id).join(',')
 if(previous===ids)return
 previous=ids;posts.replaceChildren()
 for(const p of data.posts){
 const row=el('article'),who=el('b',p.wallet.slice(0,6)+'…'+p.wallet.slice(-4))
 who.title=p.wallet
 row.append(who,el('small',new Date(p.created).toLocaleString()),el('div',p.body),report(room,p.id));posts.append(row)
 }
 }catch(e){if(serial===id)fresh.textContent='Comments unavailable. Retrying in 30 seconds.'}
 }
 refresh()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()},{signal})
 const timer=setInterval(refresh,30000)
 signal.addEventListener('abort',()=>clearInterval(timer),{once:true})
}
export function moderation(box){
 const status=el('p'),list=el('div')
 status.setAttribute('role','status')
 function access(){
 box.hidden=currentWallet()?.owner?.toLowerCase()!==EVM_TREASURY.toLowerCase()
 if(box.hidden){box.open=false;list.replaceChildren();status.textContent=''}
 }
 window.addEventListener('walletchange',access)
 access()
 const load=signButton('Sign to view reports',status,async()=>{
 const {reports}=await submit('queue','base:'+EVM_TREASURY.toLowerCase())
 await syncHidden()
 if(!box.open||box.hidden)return
 list.replaceChildren();status.textContent=reports.length+' open reports'
 function item(room,report){
 const row=el('div',null,'modItem')
 row.append(el('b',report?.body||'Hidden listing'),el('code',room))
 if(report)row.append(el('small',new Date(report.created).toLocaleString()))
 if(report?.comment)row.append(el('p',report.comment))
 function act(name,label,target=''){
 const b=signButton(label,status,async()=>{
 await submit(name,room,'',target)
 if(name==='hide'||name==='restore'){
 if(name==='hide')hidden.add(room);else hidden.delete(room)
 window.dispatchEvent(new Event('moderated'))
 }
 status.textContent='Saved. Reload reports to refresh the list.'
 if(name==='dismiss'||!report)row.remove()
 else b.remove()
 })
 row.append(b)
 }
 if(!report)act('restore','Restore listing')
 else{
 if(report.target)act('remove','Remove comment',report.target)
 if(!hidden.has(room))act('hide','Hide listing')
 act('dismiss','Close report',report.id)
 }
 list.append(row)
 }
 for(const r of reports)item(r.room,r)
 for(const room of hidden)item(room)
 })
 box.append(el('summary','Moderator tools'),el('p','Only the designated EVM wallet can sign to read the queue or change a listing. Each action needs a separate signature.'),load,status,list)
 box.addEventListener('toggle',()=>{if(!box.open){list.replaceChildren();status.textContent=''}})
}
