import {localDB} from './local-db.mjs'
import app from './dist/server/index.js'
import {community} from './worker/community.js'
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts'
import {ed25519} from '@noble/curves/ed25519'
import bs58 from 'bs58'
import assert from 'node:assert/strict'
import {statement} from './src/board-message.js'
import {level,standings} from './src/rankings.js'
import {split} from './src/team.js'
const DB=localDB(),origin='https://test.invalid'
const room='base:0x0000000000000000000000000000000000000001'
const account=privateKeyToAccount(generatePrivateKey())
const sk=ed25519.utils.randomPrivateKey(),sol=bs58.encode(ed25519.getPublicKey(sk))
const mint=bs58.encode(ed25519.getPublicKey(ed25519.utils.randomPrivateKey()))
let balance=1
globalThis.fetch=async(url,req)=>{
 const {method,params}=JSON.parse(req.body)
 if(method==='eth_call'){
 assert.equal(params[0].data,'0x70a08231'+account.address.slice(2).toLowerCase().padStart(64,'0'))
 return Response.json({result:'0x'+String(balance).padStart(64,'0')})
 }
 assert.equal(params[0],sol)
 return Response.json({result:{value:[{account:{data:{parsed:{info:{owner:sol,mint,tokenAmount:{amount:String(balance)}}}}}}]}})
}
async function make(change={},isSol=false){
 const d={room:isSol?'solana:'+mint:room,wallet:isSol?sol:account.address.toLowerCase(),action:'post',target:'',body:'holder test',time:Date.now(),id:crypto.randomUUID(),...change}
 const message=statement(origin,d)
 d.signature=isSol?bs58.encode(ed25519.sign(new TextEncoder().encode(message),sk)):await account.signMessage({message})
 return d
}
async function send(d,expected){
 const r=await app.fetch(new Request(origin+'/api/board',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(d)}),{DB})
 const response=await r.json()
 assert.equal(r.status,expected,JSON.stringify(response))
 return response
}
const get=async(path='board?room='+room)=>(await app.fetch(new Request(origin+'/api/'+path),{DB})).json()
const post=await make()
const probe={room,wallet:post.wallet,action:'eligibility'}
await send({...probe,wallet:'garbage'},400)
assert.equal((await send(probe,200)).eligible,true)
assert.equal((await get()).posts.length,0)
await send({...post,body:'changed'},403)
await send(await make({time:Date.now()-125000}),400)
await send(await make({action:'hide'}),403)
await send(await make({action:'queue'}),403)
await send(await make({body:'visit https://example.com'}),400)
balance=0
assert.equal((await send(probe,200)).eligible,false)
await send({...post,eligible:true},403)
assert.equal((await get()).posts.length,0)
const normalFetch=globalThis.fetch
globalThis.fetch=async(url,req)=>url==='https://base.drpc.org'?normalFetch(url,req):Response.json({error:{code:-1}})
assert.equal((await send(probe,200)).eligible,false)
balance=1
assert.equal((await send(probe,200)).eligible,true)
globalThis.fetch=async()=>Response.json({result:'0x'})
await send(probe,503)
await send(post,503)
assert.equal((await get()).posts.length,0)
globalThis.fetch=normalFetch
balance=1;await send(post,200);await send(post,429);await send(await make({body:'new text'}),429)
assert.equal((await get()).posts.length,1)
await send(await make({action:'report',body:'Spam',target:post.id}),200)
const s=await make({},true)
const solProbe={action:'eligibility',room:s.room,wallet:sol}
balance=0;assert.equal((await send(solProbe,200)).eligible,false);await send(s,403)
balance=1;assert.equal((await send(solProbe,200)).eligible,true);await send(s,200)
assert.equal((await get('board?room='+s.room)).posts[0].wallet,sol)
const moderate=async(action,target='',payload=null,status=200)=>{
 const d=payload||await make({action,target,body:''})
 const req=new Request(origin+'/api/board',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(d)})
 const r=await community(req,DB,account.address)
 assert.equal(r.status,status)
 return r.json()
}
const review=await make({action:'queue',body:''})
const {reports}=await moderate('queue','',review)
assert.equal(reports[0].comment,post.body)
await moderate('queue','',review,429)
await moderate('remove',post.id);assert.equal((await get()).posts.length,0)
await moderate('hide');assert.equal((await get()).hidden,true)
assert.deepEqual((await get('hidden')).rooms,[room]);await send(await make({body:'another'}),403)
await moderate('restore');assert.equal((await get()).hidden,false)
await moderate('dismiss',reports[0].id)
assert.equal((await moderate('queue')).reports.length,0)
assert.deepEqual([null,9999,10000,30000,69000,1e6].map(level),[-1,0,1,2,3,4])
const table=standings([{addr:'a',vol:25,cap:68000},{addr:'a',vol:10,cap:67000},{addr:'b',vol:100,cap:null,fdv:68999},{addr:'c',vol:40,cap:69000}],69000)
assert.equal(table.leader.addr,'b');assert.equal(table.near.length,1);assert.equal(table.above[0].addr,'c')
for(const r of [1,2,3,4,5])assert.equal(split(r,{protocolFeeConfiguration:{protocolTaxShare:1e7,minimumProtocolFeeRate:5e5,maximumProtocolFeeRate:1e6}}).creator,r-0.5)
console.log('Passed signed EVM and Solana community checks with simulated balances, moderation storage, rankings and fee calculations')
